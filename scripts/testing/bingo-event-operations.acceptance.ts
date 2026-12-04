import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync,rmSync} from 'node:fs';
import {resolve,join,sep} from 'node:path';
import sharp from 'sharp';
import type {PrismaClient} from '@/app/generated/prisma/client';
import {initialMatchingEntries,pixelVariants,type MatchingSet} from '@/app/bingo/preparation/matching';
import {programmeQuery} from '@/app/calendar/programme';
type Api={creation:typeof import('@/app/bingo/eventCreation.server');eventRun:typeof import('@/app/bingo/live/eventRepository.server');matching:typeof import('@/app/bingo/matching/repository.server');sources:typeof import('@/app/bingo/matching/source.server');bingoSettings:typeof import('@/app/bingo/settingsRepository.server');programme:typeof import('@/app/calendar/programme.server')}&typeof import('@/app/bingo/preparation/repository.server');

/** Local/CI disposable fixtures only. Uses actual authorized application writers. */
export async function exerciseEventOperations(api:Api,prisma:PrismaClient){
 const game=await api.creation.createBingoEvent(1,{seriesId:10,title:'Operations QA',date:'2026-12-08',time:'19:00',roundCount:1,requestId:randomUUID()});
 assert.ok(game.publicId&&game.publicId>0);
 const cardsBefore=await prisma.bingo_cards.findMany({orderBy:{id:'asc'}});
 const oldSeries=await prisma.eventreihen.findUniqueOrThrow({where:{eventreihe_id:10},select:{ist_oeffentlich:true,veranstaltungsort:true,reservierungs_url:true,logo_url:true,beschreibung:true}});
 await prisma.eventreihen.update({where:{eventreihe_id:10},data:{ist_oeffentlich:true,veranstaltungsort:'Inherited venue',reservierungs_url:'https://example.invalid/reserve',logo_url:'https://example.invalid/logo.png',beschreibung:'Inherited description'}});
 let settings=await api.bingoSettings.readBingoSettings(1,game.id);
 const input={game:{id:game.id,updatedAt:game.updatedAt,seriesId:10,title:game.title,date:game.date,time:game.time},revision:settings.publication.revision,settings:{visible:true,title:'Binglöckchen QA',description:'',venue:'',url:'',imageUrl:'',end:'',cancelled:false}};
 await assert.rejects(api.bingoSettings.writeBingoSettings(2,input));
 const saved=await api.bingoSettings.writeBingoSettings(1,input);
 assert.equal(saved.publicId,game.publicId);
 const options={...programmeQuery(new URLSearchParams('format=BINGO')),seriesIds:[10],upcoming:false};
 const publicEvent=async()=>(await api.programme.readPublicProgramme(options,new Date('2026-12-04T12:00:00Z'))).events.find(e=>e.id===game.id)!;
 const published=await publicEvent();assert.ok(published);assert.equal(published.date,'2026-12-08');assert.equal(published.time,'19:00');
 assert.equal(published.location,'Inherited venue');assert.equal(published.imageUrl,'https://example.invalid/logo.png');assert.equal(published.reservationUrl,'https://example.invalid/reserve');assert.equal(published.description,'Inherited description');
 assert.equal(await prisma.bingo_live_runs.count({where:{game_id:game.id}}),0,'Publishing never starts a game');
 settings=await api.bingoSettings.readBingoSettings(1,game.id);
 const current={...input,game:{...input.game,updatedAt:settings.game.updatedAt,date:'2026-12-09'},revision:settings.publication.revision};
 const beforeFailure=await prisma.game_drafts.findUniqueOrThrow({where:{id:game.id}}),publicBefore=await prisma.game_public_events.findUniqueOrThrow({where:{game_id:game.id}});
 await assert.rejects(api.bingoSettings.writeBingoSettings(1,{...current,settings:{...current.settings,imageUrl:'https://user:password@example.invalid/image.png'}}));
 assert.deepEqual(await prisma.game_drafts.findUniqueOrThrow({where:{id:game.id}}),beforeFailure,'Invalid public data rolls back the metadata update');
 assert.deepEqual(await prisma.game_public_events.findUniqueOrThrow({where:{game_id:game.id}}),publicBefore);
 await api.bingoSettings.writeBingoSettings(1,{...current,settings:{...current.settings,venue:'Own venue',description:'Own description',imageUrl:'https://example.invalid/own.png'}});
 const moved=await publicEvent();assert.equal(moved.uid,published.uid);assert.equal(moved.date,'2026-12-09');assert.ok(moved.sequence!>published.sequence!);assert.equal(moved.location,'Own venue');assert.equal(moved.imageUrl,'https://example.invalid/own.png');assert.equal(moved.description,'Own description');
 await assert.rejects(api.bingoSettings.writeBingoSettings(1,current));
 assert.deepEqual(await prisma.bingo_cards.findMany({orderBy:{id:'asc'}}),cardsBefore);
 // External URLs above test projection only. Remove them before the existing strict dump audit.
 await prisma.game_public_events.update({where:{game_id:game.id},data:{visible:false,image_url:null}});
 await prisma.eventreihen.update({where:{eventreihe_id:10},data:oldSeries});

 const directory=resolve('public/medien',`operations-pixel-qa-${randomUUID()}`);mkdirSync(directory,{recursive:true});
 try{
  const template=await prisma.frage_vorlagen.upsert({where:{code:'pixelbild'},create:{code:'pixelbild',name:'Pixelbild',slide_typ:'FRAGE'},update:{}});
  const q=await prisma.fragen.create({data:{frage:'Synthetic operations pixel source',vorlage_id:template.vorlage_id,freigegeben:true,review_status:'APPROVED',geltungsbereich:'GLOBAL',created_by_user_id:1}});
  const mediaType=await prisma.medientyp.findFirstOrThrow({where:{medientyp:{contains:'Bild'}}});
  for(const [index,slot_key] of pixelVariants.entries()){
   const filename=`stage-${index}.png`;await sharp({create:{width:24+index*8,height:24+index*8,channels:3,background:{r:30+index*50,g:90,b:180}}}).png().toFile(join(directory,filename));
   await prisma.medien.create({data:{fragen_id:q.fragen_id,medientyp_id:mediaType.medientyp_id,slot_key,datei:`/medien/${directory.split(/[\\/]/).at(-1)}/${filename}`}});
  }
  const available=(await prisma.$transaction(tx=>api.sources.authorizedSource(tx,1,10,q.fragen_id))).view;
  assert.equal(available.pixelMedia.length,4);assert.equal(available.media.some(m=>m.variant==='pixel_original_image'),false,'Original is available only as an explicit pixel control, not an ordinary riddle source');
  const sources=available.pixelMedia.map(m=>({questionId:q.fragen_id,revision:available.revision,mediaId:m.id,kind:m.kind,variant:m.variant}));
  let prep=await api.readPreparation(1,game.id);const entries=initialMatchingEntries();entries[0]={...entries[0],text:'Private pixel solution',keepNumber:false,sameText:false,answerKey:'custom',initialPixelStage:1,pixelSources:sources,presentation:{kind:'MEDIA',source:sources.find(s=>s.variant==='pixel_stage_2_image')!}};
  await api.matching.writeMatching(1,{gameId:game.id,roundId:prep.rounds[0].id,revision:prep.revision,config:{version:2,name:'Pixel operations QA',publication:'HIDDEN',entries}});
  const config=(await api.matching.readMatchingEditor(1,game.id,prep.rounds[0].id)).current as MatchingSet;
  assert.equal(config.entries[0].initialPixelStage,1);assert.equal(config.entries[0].pixelSources?.length,4);
  for(const source of config.entries[0].pixelSources!){assert.ok(source.assetId);assert.ok((await api.matching.readMatchingAsset(1,game.id,source.assetId!)).bytes.length>0);}
  const forged=structuredClone(config);forged.entries[0].pixelSources![0].mediaId+=1;
  prep=await api.readPreparation(1,game.id);await assert.rejects(api.matching.writeMatching(1,{gameId:game.id,roundId:prep.rounds[0].id,revision:prep.revision,config:forged}),/Pixelvariante/);
 }finally{assert.ok(directory.startsWith(resolve('public/medien')+sep));rmSync(directory,{recursive:true,force:true});}
 console.info('Event operations PostgreSQL: stable aliases, atomic settings/CAS/authorization, public inheritance/date update without start, original data preservation and four authorized retained pixel variants PASS');
}
