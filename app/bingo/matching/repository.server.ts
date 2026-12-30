import {propagateCentralContent,retainCentralRevision} from '../content/links.server';
import type {RoundTemplate} from '../content/repository.server';
import {gameSeriesForActor} from '@/app/games/gameDraftRepository.server';
import {samePrintedCardTerms} from '../preparation/cardTerms';
import {specialEntryError} from '../preparation/specialBingo';
import 'server-only';
import {randomUUID} from 'node:crypto';
import type {Prisma} from '@/app/generated/prisma/client';
import {prisma} from '@/app/lib/prisma';
import {preparationContext} from '../preparation/access.server';
import {pixelSource,matchingEntrySources,parseMatchingSet,MatchingError,printedMatchingText,type MatchingEntry,type MatchingSet,type SourceAnswer} from '../preparation/matching';
import {canonical,sha256} from '../preparation/printSnapshot';
import {parseTermSet} from '../preparation/termSet';
import {assertUuid,type FrozenMatching} from '../live/live';
import {matchingMediaRows} from './source.server';
import {prepareMatchingValidation,validateMatchingEntry} from './validation.server';
import {captureMatchingMedia} from './media.server';
import {matchingRange} from './mediaRange';
type Tx=Prisma.TransactionClient;
export async function readMatchingEditor(userId:number,gameId:string,roundId:string){
 assertUuid(roundId);return prisma.$transaction(async tx=>{
  const {game,series}=await preparationContext(tx,userId,gameId);
  const round=await tx.bingo_rounds.findFirst({where:{id:roundId,game_id:gameId},select:{id:true,label:true,term_snapshot:true,series:{select:{series_id:true}}}});
  if(!round)throw new MatchingError('Runde nicht gefunden oder kein Zugriff.');
  const link=await tx.bingo_content_assignments.findFirst({where:{round_id:roundId},include:{template:{select:{eventreihe_id:true}}},orderBy:{created_at:'desc'}});
  const centralTemplateId=link&&!link.detached_at?link.template_id:undefined;
  const centralAccess=link?(await gameSeriesForActor(tx,userId,'BINGO')).some(c=>c.id===link.template.eventreihe_id&&c.canWrite):false;
  const used=round.series.length>0||await tx.bingo_card_series.count({where:{origin_round_id:round.id,NOT:{wildcard:{is:{scope:'NUMERIC'}}}}})>0;
  return {centralTemplateId,centralAccess,gameId,title:game.titel,roundId,label:round.label,revision:(await tx.bingo_preparations.findUnique({where:{game_id:gameId},select:{revision:true}}))?.revision??0,current:round.term_snapshot?parseTermSet(round.term_snapshot):null,printed:used,locked:!!game.archived_at||!!link||series.ist_archiviert||(await tx.$queryRaw<{id:string}[]>`SELECT f.round_id id FROM pubquiz.bingo_event_rounds f JOIN pubquiz.bingo_live_runs r ON r.id=f.run_id WHERE f.round_id=${roundId}::uuid AND r.status IN ('RUNNING','PAUSED') LIMIT 1`).length>0,sets:(await tx.bingo_term_sets.findMany({where:{game_id:gameId},select:{id:true,config:true,created_at:true},orderBy:{created_at:'desc'}})).map(s=>({id:s.id,config:parseTermSet(s.config),createdAt:s.created_at.toISOString()}))};
 },{isolationLevel:'RepeatableRead'});
}
export async function writeMatching(userId:number,input:{gameId:string;roundId:string;revision:number;config:unknown;templateId?:string}){
 if(input.templateId)assertUuid(input.templateId);
 const draft=parseMatchingSet(input.config);assertUuid(input.gameId);assertUuid(input.roundId);if(!Number.isSafeInteger(input.revision)||input.revision<0)throw new MatchingError('Ungültiger Bearbeitungsstand.');
 // Network IO before the game lock; authorization/source revision is checked again at commit.
 const pending=new Map<string,Awaited<ReturnType<typeof captureMatchingMedia>>>();
 const sources=await prisma.$transaction(async tx=>{const {game}=await preparationContext(tx,userId,input.gameId);const result=[];
  const validation=await prepareMatchingValidation(tx,userId,game.id,game.eventreihe_id,draft);
  for(const e of draft.entries){
   validateMatchingEntry(e,Boolean(draft.special),validation);
   for(const s of matchingEntrySources(e)){
   if(s.assetId)continue;
   const source=validation.sources.get(s.questionId)!;
   result.push({key:`${s.mediaId}:${s.revision}`,url:matchingMediaRows(source.row).find(m=>m.medien_id===s.mediaId)!.datei,kind:s.kind});
  }}return result;},{timeout:30000});
 let total=0;for(const source of sources){if(pending.has(source.key))continue;const media=await captureMatchingMedia(source.url,source.kind);total+=media.bytes.length;if(total>200*1024*1024)throw new MatchingError('Die Auswahl überschreitet das technische Speicherbudget von 200 MB pro Speichervorgang. Bitte weniger große Aufnahmen verwenden.');pending.set(source.key,media);}
 return prisma.$transaction(async tx=>{
  const {game}=await preparationContext(tx,userId,input.gameId,true,!!input.templateId),prep=await tx.bingo_preparations.findUnique({where:{game_id:game.id}});
  const template=input.templateId?(await tx.$queryRaw<RoundTemplate[]>`SELECT * FROM pubquiz.bingo_round_templates WHERE id=${input.templateId}::uuid AND source_game_id=${game.id}::uuid AND eventreihe_id=${game.eventreihe_id} FOR UPDATE`)[0]:null;
  if(input.templateId&&(!template||template.revision!==input.revision))throw new MatchingError('Content inzwischen geändert oder kein Zugriff. Bitte neu laden.');
  let round:{id:string;series:{series_id:string}[]}|null=null;
  if(!input.templateId) {
  if(await tx.bingo_content_assignments.count({where:{round_id:input.roundId}}))throw new MatchingError('Diese Runde verwendet zentralen oder gebundenen Content. Bitte die zentrale Definition bearbeiten; kein lokales Überschreiben.');
  if(!prep||prep.revision!==input.revision)throw new MatchingError('Die Vorbereitung wurde inzwischen geändert. Bitte neu laden; deine Eingaben bleiben erhalten.');
  round=await tx.bingo_rounds.findFirst({where:{id:input.roundId,game_id:game.id},select:{id:true,series:{select:{series_id:true}}}});
  if(!round)throw new MatchingError('Runde nicht gefunden oder kein Zugriff.');
  if((await tx.$queryRaw<{id:string}[]>`SELECT f.round_id id FROM pubquiz.bingo_event_rounds f JOIN pubquiz.bingo_live_runs r ON r.id=f.run_id WHERE f.round_id=${round.id}::uuid AND r.status IN ('RUNNING','PAUSED') LIMIT 1`).length)throw new MatchingError('Die Runde wurde gestartet. Ihre Zuordnung bleibt unverändert.');
  // Numeric wildcards use an origin only for immutable code 00. They are not
  // printed theme cards and must not block later media additions to that origin.
  const printed=await tx.$queryRaw<{terms:unknown}[]>`SELECT DISTINCT s.print_snapshot->'terms' AS terms FROM pubquiz.bingo_card_series s WHERE s.game_id=${game.id}::uuid AND ((s.origin_round_id=${round.id}::uuid AND NOT EXISTS(SELECT 1 FROM pubquiz.bingo_wildcard_series w WHERE w.series_id=s.id AND w.scope='NUMERIC')) OR EXISTS(SELECT 1 FROM pubquiz.bingo_round_series rs WHERE rs.round_id=${round.id}::uuid AND rs.series_id=s.id))`;
  if(printed.some(card=>!samePrintedCardTerms(card.terms,draft)))throw new MatchingError('Gedruckte Karten bleiben unverändert: Nummern und Kartenbegriffe dürfen nicht geändert werden. Medien können vor dem Start ergänzt werden.');
  }
  const validation=await prepareMatchingValidation(tx,userId,game.id,game.eventreihe_id,draft);
  for(const entry of draft.entries)validateMatchingEntry(entry,Boolean(draft.special),validation);
  for(const e of draft.entries){
   for(const s of matchingEntrySources(e)){
   if(s.assetId)continue;
   const q=validation.sources.get(s.questionId)!;
   const [old]=await tx.$queryRaw<{id:string}[]>`SELECT id FROM pubquiz.bingo_matching_assets WHERE game_id=${game.id}::uuid AND source_media_id=${s.mediaId} AND source_revision=${s.revision}`;
   if(old){s.assetId=old.id;continue;}const media=pending.get(`${s.mediaId}:${s.revision}`);if(!media)throw new MatchingError('Medienaufnahme fehlt.');const id=randomUUID();
   await tx.$executeRaw`INSERT INTO pubquiz.bingo_matching_assets(id,game_id,source_question_id,source_media_id,source_revision,kind,variant,content_type,sha256,answers,content) VALUES(${id}::uuid,${game.id}::uuid,${s.questionId},${s.mediaId},${s.revision},${s.kind},${s.variant},${media.contentType},${media.sha256},${JSON.stringify(q.view.answers)}::jsonb,${media.bytes})`;s.assetId=id;
  }}
  const config=parseMatchingSet(draft),hash=sha256(canonical(config));
  if(input.templateId){await retainCentralRevision(tx,game.id,config);await propagateCentralContent(tx,userId,template!,config,template!.revision+1);await tx.$executeRaw`UPDATE pubquiz.bingo_round_templates SET name=${config.name},config=${JSON.stringify(config)}::jsonb,revision=revision+1 WHERE id=${input.templateId}::uuid`;return {success:true as const};}
  await tx.$executeRaw`INSERT INTO pubquiz.bingo_term_sets(id,game_id,config,config_hash) VALUES(${randomUUID()}::uuid,${game.id}::uuid,${JSON.stringify(config)}::jsonb,${hash})`;
  await tx.bingo_rounds.update({where:{id:round!.id},data:{term_snapshot:config as unknown as Prisma.InputJsonValue}});
  await tx.bingo_preparations.update({where:{game_id:game.id},data:{revision:{increment:1}}});return {success:true as const};
 },{timeout:30000});
}
/** Freeze only an immutable small reference; no full mapping/assets in runtime polling. */
export async function frozenMatching(tx:Tx,gameId:string,config:MatchingSet):Promise<{matching:FrozenMatching}>{
 const pending=config.entries.find(e=>e.number<=75&&e.plannedQuestion);
 if(pending)throw new MatchingError(`Kugel ${pending.number}: Frage ist nur vorgemerkt. Freigabe und spielbare Medienzuordnung fehlen noch.`);
 if(config.special){
  const assets=new Map<string,number>();
  for(const entry of config.entries.filter(e=>e.number<=75)){
   const error=specialEntryError(entry);if(error)throw new MatchingError(`Kugel ${entry.number}: ${error}`);
   if(entry.presentation.kind==='SPEECH')continue;
   const source=entry.presentation.kind==='MEDIA'?entry.presentation.source:null;
   if(!source?.assetId)throw new MatchingError(`Kugel ${entry.number}: gespeichertes Rätselmedium fehlt.`);
   assets.set(source.assetId,entry.number);
   for(const alternative of entry.pixelSources??[]){if(!alternative.assetId)throw new MatchingError(`Kugel ${entry.number}: Pixelvariante ist nicht gespeichert.`);assets.set(alternative.assetId,entry.number);}
  }
  const verified=await tx.$queryRaw<{id:string;ok:boolean}[]>`SELECT id,(octet_length(content)>0 AND encode(sha256(content),'hex')=sha256) AS ok FROM pubquiz.bingo_matching_assets WHERE id IN (SELECT jsonb_array_elements_text(${JSON.stringify([...assets.keys()])}::jsonb)::uuid) AND (game_id=${gameId}::uuid OR EXISTS(SELECT 1 FROM pubquiz.bingo_term_sets s WHERE s.game_id=${gameId}::uuid AND s.config_hash=${sha256(canonical(config))} AND s.config=${JSON.stringify(config)}::jsonb))`;
  for(const [id,number] of assets)if(!verified.some(a=>a.id===id&&a.ok))throw new MatchingError(`Kugel ${number}: gespeichertes Rätselmedium fehlt oder ist beschädigt.`);
 }
 const hash=sha256(canonical(config));
 const [set]=await tx.$queryRaw<{id:string}[]>`SELECT id FROM pubquiz.bingo_term_sets WHERE game_id=${gameId}::uuid AND config_hash=${hash} AND config=${JSON.stringify(config)}::jsonb ORDER BY created_at DESC LIMIT 1`;
 if(!set)throw new MatchingError('Die unveränderliche Zuordnungsfassung fehlt.');
 return {matching:{id:set.id,hash,publication:config.publication,...(config.special?{special:config.special}:{})}};
}
/** Cards without printed numbers need a media-only audience stage, even without automatic Sonderbingo cues. */
export async function matchingUsesOnlyCardTerms(tx:Tx,gameId:string,ref:FrozenMatching):Promise<boolean>{
 const [row]=await tx.$queryRaw<{termsOnly:boolean}[]>`
  SELECT (SELECT count(*)=75 AND bool_and(value->'keepNumber' IS NOT DISTINCT FROM 'false'::jsonb)
   FROM jsonb_array_elements(config->'entries') AS entries(value)
   WHERE (value->>'number')::int BETWEEN 1 AND 75) AS "termsOnly"
  FROM pubquiz.bingo_term_sets WHERE id=${ref.id}::uuid AND game_id=${gameId}::uuid AND config_hash=${ref.hash}`;
 if(!row)throw new MatchingError('Die eingefrorene Zuordnung fehlt.');
 return row.termsOnly===true;
}
export async function readMatchingEntry(tx:Tx,gameId:string,ref:FrozenMatching,number:number):Promise<MatchingEntry>{
 if(!Number.isInteger(number)||number<1||number>75)throw new MatchingError('Im 75er-Spiel sind nur Kugeln von 1 bis 75 erlaubt.');
 const [row]=await tx.$queryRaw<{entry:MatchingEntry}[]>`SELECT config->'entries'->(${number-1}::int) AS entry FROM pubquiz.bingo_term_sets WHERE id=${ref.id}::uuid AND game_id=${gameId}::uuid AND config_hash=${ref.hash}`;
 if(!row?.entry||row.entry.number!==number)throw new MatchingError('Die eingefrorene Zuordnung fehlt.');return row.entry;
}
export async function readModerationMatching(tx:Tx,gameId:string,ref:FrozenMatching,number:number,drawn:readonly number[]){
 const [row]=await tx.$queryRaw<{entry:MatchingEntry;terms:Record<number,string>}[]>`
   SELECT config->'entries'->(${number-1}::int) AS entry,
     (SELECT coalesce(jsonb_object_agg(value->>'number',value->>'text'),'{}'::jsonb)
       FROM jsonb_array_elements(config->'entries') AS entries(value)
       WHERE (value->>'number')::int=ANY(${[...drawn]}::int[])) AS terms
   FROM pubquiz.bingo_term_sets
   WHERE id=${ref.id}::uuid AND game_id=${gameId}::uuid AND config_hash=${ref.hash}`;
 if(!row?.entry||row.entry.number!==number)throw new MatchingError('Die eingefrorene Zuordnung fehlt.');
 return row;
}
export async function readMatchingAsset(userId:number,gameId:string,id:string,range?:string|null){assertUuid(id);return prisma.$transaction(async tx=>{
 await preparationContext(tx,userId,gameId);
 const [row]=await tx.$queryRaw<{size:number;content_type:string;sha256:string;actual_sha256:string}[]>`SELECT octet_length(content) AS size,content_type,sha256,encode(sha256(content),'hex') AS actual_sha256 FROM pubquiz.bingo_matching_assets WHERE id=${id}::uuid AND (game_id=${gameId}::uuid OR EXISTS(SELECT 1 FROM pubquiz.bingo_term_sets s WHERE s.game_id=${gameId}::uuid AND (s.config @> ${JSON.stringify({entries:[{presentation:{kind:'MEDIA',source:{assetId:id.toLowerCase()}}}]})}::jsonb OR s.config @> ${JSON.stringify({entries:[{pixelSources:[{assetId:id.toLowerCase()}]}]})}::jsonb)))`;
 if(!row||row.actual_sha256!==row.sha256)throw new MatchingError('Das gespeicherte Medium fehlt oder seine Integritätsprüfung ist fehlgeschlagen.');
 const part=matchingRange(range,row.size);if(part==='invalid')return {bytes:new Uint8Array(),contentType:row.content_type,invalidRangeSize:row.size};
 const start=part?.from??0,length=part?part.to-part.from+1:row.size;
 const [data]=await tx.$queryRaw<{content:Uint8Array}[]>`SELECT substring(content from ${start+1}::int for ${length}::int) AS content FROM pubquiz.bingo_matching_assets WHERE id=${id}::uuid AND (game_id=${gameId}::uuid OR EXISTS(SELECT 1 FROM pubquiz.bingo_term_sets s WHERE s.game_id=${gameId}::uuid AND (s.config @> ${JSON.stringify({entries:[{presentation:{kind:'MEDIA',source:{assetId:id.toLowerCase()}}}]})}::jsonb OR s.config @> ${JSON.stringify({entries:[{pixelSources:[{assetId:id.toLowerCase()}]}]})}::jsonb)))`;
 if(!data||data.content.length!==length)throw new MatchingError('Der Medienbereich konnte nicht gelesen werden.');return {bytes:data.content,contentType:row.content_type,...(part?{byteRange:part}:{})};
});}
export async function readRetainedAnswers(userId:number,gameId:string,id:string){assertUuid(id);return prisma.$transaction(async tx=>{await preparationContext(tx,userId,gameId);const [row]=await tx.$queryRaw<{answers:SourceAnswer[]}[]>`SELECT answers FROM pubquiz.bingo_matching_assets WHERE id=${id}::uuid AND (game_id=${gameId}::uuid OR EXISTS(SELECT 1 FROM pubquiz.bingo_term_sets s WHERE s.game_id=${gameId}::uuid AND (s.config @> ${JSON.stringify({entries:[{presentation:{kind:'MEDIA',source:{assetId:id.toLowerCase()}}}]})}::jsonb OR s.config @> ${JSON.stringify({entries:[{pixelSources:[{assetId:id.toLowerCase()}]}]})}::jsonb)))`;if(!row)throw new MatchingError('Gespeicherte Quellfassung nicht gefunden.');return row.answers;});}
export function audienceMatching(entry:MatchingEntry,revealed:boolean,publication:MatchingSet['publication'],gameId:string,pixelStage?:1|2|3|'ORIGINAL'){
 if(entry.keepNumber)return {kind:'TEXT' as const,text:String(entry.number)};
 if(entry.presentation.kind==='SPEECH')return {kind:'SPEECH' as const,speech:entry.presentation.source.speech,...(revealed?{answer:printedMatchingText(entry)}:{})};
 if(entry.presentation.kind==='TEXT')return {kind:'TEXT' as const,text:publication==='HIDDEN'&&!revealed?'Verdeckt':entry.presentation.text};
 const primary=entry.presentation.source;
 const source=primary?.variant.startsWith('pixel_stage_')?(pixelStage?pixelSource(entry,pixelStage):null)??pixelSource(entry):primary;if(!source?.assetId)throw new MatchingError('Gespeichertes Medium fehlt.');
 return {kind:source.kind,url:`/api/bingo/matching/${gameId}/assets/${source.assetId}`,...(revealed&&pixelStage!=='ORIGINAL'?{answer:printedMatchingText(entry)}:{})};
}
