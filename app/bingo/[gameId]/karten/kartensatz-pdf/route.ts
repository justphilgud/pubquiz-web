import {resolveBingoParams} from '@/app/bingo/routeId.server';
import {requireActor} from '@/app/lib/permissions';
import {createCardSetDownload} from '../../../preparation/cardSetPdf.server';
import {pdfDownload} from '../../../preparation/pdfDownload';
export const runtime='nodejs';
export const maxDuration=60;
export async function GET(request:Request,{params}:{params:Promise<{gameId:string}>}){
 const {actor}=await requireActor(),{gameId}=await resolveBingoParams(params),q=new URL(request.url).searchParams;
 try{
  if(q.getAll('set').length!==1||q.getAll('layout').length>1||
     (q.has('layout')&&q.get('layout')!=='themed-numeric-duplex')||[...q.keys()].some(k=>k!=='set'&&k!=='layout'))throw Error('Bitte einen eindeutigen Kartensatz auswählen.');
  const {bytes,fileName}=await createCardSetDownload(actor.userId,gameId,q.get('set')!,q.has('layout'));
  return pdfDownload(bytes,q.get('set')!,fileName);
 }catch{return new Response('Kartensatz nicht verfügbar. Bitte Auswahl und Zugriffsrecht prüfen.',{status:400,headers:{'Cache-Control':'private, no-store'}});}
}
