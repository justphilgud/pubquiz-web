import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import type {PrismaClient,Prisma} from '@/app/generated/prisma/client';
import type * as Content from '@/app/bingo/content/repository.server';
import type * as Sources from '@/app/bingo/matching/source.server';
import type * as Matching from '@/app/bingo/matching/repository.server';
import type * as Event from '@/app/bingo/live/eventRepository.server';
import {initialMatchingEntries,type MatchingSet,type MatchingEntry} from '@/app/bingo/preparation/matching';
import {planChristmasQuestions,type ChristmasSourceRow} from '@/app/bingo/content/christmasPreparation';
import {canonical,sha256} from '@/app/bingo/preparation/printSnapshot';

type Api={content:typeof Content;sources:typeof Sources;matching:typeof Matching;eventRun:typeof Event};
/** Called only by the exact branch/DB-gated synthetic fixture. Never imports Production media. */
export async function prepareBingloeckchenFixture(api:Api,prisma:PrismaClient,userId:number,seriesId:number,gameId:string){
 assert.equal(process.env.DEPLOYMENT_BRANCH,'codex/bingloeckchen-preparation');
 const url=new URL(process.env.DATABASE_URL!);assert.equal(url.pathname,'/bingo_evening_review');assert.match(url.hostname,/^ep-holy-term-baa881iq(-pooler)?\.c-8\.eu-central-1\.aws\.neon\.tech$/);
 // The schema-only synthetic review DB may lack regular template master data.
 // Canonical existing seed/migration definitions only; never overwrite existing rows.
 await prisma.frage_vorlagen.createMany({data:[
  {code:'musik',name:'Musik',slide_typ:'audio_guess'},
  {code:'musik_rueckwaerts',name:'Musik rückwärts',slide_typ:'audio_guess'},
  {code:'uebersetzt_vorgelesen',name:'Übersetzt vorgelesen',slide_typ:'translated_audio'},
  {code:'pixelbild',name:'Pixelbild',slide_typ:'image_guess'},
 ],skipDuplicates:true});
 const source=JSON.parse(readFileSync('docs/reviews/assets/bingloeckchen-preparation/weihnachten-plan.json','utf8')) as (ChristmasSourceRow&{printed:string;currentTemplate:string;desiredTemplate:string})[];
 const created=await api.content.saveRoundTemplate(userId,{seriesId,name:'Weihnachten · vorbereitete Fragen QA '+randomUUID().slice(0,8),target:25,config:null});
 let editor=await api.content.readContentMatching(userId,created.id);assert.equal(editor.current?.version,2);
 const workspaceAssetCount=await prisma.bingo_matching_assets.count({where:{game_id:editor.gameId}});
 const entries:MatchingEntry[]=initialMatchingEntries().map(e=>e.number<=75?{...e,text:source.find(r=>r.ball===e.number)!.printed,keepNumber:false,sameText:false,presentation:{kind:'TEXT' as const,text:source.find(r=>r.ball===e.number)!.printed}}:e);
 const current:MatchingSet={version:2,name:editor.title,publication:'HIDDEN',special:{motto:'Weihnachten',delaySeconds:0,imageSeconds:20},entries};
 const plan=planChristmasQuestions(current,source),questions=[],originals=[];
 for(const row of source){
  const template=await prisma.frage_vorlagen.findUnique({where:{code:row.currentTemplate},select:{vorlage_id:true}});
  const original=await prisma.fragen.create({data:{frage:'Weihnachtsrätsel QA '+row.workingNumber,created_by_user_id:userId,geltungsbereich:'GLOBAL',review_status:'DRAFT',freigegeben:false,vorlage_id:template?.vorlage_id,template_config_json:{},antwortfelder:{create:{label:'Titel',sortierung:1,ist_pflicht:true,loesungen:{create:{loesung_text:row.solution,sortierung:1,ist_akzeptiert:true}}}}}});
  originals.push(original);
  const change=plan.find(p=>p.workingNumber===row.workingNumber);
  let questionId=original.fragen_id;
  if(change){
   const chosen=await prisma.frage_vorlagen.findUnique({where:{code:change.templateCode},select:{vorlage_id:true}});assert.ok(chosen,'Registered music template required');
   const independent=await prisma.fragen.create({data:{frage:change.questionText,created_by_user_id:userId,geltungsbereich:'GLOBAL',review_status:'DRAFT',freigegeben:false,vorlage_id:chosen.vorlage_id,template_config_json:{musicAnswerScope:'SINGLE'},antwortfelder:{create:{label:'Titel',sortierung:1,ist_pflicht:true,loesungen:{create:{loesung_text:row.solution,sortierung:1,ist_akzeptiert:true}}}}}});questionId=independent.fragen_id;assert.notEqual(questionId,original.fragen_id);
  }
  const q=(await prisma.$transaction(tx=>api.sources.authorizedPlannedSources(tx,userId,seriesId,[questionId]))).get(questionId)!.view;
  entries[row.ball-1]={...entries[row.ball-1],answerType:row.ball>=61?'FILM':row.ball>=46?'PERSON':row.ball<=20?'ARTIST':'SONG',presentation:{kind:'MEDIA',source:null},plannedQuestion:{questionId,revision:q.revision},answerKey:'custom'};
  if(change)entries[row.ball-1].answerType='SONG';
  questions.push({ball:row.ball,workingNumber:row.workingNumber,questionId,previousQuestionId:original.fragen_id,template:change?.templateCode??row.currentTemplate,mediaStatus:'AWAITING_USER_UPLOAD'});
 }
 const oldRows=await prisma.fragen.findMany({where:{fragen_id:{in:originals.map(q=>q.fragen_id)}},orderBy:{fragen_id:'asc'}});assert.deepEqual(oldRows,originals);
 await api.matching.writeMatching(userId,{gameId:editor.gameId,roundId:editor.roundId,templateId:created.id,revision:editor.revision,config:current});
 editor=await api.content.readContentMatching(userId,created.id);assert.equal(editor.current?.version,2);
 const saved=editor.current as MatchingSet;assert.equal(saved.entries.filter(e=>e.plannedQuestion).length,75);
 await assert.rejects(prisma.$transaction(tx=>api.matching.frozenMatching(tx,editor.gameId,saved)),/nur vorgemerkt/);
 assert.equal(await prisma.bingo_matching_assets.count({where:{game_id:editor.gameId}}),workspaceAssetCount);
 assert.equal(await prisma.bingo_matching_assets.count({where:{game_id:editor.gameId,source_question_id:{in:questions.map(q=>q.questionId)}}}),0);
 assert.equal(questions.filter(q=>q.questionId!==q.previousQuestionId).length,18);
 const speechTemplate=await prisma.frage_vorlagen.findUnique({where:{code:'uebersetzt_vorgelesen'},select:{vorlage_id:true}});assert.ok(speechTemplate);
 const speechConfig={stageDurationsSeconds:{stage1:0,stage2:0,stage3:0},templateData:{kind:'TRANSLATION_READ_ALOUD',speechSource:'ORIGINAL',originalText:'Ein deutscher Filmtext. Genau dieser Text wird vorgelesen.',translation:'',sourceLanguage:'de',targetLanguage:'de',voiceProvider:'BROWSER',voiceId:'default',speed:1}};
 const speechQuestion=await prisma.fragen.create({data:{frage:'Vorlesequelle Original QA '+randomUUID().slice(0,8),created_by_user_id:userId,geltungsbereich:'GLOBAL',vorlage_id:speechTemplate.vorlage_id,review_status:'DRAFT',freigegeben:false,template_config_json:speechConfig as Prisma.InputJsonValue,antwortfelder:{create:{label:'Antwort',sortierung:1,ist_pflicht:true,loesungen:{create:{loesung_text:'Synthetischer Film',sortierung:1,ist_akzeptiert:true}}}}}});
 const missingText=await prisma.fragen.create({data:{frage:'Fehlender Originaltext QA '+randomUUID().slice(0,8),created_by_user_id:userId,geltungsbereich:'GLOBAL',vorlage_id:speechTemplate.vorlage_id,review_status:'DRAFT',freigegeben:false,template_config_json:{...speechConfig,templateData:{...speechConfig.templateData,originalText:''}} as Prisma.InputJsonValue,antwortfelder:{create:{label:'Antwort',sortierung:1,ist_pflicht:true,loesungen:{create:{loesung_text:'Synthetischer Film',sortierung:1,ist_akzeptiert:true}}}}}});
 const cardHash=sha256(canonical(await prisma.bingo_cards.findMany({where:{series:{game_id:gameId}},orderBy:{id:'asc'}})));
 const prep=await prisma.bingo_preparations.findUniqueOrThrow({where:{game_id:gameId}});
 const started=await api.eventRun.startEventRun(userId,{gameId,expectedSeriesId:seriesId,preparationRevision:prep.revision,requestId:randomUUID()});
 let live=(await api.eventRun.readEventModeration(userId,gameId,started.runId)).live!;
 for(const kind of ['showRoundTitle','beginRound'] as const){
  if(kind==='showRoundTitle'&&live.state.presentation!=='INTRO'||kind==='beginRound'&&live.state.presentation!=='ROUND_TITLE')continue;
  await api.eventRun.commandEventRun(userId,{gameId,runId:started.runId,requestId:randomUUID(),revision:live.revision,command:{kind}});
  live=(await api.eventRun.readEventModeration(userId,gameId,started.runId)).live!;
 }
 const card=live.cards[0],checkId=randomUUID();
 await api.eventRun.commandEventRun(userId,{gameId,runId:started.runId,requestId:checkId,revision:live.revision,command:{kind:'checkAndRecord',cardId:card.id,context:live.callContext,raffleVersion:2}});
 const negative=(await api.eventRun.readEventModeration(userId,gameId,started.runId)).live!;assert.equal(negative.state.checks![0].original.lines.length,0);
 return {christmasTemplateId:created.id,christmasQuestions:questions,christmasPlan:plan.map(p=>({ball:p.ball,workingNumber:p.workingNumber,template:p.templateCode,variant:p.variant})),speechQuestionId:speechQuestion.fragen_id,speechQuestionTitle:speechQuestion.frage,missingTextQuestionId:missingText.fragen_id,missingTextQuestionTitle:missingText.frage,manualRunId:started.runId,manualCheckId:checkId,manualCardId:card.id,manualCardCode:card.shortCode??card.code,cardHash};
}
