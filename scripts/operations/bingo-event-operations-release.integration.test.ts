import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from 'pg';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {migrationFiles} from './production-preflight';
import {DIAGNOSTIC_COLUMNS_SQL,DIAGNOSTIC_CATALOG_SQL,SCHEMA_OBJECTS_SQL} from './production-preflight-schema';
import {testEventOperationsDelta} from './bingo-event-operations-release-delta';
import {eventOperationsDeltaEvidence} from './bingo-event-operations-release-plan';

test('PostgreSQL exact event-operations delta, immutable rows, compatibility and safe rollback',{skip:!process.env.EVENT_OPERATIONS_TEST_DATABASE_URL,timeout:180000},async()=>{
 const target=new URL(process.env.EVENT_OPERATIONS_TEST_DATABASE_URL!);
 assert.equal(target.hostname,'127.0.0.1');assert.equal(target.pathname,'/editorial_import_ci');
 const control=new Client({connectionString:target.toString()});await control.connect();
 // Fixed Review identity on this disposable localhost service only. CREATE refuses an existing DB.
 const name='bingo_event_operations_ci';
 await control.query(`CREATE DATABASE ${name}`);
 try{
  const sql=(input:string)=>execFileSync('psql',['--no-psqlrc','--set','ON_ERROR_STOP=1','-h',target.hostname,'-p',target.port||'5432','-U',decodeURIComponent(target.username),'-d',name,'-Atq'],{input,encoding:'utf8',env:{...process.env,PGPASSWORD:decodeURIComponent(target.password)},maxBuffer:32*1024*1024,timeout:60000,stdio:['pipe','pipe','pipe']});
  const major=Number(sql('SHOW server_version_num').trim().slice(0,2));assert.ok([17,18].includes(major));if(process.env.CI==='true')assert.equal(major,17);
  sql(readFileSync('scripts/operations/schema-reference/prehistory.sql','utf8'));
  const base='53640c9e96d1ef9f958860850ba40e046dc1b711',manifest=migrationFiles(base);
  for(const file of manifest.filter(f=>f.name!=='0_init'))sql(execFileSync('git',['show',`${base}:prisma/migrations/${file.name}/migration.sql`],{encoding:'utf8'}));
  const query=(s:string)=>JSON.parse(sql(s));
  const baseline={baselineSha:base,manifest:manifest.map(({name,checksum})=>({name,checksum})),major,columns:query(DIAGNOSTIC_COLUMNS_SQL),catalog:query(DIAGNOSTIC_CATALOG_SQL),objects:query(SCHEMA_OBJECTS_SQL)};
  assert.equal(eventOperationsDeltaEvidence(testEventOperationsDelta(sql,query,baseline)),true);
 }finally{await control.query(`DROP DATABASE ${name} WITH (FORCE)`);await control.end();}
});
