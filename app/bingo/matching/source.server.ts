import {questionSpeech} from '../preparation/speech';
import 'server-only';
import {matchingTemplateOption,type MatchingTemplateOption} from './templateOptions';
import {matchingEligibleWhere,matchingMediaWhere,matchingTemplateWhere,matchingSourceMetadataSelect} from './sourceQuery';
import type {Prisma} from '@/app/generated/prisma/client';
import {prisma} from '@/app/lib/prisma';
import {getActorPermissions} from '@/app/roles/roleAssignments.server';
import {canViewScopedQuestion,canEditScopedQuestion,isQuestionScopeCompatibleWithQuiz,isQuestionEligibleForQuiz} from '@/app/fragen/editor/questionScopePolicy';
import {mapQuestionAccessContext} from '@/app/fragen/editor/questionAccess.server';
import {createQuestionMediaDraftFromStoredMedia,getQuestionMediaTypeFromName} from '@/app/fragen/editor/questionMedia';
import {preparationContext} from '../preparation/access.server';
import {canonical,sha256} from '../preparation/printSnapshot';
import {matchingAnswers,MatchingError,pixelVariants} from '../preparation/matching';
import {isMediaSlotKey,getMediaSlotDefinition} from '@/app/fragen/editor/mediaSlots';
const sourceSelect={fragen_id:true,frage:true,template_config_json:true,updated_at:true,ist_archiviert:true,freigegeben:true,gueltig_bis:true,geltungsbereich:true,created_by_user_id:true,review_status:true,eventreihen:{select:{eventreihe_id:true}},vorlage:{select:{code:true,name:true}},source_vorlage:{select:{code:true,name:true}},antwortfelder:{orderBy:[{sortierung:'asc' as const},{antwortfeld_id:'asc' as const}],select:{antwortfeld_id:true,label:true,medien:{select:{medien_id:true,datei:true,slot_key:true,medientyp:{select:{medientyp:true}}}},loesungen:{where:{ist_akzeptiert:true},orderBy:[{sortierung:'asc' as const},{loesung_id:'asc' as const}],select:{loesung_text:true}}}},antworten:{where:{ist_richtig:true},select:{antwort_id:true,antwort:true,medien:{select:{medien_id:true,datei:true,slot_key:true,medientyp:{select:{medientyp:true}}}}}},medien:{select:{medien_id:true,datei:true,slot_key:true,medientyp:{select:{medientyp:true}}}}} satisfies Prisma.fragenSelect;
type SourceRow=Prisma.fragenGetPayload<{select:typeof sourceSelect}>;
export function matchingMediaRows(q:SourceRow){return [...q.medien,...q.antwortfelder.flatMap(f=>f.medien),...q.antworten.flatMap(a=>a.medien)];}
// Keep relation order out of the revision where the database does not define it.
function sortById<T>(rows: readonly T[], id: (row: T) => number): T[] {
 return [...rows].sort((a,b)=>id(a)-id(b));
}
export function matchingSourceRevision(q:SourceRow){
 const media=(rows:SourceRow['medien'])=>sortById(rows,m=>m.medien_id);
 return sha256(canonical({
  ...q,
  updated_at:q.updated_at.toISOString(),
  gueltig_bis:q.gueltig_bis?.toISOString()??null,
  eventreihen:sortById(q.eventreihen,e=>e.eventreihe_id),
  medien:media(q.medien),
  antwortfelder:q.antwortfelder.map(f=>({...f,medien:media(f.medien)})),
  antworten:sortById(q.antworten,a=>a.antwort_id).map(a=>({...a,medien:media(a.medien)})),
 }));
}
export function projectMatchingSource(q:SourceRow){
 const hasPixelStages=q.medien.some(m=>pixelVariants.some(v=>v===m.slot_key));
 const revision=hasPixelStages?matchingSourceRevision(q):sha256(canonical({...q,updated_at:q.updated_at.toISOString(),gueltig_bis:q.gueltig_bis?.toISOString()??null}));
 const media=createQuestionMediaDraftFromStoredMedia(q.medien,q.vorlage?.code).filter(m=>m.slotKey!=='pixel_original_image'&&!m.blockedReasonCode&&m.mediaType&&m.existingMediaId&&m.url).map(m=>({id:m.existingMediaId!,kind:m.mediaType!,variant:m.slotKey}));
 for(const m of q.medien){const kind=getQuestionMediaTypeFromName(m.medientyp.medientyp);if(!kind||!m.datei||m.slot_key==='pixel_original_image'||media.some(v=>v.id===m.medien_id))continue;
  const slot=m.slot_key&&isMediaSlotKey(m.slot_key)?getMediaSlotDefinition(m.slot_key):null;
  if(m.slot_key&&(!slot||slot.scope!=='QUESTION'||slot.mediaType!==kind))continue;
  // An explicitly chosen actual legacy file is not an invented generated variant.
  media.push({id:m.medien_id,kind,variant:slot?.key??(kind==='AUDIO'?'question_audio':kind==='VIDEO'?'question_video':'question_image')});
 }
 for(const m of [...q.antwortfelder.flatMap(f=>f.medien),...q.antworten.flatMap(a=>a.medien)])if(m.datei&&m.slot_key==='answer_image'&&getQuestionMediaTypeFromName(m.medientyp.medientyp)==='IMAGE')media.push({id:m.medien_id,kind:'IMAGE',variant:'answer_image'});
 const pixelMedia=q.medien.filter(m=>m.datei&&getQuestionMediaTypeFromName(m.medientyp.medientyp)==='IMAGE'&&pixelVariants.some(v=>v===m.slot_key)).map(m=>({id:m.medien_id,kind:'IMAGE' as const,variant:m.slot_key!}));
 return {id:q.fragen_id,title:q.frage,template:q.source_vorlage?.name??q.vorlage?.name??'Allgemeine Frage',revision,media,pixelMedia,answers:matchingAnswers(q.antwortfelder.map(f=>({id:f.antwortfeld_id,label:f.label,solutions:f.loesungen.map(s=>s.loesung_text)})),q.antworten.map(a=>({id:a.antwort_id,text:a.antwort}))),speech:questionSpeech(q.template_config_json),browserSpeechOnly:media.length===0};
}
function authorizeRow(q:SourceRow|null|undefined,actor:Awaited<ReturnType<typeof getActorPermissions>>,seriesId:number,now:Date){
 if(!q||!canViewScopedQuestion(actor,mapQuestionAccessContext(q))||!isQuestionEligibleForQuiz({scope:q.geltungsbereich,eventSeriesIds:q.eventreihen.map(e=>e.eventreihe_id),quizEventSeriesId:seriesId,isApproved:q.freigegeben,isArchived:q.ist_archiviert,validUntil:q.gueltig_bis,now}))throw new MatchingError('Quizquelle nicht gefunden, nicht freigegeben oder nicht für diese Eventreihe berechtigt.');
 return {row:q,view:projectMatchingSource(q)};
}
export async function authorizedSource(tx:Prisma.TransactionClient,userId:number,seriesId:number,questionId:number){
 if(!Number.isSafeInteger(questionId)||questionId<1)throw new MatchingError('Quizquelle nicht gefunden oder nicht berechtigt.');
 const [q,actor]=await Promise.all([tx.fragen.findUnique({where:{fragen_id:questionId},select:sourceSelect}),getActorPermissions(userId,tx)]);
 return authorizeRow(q,actor,seriesId,new Date());
}
/** Same source policy, one bounded question/actor read per validation transaction. */
export async function authorizedSources(tx:Prisma.TransactionClient,userId:number,seriesId:number,questionIds:readonly number[]){
 const ids=[...new Set(questionIds)];
 if(ids.length>90||ids.some(id=>!Number.isSafeInteger(id)||id<1))throw new MatchingError('Ungültige Quellenauswahl.');
 if(!ids.length)return new Map<number,Awaited<ReturnType<typeof authorizedSource>>>();
 const [rows,actor]=await Promise.all([tx.fragen.findMany({where:{fragen_id:{in:ids}},select:sourceSelect}),getActorPermissions(userId,tx)]);
 const result=new Map<number,Awaited<ReturnType<typeof authorizedSource>>>(),now=new Date();
 for(const id of ids){
  result.set(id,authorizeRow(rows.find(q=>q.fragen_id===id),actor,seriesId,now));
 }
 return result;
}
/** Planning never grants approval or media access; it requires current editorial rights. */
export async function authorizedPlannedSources(tx:Prisma.TransactionClient,userId:number,seriesId:number,questionIds:readonly number[]){
 const ids=[...new Set(questionIds)];
 if(ids.length>90||ids.some(id=>!Number.isSafeInteger(id)||id<1))throw new MatchingError('Ungültige Fragenvormerkung.');
 const result=new Map<number,{row:SourceRow;view:ReturnType<typeof projectMatchingSource>}>();
 if(!ids.length)return result;
 const [rows,actor]=await Promise.all([tx.fragen.findMany({where:{fragen_id:{in:ids}},select:sourceSelect}),getActorPermissions(userId,tx)]);
 const now=new Date();
 for(const id of ids){
  const q=rows.find(q=>q.fragen_id===id);
  if(!q||q.ist_archiviert||q.gueltig_bis&&q.gueltig_bis<now||!canEditScopedQuestion(actor,mapQuestionAccessContext(q))||!isQuestionScopeCompatibleWithQuiz({scope:q.geltungsbereich,eventSeriesIds:q.eventreihen.map(e=>e.eventreihe_id),quizEventSeriesId:seriesId}))throw new MatchingError('Vorgemerkte Frage nicht gefunden oder nicht redaktionell berechtigt.');
  result.set(id,{row:q,view:projectMatchingSource(q)});
 }
 return result;
}
export async function searchMatchingSources(userId:number,gameId:string,input:{search:string;template:string;templateCode?:string;kind:string;page:number;planning?:boolean}){
 if(input.planning!==undefined&&typeof input.planning!=='boolean')throw new MatchingError('Ungültige Fragenvormerkung.');
 if((input.templateCode!==undefined&&(typeof input.templateCode!=='string'||input.templateCode.length>100))||typeof input.search!=='string'||input.search.length>120||typeof input.template!=='string'||input.template.length>100||!['','AUDIO','IMAGE','VIDEO','SPEECH'].includes(input.kind)||!Number.isInteger(input.page)||input.page<1||input.page>10000)throw new MatchingError('Ungültige Quellensuche.');
 return prisma.$transaction(async tx=>{
  const {game}=await preparationContext(tx,userId,gameId),actor=await getActorPermissions(userId,tx);
  const eligible=matchingEligibleWhere(actor,game.eventreihe_id,new Date());
  const filters:Prisma.fragenWhereInput[]=[input.planning?{...eligible,freigegeben:undefined}:eligible];
  if(input.templateCode)filters.push(matchingTemplateWhere(input.templateCode));
  if(input.kind==='SPEECH')filters.push({template_config_json:{path:['templateData','kind'],equals:'TRANSLATION_READ_ALOUD'}});
  else if(input.kind&&!input.planning)filters.push(matchingMediaWhere(input.kind as 'IMAGE'|'AUDIO'|'VIDEO'));
  if(input.template)filters.push({OR:[{source_vorlage:{name:{contains:input.template,mode:'insensitive'}}},{source_vorlage_id:null,vorlage:{name:{contains:input.template,mode:'insensitive'}}}]});
  const rows=await tx.fragen.findMany({where:{AND:filters,frage:{contains:input.search,mode:'insensitive'}},
   select:{...matchingSourceMetadataSelect,frage:true,antwortfelder:{orderBy:{sortierung:'asc' as const},select:{antwortfeld_id:true,label:true,loesungen:{where:{ist_akzeptiert:true},orderBy:{sortierung:'asc' as const},select:{loesung_text:true}}}},antworten:{where:{ist_richtig:true},select:{antwort_id:true,antwort:true}}},orderBy:{fragen_id:'asc'},skip:(input.page-1)*20,take:21});
  const visible=rows.slice(0,20).filter(q=>input.planning?canEditScopedQuestion(actor,mapQuestionAccessContext(q)):canViewScopedQuestion(actor,mapQuestionAccessContext(q)))
   .map(q=>({id:q.fragen_id,title:q.frage,template:matchingTemplateOption(q).name,answerPreview:[...new Set(matchingAnswers(q.antwortfelder.map(f=>({id:f.antwortfeld_id,label:f.label,solutions:f.loesungen.map(s=>s.loesung_text)})),q.antworten.map(a=>({id:a.antwort_id,text:a.antwort}))).filter(a=>!a.key.startsWith('combine:')).map(a=>a.text))]}));
  return {items:visible,more:rows.length>20,seriesId:game.eventreihe_id};
 },{isolationLevel:'RepeatableRead'});
}
export type MatchingSourceResult=Awaited<ReturnType<typeof searchMatchingSources>>['items'][number];
export type MatchingSourceView=ReturnType<typeof projectMatchingSource>;

/** Explicit dialog load, paged metadata only; never media, answers or a polling dependency. */
export async function listMatchingTemplates(userId:number,gameId:string,planning=false){
 if(typeof planning!=='boolean')throw new MatchingError('Ungültige Fragenvormerkung.');
 return prisma.$transaction(async tx=>{
  const {game}=await preparationContext(tx,userId,gameId);
  const actor=await getActorPermissions(userId,tx);
  const options=new Map<string,MatchingTemplateOption>();
  const now=new Date();
  let after=0;
  for(;;){
   const rows=await tx.fragen.findMany({
    where:{AND:[{fragen_id:{gt:after}},{...matchingEligibleWhere(actor,game.eventreihe_id,now),...(planning?{freigegeben:undefined}:{})}]},
    select:matchingSourceMetadataSelect,
    orderBy:{fragen_id:'asc'},take:200});
   for(const row of rows){
    if(planning?!canEditScopedQuestion(actor,mapQuestionAccessContext(row)):!canViewScopedQuestion(actor,mapQuestionAccessContext(row)))continue;
    const option=matchingTemplateOption(row);options.set(option.code,option);
   }
   if(rows.length<200)break;
   after=rows[rows.length-1].fragen_id;
  }
  return [...options.values()].sort((a,b)=>a.name.localeCompare(b.name,'de')||a.code.localeCompare(b.code));
 },{isolationLevel:'RepeatableRead'});
}
