import {FIXED_SLIDE_FLOW_TYPES,type FixedSlideId} from '@/app/quiz/fixedSlidesPolicy';
import {rulesFromText,validateQuizFlowConfig,type QuizFlowConfig} from '@/app/quiz/flow/quizFlow';
import {BOOKING_LIMITS,DEFAULT_BOOKING,validateBooking,type BookingContent} from '@/app/quiz/bookingSlide';
import type {CeremonyConfig} from './ceremony';

export type FixedSlideConfig=QuizFlowConfig&{startTime?:string};
export type FixedSlideOverrides=Partial<Record<FixedSlideId,FixedSlideConfig>>;
export function isFixedSlideId(value:string):value is FixedSlideId{return Object.hasOwn(FIXED_SLIDE_FLOW_TYPES,value);}

/** Same field validation as Quiz; no runtime, quiz IDs or scoring are shared. */
export function parseFixedSlideOverrides(input:unknown):FixedSlideOverrides{
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('INVALID_CEREMONY');
 const result:FixedSlideOverrides={};
 for(const [id,value] of Object.entries(input)){
  if(!isFixedSlideId(id)||!value||typeof value!=='object'||Array.isArray(value))throw Error('INVALID_CEREMONY');
  const {startTime,...config}=value as FixedSlideConfig;
  if(startTime!==undefined&&(id!=='waiting'||typeof startTime!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(startTime)))throw Error('INVALID_CEREMONY');
  const checked=validateQuizFlowConfig(FIXED_SLIDE_FLOW_TYPES[id],config);
  if(!checked.ok)throw Error(checked.message);
  result[id]={...checked.value,...(startTime!==undefined?{startTime}:{})};
 }
 return result;
}

/** Legacy values remain readable without a write, truncation or backfill. */
export function ceremonyFixedSlide(c:CeremonyConfig,id:FixedSlideId,title:string):FixedSlideConfig{
 const defaults:Record<FixedSlideId,FixedSlideConfig>={
  waiting:{version:1,body:c.waiting,videoUrl:c.introVideoUrl,startTime:c.startsAt?new Intl.DateTimeFormat('de-DE',{timeZone:'Europe/Berlin',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(c.startsAt)):'19:30'},
  countdown:{version:1,audioUrl:c.introMusicUrl},
  welcome:{version:1,title,body:c.welcome},
  rules:{version:1,title:'Die Regeln',rules:c.rules.trim()?rulesFromText(c.rules):[]},
  prizes:{version:1},
  announcements:{version:1,title:'Bis zum nächsten Mal',body:c.announcements,audioUrl:c.outroMusicUrl},
  questionSubmission:{version:1},
  calendar:{version:1,title:'Keinen Bingoabend verpassen',body:'Einmal abonnieren. Neue öffentliche Termine, Änderungen und Absagen erscheinen beim nächsten Kalenderabruf.'},
  booking:{version:1,booking:DEFAULT_BOOKING},
 };
 return {...defaults[id],...c.slideOverrides?.[id]};
}

/** A form changes one slide only. Other panels, legacy extras and visibility survive. */
export function applyFixedSlideForm(c:CeremonyConfig,id:FixedSlideId,data:FormData,title:string):CeremonyConfig{
 const next=structuredClone(c),previous=ceremonyFixedSlide(c,id,title),config={...previous};
 const text=(key:string)=>{const value=data.get(key);if(typeof value!=='string')throw Error('Das Formular ist unvollständig.');return value.trim();};
 const optional=(key:string,field:'audioUrl'|'videoUrl')=>{if(data.has(key))config[field]=text(key);};
 if(id==='waiting'){config.body=text('wartetext');config.startTime=text('startzeit');optional('introVideoUrl','videoUrl');}
 if(id==='countdown'){config.body=text('countdownText');optional('introMusikUrl','audioUrl');}
 if(id==='welcome'){config.title=text('titel');config.body=text('begruessung');}
 if(id==='rules'){const rules=text('regeln');config.rules=rules?rulesFromText(rules,previous.rules):[];}
 if(id==='prizes'){
  const prizes=[text('platz1'),text('platz2'),text('platz3'),...next.prizes.slice(3)];
  if(prizes.some(p=>p.length>300))throw Error('Ein Preis darf höchstens 300 Zeichen enthalten.');
  next.prizes=prizes;
 }
 if(id==='announcements'){config.body=text('bekanntmachungen');optional('outroMusikUrl','audioUrl');}
 if(id==='calendar'||id==='questionSubmission'){config.title=text('title');config.body=text('body');config.teamHint=text('ctaText');}
 if(id==='booking'){
  const booking=Object.fromEntries(Object.keys(BOOKING_LIMITS).map(key=>[key,text(`booking_${key}`)])) as BookingContent;
  const checked=validateBooking(booking);if(!checked.ok)throw Error(checked.message);config.booking=checked.value;
 }
 const overrides=parseFixedSlideOverrides({[id]:config});
 next.slideOverrides={...next.slideOverrides,...overrides};
 next.enabled=next.enabled.filter(value=>value!==id);if(data.get('enabled')==='on')next.enabled.push(id);
 if(id==='waiting')next.waiting=config.body??'';
 if(id==='welcome')next.welcome=config.body??'';
 if(id==='announcements')next.announcements=config.body??'';
 if(id==='rules'){const text=config.rules!.map(rule=>rule.text).join('\n');if(text.length<=4000)next.rules=text;}
 // Keep existing moderation's audio controls and winner prizes in sync.
 if(id==='waiting'&&config.videoUrl!==undefined)next.introVideoUrl=config.videoUrl;
 if(id==='countdown'&&config.audioUrl!==undefined)next.introMusicUrl=config.audioUrl;
 if(id==='announcements'&&config.audioUrl!==undefined)next.outroMusicUrl=config.audioUrl;
 return next;
}
