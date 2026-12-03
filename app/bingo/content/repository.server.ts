import {initialMatchingEntries,MatchingError} from '../preparation/matching';
import {contentRoundState,retainCentralRevision,propagateCentralContent} from './links.server';
import {contentAccess} from './access.server';
import 'server-only';
import { randomUUID } from 'node:crypto';
import { prisma } from '@/app/lib/prisma';
import type { Prisma } from '@/app/generated/prisma/client';
import { gameSeriesForActor } from '@/app/games/gameDraftRepository.server';
import { preparationContext } from '../preparation/access.server';
import { parseTermSet, type TermSet } from '../preparation/termSet';
import { assertUuid } from '../live/live';

type Tx = Prisma.TransactionClient;
export type RoundTemplate = {id:string;eventreihe_id:number;name:string;planned_draws:number;config:TermSet|null;source_game_id:string|null;revision:number;created_at:Date};
export async function readRoundContent(userId:number) {
  return prisma.$transaction(async tx=>{
    await tx.$executeRaw`SET TRANSACTION READ ONLY`;
    const choices=(await gameSeriesForActor(tx,userId,'BINGO')).filter(c=>c.canWrite);
    const rows=choices.length?await tx.$queryRaw<RoundTemplate[]>`SELECT id,eventreihe_id,name,planned_draws,config,source_game_id,revision,created_at FROM pubquiz.bingo_round_templates WHERE eventreihe_id=ANY(${choices.map(c=>c.id)}::int[]) ORDER BY created_at DESC,id`:[];
    const games=await tx.game_drafts.findMany({where:{eventart:'BINGO',is_content_workspace:false,archived_at:null,eventreihe_id:{in:choices.filter(c=>!c.isArchived).map(c=>c.id)}},select:{id:true,titel:true,eventreihe_id:true},orderBy:{created_at:'desc'}});
    const assignments=await tx.bingo_content_assignments.findMany({where:{template_id:{in:rows.map(r=>r.id)},detached_at:null,game:{eventreihe_id:{in:choices.map(c=>c.id)}}},select:{id:true,revision:true,game_id:true,round_id:true,template_id:true,game:{select:{titel:true,archived_at:true,eventreihe:{select:{ist_archiviert:true}}}}}});
    return {choices,games,assignments:assignments.map(a=>({id:a.id,revision:a.revision,gameId:a.game_id,roundId:a.round_id,templateId:a.template_id,title:a.game.titel,archived:!!a.game.archived_at||a.game.eventreihe.ist_archiviert})),templates:rows.map(r=>({...r,config:r.config===null?null:parseTermSet(r.config),createdAt:r.created_at.toISOString()}))};
  });
}
async function sourceWorkspace(tx:Tx,seriesId:number){
 const old=await tx.game_drafts.findFirst({where:{eventart:'BINGO',eventreihe_id:seriesId,is_content_workspace:true},select:{id:true}});
 if(old)return old.id;
 const row=await tx.game_drafts.create({data:{eventart:'BINGO',eventreihe_id:seriesId,is_content_workspace:true,titel:'Content-Medienablage'},select:{id:true}});
 await tx.bingo_preparations.create({data:{game_id:row.id}});return row.id;
}
export async function saveRoundTemplate(userId:number,input:{id?:string;seriesId:number;revision?:number;name:string;target:number;config:unknown;sourceGameId?:string}) {
 if(!Number.isSafeInteger(input.seriesId)||!Number.isInteger(input.target)||input.target<1||input.target>75||typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>80)throw new MatchingError('Bitte Reihe, Namen und Ziehungsziel 1–75 angeben.');
 if(input.id)assertUuid(input.id);
 const supplied=input.config===null?null:parseTermSet(input.config);
 if(supplied?.version===2)throw new MatchingError('Medien über den autorisierten Matching-Editor auswählen.');
 return prisma.$transaction(async tx=>{
  await contentAccess(tx,userId,input.seriesId,true);
  const id=input.id??randomUUID();
  if(input.id){
   const [old]=await tx.$queryRaw<RoundTemplate[]>`SELECT * FROM pubquiz.bingo_round_templates WHERE id=${id}::uuid AND eventreihe_id=${input.seriesId} FOR UPDATE`;
   if(!old||old.revision!==input.revision)throw new MatchingError('Content inzwischen geändert. Bitte neu laden.');
   const config=old.config?.version===2?{...parseTermSet(old.config),name:input.name.trim()}:supplied;
   await propagateCentralContent(tx,userId,old,config,old.revision+1);
   await tx.$executeRaw`UPDATE pubquiz.bingo_round_templates SET name=${input.name.trim()},planned_draws=${input.target},config=${config?JSON.stringify(config):null}::jsonb,revision=revision+1 WHERE id=${id}::uuid`;
  }else{
   if(input.sourceGameId){const {game}=await preparationContext(tx,userId,input.sourceGameId);if(game.eventreihe_id!==input.seriesId)throw new MatchingError('Medienkontext gehört nicht zur Eventreihe.');}
   const sourceId=input.sourceGameId??await sourceWorkspace(tx,input.seriesId);
   const config=supplied??{version:2,name:input.name.trim(),publication:'HIDDEN',entries:initialMatchingEntries(null),special:{motto:input.name.trim(),delaySeconds:3,imageSeconds:20}};
   await tx.$executeRaw`INSERT INTO pubquiz.bingo_round_templates(id,eventreihe_id,name,planned_draws,config,source_game_id,created_by) VALUES(${id}::uuid,${input.seriesId},${input.name.trim()},${input.target},${JSON.stringify(config)}::jsonb,${sourceId}::uuid,${userId})`;
   await retainCentralRevision(tx,sourceId,parseTermSet(config));
  }
  return {id};
 },{timeout:30000});
}
export async function duplicateRoundTemplate(userId:number,input:{templateId:string;revision:number;requestId:string;name:string}){
 assertUuid(input.templateId);assertUuid(input.requestId);
 if(typeof input.name!=='string'||!input.name.trim()||input.name.trim().length>80)throw new MatchingError('Bitte einen Namen mit 1–80 Zeichen eingeben.');
 return prisma.$transaction(async tx=>{
  let original=await tx.bingo_round_templates.findUniqueOrThrow({where:{id:input.templateId}});
  await contentAccess(tx,userId,original.eventreihe_id,true);
  original=await tx.bingo_round_templates.findUniqueOrThrow({where:{id:input.templateId}});
  const prior=await tx.bingo_round_templates.findUnique({where:{id:input.requestId}});
  if(prior){if(prior.duplicate_of!==original.id||prior.created_by!==userId||prior.name!==input.name.trim())throw new MatchingError('Anfragekennung bereits anderweitig verwendet.');return {id:prior.id,repeated:true};}
  if(original.revision!==input.revision)throw new MatchingError('Original inzwischen geändert. Bitte neu laden.');
  const config=original.config===null?null:{...parseTermSet(original.config),name:input.name.trim()};
  await tx.$executeRaw`INSERT INTO pubquiz.bingo_round_templates(id,eventreihe_id,name,planned_draws,config,source_game_id,created_by,duplicate_of) VALUES(${input.requestId}::uuid,${original.eventreihe_id},${input.name.trim()},${original.planned_draws},${config?JSON.stringify(config):null}::jsonb,${original.source_game_id}::uuid,${userId},${original.id}::uuid)`;
  return {id:input.requestId,repeated:false};
 },{timeout:30000});
}
/** Publish an independent content copy. The immutable retained source assets remain protected. */
export async function publishRoundTemplate(userId:number,gameId:string,roundId:string,revision:number) {
  assertUuid(roundId);
  return prisma.$transaction(async tx=>{
    const {game}=await preparationContext(tx,userId,gameId,true);
    const prep=await tx.bingo_preparations.findUnique({where:{game_id:gameId}});
    if(prep?.revision!==revision)throw new MatchingError('Vorbereitung inzwischen geändert. Bitte neu laden.');
    const round=await tx.bingo_rounds.findFirst({where:{id:roundId,game_id:gameId}});
    if(!round)throw new MatchingError('Runde nicht gefunden.');
    const bound=await tx.bingo_content_assignments.findFirst({where:{round_id:roundId,detached_at:null}});if(bound)return {id:bound.template_id};
    const config=round.term_snapshot===null?null:parseTermSet(round.term_snapshot),id=randomUUID();
    await tx.$executeRaw`INSERT INTO pubquiz.bingo_round_templates(id,eventreihe_id,name,planned_draws,config,source_game_id,created_by) VALUES(${id}::uuid,${game.eventreihe_id},${round.label},${round.planned_draws},${config===null?null:JSON.stringify(config)}::jsonb,${gameId}::uuid,${userId})`;
    await tx.bingo_content_assignments.create({data:{id:randomUUID(),template_id:id,game_id:gameId,round_id:roundId,template_revision:0}});
    return {id};
  });
}
/** Resolve the central source; immutable round revisions reuse media references. */
export async function instantiateRoundTemplate(tx:Tx,userId:number,gameId:string,templateId:string,seriesId:number) {
 assertUuid(templateId);
 const [template]=await tx.$queryRaw<RoundTemplate[]>`SELECT * FROM pubquiz.bingo_round_templates WHERE id=${templateId}::uuid FOR SHARE`;
 if(!template)throw new MatchingError('Themen-Bingo nicht gefunden.');
 await contentAccess(tx,userId,template.eventreihe_id);
 const {game}=await preparationContext(tx,userId,gameId);
 if(game.eventreihe_id!==seriesId)throw new MatchingError('Eventreihe inzwischen geändert.');
 const config=template.config===null?null:parseTermSet(template.config);
 await retainCentralRevision(tx,gameId,config);
 return {label:template.name,target:template.planned_draws,config,templateId};
}

export async function readContentMatching(userId:number,templateId:string) {
 assertUuid(templateId);return prisma.$transaction(async tx=>{
  await tx.$executeRaw`SET TRANSACTION READ ONLY`;
  const [template]=await tx.$queryRaw<RoundTemplate[]>`SELECT * FROM pubquiz.bingo_round_templates WHERE id=${templateId}::uuid`;
  if(!template?.source_game_id)throw new MatchingError('Für diese Vorlage fehlt der Medien-/Quellenkontext.');
  await contentAccess(tx,userId,template.eventreihe_id);
  const {series}=await preparationContext(tx,userId,template.source_game_id);
  const links=await tx.bingo_content_assignments.findMany({where:{template_id:templateId},select:{round_id:true}});
  const states=await Promise.all(links.filter(l=>l.round_id).map(l=>contentRoundState(tx,l.round_id!)));
  return {centralAccess:true,gameId:template.source_game_id,templateId,title:template.name,roundId:template.id,label:'Zentrale Themen-Bingo-Definition',revision:template.revision,current:template.config===null?null:parseTermSet(template.config),printed:states.some(s=>s.printed||s.historical),locked:series.ist_archiviert,centralTemplateId:template.id,sets:[]};
 });
}
