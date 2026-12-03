import 'server-only';
import {randomUUID} from 'node:crypto';
import type {Prisma} from '@/app/generated/prisma/client';
import {prisma} from '@/app/lib/prisma';
import {gameSeriesForActor} from '@/app/games/gameDraftRepository.server';
import {preparationContext} from '../preparation/access.server';
import {assertUuid} from '../live/live';
import {parseTermSet,type TermSet} from '../preparation/termSet';
import {samePrintedCardTerms} from '../preparation/cardTerms';
import {canonical,sha256} from '../preparation/printSnapshot';
import {MatchingError} from '../preparation/matching';
import {authorizedSources,authorizedPlannedSources} from '../matching/source.server';
import {contentAccess} from './access.server';
import {newContentQuestionIds,plannedContentQuestionIds} from './questionReferences';
import type {RoundTemplate} from './repository.server';
import {membershipRevision} from './eveningMembership';
type Tx=Prisma.TransactionClient;

/** Evening membership is independent of placement. Never implicitly unbind printed/history rounds. */
export async function setContentEvening(userId:number,input:{templateId:string;templateRevision:number;gameId:string;selected:boolean;expectedLinks:string}) {
 assertUuid(input.templateId);assertUuid(input.gameId);
 if(typeof input.selected!=='boolean'||typeof input.expectedLinks!=='string')throw new MatchingError('Ungültige Abendzuordnung.');
 return prisma.$transaction(async tx=>{
  const template=await tx.bingo_round_templates.findUniqueOrThrow({where:{id:input.templateId}});
  await contentAccess(tx,userId,template.eventreihe_id,true);
  await tx.$queryRaw`SELECT id FROM pubquiz.game_drafts WHERE id=${input.gameId}::uuid FOR UPDATE NOWAIT`;
  const {game,series}=await preparationContext(tx,userId,input.gameId,true);
  const fresh=await tx.bingo_round_templates.findUniqueOrThrow({where:{id:template.id}});
  if(fresh.revision!==input.templateRevision)throw new MatchingError('Content inzwischen geändert. Bitte neu laden.');
  const links=await tx.bingo_content_assignments.findMany({where:{game_id:game.id,template_id:template.id,detached_at:null}});
  if(membershipRevision(links.map(l=>({id:l.id,revision:l.revision,roundId:l.round_id})))!==input.expectedLinks)throw new MatchingError('Abendzuordnung inzwischen geändert. Bitte neu laden.');
  if(input.selected) {
   if(game.archived_at||game.is_content_workspace||series.ist_archiviert)throw new MatchingError('Archivierte Abende sind keine neuen Zuordnungsziele.');
   if(!links.length)await tx.bingo_content_assignments.create({data:{id:randomUUID(),template_id:template.id,game_id:game.id,template_revision:fresh.revision}});
  } else {
   for(const link of links)if(link.round_id){const state=await contentRoundState(tx,link.round_id);const round=await tx.bingo_rounds.findUniqueOrThrow({where:{id:link.round_id}});const planned=await tx.bingo_event_round_plan.count({where:{round_id:link.round_id}});if(state.printed||state.historical||planned||round.issued_count!==null||await tx.bingo_issuance_changes.count({where:{round_id:link.round_id}}))throw new MatchingError('Gedruckte, geplante oder historische Runden bleiben zugeordnet. Keine Karten oder Inhalte verändert.');}
   for(const link of links){
    if(link.round_id){
     await tx.bingo_content_assignments.updateMany({where:{round_id:link.round_id},data:{round_id:null,detached_at:new Date(),revision:{increment:1}}});
     await tx.bingo_rounds.delete({where:{id:link.round_id}});
    }else await tx.bingo_content_assignments.update({where:{id:link.id},data:{detached_at:new Date(),revision:{increment:1}}});
   }
   const rounds=await tx.bingo_rounds.findMany({where:{game_id:game.id},orderBy:{position:'asc'}}),max=Math.max(0,...rounds.map(r=>r.position));
   for(const [index,round] of rounds.entries())await tx.bingo_rounds.update({where:{id:round.id},data:{position:max+index+1}});
   for(const [index,round] of rounds.entries())await tx.bingo_rounds.update({where:{id:round.id},data:{position:index+1}});
  }
  await tx.bingo_preparations.update({where:{game_id:game.id},data:{revision:{increment:1}}});
 },{timeout:30000});
}
export type ContentLink={id:string;template_id:string;game_id:string;round_id:string|null;revision:number;template_revision:number;detached_at:Date|null};

export async function contentRoundState(tx:Tx,roundId:string){
 const [state]=await tx.$queryRaw<{printed:boolean;historical:boolean}[]>`SELECT
 EXISTS(SELECT 1 FROM pubquiz.bingo_card_series s WHERE (s.origin_round_id=${roundId}::uuid AND NOT EXISTS(SELECT 1 FROM pubquiz.bingo_wildcard_series w WHERE w.series_id=s.id AND w.scope='NUMERIC')) OR EXISTS(SELECT 1 FROM pubquiz.bingo_round_series r WHERE r.round_id=${roundId}::uuid AND r.series_id=s.id)) AS printed,
 EXISTS(SELECT 1 FROM pubquiz.bingo_live_runs WHERE round_id=${roundId}::uuid) OR EXISTS(SELECT 1 FROM pubquiz.bingo_event_rounds WHERE round_id=${roundId}::uuid) AS historical`;
 return state;
}
export async function assertPrintedContent(tx:Tx,roundId:string,config:TermSet|null){
 const cards=await tx.$queryRaw<{terms:unknown}[]>`SELECT DISTINCT s.print_snapshot->'terms' AS terms FROM pubquiz.bingo_card_series s WHERE (s.origin_round_id=${roundId}::uuid AND NOT EXISTS(SELECT 1 FROM pubquiz.bingo_wildcard_series w WHERE w.series_id=s.id AND w.scope='NUMERIC')) OR EXISTS(SELECT 1 FROM pubquiz.bingo_round_series r WHERE r.round_id=${roundId}::uuid AND r.series_id=s.id)`;
 if(cards.some(c=>!samePrintedCardTerms(c.terms,config)))throw new MatchingError('Gedruckte Karten bleiben gültig: Zahlen und Kartenbegriffe dürfen nicht verändert werden. Bitte den Content duplizieren.');
}
export async function retainCentralRevision(tx:Tx,gameId:string,config:TermSet|null){
 if(!config)return;
 const hash=sha256(canonical(config));
 await tx.$executeRaw`INSERT INTO pubquiz.bingo_term_sets(id,game_id,config,config_hash) SELECT ${randomUUID()}::uuid,${gameId}::uuid,${JSON.stringify(config)}::jsonb,${hash} WHERE NOT EXISTS(SELECT 1 FROM pubquiz.bingo_term_sets WHERE game_id=${gameId}::uuid AND config_hash=${hash} AND config=${JSON.stringify(config)}::jsonb)`;
 const [saved]=await tx.$queryRaw<{id:string}[]>`SELECT id FROM pubquiz.bingo_term_sets WHERE game_id=${gameId}::uuid AND config_hash=${hash} AND config=${JSON.stringify(config)}::jsonb ORDER BY created_at,id LIMIT 1`;return saved.id;
}
async function transferScope(tx:Tx,userId:number,seriesId:number,config:TermSet|null,previous:TermSet|null=null){
 if(config?.version!==2)return;
 const fresh=newContentQuestionIds(config,previous);
 const allowed=await authorizedSources(tx,userId,seriesId,fresh);
 await authorizedPlannedSources(tx,userId,seriesId,plannedContentQuestionIds(config));
 if(fresh.some(id=>!allowed.has(id)))throw new MatchingError('Eine neue Quizquelle ist für die Ziel-Eventreihe nicht freigegeben. Keine Zuordnung geändert.');
}

/** Materialization is a controlled snapshot, never a second editorial source. */
export async function propagateCentralContent(tx:Tx,userId:number,template:RoundTemplate,config:TermSet|null,nextRevision:number){
 const links=await tx.$queryRaw<ContentLink[]>`SELECT * FROM pubquiz.bingo_content_assignments WHERE template_id=${template.id}::uuid AND detached_at IS NULL AND round_id IS NOT NULL ORDER BY game_id,round_id`;
 // NOWAIT avoids inversion with existing game -> series locks; conflicts preserve the draft.
 for(const gameId of [...new Set(links.map(l=>l.game_id))].sort())await tx.$queryRaw`SELECT id FROM pubquiz.game_drafts WHERE id=${gameId}::uuid FOR UPDATE NOWAIT`;
 for(const link of links){
  const {game,series}=await preparationContext(tx,userId,link.game_id);
  const round=await tx.bingo_rounds.findUniqueOrThrow({where:{id:link.round_id!}}),state=await contentRoundState(tx,round.id);
  await assertPrintedContent(tx,round.id,config);
  if(state.historical||game.archived_at||series.ist_archiviert)continue;
  if(game.eventreihe_id!==template.eventreihe_id)await transferScope(tx,userId,game.eventreihe_id,config,round.term_snapshot===null?null:parseTermSet(round.term_snapshot));
  await retainCentralRevision(tx,game.id,config);
  await tx.$executeRaw`UPDATE pubquiz.bingo_rounds SET term_snapshot=${config?JSON.stringify(config):null}::jsonb WHERE id=${round.id}::uuid`;
  await tx.$executeRaw`UPDATE pubquiz.bingo_content_assignments SET template_revision=${nextRevision} WHERE id=${link.id}::uuid`;
  await tx.bingo_preparations.update({where:{game_id:game.id},data:{revision:{increment:1}}});
 }
}
export async function attachCentralContent(tx:Tx,userId:number,gameId:string,roundId:string,templateId:string){
 const {game}=await preparationContext(tx,userId,gameId);
 if(game.archived_at||game.is_content_workspace)throw new MatchingError('Archivierte Abende sind keine neuen Zuordnungsziele.');
 const [template]=await tx.$queryRaw<RoundTemplate[]>`SELECT * FROM pubquiz.bingo_round_templates WHERE id=${templateId}::uuid FOR SHARE`;
 if(!template)throw new MatchingError('Content nicht gefunden.');
 await contentAccess(tx,userId,template.eventreihe_id);
 const round=await tx.bingo_rounds.findFirst({where:{id:roundId,game_id:gameId}});if(!round)throw new MatchingError('Runde gehört nicht zum gewählten Abend.');
 if(await tx.bingo_content_assignments.count({where:{round_id:roundId,detached_at:null}}))throw new MatchingError('Diese Runde ist bereits belegt. Zuerst die vorhandene Zuordnung ausdrücklich entfernen.');
 if((await contentRoundState(tx,roundId)).historical)throw new MatchingError('Historische oder gestartete Runden behalten ihre gebundene Fassung.');
 const config=template.config===null?null:parseTermSet(template.config);
 if(round.term_snapshot!==null&&canonical(parseTermSet(round.term_snapshot))!==canonical(config))throw new MatchingError('Die Runde enthält bereits andere Inhalte. Keine Zuordnung überschrieben.');
 await assertPrintedContent(tx,roundId,config);
 if(game.eventreihe_id!==template.eventreihe_id)await transferScope(tx,userId,game.eventreihe_id,config);
 await retainCentralRevision(tx,gameId,config);
 await tx.$executeRaw`UPDATE pubquiz.bingo_rounds SET term_snapshot=${config?JSON.stringify(config):null}::jsonb WHERE id=${roundId}::uuid`;
 return tx.bingo_content_assignments.create({data:{id:randomUUID(),template_id:templateId,game_id:gameId,round_id:roundId,template_revision:template.revision}});
}
export async function readContentAssignments(userId:number,templateId:string){
 assertUuid(templateId);return prisma.$transaction(async tx=>{
  const template=await tx.bingo_round_templates.findUniqueOrThrow({where:{id:templateId}});await contentAccess(tx,userId,template.eventreihe_id);
  const choices=(await gameSeriesForActor(tx,userId,'BINGO')).filter(c=>c.canCreate);
  const games=await tx.game_drafts.findMany({where:{eventart:'BINGO',is_content_workspace:false,archived_at:null,eventreihe_id:{in:choices.map(c=>c.id)}},select:{id:true,titel:true,datum:true,eventreihe_id:true,bingo_rounds:{orderBy:{position:'asc'},select:{id:true,label:true,position:true,term_snapshot:true,content_assignments:{where:{detached_at:null},select:{template_id:true}}}}},orderBy:[{datum:'desc'},{id:'asc'}]});
  const links=await tx.bingo_content_assignments.findMany({where:{template_id:templateId,detached_at:null},include:{game:{select:{titel:true,datum:true,archived_at:true,eventreihe:{select:{ist_archiviert:true}}}},round:{select:{label:true}}},orderBy:{created_at:'asc'}});
  return {templateId,templateRevision:template.revision,games:games.map(g=>({id:g.id,title:g.titel,date:g.datum?.toISOString().slice(0,10)??'',rounds:g.bingo_rounds.map(r=>({id:r.id,label:r.label,position:r.position,occupied:r.term_snapshot!==null||r.content_assignments.length>0}))})),links:links.map(l=>({id:l.id,revision:l.revision,gameId:l.game_id,roundId:l.round_id,title:l.game.titel,round:l.round?.label??null,archived:!!l.game.archived_at||l.game.eventreihe.ist_archiviert}))};
 });
}
export async function saveContentAssignment(userId:number,input:{templateId:string;templateRevision:number;id?:string;revision?:number;gameId:string|null;roundId:string|null}){
 if(input.gameId!==null&&typeof input.gameId!=='string'||input.roundId!==null&&typeof input.roundId!=='string')throw new MatchingError('Bitte Abend und Runde ausdrücklich auswählen oder abwählen.');
 assertUuid(input.templateId);if(input.id)assertUuid(input.id);if(input.gameId)assertUuid(input.gameId);if(input.roundId)assertUuid(input.roundId);
 if(input.roundId&&!input.gameId)throw new MatchingError('Bitte zuerst einen Bingoabend auswählen.');
 return prisma.$transaction(async tx=>{
  const template=await tx.bingo_round_templates.findUniqueOrThrow({where:{id:input.templateId}});await contentAccess(tx,userId,template.eventreihe_id,true);
  const gameIds=[input.gameId,...(input.id?[((await tx.bingo_content_assignments.findUnique({where:{id:input.id}}))?.game_id??null)]:[])].filter((v):v is string=>!!v);
  for(const id of [...new Set(gameIds)].sort())await tx.$queryRaw`SELECT id FROM pubquiz.game_drafts WHERE id=${id}::uuid FOR UPDATE NOWAIT`;
  const [fresh]=await tx.$queryRaw<RoundTemplate[]>`SELECT * FROM pubquiz.bingo_round_templates WHERE id=${input.templateId}::uuid FOR UPDATE`;
  if(fresh.revision!==input.templateRevision)throw new MatchingError('Content inzwischen geändert. Bitte neu laden.');
  const old=input.id?await tx.bingo_content_assignments.findUnique({where:{id:input.id}}):null;
  if(input.id&&(!old||old.template_id!==template.id||old.detached_at||old.revision!==input.revision))throw new MatchingError('Zuordnung inzwischen geändert. Bitte neu laden.');
  if(old){
   const oldContext=await preparationContext(tx,userId,old.game_id);
   if(old.game_id===input.gameId&&old.round_id===input.roundId)return {id:old.id};
   if(old.round_id){const state=await contentRoundState(tx,old.round_id);if(!state.printed&&!state.historical&&!oldContext.game.archived_at&&!oldContext.series.ist_archiviert)await tx.$executeRaw`UPDATE pubquiz.bingo_rounds SET term_snapshot=NULL WHERE id=${old.round_id}::uuid`;}
   await tx.bingo_content_assignments.update({where:{id:old.id},data:{detached_at:new Date(),revision:{increment:1}}});
   await tx.bingo_preparations.update({where:{game_id:old.game_id},data:{revision:{increment:1}}});
  }
  if(!input.gameId)return {id:old?.id??null};
  const {game,series}=await preparationContext(tx,userId,input.gameId);
  if(game.archived_at||game.is_content_workspace||series.ist_archiviert)throw new MatchingError('Archivierte Abende können nicht neu zugeordnet werden.');
  let id:string;
  if(input.roundId)id=(await attachCentralContent(tx,userId,input.gameId,input.roundId,input.templateId)).id;
  else {const existing=await tx.bingo_content_assignments.findFirst({where:{template_id:template.id,game_id:game.id,round_id:null,detached_at:null}});id=existing?.id??(await tx.bingo_content_assignments.create({data:{id:randomUUID(),template_id:template.id,game_id:game.id,template_revision:fresh.revision}})).id;}
  await tx.bingo_preparations.update({where:{game_id:game.id},data:{revision:{increment:1}}});
  return {id};
 },{timeout:30000});
}
