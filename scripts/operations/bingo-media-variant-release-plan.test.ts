import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {migrationFiles} from './production-preflight';
import {verifyFeaturePlan} from './feature-release-plan';
import {MEDIA_VARIANT_SQL,MEDIA_VARIANT_MIGRATION,mediaVariantDeltaEvidence} from './bingo-media-variant-release-plan';
import {mediaVariantPreviewConnection} from './apply-bingo-media-variant-preview';

test('only the exact media-slot constraint delta is accepted; unknown SQL and schema remain blocked',()=>{
 const base='a1e6bdeb7ba3ca04e57d8d647bed829ee2fa7e9a',candidate='b'.repeat(40),before=migrationFiles(base);
 // This historical delta test must not consume a later feature's current plan.
 const schema=execFileSync('git',['show',`${base}:prisma/schema.prisma`],{encoding:'utf8'}),plan=JSON.parse(execFileSync('git',['show','3e1bcee2e5e70f004c15cf1223afb1f39331c617:release/plan.json'],{encoding:'utf8'}));
 const after=[...before,{name:MEDIA_VARIANT_MIGRATION,checksum:createHash('sha256').update(MEDIA_VARIANT_SQL).digest('hex')}];
 assert.equal(readFileSync(`prisma/migrations/${MEDIA_VARIANT_MIGRATION}/migration.sql`,'utf8').replaceAll('\r\n','\n'),MEDIA_VARIANT_SQL);
 assert.equal(verifyFeaturePlan(plan,base,candidate,before,after,schema,schema).kind,'BINGO_MEDIA_VARIANTS');
 for(const change of [{...plan,unknown:true},{...plan,baselineSha:candidate},{...plan,migrationCount:85},{...plan,kind:'NO_DELTA'}])assert.throws(()=>verifyFeaturePlan(change,base,candidate,before,after,schema,schema));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before,after,schema,schema+'\n'));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before,[...after.slice(0,-1),{...after.at(-1)!,checksum:'0'.repeat(64)}],schema,schema));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before,[...after,{name:'unexpected',checksum:'0'.repeat(64)}],schema,schema));
 assert.throws(()=>verifyFeaturePlan(plan,base,candidate,before.slice(1),after,schema,schema));
 const evidence={status:'PASS',migration:MEDIA_VARIANT_MIGRATION,checksum:after.at(-1)!.checksum,rowsUnchanged:true,onlyExpectedSchemaChanges:true,oldReadersCompatible:true,constraintsEnforced:true,rollbackProbe:true,rollbackBlocksNewVariants:true,noBackfill:true};
 assert.equal(mediaVariantDeltaEvidence(evidence),true);
 for(const key of Object.keys(evidence))assert.equal(mediaVariantDeltaEvidence({...evidence,[key]:false}),false);
});

test('Review migration refuses Production, other branches, hosts, databases and repository before connecting',()=>{
 const env={GITHUB_ACTIONS:'true',DEPLOYMENT_BRANCH:'codex/bingo-ui-media-import',DEPLOYMENT_ENV:'preview',DEPLOYMENT_EVENT:'workflow_dispatch',DEPLOYMENT_REF:'refs/heads/codex/bingo-ui-media-import',DEPLOYMENT_REPOSITORY:'justphilgud/pubquiz-web',EXPECTED_DATABASE_HOST:'ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech',EXPECTED_DATABASE_NAME:'bingo_evening_review',EXPECTED_DATABASE_BRANCH:'ep-holy-term-baa881iq',DATABASE_URL:'postgresql://unused:unused@ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech/bingo_evening_review'};
 assert.match(mediaVariantPreviewConnection(env),/@ep-holy-term-baa881iq\.c-8/);
 for(const overrides of [{GITHUB_ACTIONS:'false'},{DEPLOYMENT_BRANCH:'main'},{DEPLOYMENT_REF:'refs/heads/main'},{DEPLOYMENT_ENV:'production'},{DEPLOYMENT_EVENT:'push'},{DEPLOYMENT_REPOSITORY:'other/repo'},{DATABASE_URL:'postgresql://unused:unused@localhost/bingo_evening_review'},{DATABASE_URL:env.DATABASE_URL.replace('bingo_evening_review','neondb')}])assert.throws(()=>mediaVariantPreviewConnection({...env,...overrides}));
});
