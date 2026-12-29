import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { needsApplicationDeployment } from "./deployment-scope";

test("readback diagnosis integration does not deploy the quiz application", () => {
  assert.equal(needsApplicationDeployment([
    "scripts/operations/bridge-client.ts", "scripts/operations/bridge.test.ts",
    "scripts/operations/deployment-scope.test.ts", ".github/workflows/ap94-acceptance.yml",
    "docs/operations/private-readback-20261023.md",
  ]), false);
});
test("operations-only deployment exclusion never suppresses mixed application/schema/package changes", () => {
  const ops = ["scripts/operations/acceptance-cli.ts", "scripts/operations/bridge/api/access.ts", "scripts/operations/bridge/package-lock.json",
    ".github/workflows/ap94-bridge-ci.yml", ".github/workflows/ap94-acceptance.yml", ".github/workflows/deploy-production.yml",
    ".github/workflows/production-read-only-preflight.yml", ".github/workflows/production-preflight-ci.yml"];
  assert.equal(needsApplicationDeployment(ops), false);
  for (const path of ["app/page.tsx", "prisma/schema.prisma", "package-lock.json", "next.config.ts", ".github/workflows/ci.yml", "scripts/deploy.ts"]) assert.equal(needsApplicationDeployment([...ops, path]), true);
});
test("production deployment is explicit, evidence-gated and retains environment review", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/deploy-production.yml", import.meta.url), "utf8");
  assert.match(workflow, /needs: release-evidence/); assert.doesNotMatch(workflow,/workflow_run:/);
  assert.match(workflow, /environment: production/); assert.match(workflow, /release_candidate_sha:/);
});


test("Migge data setup uses the protected deployment after the smoke test and verifies the live revision first", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/deploy-production.yml", import.meta.url), "utf8");
  const smoke = workflow.indexOf("- name: Smoke-test Production");
  const setup = workflow.indexOf("- name: Verify live release and prepare Migges Birthday");
  assert.ok(smoke >= 0 && setup > smoke);
  const publish = workflow.indexOf("- name: Publish Migges Birthday", setup);
  assert.ok(publish > setup);
  const step = workflow.slice(setup, publish);
  assert.match(step, /if: inputs.migges_birthday_series_id != ''/);
  assert.match(step, /release-guard\.cjs deployed[\s\S]*migges-birthday\/cli\.ts --production/);
  assert.match(workflow.slice(publish), /github\.event\.repository\.private == true[\s\S]*actions\/upload-artifact/);
});

test('complete PR97 integration skips the combined migration/deployment job',()=>{
  const paths=['.github/workflows/production-preflight-ci.yml','.github/workflows/production-read-only-preflight.yml',
    'docs/operations/production-read-only-preflight.md','scripts/operations/deployment-scope.test.ts','scripts/operations/deployment-scope.ts',
    'scripts/operations/production-preflight-cli.ts','scripts/operations/production-preflight.integration.test.ts',
    'scripts/operations/production-preflight.test.ts','scripts/operations/production-preflight.ts'];
  assert.equal(needsApplicationDeployment(paths),false);
  const workflow=readFileSync('.github/workflows/deploy-production.yml','utf8');
  assert.match(workflow,/needs: release-evidence/);assert.doesNotMatch(workflow,/workflow_run:/);
  const guardedJob=workflow.split('  deploy-production:')[1];
  assert.match(guardedJob,/npm run db:deploy/);assert.match(guardedJob,/vercel@.* deploy --yes --prod/);
  assert.equal(workflow.split('  deploy-production:').length,2);
});

test('PR95 independent-reference scope cannot deploy the application',()=>{
 const paths=['.github/workflows/production-preflight-ci.yml','.github/workflows/production-read-only-preflight.yml',
 'docs/operations/production-read-only-preflight.md','scripts/operations/production-preflight-cli.ts',
 'scripts/operations/production-preflight-diagnostics.ts','scripts/operations/production-preflight-schema-build.ts',
 'scripts/operations/production-preflight-schema.integration.test.ts','scripts/operations/production-preflight-schema.ts',
 'scripts/operations/production-preflight.test.ts','scripts/operations/production-preflight.ts',
 'scripts/operations/schema-reference/prehistory.sql','scripts/operations/schema-reference/provenance.json'];
 assert.equal(needsApplicationDeployment(paths),false);
 assert.equal(needsApplicationDeployment([...paths,'prisma/migrations/new/migration.sql']),true);
});

test("restore-only integration cannot deploy Production application or migrate",()=>{
 const paths=['.github/workflows/ap94-acceptance.yml','.github/workflows/ap94-bridge-ci.yml',
 'docs/operations/restore-only.md','scripts/operations/acceptance-cli.ts','scripts/operations/acceptance-restore.ts',
 'scripts/operations/acceptance.test.ts','scripts/operations/bridge-client.ts','scripts/operations/bridge.test.ts',
 'scripts/operations/bridge/lib/service.ts','scripts/operations/restore-existing-backup.ts',
 'scripts/operations/restore-existing-backup-cli.ts','scripts/operations/restore-existing-backup.test.ts',
 'scripts/operations/restore-existing-backup.integration.test.ts','scripts/operations/deployment-scope.test.ts'];
 assert.equal(needsApplicationDeployment(paths),false);
 assert.equal(needsApplicationDeployment([...paths,'prisma/schema.prisma']),true);
});
