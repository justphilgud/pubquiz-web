import {createHash} from 'node:crypto';
import type {Migration} from './production-preflight';
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const manifest=(v:readonly Migration[])=>v.map(({name,checksum})=>({name,checksum}));
export const VIDEO_MIGRATION='20261221100000_add_video_question_template';
export const VIDEO_SQL="-- New template master data only; existing questions and media are preserved.\nINSERT INTO pubquiz.frage_vorlagen (code, name, beschreibung, slide_typ)\nVALUES ('video', 'Video', 'Ein vollständiges Video mit Ton ansehen und eine Frage beantworten.', 'video_guess')\nON CONFLICT (code) DO NOTHING;\n";
const PLAN={"version":1,"kind":"BINGO_VIDEO_TEMPLATE","baselineSha":"2d8e0747c5c918c8c2cf766f2a8ff271df795662","migrationCount":90,"lastMigration":"20261221100000_add_video_question_template","manifestSha256":"18956132302cd78a13a8f9ca4ac8f4c90f67c91f7d71b8c0688bd4830b3fd6f8","schemaSha256":"306b0ed6f14da62e6a5cee68ea88af640a4b26ac86506925c3a6d8ee0aa9ea6d"} as const;
const BASE_MANIFEST='271328a9a70e4b9397d5523f549590e5ce6862ba4bb209c5e11a9f756445083b';
export function verifyVideoTemplatePlan(value:unknown,baseline:string,candidate:string,before:readonly Migration[],after:readonly Migration[],beforeSchema:string,afterSchema:string){
 if(baseline!==PLAN.baselineSha||! /^[a-f0-9]{40}$/.test(candidate)||candidate===baseline||
 hash(JSON.stringify(manifest(before)))!==BASE_MANIFEST||hash(beforeSchema)!==PLAN.schemaSha256||hash(afterSchema)!==PLAN.schemaSha256||
 JSON.stringify(manifest(after))!==JSON.stringify([...manifest(before),{name:VIDEO_MIGRATION,checksum:hash(VIDEO_SQL)}])||
 hash(JSON.stringify(manifest(after)))!==PLAN.manifestSha256||
 JSON.stringify(Object.entries(value??{}).sort())!==JSON.stringify(Object.entries(PLAN).sort()))throw Error('VIDEO_TEMPLATE_DELTA_UNVERIFIED');
 return {...PLAN,candidateSha:candidate,manifest:manifest(after),featurePlanBlobSha256:hash(JSON.stringify(value))};
}
export function videoTemplateDeltaEvidence(value:unknown){
 if(!value||typeof value!=='object')return false;
 const v=value as Record<string,unknown>;
 return v.status==='PASS'&&v.migration===VIDEO_MIGRATION&&v.checksum===hash(VIDEO_SQL)&&['rowsUnchanged','schemaUnchanged','onlyExpectedRow','rollbackProbe','idempotent'].every(key=>v[key]===true);
}
