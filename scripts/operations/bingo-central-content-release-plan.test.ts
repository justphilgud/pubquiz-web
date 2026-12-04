import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {migrationFiles} from './production-preflight';
import {verifyFeaturePlan} from './feature-release-plan';
import {CENTRAL_CONTENT_SQL,CENTRAL_CONTENT_MIGRATION,centralContentDeltaEvidence} from './bingo-central-content-release-plan';
import {centralContentPreviewConnection} from './apply-bingo-central-content-preview';

test('only the exact additive central-content delta is accepted; unknown SQL and schema remain blocked',()=>{
 const base='d7e43f0e649168e80e568df0d5f861a5b9b88e0e',candidate='b'.repeat(40),before=migrationFiles(base);
 // This historical delta test must not consume a later feature's current plan.
 const released='055e86054ee85eb9db202935886beb19058848a3';
 const schema=execFileSync('git',['show',`${base}:prisma/schema.prisma`],{encoding:'utf8'}),plan=JSON.parse(execFileSync('git',['show',`${released}:release/plan.json`],{encoding:'utf8'})),afterSchema=execFileSync('git',['show',`${released}:prisma/schema.prisma`],{encoding:'utf8'});
 const after=[...before,{name:CENTRAL_CONTENT_MIGRATION,checksum:createHash('sha256').update(CENTRAL_CONTENT_SQL).digest('hex')}];
 assert.equal(readFileSync(`prisma/migrations/${CENTRAL_CONTENT_MIGRATION}/migration.sql`,'utf8').replaceAll('\r\n','\n'),CENTRAL_CONTENT_SQL);
 assert.equal(verifyFeaturePlan(plan,base,candidate,before,after,schema,afterSchema).kind,'BINGO_CENTRAL_CONTENT');
 for(const change of [{...plan,unknown:true},{...plan,baselineSha:candidate},{...plan,migrationCount:85},{...plan,kind:'NO_DELTA'}])assert.throws(()=>verifyFeaturePlan(change,base,candidate,before,after,schema,afterSchema));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before,after,schema,afterSchema+'\n'));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before,[...after.slice(0,-1),{...after.at(-1)!,checksum:'0'.repeat(64)}],schema,afterSchema));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before,[...after,{name:'unexpected',checksum:'0'.repeat(64)}],schema,afterSchema));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before.slice(1),after,schema,afterSchema));
 const evidence={status:'PASS',migration:CENTRAL_CONTENT_MIGRATION,checksum:after.at(-1)!.checksum,rowsUnchanged:true,onlyExpectedSchemaChanges:true,oldReadersCompatible:true,constraintsEnforced:true,rollbackProbe:true,rollbackBlocksUsedContent:true,noBackfill:true};
 assert.equal(centralContentDeltaEvidence(evidence),true);
 for(const key of Object.keys(evidence))assert.equal(centralContentDeltaEvidence({...evidence,[key]:false}),false);
});

test('Review migration refuses Production, other branches, hosts, databases and repository before connecting',()=>{
 const env={GITHUB_ACTIONS:'true',DEPLOYMENT_BRANCH:'codex/bingo-central-content',DEPLOYMENT_ENV:'preview',DEPLOYMENT_EVENT:'workflow_dispatch',DEPLOYMENT_REF:'refs/heads/codex/bingo-central-content',DEPLOYMENT_REPOSITORY:'justphilgud/pubquiz-web',EXPECTED_DATABASE_HOST:'ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech',EXPECTED_DATABASE_NAME:'bingo_evening_review',EXPECTED_DATABASE_BRANCH:'ep-holy-term-baa881iq',DATABASE_URL:'postgresql://unused:unused@ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech/bingo_evening_review'};
 assert.match(centralContentPreviewConnection(env),/@ep-holy-term-baa881iq\.c-8/);
 for(const overrides of [{GITHUB_ACTIONS:'false'},{DEPLOYMENT_BRANCH:'main'},{DEPLOYMENT_REF:'refs/heads/main'},{DEPLOYMENT_ENV:'production'},{DEPLOYMENT_EVENT:'push'},{DEPLOYMENT_REPOSITORY:'other/repo'},{DATABASE_URL:'postgresql://unused:unused@localhost/bingo_evening_review'},{DATABASE_URL:env.DATABASE_URL.replace('bingo_evening_review','neondb')}])assert.throws(()=>centralContentPreviewConnection({...env,...overrides}));
});
