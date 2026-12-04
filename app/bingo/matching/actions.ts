'use server';
import {requireActor} from '@/app/lib/permissions';
import {revalidatePath} from 'next/cache';
import {MatchingError} from '../preparation/matching';
import {BingoPreparationError} from '../preparation/policy';
import {searchMatchingSources,listMatchingTemplates} from './source.server';
import {writeMatching,readRetainedAnswers} from './repository.server';
import {prisma} from '@/app/lib/prisma';
import {preparationContext} from '../preparation/access.server';
import {authorizedSource,authorizedPlannedSources} from './source.server';
import {matchingMediaRows} from './source.server';
import {matchingMediaAvailable} from './media.server';
export async function getMatchingSource(gameId:string,questionId:number,assetId?:string){
 const retainedActor=assetId?await requireActor():null;
 if(assetId&&retainedActor){try{return {success:true as const,item:{answers:await readRetainedAnswers(retainedActor.actor.userId,gameId,assetId)}};}catch{return {success:false as const};}}
 const {actor}=await requireActor();try{const source=await prisma.$transaction(async tx=>{const {game}=await preparationContext(tx,actor.userId,gameId);return authorizedSource(tx,actor.userId,game.eventreihe_id,questionId);});
  const checked=await Promise.all([...new Map([...source.view.media,...source.view.pixelMedia].map(m=>[m.id,m])).values()].map(async m=>({medium:m,available:await matchingMediaAvailable(matchingMediaRows(source.row).find(r=>r.medien_id===m.id)!.datei,m.kind)})));
  const ids=new Set(checked.filter(m=>m.available).map(m=>m.medium.id)),media=source.view.media.filter(m=>ids.has(m.id)),pixelMedia=source.view.pixelMedia.filter(m=>ids.has(m.id));return {success:true as const,item:{...source.view,media,pixelMedia,browserSpeechOnly:source.view.browserSpeechOnly}};
 }catch{return {success:false as const};}
}
export async function getPlannedMatchingSource(gameId:string,questionId:number){
 const {actor}=await requireActor();
 try{const item=await prisma.$transaction(async tx=>{const {game}=await preparationContext(tx,actor.userId,gameId);return (await authorizedPlannedSources(tx,actor.userId,game.eventreihe_id,[questionId])).get(questionId)!.view;});return {success:true as const,item:{...item,media:[],speech:null}};}
 catch{return {success:false as const};}
}
export async function findMatchingSources(gameId:string,input:{search:string;template:string;templateCode?:string;kind:string;page:number;planning?:boolean}){
 const {actor}=await requireActor();
 try{return {success:true as const,...await searchMatchingSources(actor.userId,gameId,input)};}catch{return {success:false as const,message:'Quellen konnten nicht geladen werden. Bitte aktuelle Rechte und Filter prüfen.'};}
}
export async function saveMatching(input:{gameId:string;roundId:string;revision:number;config:unknown;templateId?:string}){
 const {actor}=await requireActor();try{const result=await writeMatching(actor.userId,input);if(input.templateId)revalidatePath(`/bingo/content/${input.templateId}`);revalidatePath('/bingo/content');revalidatePath(`/bingo/${input.gameId}`);revalidatePath(`/bingo/${input.gameId}/matching`);return result;}
 catch(e){return {success:false as const,message:e instanceof MatchingError||e instanceof BingoPreparationError?e.message:'Nicht gespeichert. Bitte aktuelle Rechte, Medien und Angaben prüfen. Deine Eingaben bleiben erhalten.'};}
}

export async function getMatchingTemplates(gameId:string,planning=false){
 const {actor}=await requireActor();
 try{return {success:true as const,items:await listMatchingTemplates(actor.userId,gameId,planning)};}
 catch{return {success:false as const,message:'Vorlagen konnten nicht geladen werden. Bitte erneut versuchen.'};}
}
