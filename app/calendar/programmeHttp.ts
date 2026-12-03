import {createHash} from 'node:crypto';
import {programmeQuery,programmeCalendar,type ProgrammeFilter} from './programme';
import {publicEventHeaders} from '@/app/eventreihen/publicEventsHttp';
import type {readPublicProgramme} from './programme.server';
type Reader=typeof readPublicProgramme;
export async function programmeResponse(request:Request,read:Reader,feed?:ProgrammeFilter){
 let options:ReturnType<typeof programmeQuery>;
 try{options=programmeQuery(new URL(request.url).searchParams);if(feed)options={...options,format:feed};}catch{return new Response('Ungültiger Kalenderfilter.',{status:400,headers:{...publicEventHeaders,'Cache-Control':'no-store'}});}
 try{
  const result=await read(options),body=feed?programmeCalendar(result.events,feed):JSON.stringify(result);
  const headers={...publicEventHeaders,ETag:'"'+createHash('sha256').update(body).digest('hex')+'"','Content-Type':feed?'text/calendar; charset=utf-8':'application/json; charset=utf-8',...(feed?{'Content-Disposition':`inline; filename="${feed==='BINGO'?'bingo':'phil-gud-alle-veranstaltungen'}.ics"`}:{})};
  if(request.headers.get('If-None-Match')?.split(',').some(t=>t.trim().replace(/^W\//,'')===headers.ETag))return new Response(null,{status:304,headers});
  return new Response(request.method==='HEAD'?null:body,{headers});
 }catch{return new Response('Termine konnten nicht geladen werden.',{status:503,headers:{...publicEventHeaders,'Cache-Control':'no-store'}});}
}
