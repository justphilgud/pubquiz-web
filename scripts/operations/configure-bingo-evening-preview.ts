import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { checkVercelGitPreview, type GitPreviewDeploymentInput } from "../deploy-vercel-git-preview";
import { BINGO_EVENING_REVIEW_DATABASE as originalReview, BINGO_COLOR_REVIEW_BRANCH, BINGO_REVIEW_BRANCHES, validateDeploymentEnvironment } from "../validate-deployment-environment";

const team = "team_BE4XNxNRwsaEnSb9N8FFvWEH";
const project = "prj_9Nnwer6B43P0nfrOZPIEygFWg666";
const keys = ["DATABASE_URL", "EXPECTED_DATABASE_HOST", "EXPECTED_DATABASE_NAME", "EXPECTED_DATABASE_BRANCH"];
type Variable = { id?: string; key: string; target?: string[]; gitBranch?: string; type?: string; visibility?: string; value?: string };

let configurationStage = "VALIDATE_INPUT";
export function safePreviewConfigurationFailure(error: unknown) {
  const code = error instanceof Error && /^PREVIEW_CONFIGURATION_HTTP_[0-9]{3}$/.test(error.message)
    ? error.message : "VALIDATION_FAILED";
  return `BINGO_EVENING_PREVIEW_CONFIGURATION_FAILED stage=${configurationStage} code=${code}; no deployment performed.`;
}

export function centralPreviewAuthVariable(branch: string, metadata: Variable[], create = () => randomBytes(48).toString('base64url')) {
  assert.ok(['codex/bingo-central-content','codex/bingloeckchen-preparation','codex/bingo-event-operations','codex/bingloeckchen-live-test','codex/bingo-v3-ux','codex/bingo-evening-2027-01-ux'].includes(branch));
  const existing = metadata.filter(v => v.key === 'AUTH_SECRET' && v.gitBranch === branch);
  assert.ok(existing.length <= 1, 'PREVIEW_AUTH_AMBIGUOUS');
  if (existing.length) {
    assert.deepEqual(existing[0].target, ['preview']);
    assert.ok(existing[0].type === 'sensitive' || existing[0].type === 'encrypted' && existing[0].visibility === 'secret');
    return null; // Preserve this branch's existing identity without decrypting or rotating it.
  }
  // Explicitly approved for these exact isolated branches; event-operations on 2026-12-04. No shared or Production secret is read.
  const value = create();
  assert.ok(/^[A-Za-z0-9_-]{64}$/.test(value), 'PREVIEW_AUTH_RANDOM_VALUE_INVALID');
  return { key: 'AUTH_SECRET', value, type: 'sensitive', target: ['preview'], gitBranch: branch };
}

export function eveningPreviewVariables(environment: Record<string, string | undefined>) {
  const review={...originalReview,branch:environment.DEPLOYMENT_BRANCH===BINGO_COLOR_REVIEW_BRANCH||BINGO_REVIEW_BRANCHES.includes(environment.DEPLOYMENT_BRANCH??" ")?environment.DEPLOYMENT_BRANCH!:originalReview.branch};
  assert.equal(environment.DEPLOYMENT_BRANCH, review.branch);
  assert.equal(environment.DEPLOYMENT_EVENT, "workflow_dispatch");
  assert.equal(environment.VERCEL_ORG_ID, team);
  assert.equal(environment.VERCEL_PROJECT_ID, project);
  validateDeploymentEnvironment({
    deploymentEnvironment: environment.DEPLOYMENT_ENV,
    deploymentEvent: environment.DEPLOYMENT_EVENT,
    deploymentRef: environment.DEPLOYMENT_REF,
    deploymentRepository: environment.DEPLOYMENT_REPOSITORY,
    databaseUrl: environment.DATABASE_URL,
    expectedDatabaseHost: review.pooledHost,
    expectedDatabaseName: review.name,
    expectedDatabaseBranch: review.endpoint,
  });
  return [environment.DATABASE_URL!, review.pooledHost, review.name, review.endpoint].map((value, index) => ({
    key: keys[index], value, type: index === 0 ? "sensitive" : "encrypted",
    target: ["preview"], gitBranch: review.branch,
  }));
}

async function main() {
  const variables = eveningPreviewVariables(process.env);
  const review={...originalReview,branch:process.env.DEPLOYMENT_BRANCH===BINGO_COLOR_REVIEW_BRANCH||BINGO_REVIEW_BRANCHES.includes(process.env.DEPLOYMENT_BRANCH??" ")?process.env.DEPLOYMENT_BRANCH!:originalReview.branch};
  const input: GitPreviewDeploymentInput = {
    branch: review.branch, deploymentEnvironment: process.env.DEPLOYMENT_ENV,
    repository: process.env.DEPLOYMENT_REPOSITORY, repositoryId: process.env.DEPLOYMENT_REPOSITORY_ID,
    sha: process.env.DEPLOYMENT_SHA, teamId: team, projectId: project,
    token: process.env.VERCEL_TOKEN, trustedBranches: process.env.TRUSTED_PREVIEW_BRANCHES,
  };
  // Existing trust, remote HEAD, project/repository and central media checks precede all writes.
  configurationStage = "CHECK_TRUSTED_PREVIEW";
  await checkVercelGitPreview(input);
  const base = `https://api.vercel.com/v10/projects/${project}/env?teamId=${team}`;
  const request = async (url: string, body?: unknown) => {
    const response = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: { Authorization: `Bearer ${process.env.VERCEL_TOKEN}`, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (!response.ok) throw Error(`PREVIEW_CONFIGURATION_HTTP_${response.status}`);
    return response.json();
  };
  const read = async (): Promise<Variable[]> => {
    const response = await request(base + "&decrypt=false");
    return Array.isArray(response) ? response : response.envs;
  };
  const central=['codex/bingo-central-content','codex/bingloeckchen-preparation','codex/bingo-event-operations','codex/bingloeckchen-live-test','codex/bingo-v3-ux','codex/bingo-evening-2027-01-ux'].includes(review.branch);
  const own = (variable: Variable) => variable.gitBranch === review.branch && (keys.includes(variable.key)||central&&variable.key==='AUTH_SECRET');
  configurationStage = "READ_ENVIRONMENT_METADATA";
  const before = await read();
  if(central){
    configurationStage = "ENSURE_EXACT_BRANCH_AUTH";
    const auth = centralPreviewAuthVariable(review.branch, before);
    if (auth) variables.push(auth);
  }
  configurationStage = "VALIDATE_EXACT_TARGET";
  for (const variable of before.filter(own)) assert.deepEqual(variable.target, ["preview"]);
  configurationStage = "UPSERT_EXACT_BRANCH";
  const result = await request(base + "&upsert=true", variables);
  assert.equal(result.failed?.length ?? 0, 0, "PREVIEW_CONFIGURATION_PARTIAL_FAILURE");
  configurationStage = "VERIFY_CONFIGURATION_READBACK";
  const after = await read();
  const snapshot = (values: Variable[]) => values.filter(v => !own(v)).sort((a, b) => String(a.id).localeCompare(String(b.id)));
  assert.deepEqual(snapshot(after), snapshot(before), "UNRELATED_ENVIRONMENT_METADATA_CHANGED");
  for (const key of [...keys,...(central?['AUTH_SECRET']:[])]) {
    const matches = after.filter(v => own(v) && v.key === key);
    assert.equal(matches.length, 1);
    assert.deepEqual(matches[0].target, ["preview"]);
    assert.ok(key === "DATABASE_URL"||key==='AUTH_SECRET'
      ? matches[0].type === "sensitive" || (matches[0].type === "encrypted" && matches[0].visibility === "secret")
      : matches[0].type === "encrypted");
  }
  console.info("Four exact Bingo evening Preview database overrides verified; unrelated configuration preserved.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  void main().catch(error => { console.error(safePreviewConfigurationFailure(error)); process.exitCode = 1; });
}
