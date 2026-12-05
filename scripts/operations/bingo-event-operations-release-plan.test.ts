import {eventOperationsPreviewConnection} from './apply-bingo-event-operations-preview';
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {migrationFiles} from './production-preflight';
import {verifyFeaturePlan} from './feature-release-plan';
import {EVENT_OPERATIONS_SQL,EVENT_OPERATIONS_MIGRATION,eventOperationsDeltaEvidence} from './bingo-event-operations-release-plan';

test('only the exact additive event-operations delta is accepted; unknown SQL and schema remain blocked',()=>{
 const base='53640c9e96d1ef9f958860850ba40e046dc1b711',candidate='35f4774e4262a9db2de927db8933eb1104574edf',before=migrationFiles(base);
 const read=(revision:string,path:string)=>execFileSync('git',['show',`${revision}:${path}`],{encoding:'utf8'});
 const schema=read(base,'prisma/schema.prisma'),plan=JSON.parse(read(candidate,'release/plan.json')),afterSchema=read(candidate,'prisma/schema.prisma');
 const after=[...before,{name:EVENT_OPERATIONS_MIGRATION,checksum:createHash('sha256').update(EVENT_OPERATIONS_SQL).digest('hex')}];
 assert.equal(readFileSync(`prisma/migrations/${EVENT_OPERATIONS_MIGRATION}/migration.sql`,'utf8').replaceAll('\r\n','\n'),EVENT_OPERATIONS_SQL);
 assert.equal(verifyFeaturePlan(plan,base,candidate,before,after,schema,afterSchema).kind,'BINGO_EVENT_OPERATIONS');
 for(const change of [{...plan,unknown:true},{...plan,baselineSha:candidate},{...plan,migrationCount:85},{...plan,kind:'NO_DELTA'}])assert.throws(()=>verifyFeaturePlan(change,base,candidate,before,after,schema,afterSchema));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before,after,schema,afterSchema+'\n'));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before,[...after.slice(0,-1),{...after.at(-1)!,checksum:'0'.repeat(64)}],schema,afterSchema));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before,[...after,{name:'unexpected',checksum:'0'.repeat(64)}],schema,afterSchema));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before.slice(1),after,schema,afterSchema));
 const evidence={status:'PASS',migration:EVENT_OPERATIONS_MIGRATION,checksum:after.at(-1)!.checksum,rowsUnchanged:true,onlyExpectedSchemaChanges:true,oldReadersCompatible:true,constraintsEnforced:true,rollbackProbe:true,rollbackBlocksAliases:true,stableAliases:true};
 assert.equal(eventOperationsDeltaEvidence(evidence),true);
 for(const key of Object.keys(evidence))assert.equal(eventOperationsDeltaEvidence({...evidence,[key]:false}),false);
});


test('event operations migration is pinned to the exact approved isolated context before connecting',()=>{
 const env={GITHUB_ACTIONS:'true',DEPLOYMENT_BRANCH:'codex/bingo-event-operations',DEPLOYMENT_ENV:'preview',DEPLOYMENT_EVENT:'workflow_dispatch',DEPLOYMENT_REF:'refs/heads/codex/bingo-event-operations',DEPLOYMENT_REPOSITORY:'justphilgud/pubquiz-web',EXPECTED_DATABASE_HOST:'ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech',EXPECTED_DATABASE_NAME:'bingo_evening_review',EXPECTED_DATABASE_BRANCH:'ep-holy-term-baa881iq',DATABASE_URL:'postgresql://unused:unused@ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech/bingo_evening_review'};
 assert.match(eventOperationsPreviewConnection(env),/@ep-holy-term-baa881iq\.c-8/);
 for(const change of [{GITHUB_ACTIONS:'false'},{DEPLOYMENT_ENV:'production'},{DEPLOYMENT_BRANCH:'main'},{DEPLOYMENT_REF:'refs/heads/main'},{DEPLOYMENT_REPOSITORY:'other/repo'},{DATABASE_URL:env.DATABASE_URL.replace('bingo_evening_review','neondb')}])assert.throws(()=>eventOperationsPreviewConnection({...env,...change}));
});
