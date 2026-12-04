import 'server-only';
import type {Prisma} from '@/app/generated/prisma/client';
import {prisma} from '@/app/lib/prisma';
import {readPublicEventSeries} from '@/app/eventreihen/publicEventsRepository';
import {projectProgramme,programmeQuery,type PublicBingoSource,parsePublicSettings,publicEndLocal,PublicEventError} from './programme';
import {preparationContext} from '@/app/bingo/preparation/access.server';
import {resolvePublicEventContent} from '@/app/eventreihen/publicEventContent';
import {berlinStart} from '@/app/eventreihen/publicEvents';
export async function readPublicProgramme(options:ReturnType<typeof programmeQuery>,now=new Date()){
 const [quizzes,rows]=await Promise.all([
  options.format==='BINGO'?Promise.resolve([]):readPublicEventSeries(prisma.eventreihen,options,now),
  options.format==='QUIZ'?Promise.resolve([]):prisma.game_public_events.findMany({where:{visible:true,game:{eventart:'BINGO',is_content_workspace:false,archived_at:null,datum:{not:null},eventreihe:{ist_oeffentlich:true,ist_archiviert:false,eventarten:{some:{eventart:'BINGO',ist_freigeschaltet:true}}},...(options.seriesIds.length?{eventreihe_id:{in:options.seriesIds}}:{})}},select:{visible:true,title:true,description:true,venue:true,image_url:true,public_url:true,ends_at:true,cancelled:true,revision:true,updated_at:true,game:{select:{id:true,eventreihe_id:true,datum:true,uhrzeit:true,updated_at:true,eventreihe:{select:{oeffentlicher_name:true,veranstaltungsort:true,reservierungs_url:true,logo_url:true,beschreibung:true}}}}},orderBy:{game_id:'asc'}}),
 ]);
 const bingos:PublicBingoSource[]=rows.map(r=>{const series=r.game.eventreihe,content=resolvePublicEventContent({reservationUrl:series.reservierungs_url,logoUrl:series.logo_url,description:series.beschreibung},{reservationUrl:r.public_url,imageUrl:r.image_url,description:r.description,descriptionMode:'REPLACE'});return {imageUrl:content.imageUrl,reservationUrl:content.reservationUrl,seriesName:r.game.eventreihe.oeffentlicher_name,gameId:r.game.id,seriesId:r.game.eventreihe_id,seriesPublic:true,seriesArchived:false,productEnabled:true,gameArchived:false,workspace:false,visible:r.visible,title:r.title,date:r.game.datum?.toISOString().slice(0,10)??null,time:r.game.uhrzeit,description:content.description,venue:r.venue??series.veranstaltungsort,publicUrl:r.public_url??content.reservationUrl,endsAt:r.ends_at?.toISOString()??null,cancelled:r.cancelled,revision:r.revision,updatedAt:new Date(Math.max(r.updated_at.getTime(),r.game.updated_at.getTime())).toISOString()};});
 return projectProgramme(quizzes,bingos,options,now);
}
export async function readPublicSettings(userId:number,gameId:string){
 return prisma.$transaction(async tx=>{const {game}=await preparationContext(tx,userId,gameId);const row=await tx.game_public_events.findUnique({where:{game_id:gameId}});return {gameId,gameUpdatedAt:game.updated_at.toISOString(),revision:row?.revision??null,visible:row?.visible??false,title:row?.title??game.titel,description:row?.description??'',venue:row?.venue??'',url:row?.public_url??'',imageUrl:row?.image_url??'',end:publicEndLocal(row?.ends_at??null),cancelled:row?.cancelled??false};});
}
export async function savePublicSettings(userId:number,input:{gameId:string;gameUpdatedAt:string;revision:number|null;settings:Parameters<typeof parsePublicSettings>[0]},transaction?:Prisma.TransactionClient){
 const settings=parsePublicSettings(input.settings);
 const write=async(tx:Prisma.TransactionClient)=>{
  const {game}=await preparationContext(tx,userId,input.gameId,true);
  if(game.is_content_workspace)throw new PublicEventError('Interne Content-Ablagen können nicht veröffentlicht werden.');
  if(game.updated_at.toISOString()!==input.gameUpdatedAt)throw new PublicEventError('Abend inzwischen geändert. Bitte neu laden.');
  const row=await tx.game_public_events.findUnique({where:{game_id:game.id}});if((row?.revision??null)!==input.revision)throw new PublicEventError('Öffentliche Angaben inzwischen geändert. Bitte neu laden.');
  const start=game.datum&&game.uhrzeit?berlinStart(game.datum.toISOString().slice(0,10),game.uhrzeit):null;
  if(settings.visible&&!game.datum)throw new PublicEventError('Zum Veröffentlichen zuerst das Datum speichern.');
  if(game.uhrzeit&&!start)throw new PublicEventError('Die Startzeit existiert in Europe/Berlin nicht.');
  if(settings.ends_at&&(!start||settings.ends_at.getTime()<=Date.parse(start)))throw new PublicEventError('Die öffentliche Endzeit muss nach der gespeicherten Startzeit liegen.');
  const saved=await tx.game_public_events.upsert({where:{game_id:game.id},create:{game_id:game.id,...settings},update:{...settings,revision:{increment:1},updated_at:new Date()},select:{revision:true}});
  return saved;
 };
 return transaction?write(transaction):prisma.$transaction(write);
}
