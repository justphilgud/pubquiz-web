import {MEME_ARCHIVE_EXECUTABLE_SQL,reviewMemeArchiveExecutables} from './meme-archive-backup-policy';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {generateCard} from '../../app/bingo/core/cards';
import {REUSABLE_MIGRATION,REUSABLE_SQL} from './bingo-reusable-card-sets-release-plan';
import {compareFullSchema,DIAGNOSTIC_COLUMNS_SQL,DIAGNOSTIC_CATALOG_SQL,SCHEMA_OBJECTS_SQL,type SchemaEvidence} from './production-preflight-schema';

/** Exact migration test on a disposable, reconstructed PostgreSQL baseline. */
export function testReusableCardSetsDelta(sql:(s:string)=>string,query:(s:string)=>unknown,baseline:SchemaEvidence){
 const read=()=>({major:baseline.major,columns:query(DIAGNOSTIC_COLUMNS_SQL),catalog:query(DIAGNOSTIC_CATALOG_SQL),objects:query(SCHEMA_OBJECTS_SQL)});
 const id=()=>randomUUID(),source=id(),target=id(),foreign=id(),first=id(),second=id(),outside=id(),series=id(),run1=id(),run2=id(),code='BG-CCCCCCCCCCCC';
 const cards=Array.from({length:120},(_,i)=>{const card=generateCard(id(),Math.random);return {id:card.id,ordinal:i+1,cells:card.cells,hash:createHash('sha256').update(JSON.stringify(card.cells)).digest('hex')};});
 const literals=cards.map(c=>`('${c.id}','${series}',${c.ordinal},'${code}-${String(c.ordinal).padStart(4,'0')}','${JSON.stringify(c.cells)}','${c.hash}')`).join(',');
 sql(`BEGIN;
 INSERT INTO pubquiz.users(id,name,email,password_hash,role,updated_at) VALUES(98200,'Synthetic reuse','reuse@example.invalid','not-a-login-hash','USER',now());
 INSERT INTO pubquiz.eventreihen(eventreihe_id,name,slug) VALUES(98200,'Reuse fixture','reuse-fixture'),(98201,'Foreign fixture','reuse-foreign');
 INSERT INTO pubquiz.game_drafts(id,eventart,eventreihe_id,titel,updated_at) VALUES('${source}','BINGO',98200,'Original',now()),('${target}','BINGO',98200,'Reuse',now()),('${foreign}','BINGO',98201,'Foreign',now());
 INSERT INTO pubquiz.bingo_rounds(id,game_id,position,label,strategy) VALUES('${first}','${source}',1,'Original','NEW'),('${second}','${target}',1,'Reuse','EXISTING'),('${outside}','${foreign}',1,'Foreign','EXISTING');
 INSERT INTO pubquiz.bingo_card_series(id,game_id,origin_round_id,code,card_count,request_id,request_hash,print_snapshot,created_by) VALUES('${series}','${source}','${first}','${code}',120,'${id()}','${'a'.repeat(64)}','{"version":2}',98200);
 INSERT INTO pubquiz.bingo_cards(id,series_id,ordinal,printed_code,cells,layout_hash) VALUES ${literals};
 INSERT INTO pubquiz.bingo_round_series(round_id,series_id,game_id) VALUES('${first}','${series}','${source}');
 COMMIT;`);
 const cardDigest=()=>sql(`SELECT md5(string_agg(to_jsonb(c)::text,'' ORDER BY c.id)) FROM pubquiz.bingo_cards c WHERE c.series_id='${series}';`);
 const original=cardDigest();
 sql(REUSABLE_SQL.replace(/COMMIT;\s*$/,'ROLLBACK;'));
 assert.equal(cardDigest(),original);assert.equal(compareFullSchema(baseline,read(),baseline.baselineSha,baseline.manifest).status,'PASS');
 sql(REUSABLE_SQL);assert.equal(cardDigest(),original);
 assert.equal(reviewMemeArchiveExecutables(query(MEME_ARCHIVE_EXECUTABLE_SQL))?.bingoReusableMigrations?.[0]?.name,REUSABLE_MIGRATION);
 const rejects=(statement:string)=>assert.throws(()=>sql('BEGIN;'+statement+'SET CONSTRAINTS ALL IMMEDIATE;ROLLBACK;'));
 const attach=(round:string,game:string,from:number|null,to:number|null)=>`INSERT INTO pubquiz.bingo_round_series(round_id,series_id,game_id,active_from,active_to) VALUES('${round}','${series}','${game}',${from??'NULL'},${to??'NULL'});`;
 rejects(attach(outside,foreign,null,null));rejects(attach(second,target,120,50));rejects(attach(second,target,1,121));rejects(attach(second,target,50,null));
 sql(attach(second,target,null,null));assert.equal(sql(`SELECT count(*) FROM pubquiz.bingo_round_series rs JOIN pubquiz.bingo_cards c ON c.series_id=rs.series_id WHERE rs.round_id='${second}' AND c.ordinal BETWEEN coalesce(rs.active_from,1) AND coalesce(rs.active_to,2147483647);`).trim(),'120');
 sql(`DELETE FROM pubquiz.bingo_round_series WHERE round_id='${second}';`+attach(second,target,120,120));assert.equal(sql(`SELECT active_to-active_from+1 FROM pubquiz.bingo_round_series WHERE round_id='${second}';`).trim(),'1');
 sql(`DELETE FROM pubquiz.bingo_round_series WHERE round_id='${second}';`+attach(second,target,50,120));
 rejects(`UPDATE pubquiz.bingo_rounds SET issued_count=72 WHERE id='${second}';`);
 rejects(`UPDATE pubquiz.game_drafts SET eventreihe_id=98201 WHERE id='${target}';`);
 const freeze=(run:string,game:string,round:string)=>`INSERT INTO pubquiz.bingo_live_runs(id,game_id,round_id,eventreihe_id,status,created_by,round_snapshot,design_snapshot,visual_assets,audience_key,start_request_id,start_request_hash) VALUES('${run}','${game}','${round}',98200,'ENDED',98200,'{}','{}','{}','${id()}','${id()}','${'b'.repeat(64)}');
 INSERT INTO pubquiz.bingo_event_runs(run_id,version) VALUES('${run}',2);
 INSERT INTO pubquiz.bingo_event_round_plan(run_id,game_id,round_id,position) VALUES('${run}','${game}','${round}',1);
 INSERT INTO pubquiz.bingo_event_rounds(run_id,game_id,round_id,round_snapshot,opened_at) VALUES('${run}','${game}','${round}','{}',now());
 INSERT INTO pubquiz.bingo_event_round_cards(run_id,game_id,round_id,card_id,series_id) SELECT '${run}','${game}','${round}',c.id,c.series_id FROM pubquiz.bingo_cards c JOIN pubquiz.bingo_round_series rs ON rs.series_id=c.series_id WHERE rs.round_id='${round}' AND c.ordinal BETWEEN coalesce(rs.active_from,1) AND coalesce(rs.active_to,2147483647);`;
 sql(freeze(run1,source,first));sql(freeze(run2,target,second));
 assert.equal(sql(`SELECT count(*) FROM pubquiz.bingo_event_round_cards WHERE run_id='${run1}';`).trim(),'120');
 assert.equal(sql(`SELECT count(*)||'|'||min(c.ordinal)||'|'||max(c.ordinal) FROM pubquiz.bingo_event_round_cards f JOIN pubquiz.bingo_cards c ON c.id=f.card_id WHERE f.run_id='${run2}';`).trim(),'71|50|120');
 rejects(`INSERT INTO pubquiz.bingo_event_round_cards(run_id,game_id,round_id,card_id,series_id) VALUES('${run2}','${target}','${second}','${cards[48].id}','${series}');`);
 rejects(`DELETE FROM pubquiz.bingo_event_round_cards WHERE run_id='${run1}';`);
 assert.equal(cardDigest(),original);
 return {status:'PASS',migration:REUSABLE_MIGRATION,checksum:createHash('sha256').update(REUSABLE_SQL).digest('hex'),rowsUnchanged:true,rollbackProbe:true,completeSet:true,restrictedSet:true,constraintsEnforced:true,immutableCards:true};
}
