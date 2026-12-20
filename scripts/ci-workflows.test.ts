import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import "./prisma-cli-connection.test";
import "./operations/configure-bingo-evening-preview.test";

function readRepositoryFile(path: string) {
  return readFileSync(path, "utf8");
}

const ci = readRepositoryFile(".github/workflows/ci.yml");
const changedLintScript = readRepositoryFile("scripts/lint-changed-files.ts");
const preview = readRepositoryFile(".github/workflows/deploy-preview.yml");
const production = readRepositoryFile(".github/workflows/deploy-production.yml");
const qualityJob = ci.slice(
  ci.indexOf("  quality:"),
  ci.indexOf("  repository-lint-information:"),
);
const repositoryLintJob = ci.slice(
  ci.indexOf("  repository-lint-information:"),
);
const vercelConfiguration = JSON.parse(readRepositoryFile("vercel.json")) as {
  git?: { deploymentEnabled?: boolean };
  regions?: string[];
};

const forbiddenPrismaCommands = [
  "prisma migrate dev",
  "prisma migrate reset",
  "prisma migrate resolve",
  "prisma db push",
];

test("blocking CI performs all quality checks without migrations or deployment secrets", () => {
  for (const command of [
    "npm ci",
    "npm run db:generate",
    "npm run db:validate",
    "npm run typecheck",
    "npm test",
    "npx eslint --max-warnings=0",
    "npm run lint:changed",
    "npm run build",
  ]) {
    assert.match(qualityJob, new RegExp(command.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  assert.doesNotMatch(qualityJob, /migrate deploy|VERCEL_TOKEN|secrets\./);
  assert.doesNotMatch(qualityJob, /npm run lint -- --max-warnings=0/);
});

test("changed-file ESLint handles pull requests, feature pushes and main pushes", () => {
  for (const workflowStructure of [
    "fetch-depth: 0",
    "github.event.pull_request.base.sha",
    "github.event.pull_request.head.sha",
    "github.event.before",
    "npm run lint:changed",
  ]) {
    assert.match(qualityJob, new RegExp(workflowStructure.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  for (const requiredStructure of [
    "process.env.CI_BASE_SHA",
    "process.env.CI_BEFORE_SHA",
    "process.env.CI_HEAD_SHA",
    "merge-base",
    "refs/remotes/origin/main",
    "hash-object",
    "--diff-filter=ACMR",
    "-z",
    "Keine geänderten JavaScript-/TypeScript-Dateien",
  ]) {
    assert.match(changedLintScript, new RegExp(requiredStructure.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  for (const extension of ["*.js", "*.jsx", "*.mjs", "*.cjs", "*.ts", "*.tsx", "*.mts", "*.cts"]) {
    assert.match(changedLintScript, new RegExp(extension.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }
});

test("CI/CD package TypeScript is enforced with zero warnings", () => {
  for (const path of [
    "scripts/ci-workflows.test.ts",
    "scripts/deploy-vercel-git-preview.ts",
    "scripts/deploy-vercel-git-preview.test.ts",
    "scripts/lint-changed-files.ts",
    "scripts/lint-changed-files.test.ts",
    "scripts/validate-deployment-environment.ts",
    "scripts/validate-deployment-environment.test.ts",
  ]) {
    assert.match(qualityJob, new RegExp(path.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  }

  assert.match(qualityJob, /npx eslint --max-warnings=0/);
});

test("full repository ESLint remains visible and explicitly non-blocking", () => {
  assert.match(repositoryLintJob, /Informational only — full repository ESLint debt/);
  assert.match(repositoryLintJob, /continue-on-error: true/);
  assert.match(repositoryLintJob, /npm run lint -- --max-warnings=0/);
  assert.match(repositoryLintJob, /The repository is \*\*not\*\* fully lint-clean/);
  assert.match(repositoryLintJob, /does not gate deployments during the transition/);
});

test("Preview is gated, serialized and deploys a targeted Git SHA after migrations", () => {
  assert.match(preview, /environment: preview/);
  assert.match(preview, /group: preview-deployment/);
  assert.match(preview, /cancel-in-progress: false/);
  assert.match(preview, /ACTIONS_DEPLOYMENTS_ENABLED/);
  assert.match(preview, /head_repository\.full_name == github\.repository/);
  assert.match(preview, /head_branch == 'preview\/content-and-quiz-flow'/);
  assert.match(preview, /startsWith\(github\.ref, 'refs\/heads\/'\)/);
  assert.match(preview, /github\.ref != 'refs\/heads\/main'/);
  assert.match(preview, /Verify successful trusted CI for the exact revision/);
  assert.ok(preview.indexOf('scripts/verify-preview-ci.ts') < preview.indexOf('npm ci'));
  assert.ok(preview.indexOf('--check-only') < preview.indexOf('npm run db:deploy'));
  assert.ok(
    preview.indexOf("Validate GitHub Preview database identity") <
      preview.indexOf("npm run db:deploy"),
  );
  assert.ok(
    preview.indexOf("npm run db:deploy") <
      preview.indexOf("Deploy targeted Vercel Git Preview"),
  );
  assert.ok(
    preview.indexOf("Deploy targeted Vercel Git Preview") <
      preview.indexOf("Smoke-test Preview"),
  );
  assert.match(
    preview,
    /DEPLOYMENT_BRANCH: \$\{\{ github\.event_name == 'workflow_run' && github\.event\.workflow_run\.head_branch \|\| github\.ref_name \}\}/,
  );
  assert.match(preview, /ref: \$\{\{ env\.DEPLOYMENT_SHA \}\}/);
  assert.match(preview, /DEPLOYMENT_REPOSITORY_ID: \$\{\{ github\.repository_id \}\}/);
  assert.match(
    preview,
    /node --import tsx scripts\/deploy-vercel-git-preview\.ts/,
  );
  assert.doesNotMatch(preview, /--meta|vercel@56\.3\.2 deploy/);
  assert.doesNotMatch(
    preview,
    /--prod|--prebuilt|vercel@56\.3\.2 (?:pull|build)/,
  );
  assert.doesNotMatch(preview, /--env-file=\.vercel\/\.env\.preview\.local/);
  assert.doesNotMatch(preview, /Validate Vercel Preview database identity/);
});

test("Production is gated, serialized, main-only and explicitly uses --prod", () => {
  assert.match(production, /environment: production/);
  assert.match(production, /group: production-deployment/);
  assert.match(production, /cancel-in-progress: false/);
  assert.match(production, /ACTIONS_DEPLOYMENTS_ENABLED/);
  assert.doesNotMatch(production, /workflow_run:/);
  assert.match(production, /preflight_run_id:/);
  assert.match(production, /release_candidate_sha:/);
  assert.match(production, /needs: release-evidence/);
  assert.ok(production.indexOf('release-guard.cjs fresh') < production.indexOf('npm run db:deploy'));
  assert.match(production, /github\.ref == 'refs\/heads\/main'/);
  assert.ok(
    production.indexOf("Validate GitHub Production database identity") <
      production.indexOf("npm run db:deploy"),
  );
  assert.ok(
    production.indexOf("npm run db:deploy") <
      production.indexOf("vercel@56.3.2 deploy"),
  );
  assert.ok(
    production.indexOf("vercel@56.3.2 deploy") <
      production.indexOf("Smoke-test Production"),
  );
  assert.match(production, /deploy --yes --prod --token/);
  assert.doesNotMatch(
    production,
    /--prebuilt|vercel@56\.3\.2 (?:pull|build)/,
  );
  assert.doesNotMatch(production, /--env-file=\.vercel\/\.env\.production\.local/);
  assert.doesNotMatch(production, /Validate Vercel Production database identity/);
});

test("Deployment workflows never manage Vercel environment variables", () => {
  for (const workflow of [preview, production]) {
    assert.doesNotMatch(workflow, /vercel@56\.3\.2 env (?:add|update|rm)/);
  }
});

test('isolated Bingo evening Preview preserves exact branch, trust, environment and inherited media gates', () => {
  const shared = preview.slice(preview.indexOf('  deploy-preview:'), preview.indexOf('  editorial-dry-run:'));
  assert.match(shared, /github.ref != 'refs\/heads\/codex\/bingo-evening-dramaturgy'/);
  const isolated = preview.slice(preview.indexOf('  isolated-preview:'));
  for (const required of ["inputs.isolated_bingo_evening", "environment: preview", "github.ref == 'refs/heads/codex/bingo-evening-dramaturgy'", "scripts/verify-preview-ci.ts", "npm run deployment:validate", "scripts/deploy-vercel-git-preview.ts --check-only", "BINGO_EVENING_DATABASE_URL", "bingo-evening.http.browser.mjs --hosted"]) assert.ok(isolated.includes(required), required);
  assert.ok(isolated.indexOf('scripts/verify-preview-ci.ts') < isolated.indexOf('configure-bingo-evening-preview.ts'));
  assert.doesNotMatch(isolated, /db:deploy|--prod|migrate (?:reset|resolve)|db push/);
});

test("Deployment workflows contain no destructive Prisma commands", () => {
  for (const command of forbiddenPrismaCommands) {
    assert.doesNotMatch(preview, new RegExp(command.replaceAll(" ", "\\s+")));
    assert.doesNotMatch(production, new RegExp(command.replaceAll(" ", "\\s+")));
  }
});

test("Vercel Git deployments are disabled for every branch", () => {
  assert.equal(vercelConfiguration.git?.deploymentEnabled, false);
});

test("Vercel functions run next to the eu-central database", () => {
  assert.deepEqual(vercelConfiguration.regions, ["fra1"]);
});


test("PR130 review deployment requires its explicit isolated target and exact branch", () => {
  assert.ok(preview.includes("github.ref != 'refs/heads/codex/event-type-permissions' || inputs.isolated_pr130"));
  assert.ok(preview.includes("!inputs.isolated_pr130 || github.ref == 'refs/heads/codex/event-type-permissions'"));
  assert.ok(preview.includes("inputs.isolated_pr130 && secrets.PR130_DATABASE_URL"));
  assert.ok(preview.includes("inputs.isolated_pr130 && 'pr130_review_20261025'"));
  assert.ok(preview.includes("inputs.isolated_pr130 && 'ep-dry-dust-aljik09f-pooler.c-3.eu-central-1.aws.neon.tech'"));
});


test("Prisma schema is strict UTF-8 for the native migration engine", () => {
  assert.doesNotThrow(() => new TextDecoder("utf-8", { fatal: true }).decode(readFileSync("prisma/schema.prisma")));
});

test("navigation preview requires its explicit isolated target and exact branch", () => {
  assert.ok(preview.includes("name: Validate isolated navigation runtime database identity"));
  assert.ok(preview.includes("DATABASE_URL: ${{ secrets.NAVIGATION_DATABASE_URL }}"));
  assert.ok(preview.includes("github.ref != 'refs/heads/codex/multi-event-navigation' || inputs.isolated_navigation"));
  assert.ok(preview.includes("!inputs.isolated_navigation || github.ref == 'refs/heads/codex/multi-event-navigation'"));
  assert.ok(preview.includes("inputs.isolated_navigation && secrets.PR130_DATABASE_URL"));
  assert.ok(preview.includes("inputs.isolated_navigation && 'pr130_review_20261025'"));
});


test("Phil Gud preview requires its explicit isolated target and exact branch", () => {
  const source = readFileSync(".github/workflows/deploy-preview.yml", "utf8");
  assert.ok(source.includes("(github.ref != 'refs/heads/codex/philgud-admin-design' || inputs.isolated_philgud)"));
  assert.ok(source.includes("(!inputs.isolated_philgud || github.ref == 'refs/heads/codex/philgud-admin-design')"));
  assert.ok(source.includes("inputs.isolated_philgud && secrets.PR130_DATABASE_URL"));
  assert.ok(source.includes("'pr130_review_20261025'"));
});

test("standalone game preview requires its explicit isolated target and approved exact branch", () => {
  assert.match(preview, /github.ref != 'refs\/heads\/codex\/standalone-game-drafts' \|\| inputs.isolated_games/);
  assert.match(preview, /!inputs.isolated_games \|\| github.ref == 'refs\/heads\/codex\/standalone-game-drafts'/);
  assert.match(preview, /inputs.isolated_games && secrets.GAMES_MIGRATION_DATABASE_URL/);
  assert.match(preview, /inputs.isolated_games && 'games_review_20261026c'/);
  assert.match(preview, /DATABASE_URL: \$\{\{ secrets.GAMES_DATABASE_URL \}\}/);
});

test("AP2 preview requires exact trusted branch and own synthetic runtime and migration identities",()=>{
  assert.ok(preview.includes("github.ref != 'refs/heads/codex/game-team-assignments' || inputs.isolated_game_teams"));
  assert.ok(preview.includes("!inputs.isolated_game_teams || github.ref == 'refs/heads/codex/game-team-assignments'"));
  assert.ok(preview.includes("inputs.isolated_game_teams && secrets.GAME_TEAMS_MIGRATION_DATABASE_URL"));
  assert.ok(preview.includes("inputs.isolated_game_teams && 'game_teams_review_20261026'"));
  assert.ok(preview.includes("DATABASE_URL: ${{ secrets.GAME_TEAMS_DATABASE_URL }}"));
});

test("Bingo preparation cannot enter the shared database migration workflow", () => {
  const job = preview.slice(preview.indexOf("  deploy-preview:"));
  const gate = job.slice(job.indexOf("    if:"), job.indexOf("    runs-on:"));
  assert.ok(gate.includes("github.ref != 'refs/heads/codex/bingo-preparation' &&"));
  assert.ok(gate.includes("github.ref != 'refs/heads/codex/bingo-live-run' &&"));
  assert.ok(preview.includes("node --import tsx scripts/deploy-vercel-git-preview.ts"), "existing targeted preview checks remain intact");
  assert.ok(preview.includes("node scripts/verify-preview-ci.ts"), "successful exact-head CI remains required");
});


test('Bingo print template Preview never migrates the shared development database',()=>{
 assert.match(preview,/github.ref != 'refs\/heads\/codex\/bingo-print-templates-ui' &&/);
 assert.equal(JSON.parse(readFileSync('vercel.json','utf8')).git.deploymentEnabled,false);
 assert.match(preview,/TRUSTED_PREVIEW_BRANCHES/);
});
test('Bingo Matching Preview never enters shared migration and retains exact trust/source guards',()=>{
 assert.match(preview,/github.ref != 'refs\/heads\/codex\/bingo-matching-table' &&/);
 assert.equal(JSON.parse(readFileSync('vercel.json','utf8')).git.deploymentEnabled,false);
 assert.match(preview,/TRUSTED_PREVIEW_BRANCHES/);
 assert.ok(preview.includes('node --import tsx scripts/deploy-vercel-git-preview.ts'));
});

test('Matching UX Preview cannot run the shared migration job and retains all existing trust gates',()=>{
 assert.match(preview,/github.ref != 'refs\/heads\/codex\/bingo-matching-ux-polish' &&/);
 assert.match(preview,/github.ref != 'refs\/heads\/codex\/bingo-matching-table' &&/);
 assert.equal(JSON.parse(readFileSync('vercel.json','utf8')).git.deploymentEnabled,false);
 assert.ok(preview.includes('node scripts/verify-preview-ci.ts'));
 assert.ok(preview.includes('node --import tsx scripts/deploy-vercel-git-preview.ts'));
 assert.match(preview,/TRUSTED_PREVIEW_BRANCHES/);
});

 test('Bingo colors uses only its approved isolated migration and exact branch', () => {
  const job = preview.slice(preview.indexOf('  isolated-preview:'));
  assert.ok(job.includes("(github.ref == 'refs/heads/codex/bingo-evening-dramaturgy' || github.ref == 'refs/heads/codex/bingo-presentation-colors' || github.ref == 'refs/heads/codex/bingo-moderation-hydration' || github.ref == 'refs/heads/codex/sonderbingo' || github.ref == 'refs/heads/codex/bingo-pdf-numeric-wildcards' || github.ref == 'refs/heads/codex/bingo-print-clarity' || github.ref == 'refs/heads/codex/bingo-live-moderation' || github.ref == 'refs/heads/codex/bingo-winner-round' || github.ref == 'refs/heads/codex/bingo-ui-media-import' || github.ref == 'refs/heads/codex/bingo-text-speech' || github.ref == 'refs/heads/codex/bingo-matching-hydration' || github.ref == 'refs/heads/codex/bingo-central-content' || github.ref == 'refs/heads/codex/bingloeckchen-preparation' || github.ref == 'refs/heads/codex/bingo-event-operations' || github.ref == 'refs/heads/codex/bingloeckchen-live-test' || github.ref == 'refs/heads/codex/bingo-v3-ux' || github.ref == 'refs/heads/codex/bingo-evening-2027-01-ux')"));
  assert.ok(preview.includes("github.ref != 'refs/heads/codex/bingo-presentation-colors' &&"));
  assert.ok(job.indexOf('scripts/verify-preview-ci.ts') < job.indexOf('scripts/operations/apply-bingo-color-preview.ts'));
  assert.ok(job.includes("if: github.ref == 'refs/heads/codex/bingo-presentation-colors'"));
  assert.ok(job.indexOf('scripts/operations/apply-bingo-color-preview.ts') < job.indexOf('scripts/deploy-vercel-git-preview.ts'));
 });

test('numeric wildcard Preview keeps exact CI, isolated identity and no shared migration path',()=>{
 const job=preview.slice(preview.indexOf('  isolated-preview:'));
 assert.ok(preview.includes("github.ref != 'refs/heads/codex/bingo-pdf-numeric-wildcards' &&"));
 assert.ok(job.includes("if: github.ref == 'refs/heads/codex/bingo-pdf-numeric-wildcards'"));
 assert.ok(job.indexOf('verify-evidence')<job.indexOf('apply-bingo-numeric-wildcard-preview.ts'));
 assert.ok(job.indexOf('apply-bingo-numeric-wildcard-preview.ts')<job.indexOf('scripts/deploy-vercel-git-preview.ts'));
 assert.ok(job.includes('EXPECTED_DATABASE_NAME: bingo_evening_review'));
 assert.ok(job.includes('scripts/testing/bingo-numeric.http.browser.mjs'));
 assert.equal(JSON.parse(readFileSync('vercel.json','utf8')).git.deploymentEnabled,false);
});

test('print clarity Preview is isolated, exact-branch gated and does not run migration SQL',()=>{
 const job=preview.slice(preview.indexOf('  isolated-preview:'));
 assert.ok(preview.includes("github.ref != 'refs/heads/codex/bingo-print-clarity' &&"));
 assert.ok(job.includes("|| github.ref == 'refs/heads/codex/bingo-print-clarity'"));
 assert.match(job,/if: github.ref == 'refs\/heads\/codex\/bingo-pdf-numeric-wildcards'\r?\n\s+run: node --import tsx scripts\/operations\/apply-bingo-numeric-wildcard-preview.ts/);
 assert.ok(job.includes('EXPECTED_DATABASE_NAME: bingo_evening_review'));
 assert.ok(job.indexOf('verify-evidence')<job.indexOf('scripts/deploy-vercel-git-preview.ts'));
});

import './testing/bingo-colors-browser-expressions.test';

test('live moderation Preview is exact-branch gated, synthetic and has no migration step',()=>{
 const job=preview.slice(preview.indexOf('  isolated-preview:'));
 assert.ok(preview.includes("github.ref != 'refs/heads/codex/bingo-live-moderation' &&"));
 assert.ok(job.includes("|| github.ref == 'refs/heads/codex/bingo-live-moderation'"));
 assert.ok(job.includes('EXPECTED_DATABASE_NAME: bingo_evening_review'));
 assert.match(job,/if: github.ref == 'refs\/heads\/codex\/bingo-live-moderation'[\s\S]*?scripts\/testing\/bingo-live-preview-fixture.ts[\s\S]*?scripts\/testing\/bingo-live-moderation.http.browser.mjs/);
 assert.ok(job.indexOf('verify-evidence')<job.indexOf('Synthetic live moderation acceptance'));
 assert.equal(JSON.parse(readFileSync('vercel.json','utf8')).git.deploymentEnabled,false);
});


test('winner-round Preview retains exact tested commit, isolated database and protected manual dispatch',()=>{
 const job=preview.slice(preview.indexOf('  isolated-preview:'));
 assert.ok(preview.includes("github.ref != 'refs/heads/codex/bingo-winner-round' &&"));
 assert.ok(job.includes("if: github.ref == 'refs/heads/codex/bingo-winner-round'"));
 assert.ok(job.includes('EXPECTED_DATABASE_NAME: bingo_evening_review'));
 assert.ok(job.includes("github.event_name == 'workflow_dispatch'"));
 assert.ok(job.includes('environment: preview'));
 assert.ok(job.indexOf('verify-evidence')<job.indexOf('scripts/deploy-vercel-git-preview.ts'));
 assert.ok(job.includes('scripts/testing/bingo-winner-preview-fixture.ts'));
 assert.ok(job.includes('scripts/testing/bingo-winner.http.browser.mjs'));
});


test('Bingo UI Preview adds exactly its approved isolated branch and never enters shared migrations',()=>{
 const job=preview.slice(preview.indexOf('  isolated-preview:'));
 assert.ok(preview.includes("github.ref != 'refs/heads/codex/bingo-ui-media-import' &&"));
 assert.ok(job.includes("github.ref == 'refs/heads/codex/bingo-ui-media-import'"));
 assert.ok(job.includes('EXPECTED_DATABASE_NAME: bingo_evening_review'));
 assert.ok(job.includes('environment: preview'));
 assert.ok(job.indexOf('verify-evidence')<job.indexOf('scripts/testing/bingo-ui-preview-fixture.ts'));
 assert.ok(job.includes('scripts/testing/bingo-ui.http.browser.mjs'));
});


test('matching hydration Preview remains exact-branch isolated and reuses synthetic acceptance',()=>{
 const job=preview.slice(preview.indexOf('  isolated-preview:'));
 assert.ok(preview.includes("github.ref != 'refs/heads/codex/bingo-matching-hydration' &&"));
 assert.ok(job.includes("github.ref == 'refs/heads/codex/bingo-matching-hydration'"));
 assert.ok(job.indexOf('verify-evidence')<job.indexOf('scripts/deploy-vercel-git-preview.ts'));
 assert.ok(job.includes('scripts/testing/bingo-speech-preview-fixture.ts'));
 assert.ok(job.includes('scripts/testing/bingo-speech.http.browser.mjs'));
});


test('central-content Preview has an exact isolated additive migration and cannot enter shared migration',()=>{
 const general=preview.slice(preview.indexOf('  deploy-preview:'),preview.indexOf('  isolated-preview:'));
 assert.ok(general.includes("github.ref != 'refs/heads/codex/bingo-central-content' &&"));
 assert.ok(preview.includes("github.ref == 'refs/heads/codex/bingo-central-content'"));
 assert.ok(preview.includes('node --import tsx scripts/operations/apply-bingo-central-content-preview.ts'));
 assert.ok(preview.includes('node scripts/verify-preview-ci.ts'));
});

test('Binglöckchen preparation is exact isolated Preview only with no new migration step',()=>{
 const general=preview.split('  isolated-preview:')[0],job=preview.split('  isolated-preview:')[1];
 assert.ok(general.includes("github.ref != 'refs/heads/codex/bingloeckchen-preparation' &&"));
 assert.ok(job.includes("github.ref == 'refs/heads/codex/bingloeckchen-preparation'"));
 assert.ok(job.includes('scripts/testing/bingo-central-preview-fixture.ts'));
 assert.ok(job.includes('scripts/testing/bingo-central.http.browser.mjs'));
 const migration=job.split('- name: Apply exact additive central-content migration only to approved isolated Preview')[1].split('- name: Administrative')[0];
 assert.ok(migration.includes("if: github.ref == 'refs/heads/codex/bingo-central-content'"));
 assert.ok(!migration.includes('codex/bingloeckchen-preparation'));
});

test('event operations Preview remains exact-branch isolated and preserves CI, identity and evidence gates',()=>{
 const general=preview.split('  isolated-preview:')[0],job=preview.split('  isolated-preview:')[1];
 assert.ok(general.includes("github.ref != 'refs/heads/codex/bingo-event-operations' &&"));
 assert.ok(job.includes("github.ref == 'refs/heads/codex/bingo-event-operations'"));
 for(const script of ['scripts/operations/apply-bingo-event-operations-preview.ts','scripts/testing/bingo-event-operations-preview-fixture.ts','scripts/testing/bingo-event-operations.http.browser.mjs','scripts/testing/bingo-event-operations-preview-verify.ts'])assert.ok(job.includes(script));
 assert.ok(job.indexOf('verify-evidence')<job.indexOf('apply-bingo-event-operations-preview'));
 assert.ok(job.includes('EXPECTED_DATABASE_NAME: bingo_evening_review'));
 const migration=readRepositoryFile('scripts/operations/apply-bingo-event-operations-preview.ts');
 assert.match(migration,/DEPLOYMENT_BRANCH,'codex\/bingo-event-operations'/);assert.match(migration,/Partial schema/);assert.doesNotMatch(migration,/GRANT |ALTER ROLE|neondb_owner/);
});

test('Bingo V3 Preview is accepted only through the manually dispatched isolated job',()=>{
 const isolated=preview.slice(preview.indexOf('  isolated-preview:'));
 const shared=preview.slice(preview.indexOf('  deploy-preview:'),preview.indexOf('  isolated-preview:'));
 assert.ok(shared.includes("github.ref != 'refs/heads/codex/bingo-v3-ux'"));
 assert.ok(isolated.includes("github.ref == 'refs/heads/codex/bingo-v3-ux'"));
 assert.ok(isolated.includes('inputs.isolated_bingo_evening'));
 assert.ok(isolated.includes('DATABASE_URL: ${{ secrets.BINGO_EVENING_DATABASE_URL }}'));
 for(const name of ['Prepare new isolated event-operations acceptance fixtures','Hosted event-operations two-window acceptance','Verify unchanged synthetic cards and settings after hosted acceptance']){
  const step=isolated.slice(isolated.indexOf(name),isolated.indexOf(name)+300);
  assert.ok(step.includes("github.ref == 'refs/heads/codex/bingo-v3-ux'"),name);
 }
});

test('reusable card set Preview requires exact CI and the specific isolated migration',()=>{
 const job=preview.slice(preview.indexOf('  isolated-preview:'));
 assert.ok(preview.includes("github.ref != 'refs/heads/codex/bingo-evening-2027-01-ux' &&"));
 assert.match(job,/if: github.ref == 'refs\/heads\/codex\/bingo-evening-2027-01-ux'\s+run: node --import tsx scripts\/operations\/apply-bingo-reusable-preview.ts/);
 assert.ok(job.includes('EXPECTED_DATABASE_NAME: bingo_evening_review'));
 assert.ok(job.indexOf('verify-evidence')<job.indexOf('apply-bingo-reusable-preview.ts'));
 assert.ok(job.indexOf('apply-bingo-reusable-preview.ts')<job.indexOf('scripts/deploy-vercel-git-preview.ts'));
});
