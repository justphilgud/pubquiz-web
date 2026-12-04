import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {EVENT_OPERATIONS_SQL,EVENT_OPERATIONS_MIGRATION} from './bingo-event-operations-release-plan';
import {compareFullSchema,DIAGNOSTIC_COLUMNS_SQL,DIAGNOSTIC_CATALOG_SQL,SCHEMA_OBJECTS_SQL,type SchemaEvidence} from './production-preflight-schema';

/** Schema rollback is never automatic after an alias may have been published. */
export const EVENT_OPERATIONS_ROLLBACK=`DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pubquiz.game_drafts)
 OR EXISTS(SELECT 1 FROM pubquiz.eventreihen WHERE veranstaltungsort IS NOT NULL)
 OR EXISTS(SELECT 1 FROM pubquiz.game_public_events WHERE image_url IS NOT NULL)
 THEN RAISE EXCEPTION 'EVENT_OPERATIONS_ROLLBACK_REQUIRES_REVIEW'; END IF;
END $$;
ALTER TABLE pubquiz.game_drafts DROP COLUMN public_id;
ALTER TABLE pubquiz.eventreihen DROP COLUMN veranstaltungsort;
ALTER TABLE pubquiz.game_public_events DROP COLUMN image_url;`;

/** Runs exclusively in the disposable protected schema builder, never Production. */
export function testEventOperationsDelta(sql:(s:string)=>string,query:(s:string)=>unknown,baseline:SchemaEvidence){
 const read=()=>({major:baseline.major,columns:query(DIAGNOSTIC_COLUMNS_SQL),catalog:query(DIAGNOSTIC_CATALOG_SQL),objects:query(SCHEMA_OBJECTS_SQL)});
 const tables=(baseline.objects as {relations:{schema:string;name:string;kind:string}[]}).relations.filter(r=>r.kind==='r'&&r.name!=='_prisma_migrations');
 const quote=(s:string)=>{assert.match(s,/^[a-zA-Z_][a-zA-Z0-9_]*$/);return `"${s}"`;};
 const rows=(after=false)=>sql(tables.map(t=>`SELECT '${t.schema}.${t.name}' name,coalesce(jsonb_agg(v ORDER BY v::text),'[]')::text data FROM (SELECT to_jsonb(t)${after&&t.name==='game_drafts'?"-'public_id'":after&&t.name==='eventreihen'?"-'veranstaltungsort'":after&&t.name==='game_public_events'?"-'image_url'":''} v FROM ${quote(t.schema)}.${quote(t.name)} t) s`).join(' UNION ALL ')+' ORDER BY name');
 const game='98000000-0000-4000-8000-000000000001';
 sql(`INSERT INTO pubquiz.eventreihen(eventreihe_id,name,slug) VALUES(98000,'Operations fixture','operations-fixture');INSERT INTO pubquiz.game_drafts(id,eventart,eventreihe_id,titel,updated_at) VALUES('${game}','BINGO',98000,'Preserved game',NOW());INSERT INTO pubquiz.bingo_preparations(game_id) VALUES('${game}');`);
 const before=rows();
 sql(EVENT_OPERATIONS_SQL.replace(/COMMIT;\s*$/,'ROLLBACK;'));
 assert.equal(rows(),before);assert.equal(compareFullSchema(baseline,read(),baseline.baselineSha,baseline.manifest).status,'PASS');
 sql(EVENT_OPERATIONS_SQL);assert.equal(rows(true),before);
 const alias=sql(`SELECT public_id FROM pubquiz.game_drafts WHERE id='${game}'`).trim();assert.match(alias,/^[1-9]\d*$/);
 sql(`BEGIN;UPDATE pubquiz.game_drafts SET titel='Renamed' WHERE id='${game}';SELECT public_id FROM pubquiz.game_drafts WHERE id='${game}';ROLLBACK;`);
 assert.equal(sql(`SELECT public_id FROM pubquiz.game_drafts WHERE id='${game}'`).trim(),alias);
 const rejects=(s:string)=>assert.throws(()=>sql(`BEGIN;${s}SET CONSTRAINTS ALL IMMEDIATE;ROLLBACK;`));
 rejects(`UPDATE pubquiz.game_drafts SET public_id=0 WHERE id='${game}';`);
 rejects(`INSERT INTO pubquiz.game_drafts(id,public_id,eventart,eventreihe_id,titel,updated_at) VALUES(gen_random_uuid(),${alias},'BINGO',98000,'Duplicate',NOW());`);
 rejects(`UPDATE pubquiz.eventreihen SET veranstaltungsort=repeat('x',201) WHERE eventreihe_id=98000;`);
 rejects(`INSERT INTO pubquiz.game_public_events(game_id,title,image_url) VALUES('${game}','Public',repeat('x',2049));`);
 rejects(EVENT_OPERATIONS_ROLLBACK);
 assert.equal(sql(`SELECT id::text||'|'||titel FROM pubquiz.game_drafts WHERE id='${game}'`).trim(),`${game}|Preserved game`);
 // Only in this disposable builder: reverse the exact delta to detect hidden catalog changes.
 sql('ALTER TABLE pubquiz.game_drafts DROP COLUMN public_id;ALTER TABLE pubquiz.eventreihen DROP COLUMN veranstaltungsort;ALTER TABLE pubquiz.game_public_events DROP COLUMN image_url;');
 assert.equal(compareFullSchema(baseline,read(),baseline.baselineSha,baseline.manifest).status,'PASS');assert.equal(rows(),before);
 sql(EVENT_OPERATIONS_SQL);assert.equal(rows(true),before);
 return {status:'PASS',migration:EVENT_OPERATIONS_MIGRATION,checksum:createHash('sha256').update(EVENT_OPERATIONS_SQL).digest('hex'),rowsUnchanged:true,onlyExpectedSchemaChanges:true,oldReadersCompatible:true,rollbackBlocksAliases:true,constraintsEnforced:true,rollbackProbe:true,stableAliases:true};
}
