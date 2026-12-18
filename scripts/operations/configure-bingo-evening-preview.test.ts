import assert from "node:assert/strict";
import test from "node:test";
import { centralPreviewAuthVariable, eveningPreviewVariables, safePreviewConfigurationFailure } from "./configure-bingo-evening-preview";

test('approved new identity is branch-only, random and idempotent without reading other secrets', () => {
  const branch = 'codex/bingo-central-content';
  const unrelated = [{key:'AUTH_SECRET',target:['preview','production'],type:'sensitive'}];
  const auth = centralPreviewAuthVariable(branch, unrelated);
  assert.ok(auth);
  assert.deepEqual({ ...auth, value:'redacted' }, {key:'AUTH_SECRET', value:'redacted',type:'sensitive',target:['preview'],gitBranch:branch});
  assert.match(auth.value,/^[A-Za-z0-9_-]{64}$/);
  assert.notEqual(centralPreviewAuthVariable(branch, [])?.value, auth.value);
  assert.equal(centralPreviewAuthVariable(branch, [...unrelated,auth], () => { throw Error('Must not rotate'); }), null);
  assert.throws(() => centralPreviewAuthVariable('main', []));
  assert.throws(() => centralPreviewAuthVariable(branch, [{...auth,target:['production','preview']}]));
  assert.throws(() => centralPreviewAuthVariable(branch, [{...auth,type:'plain'}]));
  assert.throws(() => centralPreviewAuthVariable(branch, [auth,auth]));
  assert.throws(() => centralPreviewAuthVariable(branch, [], () => 'weak'));
});

test('Preview configuration diagnostics expose fixed stages and HTTP status, never error values', () => {
  assert.match(safePreviewConfigurationFailure(new Error('PREVIEW_CONFIGURATION_HTTP_403')), /code=PREVIEW_CONFIGURATION_HTTP_403/);
  for (const error of [new Error('secret-value database-url'), new assert.AssertionError({ actual: 'secret-value', expected: 'other-secret' }), 'secret-value']) {
    const message = safePreviewConfigurationFailure(error);
    assert.match(message, /stage=VALIDATE_INPUT code=VALIDATION_FAILED/);
    assert.ok(!message.includes('secret-value'));
    assert.ok(!message.includes('other-secret'));
  }
});

const environment = {
  DEPLOYMENT_BRANCH: 'codex/bingo-evening-dramaturgy', DEPLOYMENT_ENV: 'preview', DEPLOYMENT_EVENT: 'workflow_dispatch',
  DEPLOYMENT_REF: 'refs/heads/codex/bingo-evening-dramaturgy', DEPLOYMENT_REPOSITORY: 'justphilgud/pubquiz-web',
  VERCEL_ORG_ID: 'team_BE4XNxNRwsaEnSb9N8FFvWEH', VERCEL_PROJECT_ID: 'prj_9Nnwer6B43P0nfrOZPIEygFWg666',
  DATABASE_URL: 'postgresql://synthetic:fixture@ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech/bingo_evening_review?sslmode=verify-full',
};
test('administrative configuration emits only four exact Preview branch database overrides', () => {
  const variables = eveningPreviewVariables(environment);
  assert.deepEqual(variables.map(v => v.key), ['DATABASE_URL', 'EXPECTED_DATABASE_HOST', 'EXPECTED_DATABASE_NAME', 'EXPECTED_DATABASE_BRANCH']);
  for (const variable of variables) {
    assert.equal(variable.gitBranch, environment.DEPLOYMENT_BRANCH);
    assert.deepEqual(variable.target, ['preview']);
  }
  assert.equal(variables[0].type, 'sensitive');
  for (const [key, value] of Object.entries({ DEPLOYMENT_BRANCH: 'main', DEPLOYMENT_ENV: 'production', DEPLOYMENT_EVENT: 'push', DEPLOYMENT_REF: 'refs/heads/main', DEPLOYMENT_REPOSITORY: 'other/repo', VERCEL_ORG_ID: 'foreign', VERCEL_PROJECT_ID: 'foreign', DATABASE_URL: environment.DATABASE_URL.replace('bingo_evening_review', 'bingo_print_v4_review') })) {
    assert.throws(() => eveningPreviewVariables({ ...environment, [key]: value }), key);
  }
});

test('explicit Bingo color branch shares only the approved synthetic database',()=>{
 const approved={...environment,DEPLOYMENT_BRANCH:'codex/bingo-presentation-colors',DEPLOYMENT_REF:'refs/heads/codex/bingo-presentation-colors'};
 for(const variable of eveningPreviewVariables(approved))assert.equal(variable.gitBranch,approved.DEPLOYMENT_BRANCH);
 assert.throws(()=>eveningPreviewVariables({...approved,DATABASE_URL:approved.DATABASE_URL.replace('bingo_evening_review','neondb')}));
 assert.throws(()=>eveningPreviewVariables({...approved,DEPLOYMENT_ENV:'production'}));
 assert.throws(()=>eveningPreviewVariables({...approved,DEPLOYMENT_BRANCH:'codex/bingo-presentation-colors-foreign'}));
});

test('only explicitly approved Bingo review branches may reuse the isolated Bingo DB',()=>{
 for(const branch of ['codex/bingo-moderation-hydration','codex/sonderbingo','codex/bingo-pdf-numeric-wildcards','codex/bingo-ui-media-import','codex/bingo-matching-hydration','codex/bingo-v3-ux']){
  const approved={...environment,DEPLOYMENT_BRANCH:branch,DEPLOYMENT_REF:'refs/heads/'+branch};
  assert.ok(eveningPreviewVariables(approved).every(v=>v.gitBranch===branch&&v.target.join()==='preview'));
  assert.throws(()=>eveningPreviewVariables({...approved,DATABASE_URL:approved.DATABASE_URL.replace('bingo_evening_review','neondb')}));
  assert.throws(()=>eveningPreviewVariables({...approved,DEPLOYMENT_ENV:'production'}));
  assert.throws(()=>eveningPreviewVariables({...approved,DEPLOYMENT_BRANCH:branch+'-other'}));
 }
});

test('Binglöckchen preparation has its own exact Preview identity and database overrides',()=>{
 const branch='codex/bingloeckchen-preparation';
 const auth=centralPreviewAuthVariable(branch,[]);assert.ok(auth);assert.equal(auth.gitBranch,branch);assert.deepEqual(auth.target,['preview']);
 for(const v of eveningPreviewVariables({...environment,DEPLOYMENT_BRANCH:branch,DEPLOYMENT_REF:'refs/heads/'+branch}))assert.equal(v.gitBranch,branch);
 assert.throws(()=>centralPreviewAuthVariable('codex/bingloeckchen-other',[]));
});

test('event operations uses its own exact Preview identity and cannot configure Production',()=>{
 const branch='codex/bingo-event-operations',auth=centralPreviewAuthVariable(branch,[]);
 assert.ok(auth);assert.equal(auth.gitBranch,branch);assert.deepEqual(auth.target,['preview']);
 const env={...environment,DEPLOYMENT_BRANCH:branch,DEPLOYMENT_REF:'refs/heads/'+branch};
 assert.ok(eveningPreviewVariables(env).every(v=>v.gitBranch===branch&&v.target.join()==='preview'));
 assert.throws(()=>eveningPreviewVariables({...env,DEPLOYMENT_ENV:'production'}));
 assert.throws(()=>eveningPreviewVariables({...env,DATABASE_URL:env.DATABASE_URL.replace('bingo_evening_review','neondb')}));
 assert.throws(()=>centralPreviewAuthVariable(branch+'-other',[]));
});

test('V3 uses only an exact synthetic Preview branch configuration',()=>{
 const branch='codex/bingo-v3-ux', auth=centralPreviewAuthVariable(branch,[]);
 assert.ok(auth);assert.equal(auth.gitBranch,branch);assert.deepEqual(auth.target,['preview']);
 assert.throws(()=>centralPreviewAuthVariable(branch+'-foreign',[]));
});
