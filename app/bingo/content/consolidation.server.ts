import 'server-only';
import {prisma} from '@/app/lib/prisma';
import {assertUuid} from '../live/live';
import {contentAccess} from './access.server';
import {preparationContext} from '../preparation/access.server';
import {retainCentralRevision} from './links.server';
import {canonical,sha256} from '../preparation/printSnapshot';
import {parseTermSet} from '../preparation/termSet';
import {MatchingError} from '../preparation/matching';
import {inspectFilmMusicConsolidation,assertApprovedFilmConflict} from './consolidation';
import {membershipRevision} from './eveningMembership';
type EveningLink={id:string;revision:number;gameId:string;templateRevision:number};
export type ConsolidationReceipt={operationId:string;gameId:string;roundId:string;templateId:string;beforeVersionId:string;beforeHash:string;roundHash:string;afterRevision:number;retainedEveningLinks?:EveningLink[]};
type Input={operationId:string;gameId:string;roundId:string;templateId:string;expectedTemplateRevision:number;beforeHash:string;roundHash:string;approvedPrinted38:boolean;expectedEveningLinks?:string};
/** No public action exposes this operation. Production execution needs its separate release/data authorization. */
export async function consolidateFilmMusic(userId:number,input:Input){
 for(const id of [input.operationId,input.gameId,input.roundId,input.templateId])assertUuid(id);
 return prisma.$transaction(async tx=>{
  const {game}=await preparationContext(tx,userId,input.gameId,true);
  const template=await tx.bingo_round_templates.findUniqueOrThrow({where:{id:input.templateId}});await contentAccess(tx,userId,template.eventreihe_id);
  if(template.source_game_id!==game.id||template.eventreihe_id!==game.eventreihe_id)throw new MatchingError('Quellenkontext ist nicht eindeutig.');
  const round=await tx.bingo_rounds.findFirstOrThrow({where:{id:input.roundId,game_id:game.id}});
  const active=await tx.bingo_content_assignments.findFirst({where:{round_id:round.id,detached_at:null}});
  const actualHash=sha256(canonical(parseTermSet(round.term_snapshot)));
  if(actualHash!==input.roundHash)throw new MatchingError('Runde inzwischen geändert. Neuer lesender Abgleich erforderlich.');
  if(active){if(active.template_id===template.id&&sha256(canonical(parseTermSet(template.config)))===input.roundHash)return {repeated:true as const};throw new MatchingError('Die Runde ist bereits anders zugeordnet.');}
  if(template.revision!==input.expectedTemplateRevision)throw new MatchingError('Zentrale Definition inzwischen geändert.');
  const plan=inspectFilmMusicConsolidation(template.config,round.term_snapshot);
  if(plan.beforeHash!==input.beforeHash||plan.roundHash!==input.roundHash)throw new MatchingError('Der geprüfte Datenplan ist veraltet.');
  assertApprovedFilmConflict(plan.conflicts,input.approvedPrinted38);
  const retained=await tx.bingo_content_assignments.findMany({where:{template_id:template.id,detached_at:null},orderBy:{id:'asc'}});
  if(retained.some(l=>l.round_id!==null)||retained.length&&membershipRevision(retained.map(l=>({id:l.id,revision:l.revision,roundId:l.round_id})))!==input.expectedEveningLinks)throw new MatchingError('Andere Zuordnungen benötigen zuerst einen eigenen Konfliktabgleich.');
  for(const id of [...new Set(retained.map(l=>l.game_id))].sort()){await tx.$queryRaw`SELECT id FROM pubquiz.game_drafts WHERE id=${id}::uuid FOR UPDATE NOWAIT`;await preparationContext(tx,userId,id);}
  const retainedEveningLinks=retained.map(l=>({id:l.id,revision:l.revision,gameId:l.game_id,templateRevision:l.template_revision}));
  const beforeVersionId=await retainCentralRevision(tx,game.id,plan.before);if(!beforeVersionId)throw new MatchingError('Ursprüngliche Content-Fassung fehlt.');
  await retainCentralRevision(tx,game.id,plan.actual);
  await tx.bingo_round_templates.update({where:{id:template.id},data:{config:plan.actual as unknown as import('@/app/generated/prisma/client').Prisma.InputJsonValue,revision:{increment:1}}});
  await tx.bingo_content_assignments.create({data:{id:input.operationId,template_id:template.id,game_id:game.id,round_id:round.id,template_revision:template.revision+1}});
  const receipt:ConsolidationReceipt={operationId:input.operationId,gameId:game.id,roundId:round.id,templateId:template.id,beforeVersionId,beforeHash:plan.beforeHash,roundHash:plan.roundHash,afterRevision:template.revision+1,...(retainedEveningLinks.length?{retainedEveningLinks}:{})};
  return {repeated:false as const,receipt};
 },{timeout:30000});
}
/** Restore only the exact just-consolidated definition/link; cards and the already-correct source round are never rewritten. */
export async function rollbackFilmMusicConsolidation(userId:number,receipt:ConsolidationReceipt){
 for(const id of [receipt.operationId,receipt.gameId,receipt.roundId,receipt.templateId,receipt.beforeVersionId])assertUuid(id);
 return prisma.$transaction(async tx=>{
  await preparationContext(tx,userId,receipt.gameId,true);
  const template=await tx.bingo_round_templates.findUniqueOrThrow({where:{id:receipt.templateId}});await contentAccess(tx,userId,template.eventreihe_id);
  const link=await tx.bingo_content_assignments.findUnique({where:{id:receipt.operationId}});
  const old=await tx.bingo_term_sets.findFirst({where:{id:receipt.beforeVersionId,game_id:receipt.gameId}});
  if(!old||sha256(canonical(parseTermSet(old.config)))!==receipt.beforeHash)throw new MatchingError('Unveränderliche Ursprungsfassung nicht bestätigt.');
  if(!link){if(sha256(canonical(parseTermSet(template.config)))===receipt.beforeHash)return {repeated:true};throw new MatchingError('Rollbackzustand nicht bestätigt.');}
  const others=await tx.bingo_content_assignments.findMany({where:{template_id:template.id,detached_at:null,id:{not:link.id}},orderBy:{id:'asc'}});
  if(link.game_id!==receipt.gameId||link.round_id!==receipt.roundId||link.template_id!==receipt.templateId||template.revision!==receipt.afterRevision||sha256(canonical(parseTermSet(template.config)))!==receipt.roundHash||others.some(l=>l.round_id!==null)||canonical(others.map(l=>({id:l.id,revision:l.revision,gameId:l.game_id,templateRevision:l.template_revision})))!==canonical(receipt.retainedEveningLinks??[]))throw new MatchingError('Content oder Zuordnungen nach Konsolidierung geändert. Kein automatischer Rollback.');
  await tx.bingo_round_templates.update({where:{id:template.id},data:{config:old.config as import('@/app/generated/prisma/client').Prisma.InputJsonValue,revision:{increment:1}}});
  await tx.bingo_content_assignments.delete({where:{id:link.id}});return {repeated:false};
 });
}
