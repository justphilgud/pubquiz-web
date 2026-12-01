import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {MEDIA_VARIANT_SQL,MEDIA_VARIANT_MIGRATION} from './bingo-media-variant-release-plan';
import {compareFullSchema,DIAGNOSTIC_COLUMNS_SQL,DIAGNOSTIC_CATALOG_SQL,SCHEMA_OBJECTS_SQL,type SchemaEvidence} from './production-preflight-schema';

export const OLD_VARIANT_CHECK="CHECK (((variant)::text ~ '^[a-z_]{1,80}$'::text))";
export const NEW_VARIANT_CHECK="CHECK (((variant)::text ~ '^[a-z_][a-z0-9_]{0,79}$'::text))";
export const VARIANT_CONSTRAINT='bingo_matching_assets_variant_check';

/** Literal delta only; called inside the disposable PostgreSQL schema builder. */
export function testMediaVariantDelta(sql:(s:string)=>string,query:(s:string)=>unknown,baseline:SchemaEvidence){
 const read=()=>({major:17,columns:query(DIAGNOSTIC_COLUMNS_SQL),catalog:query(DIAGNOSTIC_CATALOG_SQL),objects:query(SCHEMA_OBJECTS_SQL)});
 const tables=(baseline.objects as {relations:{schema:string;name:string;kind:string}[]}).relations.filter(r=>r.kind==='r'&&r.name!=='_prisma_migrations');
 const quote=(s:string)=>{assert.match(s,/^[a-zA-Z_][a-zA-Z0-9_]*$/);return `"${s}"`;};
 const rows=()=>sql(tables.map(t=>`SELECT '${t.schema}.${t.name}' name,coalesce(jsonb_agg(v ORDER BY v::text),'[]')::text data FROM (SELECT to_jsonb(t) v FROM ${quote(t.schema)}.${quote(t.name)} t) s`).join(' UNION ALL ')+' ORDER BY name');
 const game='96000000-0000-4000-8000-000000000001';
 sql(`INSERT INTO pubquiz.eventreihen(eventreihe_id,name,slug) VALUES(96000,'Variant fixture','variant-fixture');INSERT INTO pubquiz.game_drafts(id,eventart,eventreihe_id,titel,updated_at) VALUES('${game}','BINGO',96000,'Preserved game',NOW());INSERT INTO pubquiz.bingo_preparations(game_id) VALUES('${game}');`);
 const insert=(variant:string,overrides:Record<string,string>={})=>{
  const values={id:"'96000000-0000-4000-8000-000000000002'",game_id:`'${game}'`,source_question_id:'1',source_media_id:'1',source_revision:`'${'a'.repeat(64)}'`,kind:"'IMAGE'",variant:`'${variant}'`,content_type:"'image/png'",sha256:`'${'b'.repeat(64)}'`,answers:"'[]'",content:"decode('01','hex')",...overrides};
  return `INSERT INTO pubquiz.bingo_matching_assets(${Object.keys(values).join(',')}) VALUES(${Object.values(values).join(',')});`;
 };
 sql(insert('original_image'));
 const before=rows();
 sql(MEDIA_VARIANT_SQL.replace(/COMMIT;\s*$/,'ROLLBACK;'));
 assert.equal(rows(),before);assert.equal(compareFullSchema(baseline,read(),baseline.baselineSha,baseline.manifest).status,'PASS');
 sql(MEDIA_VARIANT_SQL);
 assert.equal(rows(),before);
 const actual=read(),catalog=actual.catalog as {constraints:Record<string,unknown>[]},oldCatalog=baseline.catalog as typeof catalog;
 const previous=oldCatalog.constraints.filter(c=>c.name===VARIANT_CONSTRAINT),current=catalog.constraints.filter(c=>c.name===VARIANT_CONSTRAINT);
 assert.equal(previous.length,1);assert.equal(current.length,1);
 assert.ok(JSON.stringify(previous[0]).includes(OLD_VARIANT_CHECK));assert.ok(JSON.stringify(current[0]).includes(NEW_VARIANT_CHECK));
 const projected={...actual,catalog:{...catalog,constraints:catalog.constraints.map(c=>c.name===VARIANT_CONSTRAINT?previous[0]:c)}};
 assert.equal(compareFullSchema(baseline,projected,baseline.baselineSha,baseline.manifest).status,'PASS');
 const unique={id:"'96000000-0000-4000-8000-000000000003'",source_media_id:'2'};
 const succeeds=(statement:string)=>sql(`BEGIN;${statement}SET CONSTRAINTS ALL IMMEDIATE;ROLLBACK;`);
 const rejects=(statement:string)=>assert.throws(()=>succeeds(statement));
 for(const variant of ['pixel_stage_1_image','pixel_stage_2_image','pixel_stage_3_image','audio_8bit','original_image','a'.repeat(80)])succeeds(insert(variant,unique));
 for(const variant of ['2_image','IMAGE','image-path','image/path','https://invalid','', 'a'.repeat(81)])rejects(insert(variant,unique));
 const invalidAssets:Record<string,string>[]=[{kind:"'OTHER'"},{sha256:"'invalid'"},{answers:"'{}'"},{content:"decode('','hex')"},{source_question_id:'0'},{game_id:"'96000000-0000-4000-8000-000000000099'"},{content_type:"'text/html'"}];
 for(const overrides of invalidAssets)rejects(insert('pixel_stage_2_image',{...unique,...overrides}));
 rejects("UPDATE pubquiz.bingo_matching_assets SET variant='changed'");rejects('DELETE FROM pubquiz.bingo_matching_assets');
 rejects(insert('original_image',{id:unique.id})); // Unique source revision remains enforced.
 const revert=`ALTER TABLE pubquiz.bingo_matching_assets DROP CONSTRAINT ${VARIANT_CONSTRAINT};ALTER TABLE pubquiz.bingo_matching_assets ADD CONSTRAINT ${VARIANT_CONSTRAINT} CHECK(variant ~ '^[a-z_]{1,80}$');`;
 succeeds(revert); // Safe before the newly allowed slots are used.
 rejects(insert('pixel_stage_2_image',unique)+revert); // Never erase immutable data to permit rollback.
 assert.equal(rows(),before);
 return {status:'PASS',migration:MEDIA_VARIANT_MIGRATION,checksum:createHash('sha256').update(MEDIA_VARIANT_SQL).digest('hex'),rowsUnchanged:true,onlyExpectedSchemaChanges:true,oldReadersCompatible:true,constraintsEnforced:true,rollbackProbe:true,rollbackBlocksNewVariants:true,noBackfill:true};
}
