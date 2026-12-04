import 'server-only';
import {prisma} from '@/app/lib/prisma';
import {parseGameFields,GameDraftError} from '@/app/games/gameDraft';
import {readGameDraft,writeGameDraft} from '@/app/games/gameDraftRepository.server';
import {readPublicSettings,savePublicSettings} from '@/app/calendar/programme.server';
import {PublicEventError} from '@/app/calendar/programme';

export async function readBingoSettings(userId:number,id:string){
 const draft=await readGameDraft(userId,'BINGO',id),publication=await readPublicSettings(userId,id);
 const series=await prisma.eventreihen.findMany({where:{eventreihe_id:{in:draft.choices.map(c=>c.id)}},select:{eventreihe_id:true,veranstaltungsort:true,reservierungs_url:true,logo_url:true,beschreibung:true}});
 return {...draft,publication,defaults:series.map(s=>({id:s.eventreihe_id,venue:s.veranstaltungsort??'',url:s.reservierungs_url??'',imageUrl:s.logo_url??'',description:s.beschreibung??''}))};
}
export type BingoSettingsInput={game:Parameters<typeof parseGameFields>[0];revision:number|null;settings:Parameters<typeof savePublicSettings>[1]['settings']};
/** Both existing writers run under the same game lock and rollback together. */
export async function writeBingoSettings(userId:number,input:BingoSettingsInput){
 const data=parseGameFields(input.game);if(!data.id)throw new GameDraftError('Bitte einen bestehenden Abend auswählen.');
 return prisma.$transaction(async tx=>{
  await tx.$queryRaw`SELECT id FROM pubquiz.game_drafts WHERE id=${data.id}::uuid FOR UPDATE`;
  const original=await tx.game_public_events.findUnique({where:{game_id:data.id}});
  const game=await writeGameDraft(userId,'BINGO',data,tx);
  if((original?.revision??null)!==input.revision)throw new PublicEventError('Kalenderangaben inzwischen geändert. Bitte neu laden.');
  // Date changes increment the existing publication revision inside this transaction.
  const current=await tx.game_public_events.findUnique({where:{game_id:game.id},select:{revision:true}});
  await savePublicSettings(userId,{gameId:game.id,gameUpdatedAt:game.updatedAt,revision:current?.revision??null,settings:input.settings},tx);
  return game;
 },{timeout:15000});
}
