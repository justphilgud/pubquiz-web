import { createHash } from "node:crypto";
import { parseStoreIdFromDelegationToken } from "@vercel/blob";
import { AUDIENCE, INVENTORY_PAGE_LIMIT, inventoryCursor, objectRule, runKey, storedBackupKey, STORE_HOST, STORE_ID, TTL_MS, type AccessRequest, type Grant, type InventoryObject, type Mode, type ObjectKind } from "./bridge/lib/contract";
import { OperationsError, requireCondition } from "./guards";
import { defaultUploadRetryRuntime, isRetryableUploadStatus, MAX_PRIVATE_UPLOAD_ATTEMPTS, retryAfterMilliseconds, safeUploadResponse, uploadWithBoundedRetry, type UploadRetryRuntime } from "./upload-retry";
import { GithubOidcTokenProvider, type OidcDiagnostics } from "./oidc-token";
import { isRetryablePrivateReadbackStatus, MAX_PRIVATE_READBACK_ATTEMPTS, privateReadbackRetryDelay } from "./readback-retry";
import { inventoryLimitReason, retentionInventoryBudget } from "./retention-inventory";
type Env = Readonly<Record<string, string | undefined>>;
export type UploadPosition = { index: number; total: number };

function transientGrantTransport(error: unknown) {
  if (error instanceof DOMException && error.name === "TimeoutError") return true;
  if (!(error instanceof TypeError) || !error.cause || typeof error.cause !== "object" || !("code" in error.cause)) return false;
  return typeof error.cause.code === "string" && ["UND_ERR_CONNECT_TIMEOUT", "UND_ERR_HEADERS_TIMEOUT", "UND_ERR_BODY_TIMEOUT", "UND_ERR_SOCKET",
    "ECONNRESET", "ETIMEDOUT", "EPIPE", "EAI_AGAIN"].includes(error.cause.code);
}

// Only fixed categories escape. Never emit a provider message, path, URL or header.
export async function privateUploadFailure(response: Response, kind: ObjectKind): Promise<OperationsError> {
  const kinds = { database: "DATABASE", "auth-overlay": "AUTH_OVERLAY", manifest: "MANIFEST", media: "MEDIA", probe: "PROBE" };
  const artifact = Object.hasOwn(kinds, kind) ? kinds[kind] : "UNKNOWN";
  const allowed = new Set(["content_type_not_allowed", "client_token_pathname_mismatch", "client_token_expired", "file_too_large",
    "forbidden", "oidc_environment_not_allowed", "store_suspended", "store_not_found", "not_found", "client_token_not_allowed",
    "bad_request", "service_unavailable", "rate_limited", "precondition_failed", "not_allowed", "internal_server_error"]);
  let category = "UNKNOWN";
  try {
    const body: unknown = JSON.parse((await limitedResponse(response, 4096)).toString());
    const error = body && typeof body === "object" && "error" in body ? body.error : undefined;
    if (error && typeof error === "object") {
      if ("code" in error && typeof error.code === "string" && allowed.has(error.code)) category = error.code.toUpperCase();
      // Same bounded-message classification as @vercel/blob 2.4.0 getBlobError;
      // the message itself is neither returned nor used in an exception.
      const message = "message" in error && typeof error.message === "string" ? error.message : "";
      if (message.includes("contentType") && message.includes("is not allowed")) category = "CONTENT_TYPE_NOT_ALLOWED";
      else if (message.includes('"pathname"') && message.includes("does not match the token payload")) category = "CLIENT_TOKEN_PATHNAME_MISMATCH";
      else if (message === "Token expired") category = "CLIENT_TOKEN_EXPIRED";
      else if (message.includes("the file length cannot be greater than")) category = "FILE_TOO_LARGE";
    }
  } catch { /* Malformed, oversized or failed response streams remain fully redacted. */ }
  return new OperationsError(`PRIVATE_UPLOAD_${artifact}_HTTP_${response.status}_${category}`);
}

export async function requestGithubToken(env: Env, request: typeof fetch = fetch, audience = AUDIENCE): Promise<string> {
  return new GithubOidcTokenProvider(env, request).token(audience);
}

export async function limitedResponse(response: Response, limit: number): Promise<Buffer> {
  requireCondition(response.body, "BRIDGE_RESPONSE_EMPTY");
  const reader = response.body.getReader(); const parts: Uint8Array[] = []; let size = 0;
  try { for (;;) { const item = await reader.read(); if (item.done) break; size += item.value.length;
    requireCondition(size <= limit, "BRIDGE_RESPONSE_TOO_LARGE"); parts.push(item.value); } }
  finally { await reader.cancel().catch(() => undefined); }
  return Buffer.concat(parts);
}
export function bridgeOrigin(value: string | undefined): string {
  const url = new URL(value ?? "");
  requireCondition(url.protocol === "https:" && /^pubquiz-backup-operations(?:-[a-z0-9-]+)?\.vercel\.app$/.test(url.hostname) &&
    !url.port && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash, "BRIDGE_ORIGIN_REJECTED");
  return url.origin;
}
export function validateGrant(grant: Grant, body: AccessRequest, now = Date.now()) {
  const rule = objectRule(body.name, body.key.startsWith("synthetic/") ? "synthetic" : "acceptance");
  requireCondition(body.kind === rule.kind, "SIGNED_GRANT_REJECTED");
  requireCondition(grant && grant.method === (body.operation === "backup-upload" ? "PUT" : "GET") &&
    Number.isFinite(grant.expiresAt) && grant.expiresAt > now && grant.expiresAt <= now + TTL_MS &&
    Number.isSafeInteger(grant.maximumSize) && grant.maximumSize > 0 && grant.maximumSize <= rule.maximumSize, "SIGNED_GRANT_REJECTED");
  const url = new URL(grant.url);
  requireCondition(url.protocol === "https:" && !url.username && !url.password && !url.port && !url.hash &&
    parseStoreIdFromDelegationToken(url.searchParams.get("vercel-blob-delegation") ?? "") === STORE_ID.slice(6), "SIGNED_STORE_REJECTED");
  const path = `${body.key}/${body.name}`;
  requireCondition(grant.method === "PUT" ? url.origin === "https://vercel.com" && url.pathname === "/api/blob/" && url.searchParams.get("pathname") === path
    : url.hostname === STORE_HOST && url.pathname === `/${path}`, "SIGNED_PATH_REJECTED");
  if (grant.method === "PUT") requireCondition(grant.maximumSize === body.bytes, "SIGNED_SIZE_REJECTED");
  return grant;
}
export class BridgeClient {
  readonly origin: string;
  readonly key: string;
  readonly mode: Mode;
  private readonly oidc: GithubOidcTokenProvider;
  constructor(private env: Env, private role: "backup" | "restore", key: string, private request: typeof fetch = fetch,
    private transportRetryRuntime: UploadRetryRuntime = defaultUploadRetryRuntime, oidc?: GithubOidcTokenProvider) {
    this.origin = bridgeOrigin(env.AP94_BRIDGE_ORIGIN);
    requireCondition(env.AP94_TRANSPORT_MODE === "synthetic" || env.AP94_TRANSPORT_MODE === "acceptance", "BRIDGE_MODE_REQUIRED");
    this.mode = env.AP94_TRANSPORT_MODE;
    this.key = role === "restore" && this.mode === "acceptance" && env.AP94_RESTORE_EXISTING === "true"
      ? storedBackupKey(key) : runKey(this.mode, env.GITHUB_RUN_ID ?? "", env.GITHUB_RUN_ATTEMPT ?? "");
    requireCondition(key === this.key && env.BACKUP_PRIVATE_BLOB_HOST === STORE_HOST, "BRIDGE_KEY_OR_STORE_REJECTED");
    requireCondition(this.mode === "synthetic" || env.AP94_OIDC_TRANSPORT_ACCEPTED === "true", "OIDC_TRANSPORT_NOT_ACCEPTED");
    this.oidc = oidc ?? new GithubOidcTokenProvider(env, request);
  }
  oidcDiagnostics(): OidcDiagnostics { return this.oidc.diagnostics(); }
  async grant(name: string, uploadBytes?: number): Promise<Grant> {
    try {
      requireCondition(uploadBytes === undefined || this.role === "backup", "RESTORE_READ_ONLY");
      const rule = objectRule(name, this.mode);
      const body: AccessRequest = { operation: uploadBytes !== undefined ? "backup-upload" : this.role === "backup" ? "backup-readback" : "restore-read",
        store: STORE_ID, key: this.key, name, kind: rule.kind, ...(uploadBytes !== undefined ? { bytes: uploadBytes } : {}) };
      if (uploadBytes !== undefined) requireCondition(Number.isSafeInteger(uploadBytes) && uploadBytes > 0 && uploadBytes <= rule.maximumSize, "ARTIFACT_SIZE_LIMIT");
      const response = await this.requestGrant(body);
      if (uploadBytes === undefined && !response.ok) console.error(JSON.stringify({
        event: "private-readback-grant-rejected", httpStatus: response.status,
      }));
      requireCondition(response.ok, response.status === 403 ? "BRIDGE_ACCESS_REJECTED" : "BRIDGE_UNAVAILABLE");
      return validateGrant(JSON.parse((await limitedResponse(response, 20000)).toString()), body);
    } catch (error) { if (error instanceof OperationsError) throw error; throw new OperationsError("BRIDGE_REQUEST_FAILED_DETAILS_WITHHELD"); }
  }
  // Grants only sign an exact object action; requesting them again cannot upload or delete an object.
  private async requestGrant(body: AccessRequest): Promise<Response> {
    if (this.role !== "backup" || this.mode !== "acceptance") return this.access(body);
    const runtime = this.transportRetryRuntime;
    for (let attempt = 1; attempt <= MAX_PRIVATE_UPLOAD_ATTEMPTS; attempt++) {
      let response: Response | undefined;
      try {
        response = await this.access(body, true);
      } catch (error) {
        if (!(error instanceof OperationsError) || error.code !== "BRIDGE_GRANT_TRANSIENT_TRANSPORT") throw error;
        if (attempt === MAX_PRIVATE_UPLOAD_ATTEMPTS) {
          console.error(JSON.stringify({ event: "private-grant-failed", operation: body.operation, attempt, httpStatus: null, reason: "transport" }));
          throw error;
        }
      }
      if (response && !isRetryableUploadStatus(response.status)) return response;
      if (response && attempt === MAX_PRIVATE_UPLOAD_ATTEMPTS) {
        console.error(JSON.stringify({ event: "private-grant-failed", operation: body.operation, attempt, httpStatus: response.status, reason: "http" }));
        return response;
      }
      const retryAfter = response ? retryAfterMilliseconds(response, runtime.now()) : null;
      const delayMs = retryAfter ?? 500 * (2 ** (attempt - 1)) + Math.floor(Math.max(0, Math.min(0.999999, runtime.random())) * 250);
      await response?.body?.cancel().catch(() => undefined);
      console.error(JSON.stringify({ event: "private-grant-retry", operation: body.operation, attempt,
        maximumAttempts: MAX_PRIVATE_UPLOAD_ATTEMPTS, httpStatus: response?.status ?? null,
        reason: response ? "http" : "transport", delayMs }));
      await runtime.sleep(delayMs);
    }
    throw new OperationsError("BRIDGE_GRANT_RETRY_EXHAUSTED");
  }
  // Also used by the explicit synthetic acceptance harness for negative requests.
  async access(body: unknown, classifyGrantTransport = false) {
    this.oidc.recordBridgeCall();
    const token = await this.oidc.token(AUDIENCE);
    try {
      return await this.request(`${this.origin}/api/access`, { method: "POST", headers: { "content-type": "application/json",
        authorization: `Bearer ${token}`, "x-vercel-trusted-oidc-idp-token": token }, body: JSON.stringify(body),
        redirect: "error", signal: AbortSignal.timeout(30000) });
    } catch (error) {
      if (classifyGrantTransport && transientGrantTransport(error)) throw new OperationsError("BRIDGE_GRANT_TRANSIENT_TRANSPORT");
      throw new OperationsError("BRIDGE_REQUEST_FAILED_DETAILS_WITHHELD");
    }
  }
  async read(name: string) {
    let stage: "GRANT" | "GET" | "BODY" = "GRANT";
    let httpStatus: number | null = null;
    try {
      for (let attempt = 1; attempt <= MAX_PRIVATE_READBACK_ATTEMPTS; attempt++) {
        stage = "GRANT"; httpStatus = null;
        const grant = await this.grant(name);
        stage = "GET";
        const response = await this.request(grant.url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(120000) });
        httpStatus = response.status;
        if (this.role === "backup" && isRetryablePrivateReadbackStatus(response.status) && attempt < MAX_PRIVATE_READBACK_ATTEMPTS) {
          const delayMs = privateReadbackRetryDelay(response, attempt, this.transportRetryRuntime);
          await response.body?.cancel().catch(() => undefined);
          console.error(JSON.stringify({ event: "private-readback-retry", stage, httpStatus, attempt,
            maximumAttempts: MAX_PRIVATE_READBACK_ATTEMPTS, delayMs }));
          await this.transportRetryRuntime.sleep(delayMs);
          continue;
        }
        requireCondition(response.status === 200, "PRIVATE_READBACK_FAILED");
        stage = "BODY";
        return await limitedResponse(response, grant.maximumSize);
      }
      throw new OperationsError("PRIVATE_READBACK_FAILED");
    } catch (error) {
      // Only a fixed stage and numeric status escape. Never log the URL, body,
      // headers, provider error, JWT or exception/cause.
      console.error(JSON.stringify({ event: "private-readback-failed", stage, httpStatus }));
      if (error instanceof OperationsError) throw error;
      throw new OperationsError("SIGNED_READ_FAILED_DETAILS_WITHHELD");
    }
  }
  async retentionInventory(): Promise<InventoryObject[]> {
    try {
      requireCondition(this.role === "backup" && this.mode === "acceptance", "RETENTION_CONTEXT_REJECTED");
      const inventory: InventoryObject[] = []; const cursors = new Set<string>(); const paths = new Set<string>();
      const budget = retentionInventoryBudget(this.env.BACKUP_RETENTION_VERIFIED);
      let cursor: string | undefined; let pages = 0; let bytes = 0;
      const inspect: (value: unknown, reason: string) => asserts value = (value, reason) => {
        if (!value) console.error(JSON.stringify({event: "backup-inventory-rejected", reason, pages, objects: inventory.length,
          bytes, mode: budget.mode, maximumPages: budget.maximumPages, maximumObjects: budget.maximumObjects,
          maximumBytes: budget.maximumBytes}));
        requireCondition(value, "INVENTORY_RESPONSE_INVALID");
      };
      do {
        pages += 1;
        let reason = inventoryLimitReason({pages, objects: inventory.length, bytes}, budget);
        inspect(reason === null, reason ?? "PAGE_BOUND");
        const response = await this.access({ operation: "backup-inventory", store: STORE_ID, ...(cursor ? { cursor } : {}) });
        requireCondition(response.ok, response.status === 403 ? "BRIDGE_ACCESS_REJECTED" : "BRIDGE_UNAVAILABLE");
        const payload = await limitedResponse(response, 1024 * 1024);
        bytes += payload.length;
        reason = inventoryLimitReason({pages, objects: inventory.length, bytes}, budget);
        inspect(reason === null, reason ?? "BYTE_BOUND");
        const result = JSON.parse(payload.toString()) as Record<string, unknown>;
        inspect(Object.keys(result).sort().join() === "complete,cursor,objects" && typeof result.complete === "boolean" &&
          Array.isArray(result.objects) && result.objects.length <= INVENTORY_PAGE_LIMIT &&
          (result.cursor === null || inventoryCursor(result.cursor)) &&
          result.complete === (result.cursor === null), "PAGE_METADATA");
        inventory.push(...result.objects.map(value => {
          inspect(value !== null && typeof value === "object" && !Array.isArray(value), "OBJECT_SHAPE");
          const object = value as Record<string, unknown>;
          inspect(Object.keys(object).sort().join() === "etag,pathname,size,uploadedAt" &&
            typeof object.pathname === "string" && object.pathname.startsWith("production/acceptance/") && object.pathname.length <= 240 &&
            typeof object.size === "number" && Number.isSafeInteger(object.size) && object.size > 0 &&
            typeof object.uploadedAt === "string" && Number.isFinite(Date.parse(object.uploadedAt)) &&
            typeof object.etag === "string" && /^[\x21-\x7e]{1,200}$/.test(object.etag), "OBJECT_METADATA");
          inspect(!paths.has(object.pathname), "DUPLICATE_OBJECT");
          paths.add(object.pathname);
          return object as InventoryObject;
        }));
        reason = inventoryLimitReason({pages, objects: inventory.length, bytes}, budget);
        inspect(reason === null, reason ?? "OBJECT_BOUND");
        if (result.complete) cursor = undefined;
        else {
          const next = result.cursor as string;
          inspect(!cursors.has(next), "CURSOR_CYCLE");
          cursors.add(next); cursor = next;
        }
      } while (cursor);
      return inventory;
    } catch (error) { if (error instanceof OperationsError) throw error; throw new OperationsError("RETENTION_INVENTORY_FAILED_DETAILS_WITHHELD"); }
  }
  async retentionReadManifest(key: string) {
    try {
      const body: AccessRequest = { operation: "backup-retention-read", store: STORE_ID, key: storedBackupKey(key),
        name: "manifest.json", kind: "manifest" };
      const response = await this.access(body);
      requireCondition(response.ok, response.status === 403 ? "BRIDGE_ACCESS_REJECTED" : "BRIDGE_UNAVAILABLE");
      const grant = validateGrant(JSON.parse((await limitedResponse(response, 20000)).toString()), body);
      const readback = await this.request(grant.url, { redirect: "error", cache: "no-store", signal: AbortSignal.timeout(120000) });
      requireCondition(readback.status === 200, "PRIVATE_READBACK_FAILED");
      return await limitedResponse(readback, grant.maximumSize);
    } catch (error) { if (error instanceof OperationsError) throw error; throw new OperationsError("RETENTION_MANIFEST_READ_FAILED_DETAILS_WITHHELD"); }
  }
  async retentionDelete(key: string, object: Pick<InventoryObject, "pathname" | "etag">) {
    try {
      const prefix = `${storedBackupKey(key)}/`;
      requireCondition(object.pathname.startsWith(prefix), "RETENTION_OBJECT_PATH_REJECTED");
      const name = object.pathname.slice(prefix.length);
      const response = await this.access({ operation: "retention-delete", store: STORE_ID, key, name, etag: object.etag });
      requireCondition(response.ok, response.status === 403 ? "BRIDGE_ACCESS_REJECTED" : "BRIDGE_UNAVAILABLE");
      const result = JSON.parse((await limitedResponse(response, 20000)).toString()) as Record<string, unknown>;
      requireCondition(Object.keys(result).join() === "deleted" && result.deleted === true, "RETENTION_DELETE_RESPONSE_INVALID");
    } catch (error) { if (error instanceof OperationsError) throw error; throw new OperationsError("RETENTION_DELETE_FAILED_DETAILS_WITHHELD"); }
  }
  async upload(name: string, bytes: Buffer, position?: UploadPosition) {
    try {
      const rule = objectRule(name, this.mode);
      const hash = createHash("sha256").update(bytes).digest("hex");
      requireCondition(position === undefined || (Number.isSafeInteger(position.index) && Number.isSafeInteger(position.total) &&
        position.index > 0 && position.total >= position.index), "UPLOAD_POSITION_INVALID");
      const metadata = { objectIndex: position?.index ?? null, totalObjects: position?.total ?? null, logicalType: rule.kind,
        bytes: bytes.length, contentType: rule.contentType, sha256: hash };
      const result = await uploadWithBoundedRetry({
        runtime: this.transportRetryRuntime,
        send: async attempt => {
          console.error(JSON.stringify({ event: "private-upload-attempt", attempt, ...metadata }));
          const grant = await this.grant(name, bytes.length);
          return this.request(grant.url, { method: "PUT", body: new Uint8Array(bytes), headers: { "content-type": rule.contentType },
            redirect: "error", signal: AbortSignal.timeout(120000) });
        },
        reconcile: async () => {
          try {
            const restored = await this.read(name);
            requireCondition(restored.length === bytes.length && createHash("sha256").update(restored).digest("hex") === hash,
              "PRIVATE_UPLOAD_HASH_CONFLICT");
            console.error(JSON.stringify({ event: "private-upload-reconciled", ...metadata }));
            return true;
          } catch (error) {
            if (error instanceof OperationsError && error.code === "PRIVATE_UPLOAD_HASH_CONFLICT") throw error;
            return false;
          }
        },
        onRetry: event => console.error(JSON.stringify({ event: "private-upload-retry", ...metadata, ...event })),
      });
      if (!result.response) return;
      if (!result.response.ok) {
        console.error(JSON.stringify({ event: "private-upload-failed", attempts: result.attempts, ...metadata,
          ...safeUploadResponse(result.response, this.transportRetryRuntime.now()) }));
        throw await privateUploadFailure(result.response, rule.kind);
      }
      const payload = JSON.parse((await limitedResponse(result.response, 20000)).toString()) as { url?: string };
      requireCondition(payload.url === `https://${STORE_HOST}/${this.key}/${name}`, "PRIVATE_UPLOAD_IDENTITY_MISMATCH");
      console.error(JSON.stringify({ event: "private-upload-complete", attempts: result.attempts, ...metadata }));
    } catch (error) { if (error instanceof OperationsError) throw error; throw new OperationsError("SIGNED_UPLOAD_FAILED_DETAILS_WITHHELD"); }
  }
}
