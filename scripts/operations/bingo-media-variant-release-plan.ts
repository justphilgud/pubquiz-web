import {createHash} from 'node:crypto';
import type {Migration} from './production-preflight';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const manifest=(v:readonly Migration[])=>v.map(({name,checksum})=>({name,checksum}));
export function verifyMediaVariantPlan(value:unknown,baseline:string,candidate:string,before:readonly Migration[],after:readonly Migration[],beforeSchema:string,afterSchema:string){
 if(baseline!==PLAN.baselineSha||!/^[a-f0-9]{40}$/.test(candidate)||candidate===baseline||hash(JSON.stringify(manifest(before)))!==BASE_MANIFEST||hash(beforeSchema)!==BASE_SCHEMA||hash(afterSchema)!==PLAN.schemaSha256||JSON.stringify(manifest(after))!==JSON.stringify([...manifest(before),{name:MEDIA_VARIANT_MIGRATION,checksum:hash(MEDIA_VARIANT_SQL)}])||JSON.stringify(Object.entries(value??{}).sort())!==JSON.stringify(Object.entries(PLAN).sort()))throw Error('MEDIA_VARIANT_DELTA_UNVERIFIED');
 return {...PLAN,baselineSha:baseline,candidateSha:candidate,manifest:manifest(after),featurePlanBlobSha256:hash(JSON.stringify(value))};
}
export function mediaVariantDeltaEvidence(value:unknown){if(!value||typeof value!=='object')return false;const v=value as Record<string,unknown>;return v.status==='PASS'&&v.migration===MEDIA_VARIANT_MIGRATION&&v.checksum===hash(MEDIA_VARIANT_SQL)&&['rowsUnchanged','onlyExpectedSchemaChanges','oldReadersCompatible','rollbackBlocksNewVariants','constraintsEnforced','rollbackProbe','noBackfill'].every(k=>v[k]===true);}
export const MEDIA_VARIANT_MIGRATION="20261201130000_bingo_media_variant_slots";
export const MEDIA_VARIANT_SQL="BEGIN;\n-- Registry slots include digits (for example pixel_stage_2_image).\n-- No asset, printed card, matching version or game state is rewritten.\nALTER TABLE pubquiz.bingo_matching_assets DROP CONSTRAINT bingo_matching_assets_variant_check;\nALTER TABLE pubquiz.bingo_matching_assets ADD CONSTRAINT bingo_matching_assets_variant_check\n CHECK (variant ~ '^[a-z_][a-z0-9_]{0,79}$');\nCOMMIT;\n";
const PLAN={"version":1,"kind":"BINGO_MEDIA_VARIANTS","baselineSha":"a1e6bdeb7ba3ca04e57d8d647bed829ee2fa7e9a","migrationCount":86,"lastMigration":"20261201130000_bingo_media_variant_slots","manifestSha256":"60a21605f1a74397351f9e4547752e4f198ae34cfa4fdff9e6503cc51a8bea1f","schemaSha256":"c5f5e5384a092003922a35cfeb887aa7049d60896b4e17caae4f1e23dd3fa6b6"} as const;
const BASE_MANIFEST="5737b0a04c2d31ab09a4e97632d3dcd68bd38b77d9cc49dbf97b82af87033984";
const BASE_SCHEMA="c5f5e5384a092003922a35cfeb887aa7049d60896b4e17caae4f1e23dd3fa6b6";
