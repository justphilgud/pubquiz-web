import assert from "node:assert/strict";
import test from "node:test";
import { backupMetadataFromEnvironment, validateBackupMetadata, type BackupMetadata } from "./backup-metadata";
import type { AcceptanceManifest } from "./acceptance-backup";
import { RESTORE_TARGET } from "./acceptance-policy";
import type { InventoryObject } from "./bridge/lib/contract";
import { applyRetentionPlan, createRetentionPlan, retentionAfterBackup, retentionClientKey } from "./retention";
import { BridgeClient } from "./bridge-client";
import { inventoryLimitReason, retentionInventoryBudget } from "./retention-inventory";
import { DATABASE_PART_BYTES, STORE_HOST, databasePartName } from "./bridge/lib/contract";
import { sha256 } from "./snapshot";

const now = Date.UTC(2026, 8, 17, 12);

test("inventory budgets preserve deletion limits and bound dry-run pages, objects and aggregate response bytes", () => {
  const execution = retentionInventoryBudget("true"), dry = retentionInventoryBudget("false");
  assert.deepEqual(execution, {mode: "execution", maximumPages: 64, maximumObjects: 64_000, maximumBytes: 64 * 1024 * 1024});
  assert.deepEqual(dry, {mode: "dry-run", maximumPages: 256, maximumObjects: 256_000, maximumBytes: 128 * 1024 * 1024});
  for (const value of [undefined, "", "FALSE", "0"]) assert.deepEqual(retentionInventoryBudget(value), execution);
  for (const budget of [execution, dry]) {
    const boundary = {pages: budget.maximumPages, objects: budget.maximumObjects, bytes: budget.maximumBytes};
    assert.equal(inventoryLimitReason(boundary, budget), null);
    assert.equal(inventoryLimitReason({...boundary, pages: boundary.pages + 1}, budget), "PAGE_BOUND");
    assert.equal(inventoryLimitReason({...boundary, objects: boundary.objects + 1}, budget), "OBJECT_BOUND");
    assert.equal(inventoryLimitReason({...boundary, bytes: boundary.bytes + 1}, budget), "BYTE_BOUND");
  }
});

function backup(run: number, ageDays: number, metadata: BackupMetadata | null) {
  const key = `production/acceptance/run-${run}-1`;
  const snapshotAt = new Date(now - ageDays * 86_400_000).toISOString();
  const manifest: AcceptanceManifest = {
    version: metadata ? 3 : 2,
    mode: metadata ? "production-backup" : "ap94-manual",
    ...(metadata ? { backup: metadata } : {}),
    key, snapshotAt, completedAt: new Date(Date.parse(snapshotAt) + 60_000).toISOString(),
    release: "a".repeat(40), operationsCommit: "b".repeat(40),
    source: { host: "ep-dawn-paper-alws45vx.c-3.eu-central-1.aws.neon.tech", name: "neondb", schema: "pubquiz" },
    target: RESTORE_TARGET,
    authExcluded: ["pubquiz.users.password_hash", "pubquiz.teams.team_passwort"],
    expected: { columns: [], catalog: {}, tables: [], media: [], resultRows: [] },
    artifacts: [
      { name: "database.dump", bytes: 100, sha256: "c".repeat(64) },
      { name: "auth-redacted.json", bytes: 20, sha256: "d".repeat(64) },
    ],
    media: [], sequenceSql: [], timings: { backupMs: 1, mediaMs: 0 },
  };
  const bytes = Buffer.from(JSON.stringify(manifest));
  const objects: InventoryObject[] = [
    { pathname: `${key}/database.dump`, size: 100, uploadedAt: snapshotAt, etag: `db-${run}` },
    { pathname: `${key}/auth-redacted.json`, size: 20, uploadedAt: snapshotAt, etag: `auth-${run}` },
    { pathname: `${key}/manifest.json`, size: bytes.length, uploadedAt: snapshotAt, etag: `manifest-${run}` },
  ];
  return { key, bytes, objects };
}

test("backup execution distinguishes disabled schedule from protected manual types", () => {
  const base = { GITHUB_REPOSITORY: "justphilgud/pubquiz-web", GITHUB_REF: "refs/heads/main",
    BACKUP_AUTOMATION_ENABLED: "false", BACKUP_RETENTION_VERIFIED: "false" };
  assert.throws(() => backupMetadataFromEnvironment({ ...base, GITHUB_EVENT_NAME: "schedule" }), /BACKUP_AUTOMATION_DISABLED/);
  assert.deepEqual(backupMetadataFromEnvironment({ ...base, GITHUB_EVENT_NAME: "schedule", BACKUP_AUTOMATION_ENABLED: "true" }),
    { type: "scheduled", protected: false, trigger: "schedule" });
  assert.deepEqual(backupMetadataFromEnvironment({ ...base, GITHUB_EVENT_NAME: "workflow_dispatch", AP94_MANUAL_ACCEPTANCE: "true",
    AP96_BACKUP_TYPE: "pre-event", AP96_BACKUP_PROTECTED: "false" }),
    { type: "pre-event", protected: true, trigger: "workflow_dispatch" });
  assert.throws(() => validateBackupMetadata({ type: "scheduled", protected: true, trigger: "schedule" }));
});

test("retention keeps latest, daily, weekly, protected and legacy backups while selecting only eligible old points", () => {
  const current = backup(900, 0, { type: "manual", protected: false, trigger: "workflow_dispatch" });
  const daily = backup(899, 5, { type: "scheduled", protected: false, trigger: "schedule" });
  const weekly = backup(898, 20, { type: "scheduled", protected: false, trigger: "schedule" });
  const weeklyDuplicate = backup(897, 21, { type: "scheduled", protected: false, trigger: "schedule" });
  const old = backup(896, 80, { type: "scheduled", protected: false, trigger: "schedule" });
  const protectedBackup = backup(895, 100, { type: "pre-event", protected: true, trigger: "workflow_dispatch" });
  const legacy = backup(894, 200, null);
  const incomplete: InventoryObject = { pathname: "production/acceptance/run-893-1/database.dump", size: 55,
    uploadedAt: new Date(now).toISOString(), etag: "incomplete" };
  const foreign: InventoryObject = { pathname: "production/acceptance/unexpected.bin", size: 10,
    uploadedAt: new Date(now).toISOString(), etag: "foreign" };
  const backups = [current, daily, weekly, weeklyDuplicate, old, protectedBackup, legacy];
  const inventory = [...backups.flatMap(item => item.objects), incomplete, foreign];
  const manifests = new Map<string, Buffer>(backups.map(item => [item.key, item.bytes]));
  const plan = createRetentionPlan(inventory, manifests, current.key, sha256(current.bytes), now);
  const decision = (key: string) => plan.decisions.find(item => item.key === key)!;
  assert.deepEqual([decision(current.key).action, decision(current.key).reason], ["keep", "latest-valid"]);
  assert.equal(decision(daily.key).reason, "daily-window");
  assert.equal(decision(weekly.key).reason, "weekly-point");
  assert.deepEqual([decision(weeklyDuplicate.key).action, decision(weeklyDuplicate.key).reason], ["delete", "weekly-duplicate"]);
  assert.deepEqual([decision(old.key).action, decision(old.key).reason], ["delete", "outside-policy"]);
  assert.equal(decision(protectedBackup.key).reason, "protected");
  assert.equal(decision(legacy.key).reason, "legacy-protected");
  assert.equal(decision("production/acceptance/run-893-1").reason, "incomplete-or-invalid");
  assert.deepEqual(plan.foreignObjects, [foreign]);
  assert.equal(plan.afterBytes, plan.beforeBytes - decision(weeklyDuplicate.key).bytes - decision(old.key).bytes);
});

test("retention accepts a complete split database manifest and protects missing or malformed parts", () => {
  const legacy = backup(904, 5, null);
  const current = backup(905, 0, { type: "pre-deployment", protected: true, trigger: "workflow_dispatch" });
  const manifest: AcceptanceManifest = JSON.parse(current.bytes.toString());
  const parts = [databasePartName(1), databasePartName(2)];
  const chunkArtifacts = [
    { name: parts[0], bytes: DATABASE_PART_BYTES, sha256: "a".repeat(64) },
    { name: parts[1], bytes: 42, sha256: "b".repeat(64) },
  ];
  manifest.artifacts = [...chunkArtifacts, manifest.artifacts[1]];
  manifest.databaseArchive = { bytes: DATABASE_PART_BYTES + 42, sha256: "c".repeat(64), parts };
  const manifestBytes = Buffer.from(JSON.stringify(manifest));
  const objects = [...manifest.artifacts, { name: "manifest.json", bytes: manifestBytes.length }].map(artifact => ({
    pathname: `${current.key}/${artifact.name}`, size: artifact.bytes, uploadedAt: manifest.snapshotAt, etag: artifact.name,
  }));
  const manifests = new Map([[current.key, manifestBytes], [legacy.key, legacy.bytes]]);
  const inventory = [...objects, ...legacy.objects];
  const plan = createRetentionPlan(inventory, manifests, current.key, sha256(manifestBytes), now);
  assert.equal(plan.decisions.find(decision => decision.key === current.key)?.reason, "latest-valid");
  assert.equal(plan.decisions.find(decision => decision.key === legacy.key)?.reason, "legacy-protected");
  assert.throws(() => createRetentionPlan(inventory.slice(1), manifests, current.key, sha256(manifestBytes), now), /RETENTION_CURRENT_BACKUP_NOT_VALID/);
  const malformed = Buffer.from(JSON.stringify({ ...manifest, databaseArchive: { ...manifest.databaseArchive, parts: parts.slice().reverse() } }));
  assert.throws(() => createRetentionPlan(inventory, new Map([[current.key, malformed], [legacy.key, legacy.bytes]]),
    current.key, sha256(malformed), now), /RETENTION_CURRENT_BACKUP_NOT_VALID/);
});
test("retention dry run never deletes and enabled execution rechecks inventory and removes manifest first", async () => {
  const current = backup(910, 0, { type: "scheduled", protected: false, trigger: "schedule" });
  const old = backup(909, 90, { type: "scheduled", protected: false, trigger: "schedule" });
  const inventory = [...current.objects, ...old.objects];
  const manifests = new Map<string, Buffer>([[current.key, current.bytes], [old.key, old.bytes]]);
  const plan = createRetentionPlan(inventory, manifests, current.key, sha256(current.bytes), now);
  const calls: string[] = [];
  assert.equal(await applyRetentionPlan(plan, false, inventory, [], async (_key, object) => { calls.push(object.pathname); }), 0);
  assert.equal(calls.length, 0);
  assert.equal(await applyRetentionPlan(plan, true, inventory, [...inventory], async (_key, object) => { calls.push(object.pathname); }), 3);
  assert.equal(calls[0], `${old.key}/manifest.json`);
  await assert.rejects(applyRetentionPlan(plan, true, inventory, inventory.slice(1), async () => undefined), /RETENTION_INVENTORY_CHANGED/);
});

test("retention rejects a nonlatest current backup and never treats malformed current data as valid", () => {
  const current = backup(920, 2, { type: "manual", protected: false, trigger: "workflow_dispatch" });
  const newer = backup(921, 0, { type: "scheduled", protected: false, trigger: "schedule" });
  const manifests = new Map<string, Buffer>([[current.key, current.bytes], [newer.key, newer.bytes]]);
  assert.throws(() => createRetentionPlan([...current.objects, ...newer.objects], manifests, current.key, sha256(current.bytes), now),
    /RETENTION_CURRENT_BACKUP_NOT_LATEST/);
  assert.throws(() => createRetentionPlan(current.objects, new Map<string, Buffer>([[current.key, Buffer.from("{}")]]), current.key, sha256(current.bytes), now),
    /RETENTION_CURRENT_BACKUP_NOT_VALID/);
});

test("standalone retention may reuse an existing backup only in forced dry-run mode", () => {
  const runtime = { GITHUB_RUN_ID: "999", GITHUB_RUN_ATTEMPT: "1", BACKUP_RETENTION_VERIFIED: "false" };
  const runtimeKey = "production/acceptance/run-999-1";
  const existingKey = "production/acceptance/run-123-1";
  assert.equal(retentionClientKey(runtime, runtimeKey), runtimeKey);
  assert.throws(() => retentionClientKey(runtime, existingKey), /RETENTION_CURRENT_RUN_REQUIRED/);
  assert.equal(retentionClientKey({ ...runtime, AP96_RETENTION_REUSE_EXISTING: "true" }, existingKey), runtimeKey);
  assert.throws(() => retentionClientKey({ ...runtime, AP96_RETENTION_REUSE_EXISTING: "true", BACKUP_RETENTION_VERIFIED: "true" }, existingKey),
    /RETENTION_REUSE_MUST_BE_DRY_RUN/);
});

test("large standalone dry-run retains foreign objects and never calls deletion even when its plan includes old backups", async t => {
  const current = backup(910, 0, {type: "pre-deployment", protected: true, trigger: "workflow_dispatch"});
  const old = backup(909, 90, {type: "scheduled", protected: false, trigger: "schedule"});
  const foreign = Array.from({length: 65_000}, (_, i) => ({pathname: `production/acceptance/unknown-${i}.bin`,
    size: 1, uploadedAt: "2026-01-01T00:00:00Z", etag: `foreign-${i}`}));
  const inventory = [...current.objects, ...old.objects, ...foreign];
  let inventoryCalls = 0;
  t.mock.method(BridgeClient.prototype, "retentionInventory", async () => {inventoryCalls++; return inventory;});
  t.mock.method(BridgeClient.prototype, "retentionReadManifest", async (key: string) => {
    assert.ok(key === current.key || key === old.key);
    return key === current.key ? current.bytes : old.bytes;
  });
  const remove = t.mock.method(BridgeClient.prototype, "retentionDelete", async () => {assert.fail("dry-run must never delete");});
  const result = await retentionAfterBackup({AP94_BRIDGE_ORIGIN: "https://pubquiz-backup-operations.vercel.app",
    AP94_TRANSPORT_MODE: "acceptance", AP94_OIDC_TRANSPORT_ACCEPTED: "true", GITHUB_RUN_ID: "999", GITHUB_RUN_ATTEMPT: "1",
    BACKUP_PRIVATE_BLOB_HOST: STORE_HOST, BACKUP_RETENTION_VERIFIED: "false", AP96_RETENTION_REUSE_EXISTING: "true"}, current.key, sha256(current.bytes));
  assert.equal(result.dryRun, true); assert.equal(result.deletedObjects, 0); assert.equal(inventoryCalls, 1);
  assert.equal(remove.mock.callCount(), 0); assert.equal(result.plan.foreignObjects.length, foreign.length);
  assert.equal(result.plan.decisions.find(item => item.key === current.key)?.action, "keep");
  assert.equal(result.plan.decisions.find(item => item.key === old.key)?.action, "delete");
});
