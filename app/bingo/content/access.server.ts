import 'server-only';
import {MatchingError} from '../preparation/matching';
import type {Prisma} from '@/app/generated/prisma/client';
import {gameSeriesForActor} from '@/app/games/gameDraftRepository.server';
type Tx=Prisma.TransactionClient;
export async function contentAccess(tx:Tx,userId:number,seriesId:number,write=false) {
  if(write) {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(860012,${seriesId})::text`;
    await tx.$queryRaw`SELECT eventreihe_id FROM pubquiz.eventreihen WHERE eventreihe_id=${seriesId} FOR SHARE`;
    await tx.$queryRaw`SELECT id FROM pubquiz.users WHERE id=${userId} FOR SHARE`;
    await tx.$queryRaw`SELECT benutzer_id FROM pubquiz.benutzer_reihenrollen WHERE benutzer_id=${userId} FOR SHARE`;
    await tx.$queryRaw`SELECT rollenzuweisung_id FROM pubquiz.benutzer_rollenzuweisungen WHERE benutzer_id=${userId} FOR SHARE`;
  }
  const choice=(await gameSeriesForActor(tx,userId,'BINGO')).find(c=>c.id===seriesId&&c.canWrite&&(!write||!c.isArchived));
  if(!choice)throw new MatchingError('Bingo-Content nicht gefunden oder kein Schreibrecht.');
}
