import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {VIDEO_SQL,VIDEO_MIGRATION} from './bingo-video-template-release-plan';
import {compareFullSchema,DIAGNOSTIC_COLUMNS_SQL,DIAGNOSTIC_CATALOG_SQL,SCHEMA_OBJECTS_SQL,type SchemaEvidence} from './production-preflight-schema';
export function testVideoTemplateDelta(sql:(s:string)=>string,query:(s:string)=>unknown,baseline:SchemaEvidence){
 const read=()=>({major:17,columns:query(DIAGNOSTIC_COLUMNS_SQL),catalog:query(DIAGNOSTIC_CATALOG_SQL),objects:query(SCHEMA_OBJECTS_SQL)});
 const all=(excluded:boolean)=>sql("SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY vorlage_id),'[]')::text FROM pubquiz.frage_vorlagen t"+(excluded?" WHERE code<>'video'":""));
 const before=all(false);assert.equal(before,all(true));
 sql('BEGIN;\n'+VIDEO_SQL+'\nROLLBACK;');assert.equal(all(false),before);
 sql(VIDEO_SQL);assert.equal(all(true),before);
 assert.equal(sql("SELECT count(*) FROM pubquiz.frage_vorlagen WHERE code='video' AND name='Video' AND slide_typ='video_guess'").trim(),'1');
 const after=all(false);sql(VIDEO_SQL);assert.equal(all(false),after);
 assert.equal(compareFullSchema(baseline,read(),baseline.baselineSha,baseline.manifest).status,'PASS');
 return {status:'PASS',migration:VIDEO_MIGRATION,checksum:createHash('sha256').update(VIDEO_SQL).digest('hex'),rowsUnchanged:true,schemaUnchanged:true,onlyExpectedRow:true,rollbackProbe:true,idempotent:true};
}
