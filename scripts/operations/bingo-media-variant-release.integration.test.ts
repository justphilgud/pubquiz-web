import test from 'node:test';
import assert from 'node:assert/strict';
import {Client} from 'pg';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {migrationFiles} from './production-preflight';
import {DIAGNOSTIC_COLUMNS_SQL,DIAGNOSTIC_CATALOG_SQL,SCHEMA_OBJECTS_SQL} from './production-preflight-schema';
import {testMediaVariantDelta} from './bingo-media-variant-release-delta';
import {mediaVariantDeltaEvidence} from './bingo-media-variant-release-plan';
import {ensureReviewQuizMode} from './bingo-ui-review-quiz-mode';

test('PostgreSQL 17 exact constraint delta, immutable rows, compatibility and safe rollback',{skip:!process.env.MEDIA_VARIANT_TEST_DATABASE_URL,timeout:180000},async()=>{
 const target=new URL(process.env.MEDIA_VARIANT_TEST_DATABASE_URL!);
 assert.equal(process.env.CI,'true');assert.equal(target.hostname,'127.0.0.1');assert.equal(target.pathname,'/editorial_import_ci');
 const control=new Client({connectionString:target.toString()});await control.connect();
 // Fixed Review identity on this disposable localhost service only. CREATE refuses an existing DB.
 const name='bingo_evening_review';
 await control.query(`CREATE DATABASE ${name}`);
 try{
  const sql=(input:string)=>execFileSync('psql',['--no-psqlrc','--set','ON_ERROR_STOP=1','-h',target.hostname,'-p',target.port||'5432','-U',decodeURIComponent(target.username),'-d',name,'-Atq'],{input,encoding:'utf8',env:{...process.env,PGPASSWORD:decodeURIComponent(target.password)},maxBuffer:32*1024*1024,timeout:60000,stdio:['pipe','pipe','pipe']});
  assert.equal(sql('SHOW server_version_num').trim().slice(0,2),'17');
  sql(readFileSync('scripts/operations/schema-reference/prehistory.sql','utf8'));
  const base='a1e6bdeb7ba3ca04e57d8d647bed829ee2fa7e9a',manifest=migrationFiles(base);
  for(const file of manifest.filter(f=>f.name!=='0_init'))sql(execFileSync('git',['show',`${base}:prisma/migrations/${file.name}/migration.sql`],{encoding:'utf8'}));
  const query=(s:string)=>JSON.parse(sql(s));
  const baseline={baselineSha:base,manifest:manifest.map(({name,checksum})=>({name,checksum})),major:17,columns:query(DIAGNOSTIC_COLUMNS_SQL),catalog:query(DIAGNOSTIC_CATALOG_SQL),objects:query(SCHEMA_OBJECTS_SQL)};
  assert.equal(mediaVariantDeltaEvidence(testMediaVariantDelta(sql,query,baseline)),true);
  target.pathname=`/${name}`;const review=new Client({connectionString:target.toString()});await review.connect();
  try{
   await review.query("BEGIN;INSERT INTO pubquiz.quiz(quiz_id,eventreihe_id,titel) VALUES(96000,96000,'Preserved review quiz');ALTER TABLE pubquiz.quiz DROP COLUMN quiz_modus");
   await ensureReviewQuizMode(review);await review.query('COMMIT');
   assert.equal((await review.query('SELECT quiz_modus FROM pubquiz.quiz WHERE quiz_id=96000')).rows[0].quiz_modus,'VARIED');
   await review.query("BEGIN;UPDATE pubquiz.quiz SET quiz_modus='THEMED' WHERE quiz_id=96000");
   await ensureReviewQuizMode(review);await review.query('COMMIT');
   assert.equal((await review.query('SELECT quiz_modus FROM pubquiz.quiz WHERE quiz_id=96000')).rows[0].quiz_modus,'THEMED');
   await review.query('BEGIN;ALTER TABLE pubquiz.quiz ALTER COLUMN quiz_modus DROP NOT NULL');
   await assert.rejects(ensureReviewQuizMode(review));await review.query('ROLLBACK');
  }finally{await review.end();}
 }finally{await control.query(`DROP DATABASE ${name} WITH (FORCE)`);await control.end();}
});
