import {previewFixtureError} from './preview-fixture-error';
import {PreviewInterceptions} from './preview-interceptions';
import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';

test('Preview transport accepts only the exact expired interception paired with a canceled request in the same session',()=>{
 const requests=new PreviewInterceptions();
 requests.failedContinuation('one','canceled-later','Invalid InterceptionId.');
 assert.deepEqual(requests.result(),{confirmedCanceled:0,unexpected:['Invalid InterceptionId.']});
 requests.canceledRequest('one','canceled-later',true);
 assert.deepEqual(requests.result(),{confirmedCanceled:1,unexpected:[]});
 requests.failedContinuation('two','canceled-later','Invalid InterceptionId.');
 requests.failedContinuation('one',undefined,'Invalid InterceptionId.');
 requests.failedContinuation('one','not-canceled','Invalid InterceptionId.');
 requests.canceledRequest('one','not-canceled',false);
 requests.failedContinuation('one','canceled-later','Permission denied');
 assert.deepEqual(requests.result(),{confirmedCanceled:1,unexpected:['Invalid InterceptionId.','Invalid InterceptionId.','Invalid InterceptionId.','Permission denied']});
});

test('Preview fixture starts through the actual tsx/CJS CLI and refuses every non-approved context before database access',()=>{
 for(const fixture of ['scripts/testing/bingo-live-preview-fixture.ts','scripts/testing/bingo-winner-preview-fixture.ts'])for(const context of [{DEPLOYMENT_ENV:'production',DEPLOYMENT_BRANCH:'codex/bingo-live-moderation'},{DEPLOYMENT_ENV:'preview',DEPLOYMENT_BRANCH:'main'}]){
  const result=spawnSync(process.execPath,['--import','tsx',fixture],{encoding:'utf8',timeout:15000,env:{...process.env,...context,DATABASE_URL:'',BINGO_EVENING_ACCOUNTS:''}});
  assert.equal(result.error,undefined);assert.equal(result.status,1);assert.match(result.stderr,/BINGO_LIVE_PREVIEW_FIXTURE_FAILED; phase=CONTEXT/);assert.doesNotMatch(result.stderr,/Top-level await|Transform failed|postgresql:\/\//);
 }
});

test('Bingo UI fixture refuses wrong environment, branch and database before creating data',()=>{
 for(const context of [
  {DEPLOYMENT_ENV:'production',DEPLOYMENT_BRANCH:'codex/bingo-ui-media-import',DATABASE_URL:''},
  {DEPLOYMENT_ENV:'preview',DEPLOYMENT_BRANCH:'main',DATABASE_URL:''},
  {DEPLOYMENT_ENV:'preview',DEPLOYMENT_BRANCH:'codex/bingo-ui-media-import',DATABASE_URL:'postgresql://unused:unused@localhost/other_database'},
 ]){
  const result=spawnSync(process.execPath,['--import','tsx','scripts/testing/bingo-ui-preview-fixture.ts'],{encoding:'utf8',timeout:15000,env:{...process.env,...context,BINGO_EVENING_ACCOUNTS:''}});
  assert.equal(result.error,undefined);assert.equal(result.status,1);
  assert.match(result.stderr,/BINGO_UI_FIXTURE_FAILED; phase=CONTEXT; .*"code":"ERR_ASSERTION"/);
  assert.doesNotMatch(result.stderr,/postgresql:\/\/|unused:unused|other_database/);
 }
});

test('Preview database diagnostics expose only safe codes and denied identifiers',()=>{
 const raw={code:'P2010',message:'postgresql://private:secret@private-host/db query $1=private',meta:{driverAdapterError:{cause:{originalCode:'42501',originalMessage:'permission denied for table bingo_event_creation_requests'}}}};
 assert.deepEqual(previewFixtureError(raw),{code:'P2010',sqlStates:['42501'],deniedObjects:['bingo_event_creation_requests']});
 assert.doesNotMatch(JSON.stringify(previewFixtureError(raw)),/private|secret|postgresql|query/);
 const cyclic:{cause?:unknown;code:string}={code:'TOKEN'};cyclic.cause=cyclic;
 assert.deepEqual(previewFixtureError(cyclic),{code:'UNVERIFIED',sqlStates:[],deniedObjects:[]});
});
