import 'server-only';
import {randomUUID} from 'node:crypto';
import {head} from '@vercel/blob';
import {Prisma} from '@/app/generated/prisma/client';
import {prisma} from '@/app/lib/prisma';
import {getActorPermissions} from '@/app/roles/roleAssignments.server';
import {canUseQuestionScope,canApproveScopedQuestion} from '@/app/fragen/editor/questionScopePolicy';
import {normalizeCategoryComparisonKey} from '@/app/fragen/editor/categoryPolicy';
import {newQuestionContent,classicAnswerContent,findStandardAnswerType,questionCategoryConnections} from '@/app/fragen/editor/questionCreationPersistence';
import {DraftValidationError,validateQuestion} from '@/app/fragen/editor/questionValidation';
import {DEFAULT_PIXEL_TEMPLATE_CONFIG} from '@/app/fragen/editor/pixelTemplateConfig';
import {DEFAULT_SPEECH_SPEED,DEFAULT_SPEECH_VOICE} from '@/app/fragen/editor/speechDefaults';
import {buildQuestionMediaPathname,isAllowedQuestionMediaPathname,getQuestionMediaTypeFromName} from '@/app/fragen/editor/questionMedia';
import {getMediaVerificationServerConfig,getMediaUploadEnvironmentPrefix} from '@/app/fragen/editor/mediaUploadEnvironment';
import {signPlan,verifyPlan} from '@/app/fragen/import/excel/importPlan';
import {preparationContext} from '../preparation/access.server';
import {authorizedSources} from '../matching/source.server';
import {captureMatchingMedia} from '../matching/media.server';
import {prepareMatchingValidation,validateMatchingEntry} from '../matching/validation.server';
import {initialMatchingEntries,matchingEntrySources,parseMatchingSet,pixelVariants,type MatchingSet,type MatchingSource} from '../preparation/matching';
import {canonical,sha256} from '../preparation/printSnapshot';
import {parseSpecialBingo,specialEntryError} from '../preparation/specialBingo';
import {parseBingoWorkbook} from './workbook';
import {sheetKinds,maxImportBytes,mediaMime,type BingoImportRow,type FileDescriptor,type Confirm,type Preview,type Receipt,type UploadGrant,type ImportMedia} from './model';
import {grantDigest} from './grant';

type Target={gameId:string;roundId:string;global:boolean};
type Upload={id:string;url:string};
type Tx=Prisma.TransactionClient;
const secret=()=>{const value=process.env.AUTH_SECRET||process.env.NEXTAUTH_SECRET;if(!value)throw Error('Import ist nicht konfiguriert.');return value;};
const issue=(message:string)=>({sheet:'Zielrunde',field:'Import',message});
class BingoImportError extends Error {}
function importError(message:string):never {throw new BingoImportError(message);}
function planHash(target:Target,revision:number,rows:BingoImportRow[],categories:Map<string,number>){return sha256(canonical({type:'BINGO_IMPORT_1',target,revision,rows,categories:[...categories].sort()}));}
function questionScope(target:Target,seriesId:number){return {scope:target.global?'GLOBAL' as const:'EVENT_SERIES' as const,eventSeriesIds:target.global?[]:[seriesId]};}

async function authorizedTarget(tx:Tx,userId:number,target:Target,write=false){
 const {game}=await preparationContext(tx,userId,target.gameId,write);
 const actor=await getActorPermissions(userId,tx),scope=questionScope(target,game.eventreihe_id);
 if(!canUseQuestionScope(actor,scope.scope,scope.eventSeriesIds)||!canApproveScopedQuestion(actor,{...scope,createdByUserId:userId,reviewStatus:'DRAFT',isArchived:false,isApproved:false}))importError('Für einen spielbereiten Import fehlen die Rechte zum Anlegen und Freigeben in diesem Fragenbereich.');
 const round=await tx.bingo_rounds.findFirst({where:{id:target.roundId,game_id:game.id},include:{series:{select:{series_id:true}}}});
 const prep=await tx.bingo_preparations.findUnique({where:{game_id:game.id}});
 if(!round||!prep||game.archived_at)importError('Zielrunde fehlt, wurde archiviert oder ist nicht zugänglich.');
 return {game,round,prep,scope};
}
async function emptyTarget(tx:Tx,context:Awaited<ReturnType<typeof authorizedTarget>>){
 const {round}=context;
 if(round.term_snapshot||round.series.length||round.issued_count!==null||
 await tx.bingo_card_series.count({where:{origin_round_id:round.id}})||
 await tx.bingo_content_assignments.count({where:{round_id:round.id}})||
 (await tx.$queryRaw<{exists:boolean}[]>`SELECT EXISTS (SELECT 1 FROM pubquiz.bingo_event_rounds WHERE round_id=${round.id}::uuid) AS "exists"`)[0]?.exists)
  importError('Die Zielrunde enthält bereits Zuordnungen, Karten, zentralen Content oder Laufhistorie. Bitte eine neue leere Runde wählen.');

}
async function categoriesFor(tx:Tx,rows:BingoImportRow[]){
 const names=[...new Set(rows.map(r=>r.category.trim()).filter(Boolean))];
 const categories=new Map<string,number>();
 const available=names.length?await tx.fragenkategorie.findMany({where:{status:'ACTIVE'},select:{fragenkategorie_id:true,kategorie:true}}):[];
 for(const name of names){const key=normalizeCategoryComparisonKey(name,'de-DE'),matches=available.filter(c=>normalizeCategoryComparisonKey(c.kategorie,'de-DE')===key);
  if(matches.length!==1)importError(`Kategorie „${name}“ fehlt oder ist mehrdeutig.`);categories.set(name,matches[0].fragenkategorie_id);}
 return categories;
}
function uploadPath(requestId:string,row:BingoImportRow,media:ImportMedia,prefix:ReturnType<typeof getMediaUploadEnvironmentPrefix>){
 const extension=media.file.name.split('.').at(-1)!.toLowerCase();
 return buildQuestionMediaPathname(prefix,'QUESTION',media.kind,media.slot,`bingo-${requestId}-${row.number}-${media.slot}.${extension}`);
}
function readPlan(token:string,userId:number){
 const plan=verifyPlan(token,userId,secret());
 if(!plan)importError('Importbestätigung ungültig. Bitte erneut prüfen.');
 return plan;
}

export async function previewBingoImport(userId:number,target:Target,bytes:Buffer,files:FileDescriptor[]):Promise<Preview>{
 const parsed=parseBingoWorkbook(bytes,files);
 if(parsed.errors.length)return parsed;
 return prisma.$transaction(async tx=>{
  try{
   const context=await authorizedTarget(tx,userId,target);await emptyTarget(tx,context);
   const categories=await categoriesFor(tx,parsed.rows);
   const placeholderUploads=new Map(parsed.rows.flatMap(row=>row.media.map(media=>[media.file.id,`https://preview.public.blob.vercel-storage.com/${encodeURIComponent(media.file.name)}`] as const)));
   for(const row of parsed.rows){
    try{draftFor(row,context.scope,categories.get(row.category),placeholderUploads);}
    catch(e){if(e instanceof DraftValidationError)parsed.errors.push({sheet:row.sheet,row:row.row,field:'Frage',message:e.message});else throw e;}
   }
   if(parsed.errors.length)return parsed;
   const token=signPlan(userId,planHash(target,context.prep.revision,parsed.rows,categories),secret(),2*60*60_000);
   const plan=readPlan(token,userId),prefix=getMediaUploadEnvironmentPrefix();
   const grants:UploadGrant[]=parsed.rows.flatMap(row=>row.media.map(media=>{
    const pathname=uploadPath(plan.requestId,row,media,prefix);
    return {id:media.file.id,slot:media.slot,kind:media.kind,pathname,token:signPlan(userId,grantDigest(target.gameId,target.roundId,pathname,media.slot,media.kind),secret(),2*60*60_000)};
   }));
   return {...parsed,token,grants};
  }catch(e){if(e instanceof BingoImportError)return {...parsed,errors:[issue(e.message)]};throw e;}
 },{timeout:30000});
}

function draftFor(row:BingoImportRow,scope:ReturnType<typeof questionScope>,categoryId:number|undefined,uploads:Map<string,string>){
 const config=sheetKinds[row.sheet],music=['Musik vorwärts','Musik rückwärts','8-Bit-Musik'].includes(row.sheet);
 return validateQuestion({
  intent:'APPROVE',...scope,sourceTemplateId:null,templateId:config.template,questionText:row.question,
  questionMedia:row.media.map(m=>({slotKey:m.slot,existingMediaId:null,url:uploads.get(m.file.id)!,mediaType:m.kind,fileName:m.file.name,mimeType:mediaMime(m.file.name,m.kind)!,operation:'NEW',existingMediaCount:0})),
  answers:[{clientId:'answer-1',text:row.solution,isCorrect:true,additionalInfo:'',media:null}],
  templateConfig:{...DEFAULT_PIXEL_TEMPLATE_CONFIG,...(music?{musicAnswerScope:'SINGLE' as const}:{}),...(row.sheet==='Erklärung'?{templateData:{kind:'TRANSLATION_READ_ALOUD' as const,speechSource:'ORIGINAL' as const,originalText:row.question,translation:row.question,sourceLanguage:'de',targetLanguage:'de',voiceProvider:'BROWSER' as const,voiceId:DEFAULT_SPEECH_VOICE,voiceStyle:'',voiceInstruction:'',speed:DEFAULT_SPEECH_SPEED}}:{})},
  categoryIds:categoryId?[categoryId]:[],sourceOrRemark:'',moderationNotes:row.notes,categoryRequest:'',validUntil:null,reviewFrom:null,
 },true);
}

export async function confirmBingoImport(userId:number,target:Target,bytes:Buffer,files:FileDescriptor[],token:string,uploadList:Upload[]):Promise<Confirm>{
 try{
  const plan=readPlan(token,userId),parsed=parseBingoWorkbook(bytes,files);
  if(parsed.errors.length)importError(parsed.errors[0].message);
  const receipt=await prisma.excel_question_import_receipts.findUnique({where:{actor_id_request_id:{actor_id:userId,request_id:plan.requestId}}});
  if(receipt){const saved=receipt.result_json as unknown as {target:Target;questions:Receipt};if(receipt.plan_digest!==plan.digest||canonical(saved.target)!==canonical(target))importError('Importbestätigung passt nicht zum gespeicherten Ergebnis.');await prisma.$transaction(tx=>authorizedTarget(tx,userId,target));return {ok:true,questions:saved.questions};}
  if(plan.expires<Date.now())importError('Vorschau abgelaufen. Bitte erneut prüfen.');
  const context=await prisma.$transaction(async tx=>{const current=await authorizedTarget(tx,userId,target);await emptyTarget(tx,current);return {...current,categories:await categoriesFor(tx,parsed.rows)};});
  if(planHash(target,context.prep.revision,parsed.rows,context.categories)!==plan.digest)importError('Excel, Dateiliste, Kategorien oder Zielrunde wurden geändert. Bitte erneut prüfen.');
  const media=parsed.rows.flatMap(row=>row.media.map(item=>({row,item}))),uploads=new Map(uploadList.map(u=>[u.id,u.url]));
  if(uploads.size!==uploadList.length||uploads.size!==media.length||media.some(m=>!uploads.has(m.item.file.id)))importError('Medienuploads sind noch nicht vollständig.');
  const stored=new Map<string,Awaited<ReturnType<typeof captureMatchingMedia>>>();
  const uploadConfig=getMediaVerificationServerConfig();
  let total=0;
  // Fetch and verify all already uploaded objects before the database transaction.
  for(let offset=0;offset<media.length;offset+=3){
   const results=await Promise.all(media.slice(offset,offset+3).map(async({row,item})=>{
    const url=uploads.get(item.file.id)!;
    const parsedUrl=new URL(url);
    if(parsedUrl.protocol!=='https:'||!parsedUrl.hostname.endsWith('.public.blob.vercel-storage.com')||parsedUrl.search||parsedUrl.hash||parsedUrl.username||parsedUrl.password||parsedUrl.port)importError('Unzulässiger Medienspeicher.');
    const meta=await head(url,uploadConfig.blobAuthentication);
    const path=uploadPath(plan.requestId,row,item,uploadConfig.environmentPrefix),ext=path.slice(path.lastIndexOf('.')),stem=path.slice(0,-ext.length);
    if(!isAllowedQuestionMediaPathname(meta.pathname,item.kind,'QUESTION',uploadConfig.environmentPrefix,item.slot)||!(meta.pathname===path||meta.pathname.startsWith(stem+'-')&&meta.pathname.endsWith(ext))||meta.size!==item.file.size)importError(`Kugel ${row.number}: Upload stimmt nicht mit der Vorschau überein.`);
    const captured=await captureMatchingMedia(meta.url,item.kind);
    if(captured.sourceSha256!==item.file.sha256||captured.sourceBytes!==item.file.size)importError(`Kugel ${row.number}: Inhalt der Datei wurde geändert.`);
    return {id:item.file.id,captured,url:meta.url};
   }));
   for(const value of results){total+=value.captured.bytes.length;if(total>maxImportBytes)importError('Die Medien überschreiten das vorhandene Speicherbudget der Runde.');stored.set(value.id,value.captured);uploads.set(value.id,value.url);}
  }
  const questions=await prisma.$transaction(async tx=>{
   const current=await authorizedTarget(tx,userId,target,true);
   const previous=await tx.excel_question_import_receipts.findUnique({where:{actor_id_request_id:{actor_id:userId,request_id:plan.requestId}}});
   if(previous){const saved=previous.result_json as unknown as {target:Target;questions:Receipt};if(previous.plan_digest!==plan.digest||canonical(saved.target)!==canonical(target))importError('Importbestätigung stimmt nicht überein.');return saved.questions;}
   await emptyTarget(tx,current);
   const categories=await categoriesFor(tx,parsed.rows);
   if(planHash(target,current.prep.revision,parsed.rows,categories)!==plan.digest)importError('Zielrunde oder Kategorien wurden während des Uploads geändert. Bitte erneut prüfen.');
   const standard=await findStandardAnswerType(tx);if(!standard)importError('Standard-Antworttyp fehlt.');
   const templateIds=[...new Set(parsed.rows.flatMap(r=>sheetKinds[r.sheet].template?[sheetKinds[r.sheet].template!]:[]))];
   const templates=await tx.frage_vorlagen.findMany({where:{code:{in:templateIds}},select:{vorlage_id:true,code:true}}),templateMap=new Map(templates.map(t=>[t.code,t.vorlage_id]));
   if(templateMap.size!==templateIds.length)importError('Eine benötigte Fragenvorlage fehlt.');
   const types=await tx.medientyp.findMany(),typeMap=new Map<ImportMedia['kind'],number>();
   for(const kind of new Set(parsed.rows.flatMap(row=>row.media.map(media=>media.kind)))){
    const matching=types.filter(type=>getQuestionMediaTypeFromName(type.medientyp)===kind);
    if(matching.length!==1)importError(`Medientyp ${kind} fehlt oder ist mehrdeutig.`);
    typeMap.set(kind,matching[0].medientyp_id);
   }
   const result:Receipt=[],byNumber=new Map<number,number>();
   for(const row of parsed.rows){
    const draft=draftFor(row,current.scope,categories.get(row.category),uploads);
    const created=await tx.fragen.create({data:{...newQuestionContent(draft,current.scope,userId,draft.templateId?templateMap.get(draft.templateId)!:null),review_status:'APPROVED',freigegeben:true,ist_unfertig:false,approved_by_user_id:userId,approved_at:new Date(),fragen_kategorien:{create:questionCategoryConnections(draft.categoryIds)}},select:{fragen_id:true}});
    await tx.antworten.createMany({data:draft.answers.map(answer=>classicAnswerContent(created.fragen_id,answer,standard.antworttyp_id))});
    if(row.media.length)await tx.medien.createMany({data:row.media.map((m,index)=>{const mediaTypeId=typeMap.get(m.kind);if(!mediaTypeId)importError('Medientyp fehlt.');return {fragen_id:created.fragen_id,medientyp_id:mediaTypeId,datei:uploads.get(m.file.id)!,slot_key:m.slot,sortierung:index+1};})});
    const prepared=await tx.medien.findMany({where:{fragen_id:created.fragen_id,slot_key:{in:['music_reverse_audio','music_bitcrush_audio','pixel_stage_1_image','pixel_stage_2_image','pixel_stage_3_image','lyrics_tts_audio']}},select:{medien_id:true,slot_key:true}});
    if(prepared.length)await tx.fragen.update({where:{fragen_id:created.fragen_id},data:{template_config_json:{...draft.templateConfig,preparedBingoMedia:prepared.map(m=>({slotKey:m.slot_key!,mediaId:m.medien_id}))}}});
    result.push({number:row.number,id:created.fragen_id,term:row.term});byNumber.set(row.number,created.fragen_id);
   }
   const sources=await authorizedSources(tx,userId,current.game.eventreihe_id,result.map(r=>r.id));
   const entries=initialMatchingEntries(),pending=new Map<string,Awaited<ReturnType<typeof captureMatchingMedia>>>();
   for(const row of parsed.rows){
    const source=sources.get(byNumber.get(row.number)!)!,config=sheetKinds[row.sheet];
    const answer=source.view.answers.find(a=>a.text===row.term);
    const base={...entries[row.number-1],keepNumber:false,sameText:false,text:row.term,answerKey:answer?.key??'custom',answerType:row.answerType,hintText:row.hint};
    if(row.sheet==='Erklärung'&&!row.media.length){if(!source.view.speech)importError('Vorlesekonfiguration fehlt.');entries[row.number-1]={...base,presentation:{kind:'SPEECH',source:{questionId:source.view.id,revision:source.view.revision,speech:source.view.speech}}};continue;}
    const sourceMedia=row.media.map(m=>{const actual=[...source.view.media,...source.view.pixelMedia].find(v=>v.variant===m.slot);if(!actual)importError(`Kugel ${row.number}: Medium fehlt nach Speicherung.`);
     const s:MatchingSource={questionId:source.view.id,revision:source.view.revision,mediaId:actual.id,variant:actual.variant,kind:actual.kind};
     pending.set(`${s.mediaId}:${s.revision}`,stored.get(m.file.id)!);return s;});
    const primary=sourceMedia.find(m=>m.variant===config.slot);if(!primary)importError('Primäres Medium fehlt.');
    entries[row.number-1]={...base,presentation:{kind:'MEDIA',source:primary},...(row.sheet==='Pixelgrafik'?{initialPixelStage:2 as const,pixelSources:sourceMedia.filter(m=>pixelVariants.some(v=>v===m.variant))}:{})};
   }
   const config:MatchingSet=parseMatchingSet({version:2,name:current.round.label,publication:'HIDDEN',entries,special:parseSpecialBingo({motto:current.round.label,delaySeconds:0,imageSeconds:20})});
   const validation=await prepareMatchingValidation(tx,userId,current.game.id,current.game.eventreihe_id,config);
   for(const entry of config.entries){if(entry.number<=75){const error=specialEntryError(entry);if(error)importError(`Kugel ${entry.number}: ${error}`);}validateMatchingEntry(entry,true,validation);}
   for(const entry of config.entries)for(const source of matchingEntrySources(entry)){
    if(source.assetId)continue;
    const previousAsset=await tx.$queryRaw<{id:string}[]>`SELECT id FROM pubquiz.bingo_matching_assets WHERE game_id=${current.game.id}::uuid AND source_media_id=${source.mediaId} AND source_revision=${source.revision}`;
    if(previousAsset[0]){source.assetId=previousAsset[0].id;continue;}
    const data=pending.get(`${source.mediaId}:${source.revision}`);if(!data)importError('Medienaufnahme fehlt.');
    const id=randomUUID(),answers=validation.sources.get(source.questionId)!.view.answers;
    await tx.$executeRaw`INSERT INTO pubquiz.bingo_matching_assets(id,game_id,source_question_id,source_media_id,source_revision,kind,variant,content_type,sha256,answers,content) VALUES(${id}::uuid,${current.game.id}::uuid,${source.questionId},${source.mediaId},${source.revision},${source.kind},${source.variant},${data.contentType},${data.sha256},${JSON.stringify(answers)}::jsonb,${data.bytes})`;
    source.assetId=id;
   }
   const final=parseMatchingSet(config),hash=sha256(canonical(final));
   await tx.$executeRaw`INSERT INTO pubquiz.bingo_term_sets(id,game_id,config,config_hash) VALUES(${randomUUID()}::uuid,${current.game.id}::uuid,${JSON.stringify(final)}::jsonb,${hash})`;
   await tx.bingo_rounds.update({where:{id:current.round.id},data:{term_snapshot:final as unknown as Prisma.InputJsonValue}});
   await tx.bingo_preparations.update({where:{game_id:current.game.id},data:{revision:{increment:1}}});
   await tx.excel_question_import_receipts.create({data:{actor_id:userId,request_id:plan.requestId,plan_digest:plan.digest,content_digest:sha256(canonical({type:'BINGO_IMPORT_1',target,rows:parsed.rows})),result_json:{target,questions:result}}});
   return result;
  },{maxWait:10000,timeout:120000});
  return {ok:true,questions};
 }catch(e){if(e instanceof BingoImportError)return {ok:false,message:e.message};console.error('Bingo Excel import aborted',e instanceof Error?e.name:'unknown');return {ok:false,message:'Import fehlgeschlagen. Es wurden keine unvollständigen Fragen oder Zuordnungen gespeichert. Bitte erneut versuchen.'};}
}
