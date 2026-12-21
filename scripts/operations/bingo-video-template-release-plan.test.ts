import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {migrationFiles} from './production-preflight';
import {verifyFeaturePlan} from './feature-release-plan';
import {VIDEO_MIGRATION,VIDEO_SQL} from './bingo-video-template-release-plan';
import test from 'node:test';
import assert from 'node:assert/strict';

test('video template release plan allows precisely the new idempotent master data migration',()=>{
 const plan=JSON.parse(readFileSync('release/plan.json','utf8'));
 if(plan.kind!=='BINGO_VIDEO_TEMPLATE')return;
 const base=plan.baselineSha,candidate='b'.repeat(40);
 const schema=execFileSync('git',['show',`${base}:prisma/schema.prisma`],{encoding:'utf8'});
 const before=migrationFiles(base);
 const sql=readFileSync(`prisma/migrations/${VIDEO_MIGRATION}/migration.sql`,'utf8').replaceAll('\r\n','\n');
 assert.equal(sql,VIDEO_SQL);
 const after=[...before,{name:VIDEO_MIGRATION,checksum:createHash('sha256').update(sql).digest('hex')}];
 const verify=(value=plan,files=after,model=schema)=>verifyFeaturePlan(value,base,candidate,before,files,schema,model);
 assert.equal(verify().kind,'BINGO_VIDEO_TEMPLATE');
 assert.throws(()=>verify({...plan,extra:true}));
 assert.throws(()=>verify(plan,after.slice(1)));
 assert.throws(()=>verify(plan,after,schema+'\n'));
 assert.throws(()=>verify(plan,[...before,{name:VIDEO_MIGRATION,checksum:'a'.repeat(64)}]));
});
