import {createHash} from 'node:crypto';
import {NUMERIC_WILDCARD_SQL,NUMERIC_WILDCARD_MIGRATION} from './bingo-numeric-wildcard-release-plan';
import {compareFullSchema,DIAGNOSTIC_COLUMNS_SQL,DIAGNOSTIC_CATALOG_SQL,SCHEMA_OBJECTS_SQL,type SchemaEvidence} from './production-preflight-schema';
/** Executes only the literal reviewed delta in the disposable schema builder. */
export function testNumericWildcardDelta(sql:(s:string)=>string,query:(s:string)=>unknown,baseline:SchemaEvidence){
 const read=()=>({major:17,columns:query(DIAGNOSTIC_COLUMNS_SQL),catalog:query(DIAGNOSTIC_CATALOG_SQL),objects:query(SCHEMA_OBJECTS_SQL)});
 const tables=(baseline.objects as {relations:{schema:string;name:string;kind:string}[]}).relations.filter(r=>r.kind==='r'&&r.name!=='_prisma_migrations');
 const identifier=(v:string)=>{if(!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(v))throw Error('IDENTIFIER');return `"${v}"`;};
 const rows=()=>sql(tables.map(t=>`SELECT '${t.schema}.${t.name}' AS name,coalesce(jsonb_agg(v ORDER BY v::text),'[]')::text AS rows FROM (SELECT ${t.schema==='pubquiz'&&t.name==='bingo_wildcard_series'?"to_jsonb(t)-'scope'":'to_jsonb(t)'} v FROM ${identifier(t.schema)}.${identifier(t.name)} t) s`).join(' UNION ALL ')+' ORDER BY name');
 const game='98000000-0000-4000-8000-000000000001',round='98000000-0000-4000-8000-000000000002',theme='98000000-0000-4000-8000-000000000003',series='98000000-0000-4000-8000-000000000004',card='98000000-0000-4000-8000-000000000005';
 const cells=JSON.stringify(Array.from({length:5},(_,r)=>Array.from({length:5},(_,c)=>r===2&&c===2?null:c*15+r+1)));
 sql(`BEGIN;INSERT INTO pubquiz.users(id,name,email,password_hash,role,updated_at) VALUES(98000,'Isolated numeric wildcard','numeric-wildcard@example.invalid','not-a-login-hash','USER',NOW());INSERT INTO pubquiz.eventreihen(eventreihe_id,name,slug) VALUES(98000,'Numeric wildcard fixture','numeric-wildcard-fixture');INSERT INTO pubquiz.game_drafts(id,eventart,eventreihe_id,titel,updated_at) VALUES('${game}','BINGO',98000,'Preserved game',NOW());INSERT INTO pubquiz.bingo_rounds(id,game_id,position,label,term_snapshot) VALUES('${round}','${game}',1,'Numbers',NULL),('${theme}','${game}',2,'Theme','{"version":1}');INSERT INTO pubquiz.bingo_card_series(id,game_id,origin_round_id,code,card_count,request_id,request_hash,print_snapshot,created_by) VALUES('${series}','${game}','${theme}','BG-CCCCCCCCCCCC',1,'${series}','${'a'.repeat(64)}','{"version":2}',98000);INSERT INTO pubquiz.bingo_cards(id,series_id,ordinal,printed_code,cells,layout_hash) VALUES('${card}','${series}',1,'BG-CCCCCCCCCCCC-0001','${cells}','${'b'.repeat(64)}');INSERT INTO pubquiz.bingo_round_series(round_id,series_id,game_id) VALUES('${theme}','${series}','${game}');INSERT INTO pubquiz.bingo_wildcard_series(series_id,game_id,round_id)VALUES('${series}','${game}','${theme}');COMMIT;`);
 const before=rows();
 sql(NUMERIC_WILDCARD_SQL.replace(/COMMIT;\s*$/,'ROLLBACK;'));
 if(rows()!==before||compareFullSchema(baseline,read(),baseline.baselineSha,baseline.manifest).status!=='PASS')throw Error('NUMERIC_WILDCARD_ROLLBACK_FAILED');
 const capture=(q:string)=>JSON.parse(sql(NUMERIC_WILDCARD_SQL.replace(/COMMIT;\s*$/,`${q};ROLLBACK;`)).split('\n').filter(line=>!['BEGIN','ALTER TABLE','CREATE FUNCTION','ROLLBACK',''].includes(line.trim())).join('\n'));
 const expected={...baseline,columns:capture(DIAGNOSTIC_COLUMNS_SQL),catalog:capture(DIAGNOSTIC_CATALOG_SQL),objects:capture(SCHEMA_OBJECTS_SQL)};
 sql(NUMERIC_WILDCARD_SQL);
 if(rows()!==before||compareFullSchema(expected,read(),baseline.baselineSha,baseline.manifest).status!=='PASS')throw Error('NUMERIC_WILDCARD_UNEXPECTED_DELTA');
 if(sql(`SELECT scope FROM pubquiz.bingo_wildcard_series WHERE series_id='${series}'`).trim()!=='FINAL')throw Error('NUMERIC_WILDCARD_LEGACY_SCOPE_CHANGED');
 const rejected=(statement:string)=>{let failed=false;try{sql(`BEGIN;${statement};SET CONSTRAINTS ALL IMMEDIATE;ROLLBACK;`);}catch{failed=true;}if(!failed)throw Error('NUMERIC_WILDCARD_CONSTRAINT_MISSING');};
 rejected(`UPDATE pubquiz.bingo_wildcard_series SET scope='NUMERIC' WHERE series_id='${series}'`);
 rejected(`INSERT INTO pubquiz.bingo_round_series(game_id,round_id,series_id)VALUES('${game}','${round}','${series}')`);
 const numericSeries='98000000-0000-4000-8000-000000000006',numericCard='98000000-0000-4000-8000-000000000007';
 const numeric=`INSERT INTO pubquiz.bingo_card_series(id,game_id,origin_round_id,code,card_count,request_id,request_hash,print_snapshot,created_by)VALUES('${numericSeries}','${game}','${theme}','BG-DDDDDDDDDDDD',1,'${numericSeries}','${'c'.repeat(64)}','{"version":4}',98000);INSERT INTO pubquiz.bingo_cards(id,series_id,ordinal,printed_code,cells,layout_hash)VALUES('${numericCard}','${numericSeries}',1,'BG-DDDDDDDDDDDD-0001','${cells}','${'d'.repeat(64)}');INSERT INTO pubquiz.bingo_wildcard_series(series_id,game_id,round_id,scope)VALUES('${numericSeries}','${game}','${theme}','NUMERIC');`;
 sql(`BEGIN;${numeric}SET CONSTRAINTS ALL IMMEDIATE;ROLLBACK;`);
 rejected(`${numeric}INSERT INTO pubquiz.bingo_round_series(game_id,round_id,series_id)VALUES('${game}','${theme}','${numericSeries}')`);
 rejected(numeric.replace("'NUMERIC'","'UNKNOWN'"));
 if(rows()!==before)throw Error('NUMERIC_WILDCARD_OLD_READERS_CHANGED');
 return {status:'PASS',migration:NUMERIC_WILDCARD_MIGRATION,checksum:createHash('sha256').update(NUMERIC_WILDCARD_SQL).digest('hex'),rowsUnchanged:true,onlyExpectedSchemaChanges:true,oldReadersCompatible:true,constraintsEnforced:true,rollbackProbe:true,noBackfill:true};
}
