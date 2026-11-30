import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {migrationFiles} from './production-preflight';
import {verifySheetCodePlan,SHEET_CODE_SQL,SHEET_CODE_MIGRATION} from './bingo-sheet-code-release-plan';
test('sheet code plan pins exact baseline, complete migration and schema bytes and rejects tampering',()=>{
 const plan=JSON.parse(execFileSync('git',['show','585498249c4d6e241e2c75fcb2226b0743819abd:release/plan.json'],{encoding:'utf8'})),baseline='9ae07c1279d8cee541336c74e32e376e221b6c91',candidate='f'.repeat(40),before=migrationFiles(baseline),beforeSchema=execFileSync('git',['show',baseline+':prisma/schema.prisma'],{encoding:'utf8'}),schema=execFileSync('git',['show','585498249c4d6e241e2c75fcb2226b0743819abd:prisma/schema.prisma'],{encoding:'utf8'});
 const checksum=createHash('sha256').update(SHEET_CODE_SQL).digest('hex'),after=[...before,{name:SHEET_CODE_MIGRATION,checksum}];
 assert.equal(readFileSync('prisma/migrations/'+SHEET_CODE_MIGRATION+'/migration.sql','utf8').replaceAll('\r\n','\n'),SHEET_CODE_SQL);
 assert.equal(verifySheetCodePlan(plan,baseline,candidate,before,after,beforeSchema,schema).kind,'BINGO_SHEET_CODES');
 for(const changed of [{...plan,baselineSha:candidate},{...plan,migrationCount:83},{...plan,unexpected:true}])assert.throws(()=>verifySheetCodePlan(changed,baseline,candidate,before,after,beforeSchema,schema));
 assert.throws(()=>verifySheetCodePlan(plan,baseline,candidate,before,after,beforeSchema,schema+' '));
 assert.throws(()=>verifySheetCodePlan(plan,baseline,candidate,before,after.slice(0,-1),beforeSchema,schema));
 assert.throws(()=>verifySheetCodePlan(plan,candidate,candidate,before,after,beforeSchema,schema));
});
