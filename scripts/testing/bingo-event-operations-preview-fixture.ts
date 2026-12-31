import {isAdministrator} from '@/app/roles/roleAssignmentPolicy';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {Prisma,PrismaClient} from '@/app/generated/prisma/client';
import {PrismaPg} from '@prisma/adapter-pg';
import {initialMatchingEntries,pixelVariants,type MatchingSet,type MatchingSource} from '@/app/bingo/preparation/matching';
import {defaultCeremony} from '@/app/rendering/ceremony/ceremony';
import {previewFixtureError} from './preview-fixture-error';
import {isSafeTemplateAssetReference} from '@/app/rendering/presentationTemplates/presentationTemplateAssets';
let phase='CONTEXT';
const out='.artifacts/bingo-event-operations-preview';
async function main(){
 assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.ok(['codex/bingo-event-operations','codex/bingloeckchen-live-test','codex/bingo-v3-ux','codex/bingo-evening-2027-01-ux'].includes(process.env.DEPLOYMENT_BRANCH??''));
 const v3=['codex/bingo-v3-ux','codex/bingo-evening-2027-01-ux'].includes(process.env.DEPLOYMENT_BRANCH??'');
 const cr06=v3||process.env.DEPLOYMENT_BRANCH==='codex/bingloeckchen-live-test';
 const url=new URL(process.env.DATABASE_URL!);
 assert.equal(url.pathname,'/bingo_evening_review');assert.ok(['ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech','ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech'].includes(url.hostname));
 const account=JSON.parse(process.env.BINGO_EVENING_ACCOUNTS!);assert.ok(account.email.endsWith('@example.invalid'));
 const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url.toString()}),transactionOptions:{timeout:60000}});
 try{
  const bundle=await build({stdin:{contents:"export * as permissions from './app/roles/roleAssignments.server';export * as creation from './app/bingo/eventCreation.server';export * as games from './app/games/gameDraftRepository.server';export * as prep from './app/bingo/preparation/repository.server';export * as sources from './app/bingo/matching/source.server';export * as matching from './app/bingo/matching/repository.server';export * as content from './app/bingo/content/repository.server';export * as links from './app/bingo/content/links.server';export * as ceremony from './app/bingo/ceremonyRepository.server';export * as cardSets from './app/bingo/preparation/cardSetRepository.server';export * as runs from './app/bingo/live/eventRepository.server';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'synthetic-review',setup(b){b.onResolve({filter:/^(server-only|@\/app\/lib\/prisma|@\/app\/generated\/prisma\/client)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='server-only'?'':a.path.includes('generated')?'export const Prisma=globalThis.prismaRuntime;':'export const prisma=globalThis.fixture;'}));}}]});
  const runtime={exports:{}};new Function('module','exports','require','globalThis',bundle.outputFiles[0].text)(runtime,runtime.exports,createRequire(import.meta.url),Object.assign(Object.create(globalThis),{fixture:prisma,prismaRuntime:Prisma}));
  const api=runtime.exports as {permissions:typeof import('@/app/roles/roleAssignments.server');creation:typeof import('@/app/bingo/eventCreation.server');games:typeof import('@/app/games/gameDraftRepository.server');prep:typeof import('@/app/bingo/preparation/repository.server');sources:typeof import('@/app/bingo/matching/source.server');matching:typeof import('@/app/bingo/matching/repository.server');content:typeof import('@/app/bingo/content/repository.server');links:typeof import('@/app/bingo/content/links.server');ceremony:typeof import('@/app/bingo/ceremonyRepository.server');cardSets:typeof import('@/app/bingo/preparation/cardSetRepository.server');runs:typeof import('@/app/bingo/live/eventRepository.server')};
  phase='EXISTING_SYNTHETIC_ACCOUNT';
  const user=await prisma.users.findUniqueOrThrow({where:{email:account.email}});
  const actor=await api.permissions.getActorPermissions(user.id,prisma);assert.ok(isAdministrator(actor),'Existing synthetic account must already be a global administrator; no role is added');
  const publicSeries=await prisma.eventreihen.create({data:{name:'Bingo-Betrieb QA '+randomUUID().slice(0,8),slug:'bingo-operations-qa-'+randomUUID(),oeffentlicher_name:'Öffentliche Bingo-Betrieb QA',ist_oeffentlich:true,veranstaltungsort:'Synthetischer Reihenort',reservierungs_url:'https://example.invalid/reservieren',beschreibung:'Öffentliche synthetische Reihenbeschreibung',eventarten:{create:{eventart:'BINGO',ist_freigeschaltet:true}}}});
  const choices=await prisma.$transaction(tx=>api.games.gameSeriesForActor(tx,user.id,'BINGO')),series=choices.find(c=>c.id===publicSeries.eventreihe_id&&c.canCreate);assert.ok(series);
  const [available]=await prisma.$queryRaw<{date:string}[]>`WITH used AS (SELECT year,month,count(*) n FROM pubquiz.bingo_code_evenings GROUP BY year,month) SELECT to_char(make_date(y.year,m.month,1),'YYYY-MM-DD') AS date FROM generate_series(2030,2099) y(year) CROSS JOIN generate_series(1,12) m(month) LEFT JOIN used u ON u.year=y.year AND u.month=m.month WHERE coalesce(u.n,0)<=6 ORDER BY y.year,m.month LIMIT 1`;assert.ok(available);
  phase='CREATE_NEW_SYNTHETIC_EVENING';
  const game=await api.creation.createBingoEvent(user.id,{seriesId:series.id,title:'Bingo-Betrieb · synthetische Abnahme '+randomUUID().slice(0,8),date:available.date,time:'19:00',roundCount:cr06?4:2,requestId:randomUUID()});
  const prep=await api.prep.readPreparation(user.id,game.id),round=prep.rounds[1];
  phase='REAL_SYNTHETIC_QUESTION_FILES';
  const musicTemplate=await prisma.frage_vorlagen.findUniqueOrThrow({where:{code:'musik_rueckwaerts'}}),pixelTemplate=await prisma.frage_vorlagen.findUniqueOrThrow({where:{code:'pixelbild'}});
  const music=await prisma.fragen.create({data:{frage:'Synthetische Testtöne · '+game.publicId,vorlage_id:musicTemplate.vorlage_id,freigegeben:true,review_status:'APPROVED',geltungsbereich:'GLOBAL',created_by_user_id:user.id,moderationsnotizen:'Synthetischer Hinweis: Achte auf den Anfang des Testtons.'}});
  const pixel=await prisma.fragen.create({data:{frage:'Synthetische geometrische Pixelgrafik · '+game.publicId,vorlage_id:pixelTemplate.vorlage_id,freigegeben:true,review_status:'APPROVED',geltungsbereich:'GLOBAL',created_by_user_id:user.id}});
  const imageType=await prisma.medientyp.findFirstOrThrow({where:{medientyp:{contains:'Bild'}}}),audioType=await prisma.medientyp.findFirstOrThrow({where:{medientyp:{contains:'Audio'}}});
  const files=[...pixelVariants.map((variant,i)=>({questionId:pixel.fragen_id,variant,kind:'IMAGE' as const,file:i===3?'original.png':`pixel-${i+1}.png`,type:imageType.medientyp_id})),...(['original','reverse','eight-bit'] as const).map((mode,i)=>({questionId:music.fragen_id,variant:['music_original_audio','music_reverse_audio','music_bitcrush_audio'][i],kind:'AUDIO' as const,file:`${mode}.wav`,type:audioType.medientyp_id}))];
  const sourceRows=[];
  for(const file of files){const media=await prisma.medien.create({data:{fragen_id:file.questionId,medientyp_id:file.type,slot_key:file.variant,datei:`/medien/synthetic-bingo-operations/${file.file}`}});sourceRows.push({...file,mediaId:media.medien_id});}
  const views=new Map<number,Awaited<ReturnType<typeof api.sources.authorizedSource>>['view']>();
  for(const id of [music.fragen_id,pixel.fragen_id])views.set(id,(await prisma.$transaction(tx=>api.sources.authorizedSource(tx,user.id,series.id,id))).view);
  const refs=new Map<string,MatchingSource>();
  for(const source of sourceRows){
   const bytes=readFileSync('public/medien/synthetic-bingo-operations/'+source.file),assetId=randomUUID(),revision=views.get(source.questionId)!.revision,sha=createHash('sha256').update(bytes).digest('hex');
   await prisma.$executeRaw`INSERT INTO pubquiz.bingo_matching_assets(id,game_id,source_question_id,source_media_id,source_revision,kind,variant,content_type,sha256,answers,content) VALUES(${assetId}::uuid,${game.id}::uuid,${source.questionId},${source.mediaId},${revision},${source.kind},${source.variant},${source.kind==='AUDIO'?'audio/wav':'image/png'},${sha},'[]'::jsonb,${bytes})`;
   refs.set(source.variant,{questionId:source.questionId,revision,mediaId:source.mediaId,variant:source.variant,kind:source.kind,assetId});
  }
  phase='AUTHORIZED_CENTRAL_MATCHING';
  const entries=initialMatchingEntries().map(e=>({...e,text:'QA Kartenbegriff '+e.number,keepNumber:false,sameText:false,answerKey:'custom',answerType:'PERSON' as const,presentation:{kind:'MEDIA' as const,source:refs.get('pixel_stage_2_image')!},pixelSources:pixelVariants.map(v=>refs.get(v)!)}));
  const config:MatchingSet={version:2,name:'Mediensteuerung · synthetische QA',publication:'HIDDEN',special:{motto:'Geometrie und Testtöne',delaySeconds:0,imageSeconds:5},entries};
  for(let i=0;i<3;i++){delete config.entries[i].pixelSources;config.entries[i].answerType=i===2?'SONG':'ARTIST';config.entries[i].presentation={kind:'MEDIA',source:refs.get(['music_original_audio','music_reverse_audio','music_bitcrush_audio'][i])!};}
  config.entries[3].initialPixelStage=1;
  if(process.env.DEPLOYMENT_BRANCH==='codex/bingo-evening-2027-01-ux'){
   const question=await prisma.fragen.create({data:{frage:'Synthetisches Vorleserätsel '+game.publicId,freigegeben:true,review_status:'APPROVED',geltungsbereich:'GLOBAL',template_config_json:{templateData:{kind:'TRANSLATION_READ_ALOUD',translation:'Synthetischer Vorlesetext für die Abnahme.',targetLanguage:'de',voiceId:'default',speed:1}}}});
   const source=await prisma.$transaction(tx=>api.sources.authorizedSource(tx,user.id,series.id,question.fragen_id));assert.ok(source.view.speech);
   delete config.entries[4].pixelSources;config.entries[4].answerType='FILM';config.entries[4].presentation={kind:'SPEECH',source:{questionId:question.fragen_id,revision:source.view.revision,speech:source.view.speech}};
  }
  const template=await api.content.saveRoundTemplate(user.id,{seriesId:series.id,name:config.name,target:25,config:null,sourceGameId:game.id});
  await api.matching.writeMatching(user.id,{gameId:game.id,roundId:round.id,templateId:template.id,revision:0,config});
  await api.links.saveContentAssignment(user.id,{templateId:template.id,templateRevision:1,gameId:game.id,roundId:round.id});
  if(cr06){
   await api.links.saveContentAssignment(user.id,{templateId:template.id,templateRevision:1,gameId:game.id,roundId:prep.rounds[3].id});
   const current=await api.prep.readPreparation(user.id,game.id);
   await api.cardSets.writeCardSet(user.id,{gameId:game.id,expectedSeriesId:series.id,revision:current.revision,requestId:randomUUID(),operation:'prepare',config:{
    version:3,format:'SRA3',defaultSheets:1,wildcards:1,rounds:current.rounds.map(r=>({id:r.id,selected:true,sheets:null}))
   }});
  }else for(const r of prep.rounds){const current=await api.prep.readPreparation(user.id,game.id);await api.prep.writePreparation(user.id,{gameId:game.id,expectedSeriesId:series.id,revision:current.revision,operation:'generate',roundId:r.id,count:12,requestId:randomUUID()});}
  if(cr06){
   const ceremony=defaultCeremony();
   await api.ceremony.writeCeremony(user.id,game.id,ceremony.revision,{kind:'configure',config:{...ceremony.config,prizes:v3?['QA Hauptpreis Wochenendreise mit Abendessen und Übernachtung für zwei Personen ','QA Silber Gutschein für Spezialitäten und ausgewählte Getränke ','QA Bronze Weihnachtsüberraschung mit Veranstaltungsgutschein '].map(name=>name.repeat(6).slice(0,300)):['QA Hauptpreis','QA Silber','QA Bronze']}});
  }
  const previewOrigin=process.env.BINGO_EVENING_PREVIEW_URL;assert.match(previewOrigin??'',/^https:\/\/pubquiz-[a-z0-9]+-just-phil-gud\.vercel\.app$/);
  // Live design snapshots accept local or managed Blob assets, never an arbitrary
  // Preview URL. The public calendar image is an independent HTTP override.
  const liveLogo='/medien/synthetic-bingo-operations/original.png';
  assert.ok(isSafeTemplateAssetReference(liveLogo));
  await prisma.eventreihen.update({where:{eventreihe_id:series.id},data:{logo_url:liveLogo}});
  const cards=await prisma.bingo_cards.findMany({where:{series:{game_id:game.id}},orderBy:{id:'asc'}});
  const wildcard=cr06?await prisma.bingo_cards.findFirstOrThrow({where:{series:{game_id:game.id,wildcard:{is:{scope:'NUMERIC'}}}},select:{id:true,public_code:true,cells:true,ordinal:true}}):null;
  if(wildcard)assert.ok(wildcard.public_code);
  const foreignSeries=v3?(await api.prep.readPreparation(user.id,game.id)).rounds[1].series[0]?.id:undefined;
  const foreign=v3?cards.find(card=>card.series_id===foreignSeries):undefined;if(v3)assert.ok(foreign?.public_code);
  let reuse:unknown=null;
  if(process.env.DEPLOYMENT_BRANCH==='codex/bingo-evening-2027-01-ux'){
   phase='REUSABLE_120_CARD_SET';
   const source=await api.creation.createBingoEvent(user.id,{seriesId:series.id,title:'QA Originalbestand 120',date:available.date,time:'19:00',roundCount:1,requestId:randomUUID()});
   const target=await api.creation.createBingoEvent(user.id,{seriesId:series.id,title:'QA Wiederverwendung 050–120',date:available.date,time:'20:00',roundCount:1,requestId:randomUUID()});
   const readPrep=(id:string)=>api.prep.readPreparation(user.id,id);
   const write=async(id:string,extra:Record<string,unknown>)=>api.prep.writePreparation(user.id,{gameId:id,expectedSeriesId:series.id,revision:(await readPrep(id)).revision,...extra});
   const originalRound=(await readPrep(source.id)).rounds[0],targetRound=(await readPrep(target.id)).rounds[0];
   const generated=await write(source.id,{operation:'generate',roundId:originalRound.id,count:120,requestId:randomUUID()});
   assert.ok(generated.seriesId);
   const readCards=()=>prisma.bingo_cards.findMany({where:{series_id:generated.seriesId},orderBy:{ordinal:'asc'}});
   const originalCards=await readCards(),originalHash=createHash('sha256').update(JSON.stringify(originalCards)).digest('hex');
   assert.equal(originalCards.length,120);
   await write(target.id,{operation:'saveRound',roundId:targetRound.id,label:targetRound.label,target:30,strategy:'EXISTING',issued:null});
   await write(target.id,{operation:'attach',roundId:targetRound.id,seriesId:generated.seriesId,from:50,to:120});
   assert.equal((await readPrep(target.id)).rounds[0].cardCount,71);
   const play=async(gameId:string,expectedCount:number,name:string)=>{
    const prep=await readPrep(gameId),{runId}=await api.runs.startEventRun(user.id,{gameId,requestId:randomUUID(),expectedSeriesId:series.id,preparationRevision:prep.revision});
    const live=async()=>{const result=await api.runs.readEventModeration(user.id,gameId,runId);assert.ok(result.live);return result.live;};
    assert.equal((await live()).cards.length,expectedCount);
    const card=originalCards[49];
    assert.equal(await api.runs.resolveEveningCard(user.id,gameId,card.public_code!,{runId,ordinal:50}),card.id);
    assert.equal(await api.runs.resolveEveningCard(user.id,gameId,originalCards[119].public_code!,{runId,ordinal:120}),originalCards[119].id);
    if(expectedCount===71)await assert.rejects(api.runs.resolveEveningCard(user.id,gameId,originalCards[48].public_code!,{runId,ordinal:49}),/CARD_NOT_ACTIVE/);
    const send=async(command:Parameters<typeof api.runs.commandEventRun>[1]['command'])=>api.runs.commandEventRun(user.id,{gameId,runId,requestId:randomUUID(),revision:(await live()).revision,command});
    const cells=card.cells as (number|null)[][];
    for(const number of cells[0])if(number!==null)await send({kind:'draw',number});
    await send({kind:'checkAndRecord',cardId:card.id,context:(await live()).callContext,raffleVersion:3,feedback:true});
    await send({kind:'saveNickname',cardId:card.id,name});
    assert.equal((await live()).raffle.entries[0].nickname,name);
    await send({kind:'closeRound'});await send({kind:'end'});
    const frame=(await api.runs.readEventModeration(user.id,gameId,runId)).ceremony;
    const configured=await api.ceremony.writeCeremony(user.id,gameId,frame.revision,{kind:'configure',config:{...frame.config,prizes:['Gold','Silver','Bronze']}});
    const place=await api.ceremony.writeCeremony(user.id,gameId,configured.revision,{kind:'winnerPlace',runId,place:3,ballCount:75});
    const published=await api.ceremony.writeCeremony(user.id,gameId,place.revision,{kind:'winnerDraw',runId,number:1});
    assert.equal(published.winnerRound?.results[0]?.nickname,name);
    assert.equal((await api.runs.readEventAudience(user.id,(await live()).audienceKey)).winnerRound?.result?.nickname,name);
    return {gameId,runId,count:expectedCount,name};
   };
   const first=await play(source.id,120,'QA Originalname'),second=await play(target.id,71,'QA Neuer Name');
   assert.equal(createHash('sha256').update(JSON.stringify(await readCards())).digest('hex'),originalHash);
   const old=await api.runs.readEventModeration(user.id,source.id,first.runId);assert.equal(old.live?.raffle.entries[0].nickname,'QA Originalname');
   reuse={source:first,target:second,seriesId:generated.seriesId,cardsSha256:originalHash,selected:[50,120]};
  }
  mkdirSync(out,{recursive:true});writeFileSync(out+'/fixture.json',JSON.stringify({sha:process.env.DEPLOYMENT_SHA,gameId:game.id,publicId:game.publicId,title:game.title,seriesId:series.id,date:available.date,roundId:round.id,templateId:template.id,musicQuestionId:music.fragen_id,pixelQuestionId:pixel.fragen_id,pixelAssets:Object.fromEntries(pixelVariants.map(v=>[v,refs.get(v)!.assetId])),cards:cards.length,reuse,foreignCard:foreign?{id:foreign.id,shortCode:foreign.public_code,ordinal:foreign.ordinal}:null,wildcard:wildcard?{id:wildcard.id,shortCode:wildcard.public_code,cells:wildcard.cells,ordinal:wildcard.ordinal}:null,cardsSha256:createHash('sha256').update(JSON.stringify(cards)).digest('hex')},null,2));
  console.info('Created only new synthetic event-operations fixtures in the exact isolated Review database. No Production access and no AP6 song changes.');
 }finally{await prisma.$disconnect();}
}
void main().catch(error=>{mkdirSync(out,{recursive:true});writeFileSync(out+'/failure.json',JSON.stringify({phase,...previewFixtureError(error)},null,2));console.error('EVENT_OPERATIONS_FIXTURE_FAILED phase='+phase+' '+JSON.stringify(previewFixtureError(error)));process.exitCode=1;});
