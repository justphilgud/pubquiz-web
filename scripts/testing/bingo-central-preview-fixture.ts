import {membershipRevision} from '@/app/bingo/content/eveningMembership';
import {prepareBingloeckchenFixture} from './bingloeckchen-preview-fixture';
import {previewFixtureError} from './preview-fixture-error';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {initialMatchingEntries} from '@/app/bingo/preparation/matching';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {Prisma,PrismaClient} from '@/app/generated/prisma/client';
import {PrismaPg} from '@prisma/adapter-pg';
let phase='CONTEXT';
async function main(){
const branch=process.env.DEPLOYMENT_BRANCH;assert.ok(branch&&['codex/bingo-central-content','codex/bingloeckchen-preparation'].includes(branch));
assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.equal(process.env.DEPLOYMENT_BRANCH,branch);
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.pathname,'/bingo_evening_review');assert.ok(['ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech','ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech'].includes(url.hostname));
// Match the existing numeric Preview fixture budget for cross-region setup reads.
const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url.toString()}),transactionOptions:{timeout:60000}});
try{
 const bundle=await build({stdin:{contents:"export * as eventRun from './app/bingo/live/eventRepository.server';export * as print from './app/bingo/preparation/printDesignRepository.server';export * as programme from './app/calendar/programme.server';export * as content from './app/bingo/content/repository.server';export * as links from './app/bingo/content/links.server';export * as consolidation from './app/bingo/content/consolidation.server';export * from './app/bingo/eventCreation.server';export * from './app/games/gameDraftRepository.server';export * from './app/bingo/preparation/repository.server';export * as terms from './app/bingo/preparation/termRepository.server';export * as sources from './app/bingo/matching/source.server';export * as matching from './app/bingo/matching/repository.server';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'review-only',setup(b){b.onResolve({filter:/^(server-only|@\/app\/lib\/prisma|@\/app\/generated\/prisma\/client)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='server-only'?'':a.path.includes('generated')?'export const Prisma=globalThis.prismaRuntime;':'export const prisma=globalThis.fixture;'}));}}]});
 const runtime={exports:{}};new Function('module','exports','require','globalThis',bundle.outputFiles[0].text)(runtime,runtime.exports,createRequire(import.meta.url),Object.assign(Object.create(globalThis),{fixture:prisma,prismaRuntime:Prisma}));
 const api=runtime.exports as {eventRun:typeof import('@/app/bingo/live/eventRepository.server');print:typeof import('@/app/bingo/preparation/printDesignRepository.server');programme:typeof import('@/app/calendar/programme.server');content:typeof import('@/app/bingo/content/repository.server');links:typeof import('@/app/bingo/content/links.server');consolidation:typeof import('@/app/bingo/content/consolidation.server')}&typeof import('@/app/bingo/eventCreation.server')&typeof import('@/app/games/gameDraftRepository.server')&typeof import('@/app/bingo/preparation/repository.server')&{sources:typeof import('@/app/bingo/matching/source.server');terms:typeof import('@/app/bingo/preparation/termRepository.server');matching:typeof import('@/app/bingo/matching/repository.server')};
 phase='ACCOUNT';
 const account=JSON.parse(process.env.BINGO_EVENING_ACCOUNTS!);assert.ok(account.email.endsWith('@example.invalid'));const user=await prisma.users.findUniqueOrThrow({where:{email:account.email}});
 const choices=await prisma.$transaction(tx=>api.gameSeriesForActor(tx,user.id,'BINGO'));
 const series=choices.find(choice=>choice.canCreate);assert.ok(series,'SYNTHETIC_ACCOUNT_HAS_NO_CREATABLE_SERIES');const seriesId=series.id;
 phase='READ_ONLY_SCHEMA_AND_LOCK_PRIVILEGES';
 const privileges=await prisma.$queryRaw`SELECT to_regclass('pubquiz.bingo_event_creation_requests') IS NOT NULL AS creation_table, has_table_privilege(current_user,'pubquiz.users','UPDATE') AS users_lock, has_table_privilege(current_user,'pubquiz.benutzer_reihenrollen','UPDATE') AS series_roles_lock, has_table_privilege(current_user,'pubquiz.benutzer_rollenzuweisungen','UPDATE') AS global_roles_lock, has_table_privilege(current_user,'pubquiz.eventreihen','UPDATE') AS series_lock`;
 console.info('BINGO_UI_REVIEW_CAPABILITIES '+JSON.stringify(privileges));
 phase='SELECT_UNUSED_SYNTHETIC_CODE_MONTH';
 // Repeated acceptance runs must not exhaust the nine-evenings-per-month contract.
 // Read only allocation counts; never delete existing fixtures or change code limits.
 const neededEvenings=branch==='codex/bingloeckchen-preparation'?4:3;
 const [available]=await prisma.$queryRaw<{date:string}[]>`WITH used AS (SELECT year,month,count(*) n FROM pubquiz.bingo_code_evenings GROUP BY year,month) SELECT to_char(make_date(y.year,m.month,1),'YYYY-MM-DD') AS date FROM generate_series(2030,2099) y(year) CROSS JOIN generate_series(1,12) m(month) LEFT JOIN used u ON u.year=y.year AND u.month=m.month WHERE coalesce(u.n,0)<=${9-neededEvenings} ORDER BY y.year,m.month LIMIT 1`;
 assert.ok(available,'NO_SYNTHETIC_CODE_MONTH_AVAILABLE');
 phase='CREATE_EVENT';
 const game=await api.createBingoEvent(user.id,{seriesId,title:'Central content · synthetische Abnahme '+randomUUID().slice(0,8),date:available.date,time:'',roundCount:1,requestId:randomUUID()});
 phase='READ_PREPARATION';
 const prep=await api.readPreparation(user.id,game.id),round=prep.rounds[0],assetId=randomUUID(),revision='a'.repeat(64);
 const bytes=await sharp({create:{width:48,height:48,channels:3,background:'#F6C4DC'}}).png().toBuffer(),hash=createHash('sha256').update(bytes).digest('hex');
 phase='ATTACH_SYNTHETIC_ASSET';
 await prisma.$executeRaw`INSERT INTO pubquiz.bingo_matching_assets(id,game_id,source_question_id,source_media_id,source_revision,kind,variant,content_type,sha256,answers,content) VALUES(${assetId}::uuid,${game.id}::uuid,1,1,${revision},'IMAGE','pixel_stage_2_image','image/png',${hash},'[]'::jsonb,${bytes})`;
 const entries:import('@/app/bingo/preparation/matching').MatchingEntry[]=initialMatchingEntries(null).map(e=>({...e,text:'QA Begriff '+e.number,keepNumber:false,sameText:false,presentation:{kind:'TEXT' as const,text:'QA Begriff '+e.number},answerType:'PERSON' as const}));
 entries[37].text='I Wanna Dance with Somebody';entries[37].presentation={kind:'TEXT',text:entries[37].text};
 const config={version:2,name:'Film und Musik QA',publication:'HIDDEN',special:{motto:'Vorlesen synthetisch',delaySeconds:0,imageSeconds:20},entries};
 phase='SYNTHETIC_GAME_PRINT_FONT';
 const design=await api.print.readPrintDesign(user.id,{kind:'BINGO',id:game.id});
 await api.print.savePrintDesign(user.id,{target:{kind:'BINGO',id:game.id},expectedStateHash:design.stateHash,config:{...design.settings,layout:{version:3,format:'SRA3_TWELVE',cardProfile:'A4_FOUR',textFont:'OSWALD'}}});
 phase='SAVE_PRINT_TERMS';
 await api.matching.writeMatching(user.id,{gameId:game.id,roundId:round.id,revision:prep.revision,config});
 let current=await api.readPreparation(user.id,game.id);
 phase='GENERATE_SYNTHETIC_CARDS';
 const generated=await api.writePreparation(user.id,{gameId:game.id,expectedSeriesId:seriesId,revision:current.revision,operation:'generate',roundId:round.id,count:12,requestId:randomUUID()});
 const cardsBefore=await prisma.bingo_cards.findMany({where:{series_id:generated.seriesId},orderBy:{ordinal:'asc'}});
 const seriesBefore=await prisma.bingo_card_series.findUniqueOrThrow({where:{id:generated.seriesId}});
 phase='CREATE_SYNTHETIC_SPEECH_SOURCES';
 const records=[];
 for(const e of entries){
  if(e.number>75)continue;
  if(e.number>=31&&e.number<=45||e.number>=61&&e.number<=75){
   const question=await prisma.fragen.create({data:{frage:'Synthetisches Vorleseraetsel '+e.number+' '+game.id.slice(0,8),freigegeben:true,review_status:'APPROVED',geltungsbereich:'GLOBAL',template_config_json:{templateData:{kind:'TRANSLATION_READ_ALOUD',translation:'  Synthetischer Text '+e.number+'\nZweite Zeile bleibt erhalten.  ',targetLanguage:'nl',voiceId:'default',speed:1.2}}}});
   const source=await prisma.$transaction(tx=>api.sources.authorizedSource(tx,user.id,seriesId,question.fragen_id));assert.ok(source.view.speech);
   e.answerType=e.number<46?'SONG':'FILM';e.presentation={kind:'SPEECH',source:{questionId:question.fragen_id,revision:source.view.revision,speech:source.view.speech}};
   records.push({number:e.number,questionId:question.fragen_id,title:question.frage,text:source.view.speech.text});
  }else if(e.number>=46)e.presentation={kind:'MEDIA',source:{questionId:1,mediaId:1,revision,assetId,kind:'IMAGE',variant:'pixel_stage_2_image'}};
  else {
   const n=e.number,variant=n<=10?'music_original_audio':n<=20?'music_reverse_audio':'question_audio',id=randomUUID(),mediaId=1000+n;
   const wav=Buffer.alloc(2044);wav.write('RIFF');wav.writeUInt32LE(2036,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(2000,40);
   const audioHash=createHash('sha256').update(wav).digest('hex');
   await prisma.$executeRaw`INSERT INTO pubquiz.bingo_matching_assets(id,game_id,source_question_id,source_media_id,source_revision,kind,variant,content_type,sha256,answers,content) VALUES(${id}::uuid,${game.id}::uuid,1,${mediaId},${revision},'AUDIO',${variant},'audio/wav',${audioHash},'[]'::jsonb,${wav})`;
   e.answerType=n<=20?'ARTIST':'SONG';e.presentation={kind:'MEDIA',source:{questionId:1,mediaId,revision,assetId:id,kind:'AUDIO',variant}};
  }
 }
 phase='SAVE_THIRTY_SPEECH_SOURCES';
 current=await api.readPreparation(user.id,game.id);
 await api.matching.writeMatching(user.id,{gameId:game.id,roundId:round.id,revision:current.revision,config});
 phase='VERIFY_UNCHANGED_CARDS';
 const cardsAfter=await prisma.bingo_cards.findMany({where:{series_id:generated.seriesId},orderBy:{ordinal:'asc'}});
 const seriesAfter=await prisma.bingo_card_series.findUniqueOrThrow({where:{id:generated.seriesId}});
 assert.deepEqual(cardsAfter,cardsBefore);assert.deepEqual(seriesAfter,seriesBefore);
 const saved=(await api.matching.readMatchingEditor(user.id,game.id,round.id)).current;assert.equal(saved?.version,2);
 const frozen=await prisma.$transaction(tx=>api.matching.frozenMatching(tx,game.id,saved as import('@/app/bingo/preparation/matching').MatchingSet));assert.ok(frozen.matching.id);
 phase='CENTRAL_CONSOLIDATION';
 const created=await api.content.saveRoundTemplate(user.id,{seriesId,name:'Film und Musik · zentrale QA',target:25,config:null,sourceGameId:game.id});
 const old=structuredClone(config);for(const e of old.entries.filter(e=>e.number<=75)){e.presentation={kind:'TEXT',text:e.text};e.sameText=true;}old.entries[37].text='I Wanna Dance with Somebody (Who Loves Me)';old.entries[37].presentation={kind:'TEXT',text:old.entries[37].text};
 await prisma.$executeRaw`UPDATE pubquiz.bingo_round_templates SET config=${JSON.stringify(old)}::jsonb WHERE id=${created.id}::uuid`;
 const {inspectFilmMusicConsolidation}=await import('@/app/bingo/content/consolidation');const plan=inspectFilmMusicConsolidation(old,saved);
 const retainedEvening=branch==='codex/bingloeckchen-preparation'?await api.createBingoEvent(user.id,{seriesId,title:'Bingo-Test QA '+game.id.slice(0,8),date:available.date,time:'',roundCount:1,requestId:randomUUID()}):null;
 if(retainedEvening)await api.links.setContentEvening(user.id,{templateId:created.id,templateRevision:0,gameId:retainedEvening.id,selected:true,expectedLinks:''});
 const retainedLinks=(await api.links.readContentAssignments(user.id,created.id)).links;
 const input={operationId:randomUUID(),gameId:game.id,roundId:round.id,templateId:created.id,expectedTemplateRevision:0,beforeHash:plan.beforeHash,roundHash:plan.roundHash,approvedPrinted38:true,...(retainedEvening?{expectedEveningLinks:membershipRevision(retainedLinks)}:{})};
 const result=await api.consolidation.consolidateFilmMusic(user.id,input);assert.equal(result.repeated,false);assert.equal((await api.consolidation.consolidateFilmMusic(user.id,input)).repeated,true);
 if(result.repeated)throw Error('Fresh fixture unexpectedly repeated');
 await api.consolidation.rollbackFilmMusicConsolidation(user.id,result.receipt);
 assert.equal((await api.consolidation.rollbackFilmMusicConsolidation(user.id,result.receipt)).repeated,true);
 assert.deepEqual((await api.content.readContentMatching(user.id,created.id)).current,old);
 assert.deepEqual((await api.matching.readMatchingEditor(user.id,game.id,round.id)).current,saved);
 await api.consolidation.consolidateFilmMusic(user.id,{...input,operationId:randomUUID(),expectedTemplateRevision:2});
 assert.deepEqual((await api.content.readContentMatching(user.id,created.id)).current,saved);
 assert.deepEqual(await prisma.bingo_cards.findMany({where:{series_id:generated.seriesId},orderBy:{ordinal:'asc'}}),cardsBefore);
 const copied=await api.content.duplicateRoundTemplate(user.id,{templateId:created.id,revision:3,requestId:randomUUID(),name:'Film und Musik · umordnen QA'});
 assert.equal((await api.links.readContentAssignments(user.id,copied.id)).links.length,0);
 const second=await api.createBingoEvent(user.id,{seriesId,title:'Central second evening '+game.id.slice(0,8),date:available.date,time:'19:00',roundCount:2,requestId:randomUUID()});
 const secondPrep=await api.readPreparation(user.id,second.id);
 await api.links.saveContentAssignment(user.id,{templateId:created.id,templateRevision:3,gameId:second.id,roundId:secondPrep.rounds[0].id});
 await api.links.saveContentAssignment(user.id,{templateId:created.id,templateRevision:3,gameId:second.id,roundId:null});
 phase='EXPLICIT_PUBLIC_SYNTHETIC_EVENTS';
 const publicSeriesId=(await prisma.eventreihen.aggregate({_max:{eventreihe_id:true}}))._max.eventreihe_id!+1;
 const publicSeries=await prisma.eventreihen.create({data:{eventreihe_id:publicSeriesId,name:'Internal QA series',slug:'central-qa-'+randomUUID(),oeffentlicher_name:'Öffentliche Kalender-QA',ist_oeffentlich:true,interne_bemerkung:'PRIVATE_CALENDAR_MARKER',eventarten:{create:[{eventart:'BINGO',ist_freigeschaltet:true},{eventart:'QUIZ',ist_freigeschaltet:true}]}}});
 await prisma.benutzer_reihenrollen.create({data:{benutzer_id:user.id,eventreihe_id:publicSeries.eventreihe_id,rolle:'EVENT_MANAGER',zugewiesen_von_user_id:user.id}});
 const publicGame=await api.createBingoEvent(user.id,{seriesId:publicSeries.eventreihe_id,title:'PRIVATE_GAME_TITLE',date:available.date,time:'19:00',roundCount:1,requestId:randomUUID()});
 const publication=await api.programme.readPublicSettings(user.id,publicGame.id);
 await api.programme.savePublicSettings(user.id,{gameId:publicGame.id,gameUpdatedAt:publication.gameUpdatedAt,revision:publication.revision,settings:{visible:true,title:'Bingo · öffentliche QA',description:'Nur öffentliche Informationen',venue:'QA-Veranstaltungsort',url:'https://example.invalid/event',end:'',cancelled:false}});
 await prisma.$executeRaw`INSERT INTO pubquiz.quiz(eventreihe_id,titel,quiz_datum,veranstaltungszeit) VALUES(${publicSeries.eventreihe_id},'PubQuiz · öffentliche QA',${available.date}::date,'20:00')`;
 const publicQuiz=await prisma.quiz.findFirstOrThrow({where:{eventreihe_id:publicSeries.eventreihe_id},select:{quiz_id:true}});
 const extra=branch==='codex/bingloeckchen-preparation'?await prepareBingloeckchenFixture(api,prisma,user.id,seriesId,game.id):{};
 mkdirSync('.artifacts/bingo-central-preview',{recursive:true});writeFileSync('.artifacts/bingo-central-preview/fixture.json',JSON.stringify({...extra,gameTitle:(await prisma.game_drafts.findUniqueOrThrow({where:{id:game.id},select:{titel:true}})).titel,publicDate:available.date,publicQuizId:publicQuiz.quiz_id,retainedEveningTitle:'Bingo-Test QA '+game.id.slice(0,8),retainedEveningId:retainedEvening?.id,secondGameTitle:'Central second evening '+game.id.slice(0,8),gameId:game.id,roundId:round.id,templateId:created.id,copyId:copied.id,publicGameId:publicGame.id,publicSeriesId:publicSeries.eventreihe_id,secondGameId:second.id,secondRoundId:secondPrep.rounds[0].id,secondEmptyRoundId:secondPrep.rounds[1].id,sha:process.env.DEPLOYMENT_SHA,expectedComplete:75,expectedOpen:0,records,cardsUnchanged:true,printSnapshotUnchanged:true,consolidationConflict:plan.conflicts},null,2));
 console.info('Created only a new synthetic UI fixture in the exact isolated review database.');
}finally{await prisma.$disconnect();}
}
void main().catch((error:unknown)=>{mkdirSync('.artifacts/bingo-central-preview',{recursive:true});writeFileSync('.artifacts/bingo-central-preview/failure.json',JSON.stringify({phase,...previewFixtureError(error)},null,2));console.error('BINGO_UI_FIXTURE_FAILED; phase='+phase+'; '+JSON.stringify(previewFixtureError(error)));process.exitCode=1;});
