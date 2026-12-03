import 'server-only';
import {MatchingError} from '../preparation/matching';
import {prisma} from '@/app/lib/prisma';
import {preparationContext} from '../preparation/access.server';
import {assertUuid} from '../live/live';
export async function archiveBingoGame(userId:number,input:{gameId:string;updatedAt:string;archived:boolean}){
 assertUuid(input.gameId);if(typeof input.archived!=='boolean'||typeof input.updatedAt!=='string')throw new MatchingError('Ungültige Archivierungsanfrage.');
 return prisma.$transaction(async tx=>{
  const {game}=await preparationContext(tx,userId,input.gameId,true,true);
  if(game.is_content_workspace)throw new MatchingError('Content-Ablagen sind keine Bingoabende.');
  if(game.updated_at.toISOString()!==input.updatedAt)throw new MatchingError('Abend inzwischen geändert. Bitte neu laden.');
  if(input.archived&&await tx.bingo_live_runs.count({where:{game_id:game.id,status:{in:['RUNNING','PAUSED']}}}))throw new MatchingError('Einen laufenden oder pausierten Abend zuerst regulär beenden.');
  await tx.game_drafts.update({where:{id:game.id},data:{archived_at:input.archived?new Date():null}});
  return {success:true as const};
 });
}
