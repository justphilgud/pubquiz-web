import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

test('Preview fixture starts through the actual tsx/CJS CLI and refuses every non-approved context before database access',()=>{
 for(const fixture of ['scripts/testing/bingo-live-preview-fixture.ts','scripts/testing/bingo-winner-preview-fixture.ts'])for(const context of [{DEPLOYMENT_ENV:'production',DEPLOYMENT_BRANCH:'codex/bingo-live-moderation'},{DEPLOYMENT_ENV:'preview',DEPLOYMENT_BRANCH:'main'}]){
  const result=spawnSync(process.execPath,['--import','tsx',fixture],{encoding:'utf8',timeout:15000,env:{...process.env,...context,DATABASE_URL:'',BINGO_EVENING_ACCOUNTS:''}});
  assert.equal(result.error,undefined);assert.equal(result.status,1);assert.match(result.stderr,/BINGO_LIVE_PREVIEW_FIXTURE_FAILED; phase=CONTEXT/);assert.doesNotMatch(result.stderr,/Top-level await|Transform failed|postgresql:\/\//);
 }
});
