'use server';
import {requireActor} from '@/app/lib/permissions';
import {isGameId} from '@/app/games/gameDraft';
import {revalidatePath} from 'next/cache';
import {previewBingoImport,confirmBingoImport} from './service.server';
import type {Preview,Confirm,FileDescriptor} from './model';
import {maxFileBytes} from '@/app/fragen/import/excel/format';

function request(form:FormData){
 const file=form.get('file'),gameId=form.get('gameId'),roundId=form.get('roundId'),raw=form.get('files');
 if(!(file instanceof File)||!file.name.toLowerCase().endsWith('.xlsx')||file.size>maxFileBytes||typeof gameId!=='string'||!isGameId(gameId)||typeof roundId!=='string'||!isGameId(roundId)||typeof raw!=='string'||raw.length>180000)throw Error('Ungültige Excel-Datei, Zielrunde oder Dateiliste.');
 const files=JSON.parse(raw) as FileDescriptor[];if(!Array.isArray(files))throw Error('Dateiliste fehlt.');
 return {file,target:{gameId,roundId,global:form.get('scope')==='GLOBAL'},files};
}
export async function previewRoundImport(form:FormData):Promise<Preview>{
 const {actor}=await requireActor();
 try{const r=request(form);return await previewBingoImport(actor.userId,r.target,Buffer.from(await r.file.arrayBuffer()),r.files);}
 catch(e){console.error('Bingo import preview failed',e instanceof Error?e.name:'unknown');return {rows:[],warnings:[],errors:[{sheet:'Datei',field:'Import',message:'Die Excel-Datei oder Dateiliste konnte nicht verarbeitet werden. Bitte eine gültige XLSX-Vorlage verwenden.'}]};}
}
export async function confirmRoundImport(form:FormData):Promise<Confirm>{
 const {actor}=await requireActor();
 try{const r=request(form),token=form.get('token'),raw=form.get('uploads');
  if(typeof token!=='string'||typeof raw!=='string'||raw.length>200000)throw Error('Bestätigung fehlt.');
  const uploads=JSON.parse(raw);if(!Array.isArray(uploads)||uploads.some(u=>typeof u?.id!=='string'||typeof u?.url!=='string'))throw Error('Uploads fehlen.');
  const result=await confirmBingoImport(actor.userId,r.target,Buffer.from(await r.file.arrayBuffer()),r.files,token,uploads);
  if(result.ok){revalidatePath('/content/questions');revalidatePath('/fragen');revalidatePath('/bingo');}
  return result;
 }catch(e){console.error('Bingo import confirm failed',e instanceof Error?e.name:'unknown');return {ok:false,message:'Import konnte nicht abgeschlossen werden. Bitte erneut versuchen.'};}
}
