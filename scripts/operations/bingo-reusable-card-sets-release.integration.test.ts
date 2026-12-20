import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from 'pg';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {migrationFiles} from './production-preflight';
import {DIAGNOSTIC_COLUMNS_SQL,DIAGNOSTIC_CATALOG_SQL,SCHEMA_OBJECTS_SQL} from './production-preflight-schema';
import {testReusableCardSetsDelta} from './bingo-reusable-card-sets-release-delta';
import {reusableCardSetsDeltaEvidence} from './bingo-reusable-card-sets-release-plan';

test('PostgreSQL reusable card sets: 120 original, 71 active, immutable IDs, range and scope constraints',{skip:!process.env.EVENT_OPERATIONS_TEST_DATABASE_URL,timeout:180000},async()=>{
 const target=new URL(process.env.EVENT_OPERATIONS_TEST_DATABASE_URL!);
 assert.equal(target.hostname,'127.0.0.1');assert.equal(target.pathname,'/editorial_import_ci');
 const control=new Client({connectionString:target.toString()});await control.connect();
 const name='bingo_reusable_card_sets_ci';await control.query('CREATE DATABASE '+name);
 try{
  const sql=(input:string)=>execFileSync('psql',['--no-psqlrc','--set','ON_ERROR_STOP=1','-h',target.hostname,'-p',target.port||'5432','-U',decodeURIComponent(target.username),'-d',name,'-Atq'],{input,encoding:'utf8',env:{...process.env,PGPASSWORD:decodeURIComponent(target.password)},maxBuffer:32*1024*1024,timeout:60000,stdio:['pipe','pipe','pipe']});
  sql(readFileSync('scripts/operations/schema-reference/prehistory.sql','utf8'));
  const base='5e3f08c4d4d1c516e256b86fa0407ab2a8c566c8',manifest=migrationFiles(base);
  for(const file of manifest.filter(f=>f.name!=='0_init'))sql(execFileSync('git',['show',base+':prisma/migrations/'+file.name+'/migration.sql'],{encoding:'utf8'}));
  const query=(s:string)=>JSON.parse(sql(s));
  const baseline={baselineSha:base,manifest:manifest.map(({name,checksum})=>({name,checksum})),major:17,columns:query(DIAGNOSTIC_COLUMNS_SQL),catalog:query(DIAGNOSTIC_CATALOG_SQL),objects:query(SCHEMA_OBJECTS_SQL)};
  assert.equal(reusableCardSetsDeltaEvidence(testReusableCardSetsDelta(sql,query,baseline)),true);
 }finally{await control.query('DROP DATABASE '+name+' WITH (FORCE)');await control.end();}
});
