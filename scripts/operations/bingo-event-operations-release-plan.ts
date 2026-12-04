import {createHash} from 'node:crypto';
import type {Migration} from './production-preflight';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const manifest=(v:readonly Migration[])=>v.map(({name,checksum})=>({name,checksum}));
export function verifyEventOperationsPlan(value:unknown,baseline:string,candidate:string,before:readonly Migration[],after:readonly Migration[],beforeSchema:string,afterSchema:string){
 if(baseline!==PLAN.baselineSha||!/^[a-f0-9]{40}$/.test(candidate)||candidate===baseline||hash(JSON.stringify(manifest(before)))!==BASE_MANIFEST||hash(beforeSchema)!==BASE_SCHEMA||hash(afterSchema)!==PLAN.schemaSha256||JSON.stringify(manifest(after))!==JSON.stringify([...manifest(before),{name:EVENT_OPERATIONS_MIGRATION,checksum:hash(EVENT_OPERATIONS_SQL)}])||JSON.stringify(Object.entries(value??{}).sort())!==JSON.stringify(Object.entries(PLAN).sort()))throw Error('EVENT_OPERATIONS_DELTA_UNVERIFIED');
 return {...PLAN,baselineSha:baseline,candidateSha:candidate,manifest:manifest(after),featurePlanBlobSha256:hash(JSON.stringify(value))};
}
export function eventOperationsDeltaEvidence(value:unknown){if(!value||typeof value!=='object')return false;const v=value as Record<string,unknown>;return v.status==='PASS'&&v.migration===EVENT_OPERATIONS_MIGRATION&&v.checksum===hash(EVENT_OPERATIONS_SQL)&&['rowsUnchanged','onlyExpectedSchemaChanges','oldReadersCompatible','rollbackBlocksAliases','constraintsEnforced','rollbackProbe','stableAliases'].every(k=>v[k]===true);}
export const EVENT_OPERATIONS_MIGRATION="20261204100000_bingo_event_operations";
export const EVENT_OPERATIONS_SQL="BEGIN;\n\n-- Stable public aliases; every existing internal UUID and relationship stays intact.\nALTER TABLE pubquiz.game_drafts ADD COLUMN public_id SERIAL;\nALTER TABLE pubquiz.game_drafts ALTER COLUMN public_id SET NOT NULL;\nCREATE UNIQUE INDEX game_drafts_public_id_key ON pubquiz.game_drafts(public_id);\nALTER TABLE pubquiz.game_drafts ADD CONSTRAINT game_drafts_public_id_positive CHECK (public_id > 0);\nALTER TABLE pubquiz.eventreihen ADD COLUMN veranstaltungsort VARCHAR(200);\nALTER TABLE pubquiz.game_public_events ADD COLUMN image_url VARCHAR(2048);\n\nCOMMIT;\n";
const PLAN={"version":1,"kind":"BINGO_EVENT_OPERATIONS","baselineSha":"53640c9e96d1ef9f958860850ba40e046dc1b711","migrationCount":88,"lastMigration":"20261204100000_bingo_event_operations","manifestSha256":"50f99f1dd9a57f3900a473fcad1eedaf64ed254bf8b2628c6bcce4cda18f8b23","schemaSha256":"14f8f60c740bcdee63742264e57736073be505a36d1d7592adfedc356dd1e01f"} as const;
const BASE_MANIFEST="e61a818a6bf5ff03ad10f85da95c3fed4c7bcc0d5300e344e83a9f212cf69313";
const BASE_SCHEMA="b02c7fcbeae6caef1feb117f74687d85042cabff166adb459e01c7f79a694d9c";
