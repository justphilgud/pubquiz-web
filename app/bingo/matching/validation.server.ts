import 'server-only';
import type {Prisma} from '@/app/generated/prisma/client';
import {matchingEntrySources,MatchingError,type MatchingSet,type MatchingEntry,type MatchingSource,type SourceAnswer} from '../preparation/matching';
import {specialAnswerError} from '../preparation/specialBingo';
import {canonical} from '../preparation/printSnapshot';
import {authorizedSources,authorizedPlannedSources} from './source.server';

type Asset={id:string;questionId:number;mediaId:number;revision:string;kind:MatchingSource['kind'];variant:string;answers:SourceAnswer[]};
/** Bounded metadata only. Never fetch media bytes or cache authorization across transactions. */
export async function prepareMatchingValidation(tx:Prisma.TransactionClient,userId:number,gameId:string,seriesId:number,draft:MatchingSet){
 const assetIds=[...new Set(draft.entries.flatMap(e=>matchingEntrySources(e).flatMap(s=>s.assetId?[s.assetId]:[])))];
 const speeches=draft.entries.filter(e=>e.presentation.kind==='SPEECH').map(e=>e.presentation);
 const [assets,retained]=await Promise.all([
  assetIds.length?tx.$queryRaw<Asset[]>`SELECT id,source_question_id AS "questionId",source_media_id AS "mediaId",source_revision AS revision,kind,variant,answers FROM pubquiz.bingo_matching_assets WHERE game_id=${gameId}::uuid AND id IN (SELECT jsonb_array_elements_text(${JSON.stringify(assetIds)}::jsonb)::uuid)`:Promise.resolve([] as Asset[]),
  speeches.length?tx.$queryRaw<{presentation:unknown}[]>`SELECT DISTINCT e->'presentation' AS presentation FROM pubquiz.bingo_term_sets s CROSS JOIN LATERAL jsonb_array_elements(s.config->'entries') e WHERE s.game_id=${gameId}::uuid AND e->'presentation' IN (SELECT value FROM jsonb_array_elements(${JSON.stringify(speeches)}::jsonb))`:Promise.resolve([] as {presentation:unknown}[]),
 ]);
 const retainedSpeech=new Set(retained.map(r=>canonical(r.presentation)));
 const ids=draft.entries.flatMap(e=>e.presentation.kind==='SPEECH'&&!retainedSpeech.has(canonical(e.presentation))?[e.presentation.source.questionId]:matchingEntrySources(e).filter(s=>!s.assetId).map(s=>s.questionId));
 return {assets:new Map(assets.map(a=>[a.id.toLowerCase(),a])),retainedSpeech,sources:await authorizedSources(tx,userId,seriesId,ids),planned:await authorizedPlannedSources(tx,userId,seriesId,draft.entries.flatMap(e=>e.plannedQuestion?[e.plannedQuestion.questionId]:[]))};
}
/** Preserve every per-entry identity, revision and answer check after batched reads. */
export function validateMatchingEntry(entry:MatchingEntry,special:boolean,validation:Awaited<ReturnType<typeof prepareMatchingValidation>>){
 for(const source of entry.pixelSources??[]){
  const asset=source.assetId?validation.assets.get(source.assetId.toLowerCase()):undefined,q=validation.sources.get(source.questionId);
  if(source.assetId?(!asset||asset.questionId!==source.questionId||asset.mediaId!==source.mediaId||asset.revision!==source.revision||asset.kind!==source.kind||asset.variant!==source.variant):(!q||q.view.revision!==source.revision||!q.view.pixelMedia.some(m=>m.id===source.mediaId&&m.kind===source.kind&&m.variant===source.variant)))throw new MatchingError(`Kugel ${entry.number}: Pixelvariante fehlt, ist geändert oder nicht berechtigt.`);
 }
 if(entry.plannedQuestion){
  const q=validation.planned.get(entry.plannedQuestion.questionId);
  if(!q||q.view.revision!==entry.plannedQuestion.revision)throw new MatchingError(`Kugel ${entry.number}: Vorgemerkte Frage geändert. Bitte erneut auswählen.`);
  if(entry.answerKey!=='custom'&&!q.view.answers.some(a=>a.key===entry.answerKey&&a.text===entry.text))throw new MatchingError(`Kugel ${entry.number}: Kartenantwort passt nicht zur vorgemerkten Frage.`);
  return;
 }
 if(entry.presentation.kind==='TEXT')return;
 if(entry.presentation.kind==='SPEECH'){
  if(validation.retainedSpeech.has(canonical(entry.presentation)))return;
  const s=entry.presentation.source,q=validation.sources.get(s.questionId);
  if(!q||q.view.revision!==s.revision||canonical(q.view.speech)!==canonical(s.speech))throw new MatchingError(`Kugel ${entry.number}: Vorlesequelle geändert. Bitte erneut auswählen.`);
  if(entry.answerKey!=='custom'&&!q.view.answers.some(a=>a.key===entry.answerKey&&a.text===entry.text))throw new MatchingError(`Kugel ${entry.number}: Kartenantwort passt nicht zur Vorlesequelle.`);
  return;
 }
 const s=entry.presentation.source;if(!s)return;
 const asset=s.assetId?validation.assets.get(s.assetId.toLowerCase()):undefined,q=validation.sources.get(s.questionId);
 if(s.assetId&&(!asset||asset.questionId!==s.questionId||asset.mediaId!==s.mediaId||asset.revision!==s.revision||asset.kind!==s.kind||asset.variant!==s.variant))throw new MatchingError(`Kugel ${entry.number}: gespeichertes Medium nicht berechtigt.`);
 if(!s.assetId&&(!q||q.view.revision!==s.revision||!q.view.media.some(m=>m.id===s.mediaId&&m.kind===s.kind&&m.variant===s.variant)))throw new MatchingError(`Kugel ${entry.number}: Quelle geändert oder Medium fehlt. Bitte erneut auswählen.`);
 const answers=asset?.answers??q!.view.answers;
 if(special){const mismatch=specialAnswerError(entry,answers);if(mismatch)throw new MatchingError(`Kugel ${entry.number}: ${mismatch}`);}
 if(entry.answerKey!=='custom'&&!answers.some(a=>a.key===entry.answerKey&&a.text===entry.text))throw new MatchingError(`Kugel ${entry.number}: Kartenantwort passt nicht zur Quellfassung.`);
}
