import {notFound} from 'next/navigation';
import {requireActor} from '@/app/lib/permissions';
import {prisma} from '@/app/lib/prisma';
import {resolveBingoParams} from '@/app/bingo/routeId.server';
import {preparationContext} from '@/app/bingo/preparation/access.server';
import {readCeremony} from '@/app/bingo/ceremonyRepository.server';
import {resolveSharedDesign} from '@/app/rendering/sharedDesign/sharedDesignRepository.server';
import {outroConfig,CEREMONY_SLIDES} from '@/app/rendering/ceremony/ceremony';
import {isFixedSlideId} from '@/app/rendering/ceremony/fixedSlideConfig';
import BingoFixedSlide from '@/app/bingo/live/BingoFixedSlide';

/** Saved preview is a read, never a presentation command or a run initializer. */
export default async function Page({params,searchParams}:{params:Promise<{gameId:string;placement:string}>;searchParams:Promise<{slide?:string}>}){
 const {gameId,placement}=await resolveBingoParams(params),{slide}=await searchParams;
 if(!['intro','outro'].includes(placement)||!slide||!isFixedSlideId(slide)||!CEREMONY_SLIDES.some(s=>s.id===slide&&s.phase===(placement==='intro'?'INTRO':'OUTRO')))notFound();
 const {actor}=await requireActor();
 const {state,design,title}=await prisma.$transaction(async tx=>{
  const {game,series}=await preparationContext(tx,actor.userId,gameId);
  const state=await readCeremony(tx,gameId),{design}=await resolveSharedDesign(tx,game.shared_design_template_id,series);
  return {state,design,title:game.titel??'Bingoabend'};
 },{isolationLevel:'RepeatableRead'});
 const config=placement==='outro'?outroConfig(state.config):state.config;
 return <main className="fixed inset-0" aria-label="Gespeicherte Folienvorschau"><BingoFixedSlide preview state={{...state,config,slide,revealCount:slide==='prizes'?config.prizes.length:0}} title={title} design={design}/></main>;
}
