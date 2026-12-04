import {resolveBingoParams} from '@/app/bingo/routeId.server';
import {requireActor} from '@/app/lib/permissions';
import {createCardSetDownload} from '../../../preparation/cardSetPdf.server';
import {pdfDownload} from '../../../preparation/pdfDownload';
export const runtime='nodejs';
export const maxDuration=60;
export async function GET(request:Request,{params}:{params:Promise<{gameId:string}>}){
 const {actor}=await requireActor(),{gameId}=await resolveBingoParams(params),q=new URL(request.url).searchParams;
 try{
  if(q.getAll('set').length!==1||[...q.keys()].some(k=>k!=='set'))throw Error('Bitte einen eindeutigen Kartensatz auswählen.');
  const {bytes,fileName}=await createCardSetDownload(actor.userId,gameId,q.get('set')!);
  return pdfDownload(bytes,q.get('set')!,fileName);
 }catch{return new Response('Kartensatz nicht verfügbar. Bitte Auswahl und Zugriffsrecht prüfen.',{status:400,headers:{'Cache-Control':'private, no-store'}});}
}
