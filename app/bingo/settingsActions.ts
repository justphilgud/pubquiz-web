'use server';
import {requireActor} from '@/app/lib/permissions';
import {revalidatePath} from 'next/cache';
import {GameDraftError} from '@/app/games/gameDraft';
import {PublicEventError} from '@/app/calendar/programme';
import {BingoPreparationError} from './preparation/policy';
import {writeBingoSettings,type BingoSettingsInput} from './settingsRepository.server';
export async function saveBingoSettings(input:BingoSettingsInput){
 const {actor}=await requireActor();
 try{
  const game=await writeBingoSettings(actor.userId,input);
  for(const path of ['/bingo','/events','/veranstaltungen','/calendar',`/bingo/${game.id}`,`/bingo/${game.publicId}`])revalidatePath(path);
  return {success:true as const,game};
 }catch(error){return {success:false as const,message:error instanceof GameDraftError||error instanceof PublicEventError||error instanceof BingoPreparationError?error.message:'Nicht gespeichert. Deine Eingaben bleiben erhalten. Bitte erneut versuchen.'};}
}
