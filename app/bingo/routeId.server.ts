import 'server-only';
import {cache} from 'react';
import {notFound} from 'next/navigation';
import {requireActor} from '@/app/lib/permissions';
import {prisma} from '@/app/lib/prisma';
import {readGameDraft} from '@/app/games/gameDraftRepository.server';
import {GameDraftError,isGameId} from '@/app/games/gameDraft';
import {bingoRouteId} from './routeId';

export const readBingoRoute=cache(async(routeId:string)=>{
 const {actor}=await requireActor(),publicId=bingoRouteId(routeId);
 if(!isGameId(routeId)&&publicId===null)notFound();
 const id=publicId===null?routeId:(await prisma.game_drafts.findFirst({where:{public_id:publicId,eventart:'BINGO'},select:{id:true}}))?.id;
 if(!id)notFound();
 try{return (await readGameDraft(actor.userId,'BINGO',id)).game;}catch(error){if(error instanceof GameDraftError)notFound();throw error;}
});
export async function resolveBingoParams<T extends {gameId:string}>(params:Promise<T>):Promise<T>{const value=await params,game=await readBingoRoute(value.gameId);return {...value,gameId:game.id};}
