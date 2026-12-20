import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPair, exportJWK, createLocalJWKSet, SignJWT } from "jose";
import { AUDIENCE, ISSUER, REPOSITORY, STORE_ID, STORE_HOST, WORKFLOW, objectRule, runKey, TTL_MS, INVENTORY_TOTAL_LIMIT, INVENTORY_MAX_PAGES, INVENTORY_PAGE_LIMIT, DATABASE_PART_BYTES, databasePartName, type Grant } from "./bridge/lib/contract";
import { verifyGithub, type Identity } from "./bridge/lib/identity";
import { executeAccess, grantAccess, type BlobProvider, type Scope } from "./bridge/lib/service";
import { handleAccess, configuration } from "./bridge/lib/handler";
import { createBlobProvider } from "./bridge/lib/provider";
import { BridgeClient, validateGrant, privateUploadFailure } from "./bridge-client";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { del as blobDel, list as blobList, presignUrl } from "@vercel/blob";
import { expectProbeDenial, tamperedProbeUrl } from "./transport-probe-diagnostics";
import { expectIdentityDenial, identityMutations, mutateIdentity, runIdentityProbe } from "./identity-probe";
import { GithubOidcTokenProvider, GITHUB_OIDC_REFRESH_MARGIN_MS, MAX_GITHUB_OIDC_ATTEMPTS, type OidcRuntime } from "./oidc-token";
import { MAX_PRIVATE_READBACK_ATTEMPTS } from "./readback-retry";
import { PrivateArtifacts } from "./private-artifacts";
import { backupFailureEvidence, backupPhase } from "./backup-diagnostics";

test("readback diagnosis preserves HTTP stage/status without exposing signed URLs or provider details", async t => {
  const secret = "READBACK_SECRET_CANARY";
  const log = t.mock.method(console, "error", () => undefined);
  const key = "synthetic/acceptance/run-123456-1";
  const settings = { AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app", AP94_TRANSPORT_MODE: "synthetic",
    GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", BACKUP_PRIVATE_BLOB_HOST: STORE_HOST };
  for (const status of [403, 404, 429, 500, 503]) {
    let requests = 0;
    const client = new BridgeClient(settings, "backup", key, async () => {
      requests++; return new Response(secret, { status, headers: { "x-provider-error": secret } });
    }, { now: Date.now, random: () => 0, sleep: async () => undefined });
    client.grant = async () => ({ url: `https://${STORE_HOST}/${key}/probe.bin?secret=${secret}`, method: "GET", maximumSize: 100, expiresAt: Date.now() + 60000 });
    await assert.rejects(client.read("probe.bin"), /PRIVATE_READBACK_FAILED/);
    assert.equal(requests, status >= 500 || status === 429 ? MAX_PRIVATE_READBACK_ATTEMPTS : 1);
    assert.deepEqual(JSON.parse(String(log.mock.calls.at(-1)!.arguments[0])), { event: "private-readback-failed", stage: "GET", httpStatus: status });
  }
  const network = new BridgeClient(settings, "backup", key, async () => { throw new Error(secret); });
  network.grant = async () => ({ url: `https://${STORE_HOST}/${key}/probe.bin`, method: "GET", maximumSize: 100, expiresAt: Date.now() + 60000 });
  await assert.rejects(network.read("probe.bin"), /SIGNED_READ_FAILED_DETAILS_WITHHELD/);
  assert.deepEqual(JSON.parse(String(log.mock.calls.at(-1)!.arguments[0])), { event: "private-readback-failed", stage: "GET", httpStatus: null });
  network.grant = async () => { throw new Error(secret); };
  await assert.rejects(network.read("probe.bin"), /SIGNED_READ_FAILED_DETAILS_WITHHELD/);
  assert.deepEqual(JSON.parse(String(log.mock.calls.at(-1)!.arguments[0])), { event: "private-readback-failed", stage: "GRANT", httpStatus: null });
  network.grant = async () => ({ url: `https://${STORE_HOST}/${key}/probe.bin`, method: "GET", maximumSize: 100, expiresAt: Date.now() + 60000 });
  const body = new BridgeClient(settings, "backup", key, async () => new Response(new ReadableStream({ start(controller) { controller.error(new Error(secret)); } })));
  body.grant = network.grant;
  await assert.rejects(body.read("probe.bin"), /SIGNED_READ_FAILED_DETAILS_WITHHELD/);
  assert.deepEqual(JSON.parse(String(log.mock.calls.at(-1)!.arguments[0])), { event: "private-readback-failed", stage: "BODY", httpStatus: 200 });
  for (const status of [403, 503]) {
    let requests = 0;
    const token = `e30.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 300 })).toString("base64url")}.signature`;
    const rejected = new BridgeClient({ ...settings, ACTIONS_ID_TOKEN_REQUEST_URL: "https://example.actions.githubusercontent.com/token",
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: secret }, "backup", key, async input => {
      requests++;
      return new URL(String(input)).hostname === "example.actions.githubusercontent.com"
        ? Response.json({ value: token }) : new Response(secret, { status });
    });
    await assert.rejects(rejected.read("probe.bin"), status === 403 ? /BRIDGE_ACCESS_REJECTED/ : /BRIDGE_UNAVAILABLE/);
    assert.equal(requests, 2, "one token acquisition and one rejected grant, no retry");
    assert.deepEqual(JSON.parse(String(log.mock.calls.at(-2)!.arguments[0])), { event: "private-readback-grant-rejected", httpStatus: status });
    assert.deepEqual(JSON.parse(String(log.mock.calls.at(-1)!.arguments[0])), { event: "private-readback-failed", stage: "GRANT", httpStatus: null });
  }
  assert.doesNotMatch(JSON.stringify(log.mock.calls.map(call => call.arguments)), new RegExp(secret));
});

test("backup GET retries transient status with fresh grants, capped delay and redacted diagnostics", async t => {
  const log = t.mock.method(console, "error", () => undefined);
  const key = "synthetic/acceptance/run-123456-1", secret = "READBACK_SECRET_CANARY";
  const settings = { AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app", AP94_TRANSPORT_MODE: "synthetic",
    GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", BACKUP_PRIVATE_BLOB_HOST: STORE_HOST };
  for (const transient of [429, 500, 503, 599]) {
    let grants = 0, gets = 0, cancelled = 0; const waits: number[] = [];
    const client = new BridgeClient(settings, "backup", key, async (url, init) => {
      assert.equal(init?.redirect, "error"); assert.equal(init?.cache, "no-store");
      assert.equal(new URL(String(url)).searchParams.get("grant"), String(gets + 1));
      gets++;
      return gets === 1 ? new Response(new ReadableStream({ cancel() { cancelled++; } }),
        { status: transient, headers: { "retry-after": "9999", authorization: secret } }) : new Response("original");
    }, { now: Date.now, random: () => 0, sleep: async ms => { waits.push(ms); } });
    client.grant = async () => ({ url: `https://${STORE_HOST}/${key}/probe.bin?grant=${++grants}&secret=${secret}`,
      method: "GET", maximumSize: 100, expiresAt: Date.now() + 60000 });
    assert.equal((await client.read("probe.bin")).toString(), "original");
    assert.equal(grants, 2); assert.equal(gets, 2); assert.equal(cancelled, 1); assert.deepEqual(waits, [60000]);
  }
  let grants = 0; const waits: number[] = [];
  const exhausted = new BridgeClient(settings, "backup", key, async () => new Response(secret, {status: 500}),
    { now: Date.now, random: () => 0, sleep: async ms => { waits.push(ms); } });
  exhausted.grant = async () => { grants++; return {url: `https://${STORE_HOST}/${key}/probe.bin`, method: "GET", maximumSize: 100, expiresAt: Date.now() + 60000}; };
  await assert.rejects(backupPhase("PRIVATE_READBACK", () => exhausted.read("probe.bin")), error => {
    assert.equal(backupFailureEvidence(error).code, "PRIVATE_READBACK_FAILED"); return true;
  });
  assert.equal(grants, 4); assert.deepEqual(waits, [500, 1000, 2000]);
  assert.doesNotMatch(JSON.stringify(log.mock.calls.map(c => c.arguments)), new RegExp(secret));
});

test("backup retries cannot bypass grants, body limits, integrity, redirects or restore policy", async t => {
  t.mock.method(console, "error", () => undefined);
  const key = "synthetic/acceptance/run-123456-1";
  const settings = { AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app", AP94_TRANSPORT_MODE: "synthetic",
    GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", BACKUP_PRIVATE_BLOB_HOST: STORE_HOST };
  const grant = {url: `https://${STORE_HOST}/${key}/probe.bin`, method: "GET" as const, maximumSize: 8, expiresAt: Date.now() + 60000};
  const runtime = {now: Date.now, random: () => 0, sleep: async () => undefined};
  for (const status of [201, 206, 301, 302, 307, 400, 401, 403, 404, 409, 412]) {
    let calls = 0;
    const client = new BridgeClient(settings, "backup", key, async () => { calls++; return new Response(null, {status}); }, runtime);
    client.grant = async () => grant;
    await assert.rejects(client.read("probe.bin"), /PRIVATE_READBACK_FAILED/); assert.equal(calls, 1);
  }
  let grantCalls = 0, gets = 0;
  const denied = new BridgeClient(settings, "backup", key, async () => { gets++; return new Response(null, {status: 500}); }, runtime);
  denied.grant = async () => { if (++grantCalls === 2) throw new Error("secret grant failure"); return grant; };
  await assert.rejects(denied.read("probe.bin"), /SIGNED_READ_FAILED_DETAILS_WITHHELD/);
  assert.equal(grantCalls, 2); assert.equal(gets, 1);
  for (const request of [async () => { throw new Error("secret network failure"); },
    async () => new Response(new ReadableStream({start(c) {c.error(new Error("secret body failure"));}})),
    async () => new Response("too many bytes")]) {
    let calls = 0;
    const client = new BridgeClient(settings, "backup", key, async () => { calls++; return request(); }, runtime);
    client.grant = async () => grant;
    await assert.rejects(client.read("probe.bin")); assert.equal(calls, 1);
  }
  let restoreGets = 0;
  const restore = new BridgeClient(settings, "restore", key, async () => { restoreGets++; return new Response(null, {status: 500}); }, runtime);
  restore.grant = async () => grant;
  await assert.rejects(restore.read("probe.bin"), /PRIVATE_READBACK_FAILED/); assert.equal(restoreGets, 1);
  for (const bytes of ["original", "corrupt!"]) {
    let calls = 0;
    const client = new BridgeClient(settings, "backup", key, async () => ++calls === 1 ? new Response(null, {status: 500}) : new Response(bytes), runtime);
    client.grant = async () => grant;
    const store = Object.create(PrivateArtifacts.prototype) as PrivateArtifacts;
    Object.assign(store, {client}); client.upload = async () => undefined;
    const result = store.upload("probe.bin", Buffer.from("original"));
    if (bytes === "original") assert.equal((await result).bytes, 8);
    else await assert.rejects(result, error => { assert.equal(backupFailureEvidence(error).phase, "ARTIFACT_INTEGRITY"); return true; });
    assert.equal(calls, 2, "integrity failure must never trigger another read or upload");
  }
});

test("upload denial preserves only artifact class, HTTP status and bounded provider category", async () => {
  const secret = "SECRET_CANARY_JWT_SIGNED_URL";
  const cases: [Response, string][] = [
    [Response.json({ error: { code: "forbidden", message: secret } }, { status: 403 }), "FORBIDDEN"],
    [Response.json({ error: { code: "bad_request", message: `contentType ${secret} is not allowed` } }, { status: 400 }), "CONTENT_TYPE_NOT_ALLOWED"],
    [Response.json({ error: { code: "rate_limited", message: secret } }, { status: 429 }), "RATE_LIMITED"],
    [Response.json({ error: { code: secret, message: secret } }, { status: 400 }), "UNKNOWN"],
    [new Response(secret, { status: 502 }), "UNKNOWN"],
    [new Response(secret.repeat(500), { status: 503 }), "UNKNOWN"],
    [new Response(new ReadableStream({ start(c) { c.error(new Error(secret)); } }), { status: 502 }), "UNKNOWN"],
  ];
  for (const [response, category] of cases) {
    const result = await privateUploadFailure(response, "auth-overlay");
    assert.equal(result.message, `PRIVATE_UPLOAD_AUTH_OVERLAY_HTTP_${response.status}_${category}`);
    assert.doesNotMatch(JSON.stringify(result), /SECRET_CANARY/);
    assert.equal(result.cause, undefined);
  }
  for (const kind of ["database", "manifest", "media", "probe"] as const) {
    assert.equal((await privateUploadFailure(new Response(null, { status: 403 }), kind)).code,
      `PRIVATE_UPLOAD_${kind.toUpperCase()}_HTTP_403_UNKNOWN`);
  }
});

test("identity probe separates signed wrong audience, tampering and both authentication layers", async () => {
  const token = (aud: string) => `e30.${Buffer.from(JSON.stringify({ aud, repository: REPOSITORY,
    exp: Math.floor(Date.now() / 1000) + 300 })).toString("base64url")}.signature`;
  const valid = token(AUDIENCE); const badAudience = token(`${AUDIENCE}:untrusted`);
  const sent: { edge: string | null; bearer: string | null }[] = [];
  const audiences: (string | null)[] = [];
  const request: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.hostname === "example.actions.githubusercontent.com") {
      audiences.push(url.searchParams.get("audience"));
      return Response.json({ value: token(url.searchParams.get("audience")!) });
    }
    assert.equal(url.origin, "https://pubquiz-backup-operations.vercel.app");
    assert.equal(init?.redirect, "manual");
    const headers = new Headers(init?.headers);
    const edge = headers.get("x-vercel-trusted-oidc-idp-token");
    const bearer = headers.get("authorization"); sent.push({ edge, bearer });
    return edge !== valid ? new Response("Provider denial", { status: 401 })
      : Response.json({ error: "IDENTITY_REJECTED" }, { status: 403 });
  };
  const result = await runIdentityProbe({ AP94_TRANSPORT_MODE: "synthetic",
    AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app",
    ACTIONS_ID_TOKEN_REQUEST_URL: "https://example.actions.githubusercontent.com/token",
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: "request-canary" }, {}, request);
  assert.deepEqual(audiences, [AUDIENCE, `${AUDIENCE}:untrusted`]);
  assert.equal(sent.length, 4 + identityMutations.length);
  assert.deepEqual(sent[1], { edge: badAudience, bearer: `Bearer ${valid}` });
  assert.deepEqual(sent[2], { edge: valid, bearer: `Bearer ${badAudience}` });
  for (const item of sent.slice(4)) {
    assert.equal(item.edge, valid); assert.notEqual(item.bearer, `Bearer ${valid}`);
    assert.ok(item.bearer?.endsWith(".signature")); // invalid original signature retained
  }
  assert.equal(result.semanticForeignClaims, "local-signed-regression-only");
  assert.doesNotMatch(JSON.stringify(result), /signature|request-canary|e30\./);
  assert.throws(() => mutateIdentity(valid, { aud: AUDIENCE }), /IDENTITY_PROBE_TOKEN_INVALID/);
});

test("identity denial checks reject outages, redirects, wrong layer and leaked diagnostics", async () => {
  for (const status of [200, 302, 307, 404, 429, 500, 503]) {
    for (const layer of ["edge", "bridge"] as const) {
      await assert.rejects(expectIdentityDenial(new Response("secret-canary", { status }), 1, layer),
        new RegExp(`^Error: IDENTITY_PROBE_1_${layer.toUpperCase()}_HTTP_${status}_FAILED$`));
    }
  }
  await assert.rejects(expectIdentityDenial(Response.json({ error: "IDENTITY_REJECTED" }, { status: 403 }), 1, "edge"));
  await assert.rejects(expectIdentityDenial(new Response("login", { status: 401 }), 1, "bridge"));
  await assert.rejects(expectIdentityDenial(Response.json({ error: "IDENTITY_REJECTED", token: "secret-canary" }, { status: 403 }), 1, "bridge"));
  await expectIdentityDenial(Response.json({ error: "IDENTITY_REJECTED" }, { status: 403 }), 1, "bridge");
});

test("compiled bridge entrypoint loads in plain Node ESM without a TypeScript loader", () => {
  const bridge = fileURLToPath(new URL("./bridge/", import.meta.url));
  const output = mkdtempSync(join(bridge, ".runtime-smoke-"));
  try {
    execFileSync(process.execPath, [createRequire(import.meta.url).resolve("typescript/bin/tsc"),
      "-p", join(bridge, "tsconfig.json"), "--noEmit", "false", "--outDir", output], { stdio: "pipe" });
    const entry = pathToFileURL(join(output, "api/access.js")).href;
    const result = execFileSync(process.execPath, ["--input-type=module", "--eval", `
      import handler from ${JSON.stringify(entry)};
      const response = await handler.fetch(new Request('https://bridge.invalid/api/access', {
        method: 'POST', headers: {'content-type': 'application/json'}, body: '{}'
      }));
      console.log(JSON.stringify({status: response.status, body: await response.json()}));
    `], { encoding: "utf8", stdio: "pipe", env: { NODE_ENV: "test", PATH: process.env.PATH, SystemRoot: process.env.SystemRoot } });
    assert.deepEqual(JSON.parse(result), { status: 503, body: { error: "CONFIG_REJECTED" } });
  } finally {
    // Delete only the generated direct child of this isolated bridge directory.
    assert.equal(dirname(output), dirname(join(bridge, "placeholder")));
    rmSync(output, { recursive: true, force: true });
  }
});

test("live probe cannot count an edge or identity rejection as operation authorization proof", async () => {
  await expectProbeDenial(Response.json({ error: "REQUEST_REJECTED" }, { status: 403 }), 1);
  await expectProbeDenial(Response.json({ error: "OBJECT_TOO_LARGE" }, { status: 403 }), 8, "OBJECT_TOO_LARGE");
  await expectProbeDenial(Response.json({ error: "OBJECT_EXISTS" }, { status: 403 }), 10, "OBJECT_EXISTS");
  for (const [status, code] of [[401, "REQUEST_REJECTED"], [403, "IDENTITY_REJECTED"],
    [503, "CONFIG_REJECTED"], [503, "PROVIDER_REJECTED"], [403, "OBJECT_MISSING"], [200, "REQUEST_REJECTED"]] as const) {
    await assert.rejects(expectProbeDenial(Response.json({ error: code }, { status }), 1),
      new RegExp(`^Error: SYNTHETIC_CASE_1_HTTP_${status}_BODY_${code}$`));
  }
});

test("live probe diagnostics redact arbitrary provider bodies, headers, URLs and stream errors", async () => {
  const secret = "synthetic-secret-canary";
  const responses = [new Response(secret, { status: 401, headers: { location: `https://example.com/?token=${secret}` } }),
    Response.json({ error: secret }, { status: 403 }),
    Response.json({ error: "REQUEST_REJECTED", token: secret }, { status: 403 }),
    new Response(secret.repeat(200), { status: 503 }),
    new Response(new ReadableStream({ start(controller) { controller.error(new Error(secret)); } }), { status: 502 })];
  for (const response of responses) {
    await assert.rejects(expectProbeDenial(response, 2),
      new RegExp(`^Error: SYNTHETIC_CASE_2_HTTP_${response.status}_BODY_UNRECOGNIZED$`));
  }
  await assert.rejects(expectProbeDenial(new Response(), Number.NaN), /SYNTHETIC_CASE_INVALID/);
});

test("OIDC provider caches by audience, refreshes before expiry and single-flights concurrent acquisition", async () => {
  let clock = 1_800_000_000_000; let requests = 0;
  const waits: number[] = [];
  const runtime: OidcRuntime = { now: () => clock, random: () => 0, sleep: async ms => { waits.push(ms); } };
  const requestedAudiences: string[] = [];
  let release: (() => void) | undefined;
  const request: typeof fetch = async input => {
    requests += 1;
    const audience = new URL(String(input)).searchParams.get("audience")!; requestedAudiences.push(audience);
    if (requests === 1) await new Promise<void>(resolve => { release = resolve; });
    const token = `e30.${Buffer.from(JSON.stringify({ exp: Math.floor(clock / 1000) + 300, sequence: requests })).toString("base64url")}.signature`;
    return Response.json({ value: token });
  };
  const provider = new GithubOidcTokenProvider({ ACTIONS_ID_TOKEN_REQUEST_URL: "https://example.actions.githubusercontent.com/token",
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: "secret-request-token" }, request, runtime);
  const first = provider.token(AUDIENCE); const concurrent = provider.token(AUDIENCE);
  release?.();
  assert.equal(await first, await concurrent); assert.equal(requests, 1);
  assert.equal(await provider.token(AUDIENCE), await first); assert.equal(requests, 1);
  await provider.token(`${AUDIENCE}:other`); assert.equal(requests, 2);
  clock += 300_000 - GITHUB_OIDC_REFRESH_MARGIN_MS;
  await provider.token(AUDIENCE); assert.equal(requests, 3);
  clock += 301_000;
  await provider.token(AUDIENCE); assert.equal(requests, 4);
  assert.deepEqual(requestedAudiences, [AUDIENCE, `${AUDIENCE}:other`, AUDIENCE, AUDIENCE]);
  assert.deepEqual(provider.diagnostics(), { bridgeCalls: 0, tokenRequests: 4, cacheHits: 1, singleFlightJoins: 1, refreshes: 2, retries: 0,
    finalErrorClass: null });
  assert.deepEqual(waits, []);
});

test("OIDC acquisition retries only network, 429 and 5xx failures with bounded delay", async () => {
  const clock = 1_800_000_000_000; const waits: number[] = []; let calls = 0;
  const runtime: OidcRuntime = { now: () => clock, random: () => 0, sleep: async ms => { waits.push(ms); } };
  const token = `e30.${Buffer.from(JSON.stringify({ exp: Math.floor(clock / 1000) + 300 })).toString("base64url")}.signature`;
  const request: typeof fetch = async () => {
    calls += 1;
    if (calls === 1) throw new Error("secret network detail");
    if (calls === 2) return new Response(null, { status: 429, headers: { "retry-after": "9999" } });
    if (calls === 3) return new Response(null, { status: 503 });
    return Response.json({ value: token });
  };
  const provider = new GithubOidcTokenProvider({ ACTIONS_ID_TOKEN_REQUEST_URL: "https://example.actions.githubusercontent.com/token",
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: "secret-request-token" }, request, runtime);
  assert.equal(await provider.token(AUDIENCE), token);
  assert.equal(calls, MAX_GITHUB_OIDC_ATTEMPTS);
  assert.deepEqual(waits, [500, 30_000, 2_000]);
  assert.deepEqual(provider.diagnostics(), { bridgeCalls: 0, tokenRequests: 4, cacheHits: 0, singleFlightJoins: 0, refreshes: 0, retries: 3,
    finalErrorClass: null });

  for (const status of [500, 503]) {
    let attempts = 0;
    const retrying = new GithubOidcTokenProvider({ ACTIONS_ID_TOKEN_REQUEST_URL: "https://example.actions.githubusercontent.com/token",
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: "secret-request-token" }, async () => {
      attempts += 1; return attempts === 1 ? new Response(null, { status }) : Response.json({ value: token });
    }, runtime);
    assert.equal(await retrying.token(AUDIENCE), token); assert.equal(attempts, 2); assert.equal(retrying.diagnostics().retries, 1);
  }
});

test("OIDC acquisition never retries hard rejection or invalid token claims and exposes only safe diagnostics", async () => {
  const clock = 1_800_000_000_000;
  const runtime: OidcRuntime = { now: () => clock, random: () => 0, sleep: async () => assert.fail("must not retry") };
  const env = { ACTIONS_ID_TOKEN_REQUEST_URL: "https://example.actions.githubusercontent.com/token",
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: "SECRET_REQUEST_TOKEN" };
  for (const status of [400, 401, 403]) {
    let calls = 0; const provider = new GithubOidcTokenProvider(env, async () => { calls += 1; return new Response(null, { status }); }, runtime);
    await assert.rejects(provider.token(AUDIENCE), new RegExp(`GITHUB_OIDC_HTTP_${status}`));
    assert.equal(calls, 1); assert.equal(provider.diagnostics().retries, 0);
  }
  for (const value of ["not-a-jwt", `e30.${Buffer.from("{}").toString("base64url")}.signature`]) {
    let calls = 0; const provider = new GithubOidcTokenProvider(env, async () => { calls += 1; return Response.json({ value }); }, runtime);
    await assert.rejects(provider.token(AUDIENCE), /GITHUB_OIDC_TOKEN_(INVALID|EXP_INVALID)/);
    assert.equal(calls, 1); assert.equal(provider.diagnostics().retries, 0);
    assert.doesNotMatch(JSON.stringify(provider.diagnostics()), /SECRET_REQUEST_TOKEN|not-a-jwt|signature/);
  }
  const source = readFileSync(new URL("./oidc-token.ts", import.meta.url), "utf8");
  assert.doesNotMatch(source, /node:fs|writeFile|appendFile|console\./);
});

test("OIDC retry exhaustion is bounded and Bridge authorization denials are never retried", async () => {
  const clock = 1_800_000_000_000; let calls = 0;
  const runtime: OidcRuntime = { now: () => clock, random: () => 0, sleep: async () => undefined };
  const env = { ACTIONS_ID_TOKEN_REQUEST_URL: "https://example.actions.githubusercontent.com/token",
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: "secret-request-token" };
  const exhausted = new GithubOidcTokenProvider(env, async () => { calls += 1; return new Response(null, { status: 503 }); }, runtime);
  await assert.rejects(exhausted.token(AUDIENCE), /GITHUB_OIDC_HTTP_503/);
  assert.equal(calls, MAX_GITHUB_OIDC_ATTEMPTS);
  assert.deepEqual(exhausted.diagnostics(), { bridgeCalls: 0, tokenRequests: 4, cacheHits: 0, singleFlightJoins: 0, refreshes: 0, retries: 3,
    finalErrorClass: "GITHUB_OIDC_HTTP_503" });

  const jwt = `e30.${Buffer.from(JSON.stringify({ exp: Math.floor(clock / 1000) + 300 })).toString("base64url")}.signature`;
  let oidcCalls = 0; let bridgeCalls = 0;
  const request: typeof fetch = async input => {
    const url = new URL(String(input));
    if (url.hostname.endsWith(".actions.githubusercontent.com")) { oidcCalls += 1; return Response.json({ value: jwt }); }
    bridgeCalls += 1; return Response.json({ error: "IDENTITY_REJECTED" }, { status: 403 });
  };
  const provider = new GithubOidcTokenProvider(env, request, runtime);
  const clientEnv = { ...env, AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app", AP94_TRANSPORT_MODE: "synthetic",
    GITHUB_RUN_ID: "123456", GITHUB_RUN_ATTEMPT: "1", BACKUP_PRIVATE_BLOB_HOST: STORE_HOST };
  const client = new BridgeClient(clientEnv, "backup", "synthetic/acceptance/run-123456-1", request, undefined, provider);
  await assert.rejects(client.grant("probe.bin"), /BRIDGE_ACCESS_REJECTED/);
  assert.equal(oidcCalls, 1); assert.equal(bridgeCalls, 1);
  assert.deepEqual(provider.diagnostics(), { bridgeCalls: 1, tokenRequests: 1, cacheHits: 0, singleFlightJoins: 0, refreshes: 0, retries: 0,
    finalErrorClass: null });
});

test("signed-path probe always changes the path for every supported filename shape", () => {
  for (const name of ["probe.bin", "probe.json", "diagnostic-1kb.bin", "diagnostic-5mb.bin", "arbitrary.name", "without-extension"]) {
    const original = new URL(`https://${STORE_HOST}/synthetic/acceptance/run-1-1/${name}?synthetic-signature=unchanged`);
    const originalText = original.toString();
    const changed = tamperedProbeUrl(originalText);
    assert.notEqual(changed.pathname, original.pathname);
    assert.equal(changed.pathname, `${original.pathname}-path-tampered`);
    assert.equal(changed.origin, original.origin);
    assert.equal(changed.search, original.search);
    assert.equal(original.toString(), originalText);
  }
});

const now = Date.now(); const seconds = Math.floor(now / 1000);
const pins = { repositoryId: "1253336192", ownerId: "288915542" };
const identity: Identity = { environment: "operations-backup", eventName: "workflow_dispatch", run: "123456", attempt: "1", expiresAt: now + TTL_MS };
const key = runKey("synthetic", identity.run, identity.attempt);
const upload = { operation: "backup-upload", store: STORE_ID, key, name: "probe.bin", kind: "probe", bytes: 12 };
const readback = { operation: "backup-readback", store: STORE_ID, key, name: "probe.bin", kind: "probe" };
const env = { VERCEL_ENV: "production", VERCEL_PROJECT_ID: "prj_operations", AP94_OPERATIONS_PROJECT_ID: "prj_operations",
  BLOB_STORE_ID: STORE_ID, AP94_BRIDGE_MODE: "synthetic", AP94_GITHUB_REPOSITORY_ID: pins.repositoryId, AP94_GITHUB_OWNER_ID: pins.ownerId };
const completeProvider = (provider: Pick<BlobProvider, "size" | "sign"> & Partial<BlobProvider>): BlobProvider => ({
  async inventory() { return { objects: [], cursor: null, complete: true }; }, async remove() { return; }, ...provider,
});
const claims = { repository: REPOSITORY, repository_owner: "justphilgud", repository_id: pins.repositoryId, repository_owner_id: pins.ownerId,
  ref: "refs/heads/main", workflow_ref: WORKFLOW, event_name: "workflow_dispatch", environment: "operations-backup",
  sub: `repo:${REPOSITORY}:environment:operations-backup`, run_id: identity.run, run_attempt: identity.attempt, sha: "a".repeat(40),
  iss: ISSUER, aud: AUDIENCE, iat: seconds, nbf: seconds, exp: seconds + 300 };

test("Variant 2 adversarial HTTP boundary: verified JWT is the only authority", async t => {
  const keys = await generateKeyPair("RS256");
  const jwks = createLocalJWKSet({ keys: [{ ...await exportJWK(keys.publicKey), kid: "adversarial" }] });
  const sign = (delta: Record<string, unknown>) => new SignJWT({ ...claims, ...delta }).setProtectedHeader({ alg: "RS256", kid: "adversarial" }).sign(keys.privateKey);
  const restore = { environment: "operations-restore", sub: `repo:${REPOSITORY}:environment:operations-restore` };
  const cases: [string, Record<string, unknown>, object][] = [
    ["01 wrong repository", { repository: "justphilgud/other" }, upload],
    ["02 same repository name different owner", { repository: "attacker/pubquiz-web", repository_owner: "attacker" }, upload],
    ["03 wrong repository_id", { repository_id: "99999" }, upload],
    ["04 wrong owner_id", { repository_owner_id: "99999" }, upload],
    ["05 wrong branch", { ref: "refs/heads/preview" }, upload],
    ["06 wrong workflow repository", { workflow_ref: WORKFLOW.replace("justphilgud", "attacker") }, upload],
    ["07 other workflow even with correct requested audience", { workflow_ref: WORKFLOW.replace("ap94-acceptance.yml", "other.yml") }, upload],
    ["08 wrong audience", { aud: "attacker-audience" }, upload],
    ["09 wrong issuer", { iss: "https://attacker.invalid" }, upload],
    ["10 expired JWT", { exp: seconds - 1 }, upload],
    ["12 missing environment", { environment: undefined }, upload],
    ["13 arbitrary environment", { environment: "production" }, upload],
    ["14 backup tries restore", {}, { ...readback, operation: "restore-read" }],
    ["15 backup delete", {}, { ...readback, operation: "delete" }],
    ["16 backup requests overwrite", {}, { ...upload, allowOverwrite: true }],
    ["17 restore upload", restore, upload],
    ["18 restore delete", restore, { ...readback, operation: "delete" }],
    ["19 restore creates foreign path", restore, { ...upload, key: `${key}-new` }],
    ["20 manipulated subject", { sub: `${claims.sub}:other` }, upload],
    ["21 contradictory environment and subject", { environment: "operations-restore" }, upload],
    ["22 body claims backup role despite restore JWT", restore, { ...upload, role: "backup", environment: "operations-backup" }],
    ["23 traversal", {}, { ...upload, name: "../probe.bin" }],
    ["24 foreign run path", {}, { ...upload, key: key.replace("123456", "999999") }],
    ["25 wrong store", {}, { ...upload, store: "store_foreign" }],
    ["26 oversized upload", {}, { ...upload, bytes: 16385 }],
    ["27 caller cannot choose MIME type", {}, { ...upload, contentType: "text/html" }],
    ["28 caller cannot broaden MIME allowlist", {}, { ...upload, allowedContentTypes: ["*"] }],
  ];
  let providerCalls = 0;
  const provider = completeProvider({ async size() { providerCalls++; return null; }, async sign() { providerCalls++; return "unused"; } });
  const request = (token: string, body: object) => new Request("https://bridge.example/api/access", {
    method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "x-role": "backup" }, body: JSON.stringify(body) });
  for (const [name, delta, body] of cases) await t.test(name, async () => {
    const token = await sign(delta);
    const result = await handleAccess(request(token, body), env, provider, (jwt, p) => verifyGithub(jwt, p, now, jwks));
    assert.equal(result.status, 403); assert.doesNotMatch(await result.text(), /eyJ|attacker|token=/);
  });
  await t.test("11 manipulated signature", async () => {
    const token = await sign({}); const parts = token.split(".");
    parts[2] = (parts[2][0] === "A" ? "B" : "A") + parts[2].slice(1);
    assert.equal((await handleAccess(request(parts.join("."), upload), env, provider, (jwt, p) => verifyGithub(jwt, p, now, jwks))).status, 403);
  });
  assert.equal(providerCalls, 0, "all invalid identities/operations rejected before any provider access");
  await t.test("restore cannot read a missing object as a way to create it", async () => {
    const result = await handleAccess(request(await sign(restore), { ...readback, operation: "restore-read" }), env, provider, (jwt, p) => verifyGithub(jwt, p, now, jwks));
    assert.equal(result.status, 403); assert.equal(await result.text(), '{"error":"OBJECT_MISSING"}');
    assert.equal(providerCalls, 1, "only existence read; no signing or object creation");
  });
  await t.test("29 tokens and signed URLs never escape through bridge logs/errors", async () => {
    const token = await sign({}); const secretUrl = "https://private.invalid/object?signature=SYNTHETIC_SECRET";
    const logged: unknown[][] = [];
    for (const method of ["log", "error", "warn", "info", "debug"] as const) t.mock.method(console, method, (...args: unknown[]) => { logged.push(args); });
    const failing = completeProvider({ async size() { throw new Error(`${token} ${secretUrl}`); }, async sign() { throw new Error(secretUrl); } });
    const result = await handleAccess(request(token, upload), env, failing, (jwt, p) => verifyGithub(jwt, p, now, jwks));
    assert.equal(await result.text(), '{"error":"PROVIDER_REJECTED"}'); assert.deepEqual(logged, []);
    t.mock.restoreAll();
  });
});

test("real JWT signature verification: exact GitHub claims, expiry, issuer, audience, subject and immutable IDs", async () => {
  const keys = await generateKeyPair("RS256");
  const jwks = createLocalJWKSet({ keys: [{ ...await exportJWK(keys.publicKey), kid: "synthetic" }] });
  const sign = (changes: Record<string, unknown> = {}) => new SignJWT({ ...claims, ...changes }).setProtectedHeader({ alg: "RS256", kid: "synthetic" }).sign(keys.privateKey);
  assert.equal((await verifyGithub(await sign(), pins, now, jwks)).run, identity.run);
  for (const changes of [
    { repository: "other/repo" }, { repository_owner: "other" }, { repository_id: "99999" }, { repository_owner_id: "99999" },
    { ref: "refs/heads/other" }, { environment: "production" }, { workflow_ref: WORKFLOW.replace("ap94-acceptance", "evil") },
    { exp: seconds - 1 }, { nbf: seconds + 10 }, { iat: seconds - 301 }, { aud: "other" }, { iss: "https://evil.example" },
    { sub: "repo:other:environment:operations-backup" }, { event_name: "pull_request" }, { run_id: "../1" },
  ]) await assert.rejects(verifyGithub(await sign(changes), pins, now, jwks), /IDENTITY_REJECTED/);
  const immutable = `repo:justphilgud@${pins.ownerId}/pubquiz-web@${pins.repositoryId}:environment:operations-backup`;
  await assert.rejects(verifyGithub(await sign({ sub: immutable }), pins, now, jwks), /IDENTITY_REJECTED/);
  const foreignPins = { repositoryId: "99999", ownerId: "88888" };
  await assert.rejects(verifyGithub(await sign({ repository_id: foreignPins.repositoryId, repository_owner_id: foreignPins.ownerId }), foreignPins, now, jwks));
  assert.throws(() => configuration({ ...env, AP94_GITHUB_REPOSITORY_ID: foreignPins.repositoryId }));
  assert.throws(() => configuration({ ...env, AP94_GITHUB_OWNER_ID: foreignPins.ownerId }));
  const restoreClaims = { environment: "operations-restore", sub: `repo:${REPOSITORY}:environment:operations-restore` };
  assert.equal((await verifyGithub(await sign(restoreClaims), pins, now, jwks)).environment, "operations-restore");
  assert.equal((await verifyGithub(await sign({ event_name: "schedule" }), pins, now, jwks)).eventName, "schedule");
  await assert.rejects(verifyGithub(await sign({ ...restoreClaims, event_name: "schedule" }), pins, now, jwks), /IDENTITY_REJECTED/);
  const alienKeys = await generateKeyPair("RS256");
  const forged = await new SignJWT(claims).setProtectedHeader({ alg: "RS256", kid: "synthetic" }).sign(alienKeys.privateKey);
  await assert.rejects(verifyGithub(forged, pins, now, jwks), /IDENTITY_REJECTED/);
});

test("authorization denies cross-role operations, wildcard/store/path/traversal/size/overwrite/delete before provider", async () => {
  let calls = 0;
  const provider = completeProvider({ async size() { calls++; return null; }, async sign() { calls++; return "unused"; } });
  for (const change of [
    { operation: "restore-read" }, { operation: "delete" }, { operation: "list" }, { store: "store_other" },
    { key: "production/acceptance/run-123456-1" }, { key: `${key}/*` }, { key: key.replace("123456", "999999") },
    { name: "../probe.bin" }, { name: "%2e%2e/probe.bin" }, { name: "x/probe.bin" }, { name: "*" },
    { kind: "database" }, { bytes: 16385 }, { bytes: -1 }, { bytes: 1.2 }, { bytes: 0 }, { allowOverwrite: true },
  ]) await assert.rejects(grantAccess({ ...upload, ...change }, identity, "synthetic", provider, now));
  await assert.rejects(grantAccess(upload, { ...identity, environment: "operations-restore" }, "synthetic", provider, now));
  await assert.rejects(grantAccess({ ...readback, operation: "restore-read" }, identity, "synthetic", provider, now));
  await assert.rejects(grantAccess(readback, { ...identity, environment: "operations-restore" }, "synthetic", provider, now));
  assert.equal(calls, 0);
});

test("retention inventory and exact conditional deletion stay backup-only and cannot touch the current run", async () => {
  const retentionIdentity: Identity = { ...identity, eventName: "schedule" };
  const current = runKey("acceptance", identity.run, identity.attempt);
  const old = "production/acceptance/run-123455-1";
  const inventory = [{ pathname: `${old}/manifest.json`, size: 123, uploadedAt: new Date(now - 1000).toISOString(), etag: "etag-old" }];
  const removals: [string, string][] = [];
  const provider = completeProvider({
    async size() { return 123; }, async sign() { return "unused"; },
    async inventory(prefix, cursor) {
      assert.equal(prefix, "production/acceptance/"); assert.equal(cursor, undefined);
      return { objects: inventory, cursor: null, complete: true };
    },
    async remove(pathname, etag) { removals.push([pathname, etag]); },
  });
  assert.deepEqual(await executeAccess({ operation: "backup-inventory", store: STORE_ID }, retentionIdentity, "acceptance", provider, now),
    { objects: inventory, cursor: null, complete: true });
  assert.deepEqual(await executeAccess({ operation: "retention-delete", store: STORE_ID, key: old, name: "manifest.json", etag: "etag-old" },
    retentionIdentity, "acceptance", provider, now), { deleted: true });
  assert.deepEqual(removals, [[`${old}/manifest.json`, "etag-old"]]);
  await assert.rejects(executeAccess({ operation: "retention-delete", store: STORE_ID, key: current, name: "manifest.json", etag: "etag-current" },
    retentionIdentity, "acceptance", provider, now));
  await assert.rejects(executeAccess({ operation: "retention-delete", store: STORE_ID, key: old, name: "../manifest.json", etag: "etag-old" },
    retentionIdentity, "acceptance", provider, now));
  await assert.rejects(executeAccess({ operation: "backup-inventory", store: STORE_ID },
    { ...retentionIdentity, environment: "operations-restore", eventName: "workflow_dispatch" }, "acceptance", provider, now));
  await assert.rejects(executeAccess({ operation: "backup-inventory", store: STORE_ID, cursor: "x".repeat(1025) },
    retentionIdentity, "acceptance", provider, now));
});

test("retention runner paginates inventory beyond the former 4096-object ceiling", async () => {
  const total = 4_101; const pageSize = 1_000; let bridgeCalls = 0;
  const objects = Array.from({ length: total }, (_, index) => ({
    pathname: `production/acceptance/run-${1000 + Math.floor(index / 3)}-1/object-${index}.bin`,
    size: index + 1, uploadedAt: new Date(now - index).toISOString(), etag: `etag-${index}`,
  }));
  const jwt = `e30.${Buffer.from(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 300 })).toString("base64url")}.signature`;
  const request: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    if (url.hostname.endsWith(".actions.githubusercontent.com")) return Response.json({ value: jwt });
    bridgeCalls += 1;
    const body = JSON.parse(String(init?.body)) as { cursor?: string };
    const offset = body.cursor ? Number(body.cursor.slice(2)) : 0;
    const page = objects.slice(offset, offset + pageSize); const next = offset + page.length;
    return Response.json({ objects: page, cursor: next < objects.length ? `p-${next}` : null, complete: next >= objects.length });
  };
  const clientEnv = { ACTIONS_ID_TOKEN_REQUEST_URL: "https://example.actions.githubusercontent.com/token",
    ACTIONS_ID_TOKEN_REQUEST_TOKEN: "secret-request-token", AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app",
    AP94_TRANSPORT_MODE: "acceptance", AP94_OIDC_TRANSPORT_ACCEPTED: "true", GITHUB_RUN_ID: "123456",
    GITHUB_RUN_ATTEMPT: "1", BACKUP_PRIVATE_BLOB_HOST: STORE_HOST };
  const client = new BridgeClient(clientEnv, "backup", "production/acceptance/run-123456-1", request);
  assert.deepEqual(await client.retentionInventory(), objects);
  assert.equal(bridgeCalls, 5);
});

test("retention capacity remains finite: complete 33000/64000 inventories, reject overflow, loops and invalid pages", async () => {
  assert.equal(INVENTORY_TOTAL_LIMIT, 64_000); assert.equal(INVENTORY_MAX_PAGES, 64); assert.equal(INVENTORY_PAGE_LIMIT, 1000);
  const run = async (total: number, pageSize = 1000, mutation?: (page: Record<string, unknown>) => void, retentionVerified?: string) => {
    let calls = 0;
    const jwt = `e30.${Buffer.from(JSON.stringify({exp: Math.floor(Date.now() / 1000) + 300})).toString("base64url")}.signature`;
    const request: typeof fetch = async (input, init) => {
      const url = new URL(String(input));
      if (url.hostname === "example.actions.githubusercontent.com") return Response.json({value: jwt});
      assert.equal(url.origin, "https://pubquiz-backup-operations.vercel.app");
      const body = JSON.parse(String(init?.body)) as {operation: string; store: string; cursor?: string};
      assert.equal(body.operation, "backup-inventory"); assert.equal(body.store, STORE_ID); calls++;
      const offset = body.cursor ? Number(body.cursor.slice(2)) : 0;
      const count = Math.min(pageSize, total - offset), next = offset + count;
      const page: Record<string, unknown> = {objects: Array.from({length: count}, (_, i) => ({
        pathname: `production/acceptance/run-123-1/object-${offset + i}.bin`, size: 1,
        uploadedAt: "2026-10-16T00:00:00.000Z", etag: `etag-${offset + i}`,
      })), cursor: next < total ? `p-${next}` : null, complete: next >= total};
      mutation?.(page); return Response.json(page);
    };
    const client = new BridgeClient({ACTIONS_ID_TOKEN_REQUEST_URL: "https://example.actions.githubusercontent.com/token",
      ACTIONS_ID_TOKEN_REQUEST_TOKEN: "synthetic-request", AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app",
      AP94_TRANSPORT_MODE: "acceptance", AP94_OIDC_TRANSPORT_ACCEPTED: "true", GITHUB_RUN_ID: "123456",
      GITHUB_RUN_ATTEMPT: "1", BACKUP_PRIVATE_BLOB_HOST: STORE_HOST, BACKUP_RETENTION_VERIFIED: retentionVerified}, "backup", "production/acceptance/run-123456-1", request);
    return {inventory: client.retentionInventory(), calls: () => calls};
  };
  for (const total of [33_000, 64_000]) {
    const attempt = await run(total), result = await attempt.inventory;
    assert.equal(result.length, total); assert.equal(attempt.calls(), total / 1000);
    assert.equal(result.at(-1)?.pathname, `production/acceptance/run-123-1/object-${total - 1}.bin`);
  }
  for (const [total, pageSize] of [[64_001, 1000], [65, 1]]) {
    const attempt = await run(total, pageSize);
    await assert.rejects(attempt.inventory, /INVENTORY_RESPONSE_INVALID/); assert.equal(attempt.calls(), 64);
  }
  const oversized = await run(1001, 1001);
  await assert.rejects(oversized.inventory, /INVENTORY_RESPONSE_INVALID/); assert.equal(oversized.calls(), 1);
  const cycle = await run(3000, 1000, page => {page.cursor = "p-1"; page.complete = false;});
  await assert.rejects(cycle.inventory, /INVENTORY_RESPONSE_INVALID/); assert.equal(cycle.calls(), 2);
  const foreign = await run(1, 1, page => {page.objects = [{pathname: "outside/manifest.json", size: 1, uploadedAt: "2026-10-16", etag: "etag"}];});
  await assert.rejects(foreign.inventory, /INVENTORY_RESPONSE_INVALID/); assert.equal(foreign.calls(), 1);
  // Only an explicitly disabled deletion switch permits the larger read budget.
  for (const total of [64_001, 128_000, 256_000]) {
    const attempt = await run(total, 1000, undefined, "false");
    const result = await attempt.inventory;
    assert.equal(result.length, total); assert.equal(attempt.calls(), Math.ceil(total / 1000));
    assert.equal(new Set(result.map(object => object.pathname)).size, total);
    assert.equal(result.at(-1)?.pathname, `production/acceptance/run-123-1/object-${total - 1}.bin`);
  }
  for (const retentionVerified of ["true", "FALSE", "", undefined]) {
    const attempt = await run(64_001, 1000, undefined, retentionVerified);
    await assert.rejects(attempt.inventory, /INVENTORY_RESPONSE_INVALID/); assert.equal(attempt.calls(), 64);
  }
  for (const [total, pageSize] of [[256_001, 1000], [257, 1]]) {
    const attempt = await run(total, pageSize, undefined, "false");
    await assert.rejects(attempt.inventory, /INVENTORY_RESPONSE_INVALID/); assert.equal(attempt.calls(), 256);
  }
  const duplicate = await run(2000, 1000, page => {
    const objects = page.objects as {pathname: string}[];
    objects[0].pathname = "production/acceptance/run-123-1/repeated.bin";
  }, "false");
  await assert.rejects(duplicate.inventory, /INVENTORY_RESPONSE_INVALID/); assert.equal(duplicate.calls(), 2);
  const dryCycle = await run(3000, 1000, page => {page.cursor = "p-1"; page.complete = false;}, "false");
  await assert.rejects(dryCycle.inventory, /INVENTORY_RESPONSE_INVALID/); assert.equal(dryCycle.calls(), 2);
  const dryOversized = await run(1001, 1001, undefined, "false");
  await assert.rejects(dryOversized.inventory, /INVENTORY_RESPONSE_INVALID/); assert.equal(dryOversized.calls(), 1);
});

test("synthetic object roundtrip, readback, restore read only and expiration (provider model, not live proof)", async () => {
  const objects = new Map<string, Buffer>(); const grants = new Map<string, Scope>(); let clock = now;
  const provider = completeProvider({ async size(p) { return objects.get(p)?.length ?? null; }, async sign(s) { const u = `synthetic:${grants.size}`; grants.set(u, s); return u; } });
  function use(g: Grant, method: string, bytes?: Buffer) {
    const scope = grants.get(g.url)!; assert.ok(clock < scope.expiresAt, "expired"); assert.equal(method, scope.method);
    if (method === "PUT") { assert.ok(!objects.has(scope.pathname), "exists"); assert.ok(bytes && bytes.length <= scope.maximumSize); objects.set(scope.pathname, bytes); }
    return objects.get(scope.pathname);
  }
  await assert.rejects(grantAccess(readback, identity, "synthetic", provider, clock), /OBJECT_MISSING/);
  const put = await grantAccess(upload, identity, "synthetic", provider, clock);
  assert.throws(() => use(put, "PUT", Buffer.alloc(13)));
  use(put, "PUT", Buffer.from("hello world!"));
  assert.throws(() => use(put, "PUT", Buffer.from("hello world!")), /exists/);
  await assert.rejects(grantAccess(upload, identity, "synthetic", provider, clock), /OBJECT_EXISTS/);
  const get = await grantAccess(readback, identity, "synthetic", provider, clock);
  assert.equal(use(get, "GET")?.toString(), "hello world!");
  const restore = await grantAccess({ ...readback, operation: "restore-read" }, { ...identity, environment: "operations-restore" }, "synthetic", provider, clock);
  assert.equal(use(restore, "GET")?.toString(), "hello world!");
  assert.throws(() => use(restore, "DELETE")); assert.throws(() => use(restore, "PUT"));
  clock = get.expiresAt + 1; assert.throws(() => use(get, "GET"), /expired/);
});

test("backup preflight checks the new bridge contract before opening Production", async t => {
  const settings = { AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app", AP94_TRANSPORT_MODE: "acceptance", AP94_OIDC_TRANSPORT_ACCEPTED: "true",
    GITHUB_RUN_ID: identity.run, GITHUB_RUN_ATTEMPT: identity.attempt, BACKUP_PRIVATE_BLOB_HOST: STORE_HOST };
  const calls: string[] = [];
  const mock = t.mock.method(BridgeClient.prototype, "grant", async (name: string, bytes: number) => {
    calls.push(name); assert.equal(bytes, 1);
    if (name === databasePartName(1)) throw new Error("old bridge");
    return {} as Grant;
  });
  const storage = new PrivateArtifacts(settings, runKey("acceptance", identity.run, identity.attempt), "backup");
  await assert.rejects(storage.clientPreflight(), /old bridge/);
  assert.deepEqual(calls, ["database.dump", databasePartName(1)]);
  mock.mock.restore();
});
test("backup grant transport timeouts and transient HTTP responses retry the identical bounded request", async t => {
  const secret = "GRANT_SECRET_CANARY";
  const logs = t.mock.method(console, "error", () => undefined);
  t.mock.method(GithubOidcTokenProvider.prototype, "token", async () => secret);
  const productionKey = runKey("acceptance", identity.run, identity.attempt);
  const settings = { AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app", AP94_TRANSPORT_MODE: "acceptance", AP94_OIDC_TRANSPORT_ACCEPTED: "true",
    GITHUB_RUN_ID: identity.run, GITHUB_RUN_ATTEMPT: identity.attempt, BACKUP_PRIVATE_BLOB_HOST: STORE_HOST };
  const path = `${productionKey}/database-part-01.dump`;
  const token = `${Buffer.from(JSON.stringify({ storeId: STORE_ID })).toString("base64url")}.synthetic`;
  const makeGrant = (upload: boolean) => {
    const url = new URL(upload ? "https://vercel.com/api/blob/" : `https://${STORE_HOST}/${path}`);
    url.searchParams.set("vercel-blob-delegation", token);
    if (upload) url.searchParams.set("pathname", path);
    return { url: url.toString(), method: upload ? "PUT" : "GET", expiresAt: Date.now() + 60_000, maximumSize: upload ? 12 : DATABASE_PART_BYTES };
  };
  for (const upload of [true, false]) {
    const waits: number[] = [];
    let calls = 0, cancelled = 0;
    const client = new BridgeClient(settings, "backup", productionKey, async (input, init) => {
      assert.equal(String(input), `${settings.AP94_BRIDGE_ORIGIN}/api/access`);
      assert.equal(init?.method, "POST");
      assert.equal(init?.redirect, "error");
      const body = JSON.parse(String(init?.body));
      assert.deepEqual(body, { operation: upload ? "backup-upload" : "backup-readback", store: STORE_ID,
        key: productionKey, name: "database-part-01.dump", kind: "database", ...(upload ? { bytes: 12 } : {}) });
      if (++calls === 1) throw new DOMException(secret, "TimeoutError");
      if (calls === 2) return new Response(new ReadableStream({ cancel() { cancelled++; } }), { status: 429, headers: { "retry-after": "120" } });
      if (calls === 3) return new Response(new ReadableStream({ cancel() { cancelled++; } }), { status: 503, headers: { "retry-after": "2" } });
      return Response.json(makeGrant(upload));
    }, { now: Date.now, random: () => 0, sleep: async ms => { waits.push(ms); } });
    const grant = await client.grant("database-part-01.dump", upload ? 12 : undefined);
    assert.equal(grant.method, upload ? "PUT" : "GET");
    assert.equal(calls, 4);
    assert.equal(cancelled, 2);
    assert.deepEqual(waits, [500, 60_000, 2000]);
  }
  for (const failure of [
    () => new Response(secret, { status: 403 }),
    () => new Response(secret, { status: 400 }),
    () => new Response(secret, { status: 401 }),
    () => new Response(secret, { status: 404 }),
    () => new Response(secret, { status: 409 }),
    () => new Response(secret, { status: 302 }),
    () => Response.json({ ...makeGrant(true), maximumSize: 13 }),
    () => { throw new TypeError(secret); }, // Unclassified fetch failure or blocked redirect
  ]) {
    let calls = 0;
    const client = new BridgeClient(settings, "backup", productionKey, async () => { calls++; return failure(); },
      { now: Date.now, random: () => 0, sleep: async () => assert.fail("hard failures may never retry") });
    await assert.rejects(client.grant("database-part-01.dump", 12));
    assert.equal(calls, 1);
  }
  const waits: number[] = [];
  let calls = 0;
  const exhausted = new BridgeClient(settings, "backup", productionKey, async () => {
    calls++; throw new TypeError(secret, { cause: { code: "ECONNRESET" } });
  }, { now: Date.now, random: () => 0, sleep: async ms => { waits.push(ms); } });
  await assert.rejects(exhausted.grant("database-part-01.dump", 12), /BRIDGE_GRANT_TRANSIENT_TRANSPORT/);
  assert.equal(calls, 4);
  assert.deepEqual(waits, [500, 1000, 2000]);
  for (const [mode, role] of [["acceptance", "restore"], ["synthetic", "backup"]] as const) {
    let calls = 0;
    const client = new BridgeClient({ ...settings, AP94_TRANSPORT_MODE: mode }, role, runKey(mode, identity.run, identity.attempt),
      async () => { calls++; throw new DOMException(secret, "TimeoutError"); },
      { now: Date.now, random: () => 0, sleep: async () => assert.fail("other operations may never gain retries") });
    await assert.rejects(client.grant(mode === "acceptance" ? "database-part-01.dump" : "probe.bin"), /BRIDGE_REQUEST_FAILED_DETAILS_WITHHELD/);
    assert.equal(calls, 1);
  }
  await assert.rejects(exhausted.access({ operation: "retention-delete" }), /BRIDGE_REQUEST_FAILED_DETAILS_WITHHELD/);
  assert.equal(calls, 5);
  assert.doesNotMatch(JSON.stringify(logs.mock.calls.map(call => call.arguments)), new RegExp(secret));
});
test("database archive parts are limited to the exact run, type, names and 64 MiB", async () => {
  const productionKey = runKey("acceptance", identity.run, identity.attempt);
  const name = databasePartName(1);
  const body = { operation: "backup-upload", store: STORE_ID, key: productionKey, name, kind: "database", bytes: DATABASE_PART_BYTES };
  const provider = completeProvider({
    async size() { return null; },
    async sign(scope) { assert.equal(scope.maximumSize, DATABASE_PART_BYTES); assert.equal(scope.pathname, `${productionKey}/${name}`); return "synthetic"; },
  });
  assert.equal((await grantAccess(body, identity, "acceptance", provider, now)).maximumSize, DATABASE_PART_BYTES);
  for (const mutation of [{ bytes: DATABASE_PART_BYTES + 1 }, { name: "database-part-00.dump" }, { name: "database-part-33.dump" },
    { name: "../database-part-01.dump" }, { key: `${productionKey}-other` }, { kind: "media" }]) {
    await assert.rejects(grantAccess({ ...body, ...mutation }, identity, "acceptance", provider, now));
  }
  await assert.rejects(grantAccess({ ...body, key }, identity, "synthetic", provider, now));
  await assert.rejects(grantAccess(body, { ...identity, environment: "operations-restore" }, "acceptance", provider, now));
  const readProvider = completeProvider({ ...provider, async size() { return DATABASE_PART_BYTES; } });
  const read = { operation: "restore-read", store: STORE_ID, key: productionKey, name, kind: "database" };
  assert.equal((await grantAccess(read, { ...identity, environment: "operations-restore" }, "acceptance", readProvider, now)).maximumSize, DATABASE_PART_BYTES);
  await assert.rejects(grantAccess(read, { ...identity, environment: "operations-restore" }, "acceptance",
    completeProvider({ ...provider, async size() { return DATABASE_PART_BYTES + 1; } }), now), /OBJECT_TOO_LARGE/);
  assert.throws(() => validateGrant({ url: "unused", method: "PUT", expiresAt: now + 1000, maximumSize: DATABASE_PART_BYTES + 1 },
    { ...body, operation: "backup-upload", kind: "database" }, now), /SIGNED_GRANT_REJECTED/);
  assert.equal(objectRule("database.dump", "acceptance").maximumSize, 128 * 1024 * 1024);
  assert.equal(objectRule(`media-${"a".repeat(64)}.bin`, "acceptance").maximumSize, 128 * 1024 * 1024);
});
test("diagnostic matrix permits only fixed synthetic names and exact size ceilings", () => {
  const expected = new Map([
    ["diagnostic-1k.bin", 1024],
    ["diagnostic-100k.bin", 100 * 1024],
    ["diagnostic-1m.bin", 1024 * 1024],
    ["diagnostic-5m.bin", 5 * 1024 * 1024],
    ["diagnostic-typical.bin", 2 * 1024 * 1024],
  ]);
  for (const [name, maximumSize] of expected) assert.deepEqual(objectRule(name, "synthetic"), {
    kind: "probe", maximumSize, contentType: "application/octet-stream",
  });
  for (const name of ["diagnostic-10m.bin", "../diagnostic-1k.bin", "diagnostic-1k.json", "other.bin"]) {
    assert.throws(() => objectRule(name, "synthetic"));
  }
});

test("provider adapter delegates one exact object/operation and signs enforced immutable bounded PUT", async () => {
  const calls: unknown[] = [];
  const provider = createBlobProvider({
    head: async () => { throw new Error("not used"); },
    del: (async () => undefined) as typeof blobDel,
    list: (async () => ({ blobs: [], hasMore: false })) as typeof blobList,
    issueSignedToken: async options => { calls.push(options); return { delegationToken: "synthetic", clientSigningToken: "synthetic", validUntil: now + TTL_MS }; },
    presignUrl: async (_token, options) => { calls.push(options); return { presignedUrl: "synthetic" }; },
  });
  const scope: Scope = { pathname: `${key}/probe.bin`, method: "PUT", maximumSize: 12, expiresAt: now + TTL_MS, contentType: "application/octet-stream" };
  await provider.sign(scope);
  const [delegation, url] = calls as [Record<string, unknown>, Record<string, unknown>];
  assert.deepEqual(delegation.operations, ["put"]); assert.equal(delegation.pathname, scope.pathname);
  assert.equal(delegation.storeId, STORE_ID); assert.equal(delegation.maximumSizeInBytes, 12);
  assert.equal(url.allowOverwrite, false); assert.equal(url.addRandomSuffix, false); assert.equal(url.access, "private");
  assert.equal(url.validUntil, scope.expiresAt); assert.deepEqual(url.allowedContentTypes, ["application/octet-stream"]);
  assert.deepEqual(delegation.allowedContentTypes, ["application/octet-stream"]);
  calls.length = 0; await provider.sign({ ...scope, method: "GET" });
  assert.deepEqual((calls[0] as Record<string, unknown>).operations, ["get"]);
  assert.equal("clientSigningToken" in (calls[1] as object), false);
});

test("provider inventory is prefix-bounded and deletion is one exact ETag-guarded object", async () => {
  const calls: unknown[] = [];
  const provider = createBlobProvider({
    head: async () => { throw new Error("not used"); },
    issueSignedToken: async () => { throw new Error("not used"); },
    presignUrl: async () => { throw new Error("not used"); },
    list: (async options => {
      assert.ok(options);
      calls.push({ list: options });
      return { blobs: [{ pathname: "production/acceptance/run-1-1/manifest.json", size: 10,
        uploadedAt: new Date(now), etag: "etag-1", url: "private", downloadUrl: "private-download" }],
        hasMore: !("cursor" in options), ...( "cursor" in options ? {} : { cursor: "next-page" }) };
    }) as typeof blobList,
    del: (async (pathname, options) => { calls.push({ del: { pathname, options } }); }) as typeof blobDel,
  });
  const expected = [{ pathname: "production/acceptance/run-1-1/manifest.json", size: 10,
    uploadedAt: new Date(now).toISOString(), etag: "etag-1" }];
  assert.deepEqual(await provider.inventory("production/acceptance/"), { objects: expected, cursor: "next-page", complete: false });
  assert.deepEqual(await provider.inventory("production/acceptance/", "next-page"), { objects: expected, cursor: null, complete: true });
  await provider.remove("production/acceptance/run-1-1/manifest.json", "etag-1");
  const listed = (calls[0] as { list: Record<string, unknown> }).list;
  assert.equal(listed.storeId, STORE_ID); assert.equal(listed.prefix, "production/acceptance/"); assert.equal(listed.limit, 1000);
  const second = (calls[1] as { list: Record<string, unknown> }).list; assert.equal(second.cursor, "next-page");
  const deleted = (calls[2] as { del: { pathname: string; options: Record<string, unknown> } }).del;
  assert.equal(deleted.pathname, "production/acceptance/run-1-1/manifest.json");
  assert.equal(deleted.options.storeId, STORE_ID); assert.equal(deleted.options.ifMatch, "etag-1");
});

test("HTTP boundary fails closed; redacts errors and rejects unsafe environment", async () => {
  for (const change of [{ VERCEL_ENV: "preview" }, { VERCEL_PROJECT_ID: "prj_pubquiz" }, { BLOB_STORE_ID: "other" },
    { DATABASE_URL: "synthetic-secret" }, { BLOB_READ_WRITE_TOKEN: "synthetic-secret" }, { AP94_BRIDGE_MODE: "" }]) assert.throws(() => configuration({ ...env, ...change }));
  const provider = completeProvider({ async size() { throw new Error("https://secret.example?token=DO_NOT_LOG"); }, async sign() { throw new Error("unused"); } });
  const request = (body: string) => new Request("https://bridge.example/api/access", { method: "POST", headers: { "content-type": "application/json", authorization: "Bearer a.b.c" }, body });
  const res = await handleAccess(request(JSON.stringify(upload)), env, provider, async () => identity);
  assert.equal(res.status, 503); assert.equal(await res.text(), '{"error":"PROVIDER_REJECTED"}');
  assert.match(res.headers.get("cache-control")!, /no-store/);
  assert.equal((await handleAccess(request("x".repeat(3000)), env, provider, async () => identity)).status, 403);
  assert.equal((await handleAccess(request("{}"), env, provider, async () => { throw new Error("secret"); })).status, 403);
});

test("runner rejects wrong origin, cross-run keys, unaccepted real mode and expired grants", async () => {
  const e = { AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app", AP94_TRANSPORT_MODE: "synthetic", GITHUB_RUN_ID: identity.run,
    GITHUB_RUN_ATTEMPT: identity.attempt, BACKUP_PRIVATE_BLOB_HOST: STORE_HOST };
  assert.throws(() => new BridgeClient({ ...e, AP94_BRIDGE_ORIGIN: "https://pubquiz-web.vercel.app" }, "backup", key));
  assert.throws(() => new BridgeClient(e, "backup", `${key}-other`));
  assert.throws(() => new BridgeClient({ ...e, AP94_TRANSPORT_MODE: "acceptance" }, "backup", key.replace("synthetic", "production")));
  const restore = new BridgeClient(e, "restore", key);
  await assert.rejects(restore.upload("probe.bin", Buffer.from("x")), /RESTORE_READ_ONLY/);
  assert.throws(() => validateGrant({ url: "secret", method: "PUT", expiresAt: now - 1, maximumSize: 12 }, { ...upload, operation: "backup-upload", kind: "probe" }, now), /SIGNED_GRANT_REJECTED/);
});

test("bridge package and runtime import boundary contain no application or database dependency", () => {
  const packageJson = JSON.parse(readFileSync(new URL("./bridge/package.json", import.meta.url), "utf8"));
  assert.deepEqual(Object.keys(packageJson.dependencies).sort(), ["@vercel/blob", "jose"]);
  const config = JSON.parse(readFileSync(new URL("./bridge/vercel.json", import.meta.url), "utf8"));
  assert.equal(config.framework, null); assert.equal(config.git.deploymentEnabled, false);
  const restore = readFileSync(new URL("./acceptance-restore.ts", import.meta.url), "utf8");
  assert.doesNotMatch(restore, /store\.upload/);
  const workflow = readFileSync(new URL("../../.github/workflows/ap94-acceptance.yml", import.meta.url), "utf8");
  assert.equal((workflow.match(/id-token: write/g) ?? []).length, 2);
  assert.doesNotMatch(workflow, /BACKUP_BLOB_READ_WRITE_TOKEN/);
  assert.match(workflow, /schedule:/); assert.match(workflow, /30 2 \* \* 1/);
  assert.match(workflow, /BACKUP_AUTOMATION_ENABLED/); assert.match(workflow, /BACKUP_RETENTION_VERIFIED/);
  assert.match(workflow, /default: synthetic/); assert.match(workflow, /AP94_OIDC_TRANSPORT_ACCEPTED/);
  assert.match(workflow, /synthetic_bridge_target:[\s\S]*options: \[active-alias, verified-20260923\]/);
  assert.match(workflow, /inputs\.synthetic_bridge_target == 'verified-20260923'[\s\S]*pubquiz-backup-operations-er4myw68b-just-phil-gud\.vercel\.app/);
  const acceptanceStep = workflow.slice(workflow.indexOf("- name: Verified Production backup"),
    workflow.indexOf("- name: Retention policy evaluation after verified backup"));
  assert.match(acceptanceStep, /AP94_BRIDGE_ORIGIN: \$\{\{ vars\.AP94_BRIDGE_ORIGIN \}\}/);
  assert.doesNotMatch(acceptanceStep, /verified-20260923|er4myw68b/);
});

test("runner-to-HTTP-to-SDK fixes exactly one MIME type per artifact, preserving bounds and overwrite denial", async () => {
  const keys = await generateKeyPair("RS256");
  const jwks = createLocalJWKSet({ keys: [{ ...await exportJWK(keys.publicKey), kid: "integration" }] });
  const jwt = await new SignJWT(claims).setProtectedHeader({ alg: "RS256", kid: "integration" }).sign(keys.privateKey);
  const bytes = Buffer.from("hello world!"); const objects = new Map<string, Buffer>();
  const signingProvider = createBlobProvider({ head: async () => { throw new Error("unused"); },
    del: (async () => undefined) as typeof blobDel,
    list: (async () => ({ blobs: [], hasMore: false })) as typeof blobList,
    issueSignedToken: async options => ({
    delegationToken: `${Buffer.from(JSON.stringify({ ...options, storeId: STORE_ID })).toString("base64url")}.synthetic`,
    clientSigningToken: Buffer.alloc(32, 7).toString("base64url"), validUntil: identity.expiresAt }), presignUrl });
  const provider = completeProvider({ async size(path) { return objects.get(path)?.length ?? null; }, sign: signingProvider.sign });
  const e = { AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app", AP94_TRANSPORT_MODE: "synthetic", GITHUB_RUN_ID: identity.run,
    GITHUB_RUN_ATTEMPT: identity.attempt, BACKUP_PRIVATE_BLOB_HOST: STORE_HOST, ACTIONS_ID_TOKEN_REQUEST_TOKEN: "synthetic-request-token",
    ACTIONS_ID_TOKEN_REQUEST_URL: "https://example.actions.githubusercontent.com/idtoken" };
  for (const [mode, name, contentType] of [
    ["synthetic", "probe.bin", "application/octet-stream"],
    ["synthetic", "probe.json", "application/json"],
    ["acceptance", "database.dump", "application/octet-stream"],
    ["acceptance", "database-part-01.dump", "application/octet-stream"],
    ["acceptance", "auth-redacted.json", "application/json"],
    ["acceptance", "manifest.json", "application/json"],
    ["acceptance", `media-${"a".repeat(64)}.bin`, "application/octet-stream"],
  ] as const) {
    const artifactKey = runKey(mode, identity.run, identity.attempt);
    const path = `${artifactKey}/${name}`;
    const fetcher: typeof fetch = async (input, init) => {
      const url = new URL(String(input)); assert.equal(init?.redirect, "error");
      if (url.hostname === "example.actions.githubusercontent.com") {
        assert.equal(url.searchParams.get("audience"), AUDIENCE); return Response.json({ value: jwt });
      }
      if (url.origin === e.AP94_BRIDGE_ORIGIN) return handleAccess(new Request(url, init), { ...env, AP94_BRIDGE_MODE: mode }, provider, (token, p) => verifyGithub(token, p, Date.now(), jwks));
      assert.ok(url.searchParams.has("vercel-blob-signature"));
      if (init?.method === "PUT") {
        assert.equal(url.origin, "https://vercel.com"); assert.equal(url.searchParams.get("pathname"), path);
        assert.equal(new Headers(init.headers).get("content-type"), contentType);
        const delegation = JSON.parse(Buffer.from(url.searchParams.get("vercel-blob-delegation")!.split(".")[0], "base64url").toString());
        assert.deepEqual(delegation.allowedContentTypes, [contentType]);
        assert.deepEqual(delegation.operations, ["put"]); assert.equal(delegation.pathname, path);
        assert.equal(delegation.maximumSizeInBytes, bytes.length);
        assert.equal(url.searchParams.get("vercel-blob-allowed-content-types"), contentType);
        assert.equal(url.searchParams.get("vercel-blob-allow-overwrite"), "false");
        objects.set(path, Buffer.from(init.body as Uint8Array));
        return Response.json({ url: `https://${STORE_HOST}/${path}` });
      }
      assert.equal(url.hostname, STORE_HOST); assert.equal(url.pathname, `/${path}`);
      assert.ok(objects.has(path)); return new Response(new Uint8Array(objects.get(path)!));
    };
    const client = new BridgeClient({ ...e, AP94_TRANSPORT_MODE: mode, AP94_OIDC_TRANSPORT_ACCEPTED: "true" }, "backup", artifactKey, fetcher);
    await client.upload(name, bytes); assert.deepEqual(await client.read(name), bytes);
    await assert.rejects(client.upload(name, bytes), /BRIDGE_ACCESS_REJECTED/);
  }
});

test("existing Production backup grants are read-only and exclusive to reviewed restore environment", async () => {
 const oldKey="production/acceptance/run-37971426600-1";
 const restore={...identity,environment:"operations-restore" as const,eventName:"workflow_dispatch" as const};
 const body={operation:"restore-read",store:STORE_ID,key:oldKey,name:"database.dump",kind:"database"};
 const issued: string[]=[];
 const provider: BlobProvider={async size(){return 123;},async sign(scope){issued.push(scope.method);return "synthetic-url";},async inventory(){throw new Error("unexpected");},async remove(){throw new Error("unexpected");}};
 assert.equal((await grantAccess(body,restore,"acceptance",provider,now)).method,"GET");assert.deepEqual(issued,["GET"]);
 for(const input of [{...body,operation:"backup-upload",bytes:123},{...body,key:"synthetic/acceptance/run-123-1"},{...body,key:"../old"},{...body,operation:"retention-delete"}])await assert.rejects(grantAccess(input,restore,"acceptance",provider,now));
 await assert.rejects(grantAccess(body,identity,"acceptance",provider,now));
 await assert.rejects(grantAccess(body,{...restore,eventName:"schedule"},"acceptance",provider,now));
 await assert.rejects(grantAccess({...body,operation:"backup-readback"},identity,"acceptance",provider,now));
});
