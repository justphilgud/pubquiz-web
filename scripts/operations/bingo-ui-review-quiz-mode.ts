import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import type {Client} from 'pg';

/** Review bootstrap only, inside the caller's identity-guarded transaction. */
export async function ensureReviewQuizMode(db:Client){
 const sql=readFileSync('prisma/migrations/20261119150000_add_quiz_mode/migration.sql','utf8').replaceAll('\r\n','\n');
 assert.equal(createHash('sha256').update(sql).digest('hex'),'aa1a6bbe4778efb0250938747a68b32f135bf0601bd89be94a22c3ac63b6e564');
 assert.equal((await db.query('SELECT current_database() name')).rows[0].name,'bingo_evening_review');
 await db.query('LOCK TABLE pubquiz.quiz IN ACCESS EXCLUSIVE MODE');
 const columns=await db.query("SELECT data_type,character_maximum_length,is_nullable,column_default FROM information_schema.columns WHERE table_schema='pubquiz' AND table_name='quiz' AND column_name='quiz_modus'");
 const definition=async()=>(await db.query("SELECT pg_get_constraintdef(oid) definition FROM pg_constraint WHERE conrelid='pubquiz.quiz'::regclass AND conname='quiz_modus_valid'")).rows;
 const digest=async()=>(await db.query("SELECT md5(coalesce(jsonb_agg(to_jsonb(q)-'quiz_modus' ORDER BY quiz_id)::text,'null')) digest FROM pubquiz.quiz q")).rows[0].digest;
 const before=await digest();
 if(!columns.rowCount){assert.equal((await definition()).length,0);await db.query(sql);}
 const current=(await db.query("SELECT data_type,character_maximum_length,is_nullable,column_default FROM information_schema.columns WHERE table_schema='pubquiz' AND table_name='quiz' AND column_name='quiz_modus'")).rows;
 assert.deepEqual(current,[{data_type:'character varying',character_maximum_length:16,is_nullable:'NO',column_default:"'VARIED'::character varying"}]);
 // Independent canonical rendering of the historical CHECK; no permissive substring comparison.
 await db.query("CREATE TEMP TABLE bingo_ui_quiz_mode_probe(quiz_modus varchar(16) NOT NULL DEFAULT 'VARIED',CHECK(quiz_modus IN ('VARIED','THEMED'))) ON COMMIT DROP");
 const expected=(await db.query("SELECT pg_get_constraintdef(oid) definition FROM pg_constraint WHERE conrelid='pg_temp.bingo_ui_quiz_mode_probe'::regclass AND contype='c'")).rows;
 assert.deepEqual(await definition(),expected);assert.equal(await digest(),before);
 if(!columns.rowCount)assert.equal((await db.query("SELECT count(*)::int n FROM pubquiz.quiz WHERE quiz_modus<>'VARIED'")).rows[0].n,0);
}
