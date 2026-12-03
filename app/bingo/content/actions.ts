'use server';
import {MatchingError} from '../preparation/matching';
import {TermSetError} from '../preparation/termSet';
import {BingoPreparationError} from '../preparation/policy';
import {archiveBingoGame} from './archive.server';
import {saveContentAssignment,setContentEvening} from './links.server';
import { requireActor } from '@/app/lib/permissions';
import { revalidatePath } from 'next/cache';
import { publishRoundTemplate,saveRoundTemplate,duplicateRoundTemplate } from './repository.server';

export async function saveContent(input:Parameters<typeof saveRoundTemplate>[1]) {
  const {actor}=await requireActor();
  try {const result=await saveRoundTemplate(actor.userId,input);revalidatePath('/bingo/content');return {success:true as const,...result};}
  catch(error){return {success:false as const,message:error instanceof MatchingError||error instanceof TermSetError||error instanceof BingoPreparationError?error.message:'Content konnte nicht gespeichert werden.'};}
}
export async function publishContent(gameId:string,roundId:string,revision:number) {
  const {actor}=await requireActor();
  try {const result=await publishRoundTemplate(actor.userId,gameId,roundId,revision);revalidatePath('/bingo/content');return {success:true as const,...result};}
  catch(error){return {success:false as const,message:error instanceof MatchingError||error instanceof TermSetError||error instanceof BingoPreparationError?error.message:'Vorlage konnte nicht übernommen werden.'};}
}

export async function duplicateContent(input:Parameters<typeof duplicateRoundTemplate>[1]){
 const {actor}=await requireActor();try{const result=await duplicateRoundTemplate(actor.userId,input);revalidatePath('/bingo/content');return {success:true as const,...result};}catch(error){return {success:false as const,message:error instanceof MatchingError||error instanceof TermSetError||error instanceof BingoPreparationError?error.message:'Kopie nicht gespeichert.'};}
}
export async function assignContent(input:Parameters<typeof saveContentAssignment>[1]){
 const {actor}=await requireActor();try{const result=await saveContentAssignment(actor.userId,input);revalidatePath('/bingo');revalidatePath('/bingo/content');revalidatePath(`/bingo/content/${input.templateId}`);return {success:true as const,...result};}catch(error){return {success:false as const,message:error instanceof MatchingError||error instanceof TermSetError||error instanceof BingoPreparationError?error.message:'Zuordnung nicht gespeichert.'};}
}
export async function assignContentEvening(input:Parameters<typeof setContentEvening>[1]){
 const {actor}=await requireActor();try{
  await setContentEvening(actor.userId,input);
  revalidatePath('/bingo/content');revalidatePath(`/bingo/content/${input.templateId}`);revalidatePath(`/bingo/${input.gameId}`);revalidatePath('/bingo');
  return {success:true as const};
 }catch(error){return {success:false as const,message:error instanceof MatchingError?error.message:'Abendzuordnung nicht bestätigt. Bitte neu laden.'};}
}
export async function archiveBingo(input:Parameters<typeof archiveBingoGame>[1]){
 const {actor}=await requireActor();try{await archiveBingoGame(actor.userId,input);revalidatePath('/bingo');revalidatePath('/bingo/content');revalidatePath('/veranstaltungen');return {success:true as const};}catch(error){return {success:false as const,message:error instanceof MatchingError||error instanceof TermSetError||error instanceof BingoPreparationError?error.message:'Archivierung nicht gespeichert.'};}
}
