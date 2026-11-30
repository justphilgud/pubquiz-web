import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {migrationFiles} from './production-preflight';
import {verifyFeaturePlan} from './feature-release-plan';
import {NUMERIC_WILDCARD_SQL,NUMERIC_WILDCARD_MIGRATION,numericWildcardDeltaEvidence} from './bingo-numeric-wildcard-release-plan';

test('numeric wildcard plan admits only the exact reviewed delta and original Production baseline',()=>{
 // This is a historical delta contract. Later feature PRs carry their own plan.
 const released='5449b28e740ae2be2e407dcf6c7f607b2bf723ea';
 const plan=JSON.parse(execFileSync('git',['show',released+':release/plan.json'],{encoding:'utf8'})),baseline='458567cfdd2bb96cedf8dba177189a6031b677b6',candidate='f'.repeat(40),before=migrationFiles(baseline),beforeSchema=execFileSync('git',['show',baseline+':prisma/schema.prisma'],{encoding:'utf8'}),schema=execFileSync('git',['show',released+':prisma/schema.prisma'],{encoding:'utf8'});
 const checksum=createHash('sha256').update(NUMERIC_WILDCARD_SQL).digest('hex'),after=[...before,{name:NUMERIC_WILDCARD_MIGRATION,checksum}];
 assert.equal(readFileSync(`prisma/migrations/${NUMERIC_WILDCARD_MIGRATION}/migration.sql`,'utf8').replaceAll('\r\n','\n'),NUMERIC_WILDCARD_SQL);
 assert.equal(verifyFeaturePlan(plan,baseline,candidate,before,after,beforeSchema,schema).kind,'BINGO_NUMERIC_WILDCARDS');
 for(const bad of [{...plan,baselineSha:candidate},{...plan,migrationCount:84},{...plan,unknown:true}])assert.throws(()=>verifyFeaturePlan(bad,baseline,candidate,before,after,beforeSchema,schema));
 assert.throws(()=>verifyFeaturePlan(plan,baseline,candidate,before,after,beforeSchema,schema+' '));
 assert.throws(()=>verifyFeaturePlan(plan,baseline,candidate,before,[...after.slice(0,-1),{...after.at(-1)!,checksum:'0'.repeat(64)}],beforeSchema,schema));
 assert.equal(numericWildcardDeltaEvidence({status:'PASS',migration:NUMERIC_WILDCARD_MIGRATION}),false);
});
