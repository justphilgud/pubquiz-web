// Shared wire contract. This directory is the entire isolated Vercel project.
export const STORE_ID = "store_BVRjATGCRBW0fBeF";
export const STORE_HOST = "bvrjatgcrbw0fbef.private.blob.vercel-storage.com";
export const AUDIENCE = "urn:pubquiz:ap94:blob-bridge";
export const REPOSITORY = "justphilgud/pubquiz-web";
export const REPOSITORY_ID = "1253336192";
export const OWNER_ID = "288915542";
export const WORKFLOW = `${REPOSITORY}/.github/workflows/ap94-acceptance.yml@refs/heads/main`;
export const ISSUER = "https://token.actions.githubusercontent.com";
export const TTL_MS = 5 * 60 * 1000;
export const DATABASE_PART_BYTES = 64 * 1024 * 1024;
export const MAX_DATABASE_PARTS = 32;
export function databasePartName(index: number) {
  check(Number.isInteger(index) && index >= 1 && index <= MAX_DATABASE_PARTS);
  return `database-part-${String(index).padStart(2, "0")}.dump`;
}
export const INVENTORY_PAGE_LIMIT = 1000;
export const INVENTORY_TOTAL_LIMIT = 64_000;
export const INVENTORY_MAX_PAGES = 64;
export const INVENTORY_CURSOR_LIMIT = 1024;
export type Mode = "synthetic" | "acceptance";
export type GrantOperation = "backup-upload" | "backup-readback" | "restore-read" | "backup-retention-read";
export type Operation = GrantOperation | "backup-inventory" | "retention-delete";
export type ObjectKind = "database" | "auth-overlay" | "manifest" | "media" | "probe";
export type ContentType = "application/json" | "application/octet-stream";
export type AccessRequest = { operation: GrantOperation; store: string; key: string; name: string; kind: ObjectKind; bytes?: number };
export type Grant = { url: string; method: "PUT" | "GET"; expiresAt: number; maximumSize: number };
export type InventoryObject = { pathname: string; size: number; uploadedAt: string; etag: string };
export type InventoryResult = { objects: InventoryObject[]; cursor: string | null; complete: boolean };
export type DeleteResult = { deleted: true };
export class BridgeError extends Error {
  constructor(readonly code: "CONFIG_REJECTED" | "IDENTITY_REJECTED" | "REQUEST_REJECTED" | "OBJECT_EXISTS" | "OBJECT_MISSING" | "OBJECT_TOO_LARGE" | "PROVIDER_REJECTED") { super(code); }
}
export function check(condition: unknown, code: BridgeError["code"] = "REQUEST_REJECTED"): asserts condition {
  if (!condition) throw new BridgeError(code);
}
export function runKey(mode: Mode, run: string, attempt: string) {
  check(/^[1-9][0-9]{0,19}$/.test(run) && /^[1-9][0-9]{0,5}$/.test(attempt));
  return `${mode === "synthetic" ? "synthetic" : "production"}/acceptance/run-${run}-${attempt}`;
}
export function storedBackupKey(key: string) {
  check(/^production\/acceptance\/run-[1-9][0-9]{0,19}-[1-9][0-9]{0,5}$/.test(key));
  return key;
}
export function inventoryCursor(value: unknown): value is string {
  return typeof value === "string" && value.length <= INVENTORY_CURSOR_LIMIT && /^[\x21-\x7e]+$/.test(value);
}
export function objectRule(name: string, mode: Mode): { kind: ObjectKind; maximumSize: number; contentType: ContentType } {
  if (mode === "synthetic") {
    const diagnosticSizes: Readonly<Record<string, number>> = {
      "diagnostic-1k.bin": 1024,
      "diagnostic-100k.bin": 100 * 1024,
      "diagnostic-1m.bin": 1024 * 1024,
      "diagnostic-5m.bin": 5 * 1024 * 1024,
      "diagnostic-typical.bin": 2 * 1024 * 1024,
    };
    if (Object.hasOwn(diagnosticSizes, name)) return { kind: "probe", maximumSize: diagnosticSizes[name], contentType: "application/octet-stream" };
    check(name === "probe.bin" || name === "probe.json");
    return { kind: "probe", maximumSize: 16 * 1024, contentType: name === "probe.json" ? "application/json" : "application/octet-stream" };
  }
  if (name === "database.dump") return { kind: "database", maximumSize: 128 * 1024 * 1024, contentType: "application/octet-stream" };
  const part = /^database-part-([0-9]{2})\.dump$/.exec(name);
  if (part && Number(part[1]) >= 1 && Number(part[1]) <= MAX_DATABASE_PARTS) {
    return { kind: "database", maximumSize: DATABASE_PART_BYTES, contentType: "application/octet-stream" };
  }
  if (name === "auth-redacted.json") return { kind: "auth-overlay", maximumSize: 16 * 1024 * 1024, contentType: "application/json" };
  if (name === "manifest.json") return { kind: "manifest", maximumSize: 16 * 1024 * 1024, contentType: "application/json" };
  check(/^media-[a-f0-9]{64}\.bin$/.test(name));
  return { kind: "media", maximumSize: 128 * 1024 * 1024, contentType: "application/octet-stream" };
}
