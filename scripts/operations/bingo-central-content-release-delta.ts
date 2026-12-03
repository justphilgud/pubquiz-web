import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {CENTRAL_CONTENT_SQL,CENTRAL_CONTENT_MIGRATION} from './bingo-central-content-release-plan';
import {compareFullSchema,DIAGNOSTIC_COLUMNS_SQL,DIAGNOSTIC_CATALOG_SQL,SCHEMA_OBJECTS_SQL,type SchemaEvidence} from './production-preflight-schema';

/** Fail closed once new content/placements/publication/archive state is in use. */
export const CENTRAL_CONTENT_ROLLBACK=`DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pubquiz.bingo_content_assignments)
 OR EXISTS(SELECT 1 FROM pubquiz.game_public_events)
 OR EXISTS(SELECT 1 FROM pubquiz.game_drafts WHERE is_content_workspace OR archived_at IS NOT NULL)
 OR EXISTS(SELECT 1 FROM pubquiz.bingo_round_templates WHERE duplicate_of IS NOT NULL)
 THEN RAISE EXCEPTION 'CENTRAL_CONTENT_ROLLBACK_REQUIRES_REVIEW'; END IF;
END $$;
DROP TABLE pubquiz.game_public_events;
DROP TABLE pubquiz.bingo_content_assignments;
ALTER TABLE pubquiz.bingo_round_templates DROP COLUMN duplicate_of;
DROP INDEX pubquiz.bingo_one_content_workspace;
ALTER TABLE pubquiz.game_drafts DROP COLUMN is_content_workspace,DROP COLUMN archived_at;`;

/** Exact literal SQL only, executed in the protected disposable PostgreSQL 17 builder. */
export function testCentralContentDelta(sql:(s:string)=>string,query:(s:string)=>unknown,baseline:SchemaEvidence){
 const read=()=>({major:17,columns:query(DIAGNOSTIC_COLUMNS_SQL),catalog:query(DIAGNOSTIC_CATALOG_SQL),objects:query(SCHEMA_OBJECTS_SQL)});
 const tables=(baseline.objects as {relations:{schema:string;name:string;kind:string}[]}).relations.filter(r=>r.kind==='r'&&r.name!=='_prisma_migrations');
 const quote=(s:string)=>{assert.match(s,/^[a-zA-Z_][a-zA-Z0-9_]*$/);return `"${s}"`;};
 const rows=(after=false)=>sql(tables.map(t=>`SELECT '${t.schema}.${t.name}' name,coalesce(jsonb_agg(v ORDER BY v::text),'[]')::text data FROM (SELECT to_jsonb(t)${after&&t.name==='game_drafts'?"-'archived_at'-'is_content_workspace'":after&&t.name==='bingo_round_templates'?"-'duplicate_of'":''} v FROM ${quote(t.schema)}.${quote(t.name)} t) s`).join(' UNION ALL ')+' ORDER BY name');
 const game='97000000-0000-4000-8000-000000000001';
 sql(`INSERT INTO pubquiz.eventreihen(eventreihe_id,name,slug) VALUES(97000,'Central fixture','central-fixture');INSERT INTO pubquiz.game_drafts(id,eventart,eventreihe_id,titel,updated_at) VALUES('${game}','BINGO',97000,'Preserved game',NOW());INSERT INTO pubquiz.bingo_preparations(game_id) VALUES('${game}');`);
 const before=rows();
 sql(CENTRAL_CONTENT_SQL.replace(/COMMIT;\s*$/,'ROLLBACK;'));
 assert.equal(rows(),before);assert.equal(compareFullSchema(baseline,read(),baseline.baselineSha,baseline.manifest).status,'PASS');
 sql(CENTRAL_CONTENT_SQL);assert.equal(rows(true),before);
 assert.equal(sql(`SELECT count(*) FROM pubquiz.game_drafts WHERE archived_at IS NOT NULL OR is_content_workspace`).trim(),'0');
 const succeeds=(s:string)=>sql(`BEGIN;${s}SET CONSTRAINTS ALL IMMEDIATE;ROLLBACK;`);
 const rejects=(s:string)=>assert.throws(()=>succeeds(s));
 rejects(`INSERT INTO pubquiz.game_public_events(game_id,title) VALUES('${game}','')`);
 rejects(`INSERT INTO pubquiz.game_public_events(game_id,title,revision) VALUES('${game}','Public',-1)`);
 rejects(`INSERT INTO pubquiz.bingo_content_assignments(id,template_id,game_id,template_revision) VALUES(gen_random_uuid(),gen_random_uuid(),'${game}',0)`);
 const publicFixture=`INSERT INTO pubquiz.game_public_events(game_id,title) VALUES('${game}','Explicit public metadata');`;
 succeeds(publicFixture);rejects(publicFixture+CENTRAL_CONTENT_ROLLBACK);
 rejects(`UPDATE pubquiz.game_drafts SET archived_at=NOW() WHERE id='${game}';`+CENTRAL_CONTENT_ROLLBACK);
 rejects(`UPDATE pubquiz.game_drafts SET is_content_workspace=true WHERE id='${game}';`+CENTRAL_CONTENT_ROLLBACK);
 sql('BEGIN;'+CENTRAL_CONTENT_ROLLBACK+'ROLLBACK;');
 assert.equal(rows(true),before);
 // Reversing the additive delta must restore the entire baseline catalog exactly,
 // proving that no unknown schema alteration is hidden alongside it.
 sql(CENTRAL_CONTENT_ROLLBACK);
 assert.equal(compareFullSchema(baseline,read(),baseline.baselineSha,baseline.manifest).status,'PASS');assert.equal(rows(),before);
 sql(CENTRAL_CONTENT_SQL);assert.equal(rows(true),before);
 return {status:'PASS',migration:CENTRAL_CONTENT_MIGRATION,checksum:createHash('sha256').update(CENTRAL_CONTENT_SQL).digest('hex'),rowsUnchanged:true,onlyExpectedSchemaChanges:true,oldReadersCompatible:true,rollbackBlocksUsedContent:true,constraintsEnforced:true,rollbackProbe:true,noBackfill:true};
}
