 'use server';
import {PublicEventError} from './programme';
import {BingoPreparationError} from '@/app/bingo/preparation/policy';
import {requireActor} from '@/app/lib/permissions';
import {revalidatePath} from 'next/cache';
import {savePublicSettings} from './programme.server';
export async function saveBingoPublicEvent(input:Parameters<typeof savePublicSettings>[1]){
 const {actor}=await requireActor();try{const result=await savePublicSettings(actor.userId,input);revalidatePath('/veranstaltungen');revalidatePath(`/bingo/${input.gameId}`);return {success:true as const,...result};}catch(error){return {success:false as const,message:error instanceof PublicEventError||error instanceof BingoPreparationError?error.message:'Öffentliche Angaben nicht gespeichert.'};}
}
