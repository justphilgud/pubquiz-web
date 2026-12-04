import {berlinStart,parsePublicEventQuery,projectPublicEvents,type PublicSeriesSource} from '@/app/eventreihen/publicEvents';
import {publicHttpUrl} from '@/app/eventreihen/publicEventContent';
import {calendarEnvelope,serializeCalendar} from '@/app/eventreihen/eventCalendar';
import {getBerlinDate} from '@/app/lib/berlinDate';
export const ACTIVE_PUBLIC_FORMATS=['QUIZ','BINGO'] as const;
export type ProgrammeFormat=typeof ACTIVE_PUBLIC_FORMATS[number];
/** Karaoke is an extension point, deliberately not an active public feed. */
export type FutureProgrammeFormat=ProgrammeFormat|'POWERPOINT_KARAOKE';
export type ProgrammeFilter=ProgrammeFormat|'ALL';
export const programmeLabels={QUIZ:'PubQuiz',BINGO:'Bingo',ALL:'Phil Gud – Alle Veranstaltungen'} as const;
export const programmeFeedPaths={QUIZ:'/calendar/public.ics',BINGO:'/calendar/bingo.ics',ALL:'/calendar/all.ics'} as const;
export function programmeQuery(params:URLSearchParams){
 const value=params.get('format')??'ALL';if(params.getAll('format').length>1||!['ALL',...ACTIVE_PUBLIC_FORMATS].includes(value))throw Error('format muss ALL, QUIZ oder BINGO sein.');
 return {...parsePublicEventQuery(params),format:value as ProgrammeFilter};
}
export function programmeSubscribe(origin:string,format:ProgrammeFilter){return new URL(programmeFeedPaths[format],origin).toString().replace(/^https?:/,'webcal:');}
export type PublicBingoSource={imageUrl?:string|null;reservationUrl?:string|null;seriesName?:string|null;gameId:string;seriesId:number;seriesPublic:boolean;seriesArchived:boolean;productEnabled:boolean;gameArchived:boolean;workspace:boolean;visible:boolean;title:string;date:string|null;time:string|null;description:string|null;venue:string|null;publicUrl:string|null;endsAt:string|null;cancelled:boolean;revision:number;updatedAt:string};
export type ProgrammeEvent={imageUrl:string|null;reservationUrl:string|null;mapUrl:string|null;uid:string;id:string;format:ProgrammeFormat;seriesId:number;title:string;date:string;time:string|null;startsAt:string|null;endsAt:string|null;allDay:boolean;description:string|null;location:string|null;eventUrl:string|null;cancelled:boolean;sequence:number|null;updatedAt:string|null};
export function projectProgramme(quizzes:readonly PublicSeriesSource[],bingos:readonly PublicBingoSource[],options:ReturnType<typeof programmeQuery>,now=new Date()){
 const events:ProgrammeEvent[]=[],quizProjection=projectPublicEvents(quizzes,options,now);
 const series=new Map(quizProjection.series.map(s=>[s.id,{id:s.id,name:s.name}]));
 if(options.format!=='BINGO')for(const q of quizProjection.events){events.push({imageUrl:q.imageUrl,reservationUrl:q.reservationUrl,mapUrl:q.mapUrl,uid:`quiz-${q.id}@pubquiz`,id:String(q.id),format:'QUIZ',seriesId:q.seriesId,title:q.title,date:q.date,time:q.time,startsAt:q.startsAt,endsAt:null,allDay:q.allDay,description:q.description,location:q.location,eventUrl:q.eventUrl,cancelled:false,sequence:null,updatedAt:null});}
 const today=getBerlinDate(now).toISOString().slice(0,10);
 if(options.format!=='QUIZ')for(const b of bingos){
  if(!b.visible||!b.seriesPublic||b.seriesArchived||!b.productEnabled||b.gameArchived||b.workspace||!b.date||!b.title.trim()||options.seriesIds.length&&!options.seriesIds.includes(b.seriesId)||options.upcoming&&b.date<today)continue;
  const startsAt=b.time?berlinStart(b.date,b.time):null;if(b.time&&!startsAt)continue;
  series.set(b.seriesId,{id:b.seriesId,name:b.seriesName?.trim()||'Bingo'});
  events.push({imageUrl:publicHttpUrl(b.imageUrl),reservationUrl:publicHttpUrl(b.reservationUrl),mapUrl:null,uid:`bingo-${b.gameId}@pubquiz`,id:b.gameId,format:'BINGO',seriesId:b.seriesId,title:b.title,date:b.date,time:b.time,startsAt,endsAt:b.endsAt,allDay:!b.time,description:b.description,location:b.venue,eventUrl:publicHttpUrl(b.publicUrl),cancelled:b.cancelled,sequence:b.revision,updatedAt:b.updatedAt});
 }
 return {version:1,timeZone:'Europe/Berlin' as const,series:[...series.values()],events:[...new Map(events.map(e=>[e.uid,e])).values()].sort((a,b)=>a.date.localeCompare(b.date)||(a.time??'').localeCompare(b.time??'')||a.uid.localeCompare(b.uid))};
}
const text=(value:string)=>value.replaceAll('\\','\\\\').replace(/\r\n|\r|\n/g,'\\n').replaceAll(';','\\;').replaceAll(',','\\,');
const stamp=(value:string)=>new Date(value).toISOString().replaceAll('-','').replaceAll(':','').replace(/\.\d{3}Z$/,'Z');
export function programmeCalendar(events:readonly ProgrammeEvent[],format:ProgrammeFilter,generatedAt=new Date()){
 const lines=calendarEnvelope(programmeLabels[format]);
 for(const e of events){
  lines.push('BEGIN:VEVENT',`UID:${e.uid}`,`DTSTAMP:${stamp(e.updatedAt??generatedAt.toISOString())}`,`STATUS:${e.cancelled?'CANCELLED':'CONFIRMED'}`,e.time?`DTSTART;TZID=Europe/Berlin:${e.date.replaceAll('-','')}T${e.time.replace(':','')}00`:`DTSTART;VALUE=DATE:${e.date.replaceAll('-','')}`,`SUMMARY:${text(e.title)}`,`CATEGORIES:${e.format}`,`X-PHILGUD-SERIES-ID:${e.seriesId}`);
  if(e.updatedAt)lines.push(`LAST-MODIFIED:${stamp(e.updatedAt)}`);if(e.sequence!==null)lines.push(`SEQUENCE:${e.sequence}`);
  if(e.endsAt)lines.push(`DTEND:${stamp(e.endsAt)}`);
  if(e.description)lines.push(`DESCRIPTION:${text(e.description)}`);if(e.location)lines.push(`LOCATION:${text(e.location)}`);if(e.eventUrl)lines.push(`URL:${e.eventUrl}`);
  lines.push('END:VEVENT');
 }
 return serializeCalendar([...lines,'END:VCALENDAR']);
}
export function publicEndLocal(value:Date|null){return value?new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Berlin',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(value).replace(' ','T'):'';}
export class PublicEventError extends Error {}
export function parsePublicSettings(value:{imageUrl?:string;visible:boolean;title:string;description:string;venue:string;url:string;end:string;cancelled:boolean}){
 if(typeof value.visible!=='boolean'||typeof value.cancelled!=='boolean'||typeof value.title!=='string'||!value.title.trim()||value.title.trim().length>150)throw new PublicEventError('Bitte einen öffentlichen Titel mit 1–150 Zeichen angeben.');
 for(const [key,max] of [['description',2000],['venue',200],['url',2048]] as const)if(typeof value[key]!=='string'||value[key].length>max)throw new PublicEventError('Öffentliche Angaben sind zu lang oder ungültig.');
 if(value.imageUrl!==undefined&&(typeof value.imageUrl!=='string'||value.imageUrl.length>2048||value.imageUrl&&!publicHttpUrl(value.imageUrl)))throw new PublicEventError('Bitte eine öffentliche Bild-URL ohne Zugangsdaten angeben.');
 if(value.url&&!publicHttpUrl(value.url))throw new PublicEventError('Bitte eine öffentliche HTTP(S)-URL ohne Zugangsdaten angeben.');
 if(typeof value.end!=='string'||value.end&&!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value.end))throw new PublicEventError('Bitte eine gültige Berliner Endzeit angeben.');
 const end=value.end?berlinStart(value.end.slice(0,10),value.end.slice(11)):null;
 if(value.end&&!end)throw new PublicEventError('Die Endzeit existiert in Europe/Berlin nicht.');
 return {...(value.imageUrl!==undefined?{image_url:publicHttpUrl(value.imageUrl)}:{}),visible:value.visible,title:value.title.trim(),description:value.description.trim()||null,venue:value.venue.trim()||null,public_url:publicHttpUrl(value.url),ends_at:end?new Date(end):null,cancelled:value.cancelled};
}
