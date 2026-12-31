import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {join,resolve,sep} from 'node:path';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import sharp from 'sharp';
import {runFfmpeg} from '../../app/fragen/editor/generators/processors/ffmpeg';
import type {Client} from 'pg';
import type {PrismaClient} from '../../app/generated/prisma/client';
import {initialMatchingEntries,type MatchingSet} from '../../app/bingo/preparation/matching';
import {termFor} from '../../app/bingo/preparation/termSet';
type Api=typeof import('../../app/bingo/preparation/repository.server')&typeof import('../../app/bingo/preparation/pdf.server')&{creation:typeof import('../../app/bingo/eventCreation.server');eventRun:typeof import('../../app/bingo/live/eventRepository.server');matching:typeof import('../../app/bingo/matching/repository.server');sources:typeof import('../../app/bingo/matching/source.server');polling:typeof import('../../app/bingo/live/pollVersion.server')};
function wav(){const size=8000*2*3,b=Buffer.alloc(44+size);b.write('RIFF');b.writeUInt32LE(36+size,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(size,40);for(let i=44;i<b.length;i+=2)b.writeInt16LE(Math.round(Math.sin((i-44)/2/8000*440*Math.PI*2)*1000),i);return b;}
/** Uses only the disposable existing AP2 test database, never an environment file. */
export async function exerciseMatching(db:Client,api:Api,queries:string[],prisma:PrismaClient){
 const resolveSource=async(userId:number,id:number)=>(await prisma.$transaction(tx=>api.sources.authorizedSource(tx,userId,10,id))).view;
 const pdfBundle=await build({stdin:{contents:"export * from './app/bingo/preparation/pdf.server';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'server-marker',setup(b){b.onResolve({filter:/^server-only$/},()=>({path:'marker',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:''}));}}]});
 const pdfRuntime={exports:{}};new Function('require','module','exports',pdfBundle.outputFiles[0].text)(createRequire(import.meta.url),pdfRuntime,pdfRuntime.exports);
 const pdfApi=pdfRuntime.exports as typeof import('../../app/bingo/preparation/pdf.server');
 const before=(await db.query("SELECT jsonb_build_object('cards',(SELECT jsonb_agg(to_jsonb(c) ORDER BY id) FROM pubquiz.bingo_cards c),'versions',(SELECT jsonb_agg(to_jsonb(v) ORDER BY series_id,version) FROM pubquiz.bingo_print_versions v),'runs',(SELECT jsonb_agg(to_jsonb(r) ORDER BY id) FROM pubquiz.bingo_live_runs r)) data")).rows[0].data;
 const sql=readFileSync('prisma/migrations/20261107150000_bingo_matching/migration.sql','utf8');
 await db.query(sql.replace(/COMMIT;\s*$/,'ROLLBACK;'));assert.equal((await db.query("SELECT to_regclass('pubquiz.bingo_matching_assets') t")).rows[0].t,null);
 await db.query(sql);
 await db.query(readFileSync('prisma/migrations/20261201130000_bingo_media_variant_slots/migration.sql','utf8'));
 assert.deepEqual((await db.query("SELECT jsonb_build_object('cards',(SELECT jsonb_agg(to_jsonb(c) ORDER BY id) FROM pubquiz.bingo_cards c),'versions',(SELECT jsonb_agg(to_jsonb(v) ORDER BY series_id,version) FROM pubquiz.bingo_print_versions v),'runs',(SELECT jsonb_agg(to_jsonb(r) ORDER BY id) FROM pubquiz.bingo_live_runs r)) data")).rows[0].data,before);
 const directory=resolve('public/medien',`matching-qa-${randomUUID()}`);mkdirSync(directory,{recursive:true});
 const file=join(directory,'Bob-Dylan-answer-must-not-leak.wav');writeFileSync(file,wav());
 try{
  await db.query("INSERT INTO pubquiz.users(id,name,email,password_hash,role,updated_at)VALUES(910003,'Matching QA Manager','matching-manager@example.invalid','not-a-login-hash','USER',now());INSERT INTO pubquiz.benutzer_reihenrollen(benutzer_id,eventreihe_id,rolle)VALUES(910003,10,'EVENT_MANAGER')");
  await db.query("INSERT INTO pubquiz.medientyp(medientyp_id,medientyp)VALUES(910000,'Matching Audio'),(910001,'Matching Bild'),(910002,'Matching Video')");
  await db.query("INSERT INTO pubquiz.frage_vorlagen(vorlage_id,code,name,slide_typ,updated_at)VALUES(910000,'matching_qa','Musik QA','FRAGE',now())");
  await db.query("INSERT INTO pubquiz.fragen(fragen_id,frage,vorlage_id,freigegeben,review_status,geltungsbereich,updated_at) VALUES(910000,'Synthetische Musikquelle',910000,true,'APPROVED','GLOBAL',now()),(910001,'Browser-Sprachausgabe ohne Datei',910000,true,'APPROVED','GLOBAL',now()),(910002,'Fremde Quelle',910000,true,'APPROVED','EVENT_SERIES',now());INSERT INTO pubquiz.fragen_eventreihen(fragen_id,eventreihe_id)VALUES(910002,20)");
  await db.query("INSERT INTO pubquiz.frage_antwortfelder(antwortfeld_id,fragen_id,label,sortierung,ist_pflicht)VALUES(910000,910000,'Titel',1,true),(910001,910000,'Interpret',2,true);INSERT INTO pubquiz.frage_antwortfeld_loesungen(antwortfeld_id,loesung_text,sortierung,ist_akzeptiert)VALUES(910000,'Blowin’ in the Wind',1,true),(910001,'Bob Dylan',1,true),(910001,'Nicht akzeptiert',2,false)");
  const relative='/medien/'+directory.split(/[\\/]/).at(-1)+'/Bob-Dylan-answer-must-not-leak.wav';
  const original=wav(),reverse=wav();for(let i=44;i<reverse.length;i+=2)reverse.writeInt16LE(original.readInt16LE(reverse.length-2-(i-44)),i);writeFileSync(join(directory,'reverse.wav'),reverse);
  const bit=wav();for(let i=44;i<bit.length;i+=2)bit.writeInt16LE(Math.sign(bit.readInt16LE(i))*900,i);writeFileSync(join(directory,'bitcrush.wav'),bit);
  const mediaBase=relative.slice(0,relative.lastIndexOf('/')+1);
  await db.query("INSERT INTO pubquiz.medien(medien_id,fragen_id,medientyp_id,datei,slot_key)VALUES(910000,910000,910000,$1,'music_original_audio'),(910001,910000,910000,$2,'music_reverse_audio'),(910002,910000,910000,$3,'music_bitcrush_audio')",[relative,mediaBase+'reverse.wav',mediaBase+'bitcrush.wav']);
  const game=await api.creation.createBingoEvent(1,{seriesId:10,title:'Matching isolated acceptance',date:'2028-06-15',time:'',roundCount:2,requestId:randomUUID()});
  // Editorial planning is intentionally distinct from eligible/playable sources.
  const draftQuestion=await prisma.fragen.create({data:{fragen_id:960000,frage:'Weihnachten Medien folgen',freigegeben:false,review_status:'DRAFT',geltungsbereich:'GLOBAL',created_by_user_id:1}});
  const planned=await prisma.$transaction(tx=>api.sources.authorizedPlannedSources(tx,1,10,[draftQuestion.fragen_id]));
  const plannedView=planned.get(draftQuestion.fragen_id)!.view;
  await assert.rejects(resolveSource(1,draftQuestion.fragen_id),/nicht.*freigegeben/);
  await assert.rejects(prisma.$transaction(tx=>api.sources.authorizedPlannedSources(tx,5,10,[draftQuestion.fragen_id])),/berechtigt/);
  const planningSearch=await api.sources.searchMatchingSources(1,game.id,{search:'Weihnachten Medien folgen',template:'',kind:'',page:1,planning:true});assert.equal(planningSearch.items[0].id,draftQuestion.fragen_id);
  const planningGame=await api.creation.createBingoEvent(1,{seriesId:10,title:'Editorial planning only',date:'2032-01-15',time:'',roundCount:1,requestId:randomUUID()});
  let planningEditor=await api.readPreparation(1,planningGame.id);
  const plannedEntries=initialMatchingEntries();plannedEntries[0]={...plannedEntries[0],text:'Santa Baby',keepNumber:false,sameText:false,answerType:'SONG',presentation:{kind:'MEDIA',source:null},plannedQuestion:{questionId:plannedView.id,revision:plannedView.revision}};
  const plannedConfig={version:2,name:'Weihnachtsvorbereitung',publication:'HIDDEN',entries:plannedEntries};
  await api.matching.writeMatching(1,{gameId:planningGame.id,roundId:planningEditor.rounds[0].id,revision:planningEditor.revision,config:plannedConfig});
  const storedPlan=(await api.matching.readMatchingEditor(1,planningGame.id,planningEditor.rounds[0].id)).current as MatchingSet;
  assert.deepEqual(storedPlan.entries[0].plannedQuestion,plannedEntries[0].plannedQuestion);
  await assert.rejects(prisma.$transaction(tx=>api.matching.frozenMatching(tx,planningGame.id,storedPlan)),/nur vorgemerkt/);
  assert.equal(await prisma.bingo_matching_assets.count({where:{game_id:planningGame.id}}),0);
  await prisma.fragen.update({where:{fragen_id:draftQuestion.fragen_id},data:{frage:'Neue redaktionelle Fassung'}});
  planningEditor=await api.readPreparation(1,planningGame.id);
  await assert.rejects(api.matching.writeMatching(1,{gameId:planningGame.id,roundId:planningEditor.rounds[0].id,revision:planningEditor.revision,config:plannedConfig}),/Vorgemerkte Frage geändert/);
  const available=await resolveSource(1,910000),actualMedium=available.media.find(m=>m.variant==='music_original_audio')!;
  const completedEntries=structuredClone(plannedEntries);delete completedEntries[0].plannedQuestion;
  completedEntries[0].presentation={kind:'MEDIA',source:{questionId:available.id,revision:available.revision,mediaId:actualMedium.id,kind:actualMedium.kind,variant:actualMedium.variant}};
  await api.matching.writeMatching(1,{gameId:planningGame.id,roundId:planningEditor.rounds[0].id,revision:planningEditor.revision,config:{...plannedConfig,entries:completedEntries}});
  const completed=(await api.matching.readMatchingEditor(1,planningGame.id,planningEditor.rounds[0].id)).current as MatchingSet;
  assert.equal(completed.entries[0].plannedQuestion,undefined);assert.equal(completed.entries[0].text,'Santa Baby');
  assert.ok((await prisma.$transaction(tx=>api.matching.frozenMatching(tx,planningGame.id,completed))).matching.id);
  let prep=await api.readPreparation(1,game.id);const round=prep.rounds[0];
  const search=await api.sources.searchMatchingSources(910003,game.id,{search:'Synthetische Musikquelle',template:'',kind:'',page:1}),summary=search.items[0];assert.ok(summary);assert.deepEqual(Object.keys(summary).sort(),['answerPreview','id','template','title']);assert.deepEqual(summary.answerPreview,['Blowin’ in the Wind','Bob Dylan']);const source=await resolveSource(910003,summary.id);assert.equal(source.media.length,3);assert.deepEqual(source.answers.map(a=>a.label),['Titel','Interpret','Interpret + Titel']);assert.ok(source.answers.every(a=>!a.text.includes('Nicht akzeptiert')));
  const tts=await api.sources.searchMatchingSources(910003,game.id,{search:'Browser-Sprachausgabe',template:'',kind:'',page:1});const speech=await resolveSource(910003,tts.items[0].id);assert.equal(speech.browserSpeechOnly,true);assert.equal(speech.media.length,0);
  assert.equal((await api.sources.searchMatchingSources(910003,game.id,{search:'Fremde Quelle',template:'',kind:'',page:1})).items.length,0);
  for(const userId of [2,4,5,6])await assert.rejects(api.sources.searchMatchingSources(userId,game.id,{search:'',template:'',kind:'',page:1}));
  for(const variant of ['music_original_audio','music_reverse_audio'])for(const answer of source.answers){
   const m=source.media.find(m=>m.variant===variant)!,entries=initialMatchingEntries();entries[0]={...entries[0],keepNumber:false,sameText:false,text:answer.text,answerKey:answer.key,presentation:{kind:'MEDIA',source:{questionId:source.id,revision:source.revision,mediaId:m.id,variant:m.variant,kind:m.kind}}};
   const config={version:2,name:'Sechs Kombinationen',publication:'HIDDEN',entries};prep=await api.readPreparation(1,game.id);await api.matching.writeMatching(910003,{gameId:game.id,roundId:round.id,revision:prep.revision,config});const saved=(await api.matching.readMatchingEditor(910003,game.id,round.id)).current!;assert.equal(termFor(saved,1),answer.text);assert.equal(saved.version,2);if(saved.version!==2)throw Error('Matching expected');const s=saved.entries[0].presentation;if(s.kind!=='MEDIA'||!s.source?.assetId)throw Error('Asset expected');const asset=await api.matching.readMatchingAsset(910003,game.id,s.source.assetId);assert.ok(asset.bytes.length>44);assert.equal(asset.contentType,'audio/wav');const rangeStart=queries.length;const ranged=await api.matching.readMatchingAsset(910003,game.id,s.source.assetId,'bytes=12-27');assert.equal(ranged.bytes.length,16);assert.deepEqual(Buffer.from(ranged.bytes),Buffer.from(asset.bytes).subarray(12,28));assert.ok(queries.slice(rangeStart).some(q=>/substring\(content from/.test(q)));assert.ok(queries.slice(rangeStart).every(q=>!/SELECT content FROM/.test(q)));
  }
  let editor=await api.matching.readMatchingEditor(910003,game.id,round.id),config=editor.current as MatchingSet;
  // Range changes preserve every other entry and inactive alternatives.
  config={...config,entries:config.entries.map(e=>e.number>=15&&e.number<=26?{...e,keepNumber:false,sameText:true,presentation:{kind:'TEXT' as const,text:`Begriff ${e.number}`}}:e)};
  const oldOther=config.entries.filter(e=>e.number<15||e.number>26);await api.matching.writeMatching(910003,{gameId:game.id,roundId:round.id,revision:editor.revision,config});editor=await api.matching.readMatchingEditor(910003,game.id,round.id);assert.deepEqual((editor.current as MatchingSet).entries.filter(e=>e.number<15||e.number>26),oldOther);
  const concurrent={gameId:game.id,roundId:round.id,revision:editor.revision,config};const results=await Promise.allSettled([api.matching.writeMatching(910003,concurrent),api.matching.writeMatching(910003,{...concurrent,config:{...config,name:'Konkurrierend'}})]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);assert.match(String((results.find(r=>r.status==='rejected') as PromiseRejectedResult).reason),/inzwischen geändert/);
  editor=await api.matching.readMatchingEditor(910003,game.id,round.id);config=editor.current as MatchingSet;
  const forged=structuredClone(config),f=forged.entries[0].presentation;if(f.kind==='MEDIA'&&f.source)f.source.assetId=randomUUID();await assert.rejects(api.matching.writeMatching(910003,{gameId:game.id,roundId:round.id,revision:editor.revision,config:forged}),/nicht berechtigt/);
  await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="white"/><circle cx="160" cy="100" r="55" fill="#bc002d"/></svg>')).png().toFile(join(directory,'flag.png'));
  await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="200"><rect width="320" height="200" fill="white"/><path d="M60 40L200 20L260 85L215 170L95 160L35 90Z" fill="#171717"/></svg>')).png().toFile(join(directory,'outline.png'));
  await runFfmpeg(['-nostdin','-hide_banner','-loglevel','error','-y','-f','lavfi','-i','color=c=yellow:size=320x180:rate=10','-f','lavfi','-i','sine=frequency=330:duration=2','-t','2','-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-metadata','title=Film A',join(directory,'intro.mp4')]);
  await db.query("INSERT INTO pubquiz.antworttyp(antworttyp_id,antworttyp)VALUES(910000,'Matching Text');INSERT INTO pubquiz.fragen(fragen_id,frage,freigegeben,review_status,geltungsbereich,updated_at)VALUES(910010,'Synthetische Flagge',true,'APPROVED','GLOBAL',now()),(910011,'Synthetischer Länderumriss',true,'APPROVED','GLOBAL',now()),(910012,'Gespeicherte Songtextaufnahme',true,'APPROVED','GLOBAL',now()),(910013,'Allgemeines Film-/Serienintro',true,'APPROVED','GLOBAL',now());INSERT INTO pubquiz.antworten(fragen_id,antwort,ist_richtig,antworttyp_id)VALUES(910010,'Japan',true,910000),(910010,'Falsch',false,910000),(910011,'Land A',true,910000),(910012,'Text A',true,910000),(910013,'Film A',true,910000)");
  await db.query("INSERT INTO pubquiz.medien(medien_id,fragen_id,medientyp_id,datei,slot_key)VALUES(910010,910010,910001,$1,'question_image'),(910011,910011,910001,$2,'question_image'),(910012,910012,910000,$3,'lyrics_tts_audio'),(910013,910013,910002,$4,'question_video')",[mediaBase+'flag.png',mediaBase+'outline.png',relative,mediaBase+'intro.mp4']);
  // Filter all eligible, readable sources in PostgreSQL BEFORE the 20/200-row limits.
  await db.query("INSERT INTO pubquiz.frage_vorlagen(vorlage_id,code,name,slide_typ,updated_at)VALUES(910100,'matching_images','Gleicher Name','FRAGE',now()),(910101,'matching_audio','Gleicher Name','FRAGE',now())");
  await db.query("INSERT INTO pubquiz.fragen(fragen_id,frage,vorlage_id,source_vorlage_id,freigegeben,review_status,geltungsbereich,updated_at) SELECT 910100+i,'Matching Pagination '||i,910000,CASE WHEN i<210 THEN 910100 ELSE 910101 END,true,'APPROVED','GLOBAL',now() FROM generate_series(0,259) i");
  await db.query("INSERT INTO pubquiz.medien(medien_id,fragen_id,medientyp_id,datei,slot_key) SELECT 910100+i,910100+i,CASE WHEN i<210 THEN 910001 ELSE 910000 END,CASE WHEN i<210 THEN $1 ELSE $2 END,CASE WHEN i<210 THEN 'question_image' ELSE 'music_original_audio' END FROM generate_series(0,259) i",[mediaBase+'flag.png',relative]);

  await db.query("UPDATE pubquiz.fragen SET frage='Identische 8-Bit-Frage' WHERE fragen_id IN(910310,910311);INSERT INTO pubquiz.antworten(fragen_id,antwort,ist_richtig,antworttyp_id)VALUES(910310,'Song Alpha',true,910000),(910311,'Song Beta',true,910000),(910310,'Falsche Lösung',false,910000)");
  const duplicates=await api.sources.searchMatchingSources(910003,game.id,{search:'Identische 8-Bit-Frage',template:'',kind:'AUDIO',page:1});
  assert.deepEqual(duplicates.items.map(q=>q.answerPreview),[['Song Alpha'],['Song Beta']]);
  assert.equal(duplicates.items[0].title,duplicates.items[1].title);
  await db.query("UPDATE pubquiz.fragen SET frage='Matching Pagination '||(fragen_id-910100) WHERE fragen_id IN(910310,910311)");
  const sqlStart=queries.length;
  const options=await api.sources.listMatchingTemplates(910003,game.id);
  assert.ok(options.some(o=>o.code==='matching_audio'),'template after first200 sources remains available');
  assert.equal(options.filter(o=>o.name==='Gleicher Name').length,2,'same names keep independent stable identities');
  for(let page=1;page<=3;page++){
   const result=await api.sources.searchMatchingSources(910003,game.id,{search:'Matching Pagination',template:'',kind:'AUDIO',page});
   assert.equal(result.items.length,page===3?10:20);assert.equal(result.more,page<3);
   assert.ok(result.items.every(q=>q.id>=910310&&q.id<=910359));
   assert.ok(result.items.every(q=>Object.keys(q).sort().join()==='answerPreview,id,template,title'));
  }
  const byCode=await api.sources.searchMatchingSources(910003,game.id,{search:'Matching Pagination',template:'',templateCode:'matching_audio',kind:'AUDIO',page:1});assert.equal(byCode.items.length,20);
  const wrongBase=await api.sources.searchMatchingSources(910003,game.id,{search:'Matching Pagination',template:'',templateCode:'matching_qa',kind:'',page:1});assert.equal(wrongBase.items.length,0,'effective source template wins over technical base');
  // Query payload excludes heavy media data; accepted text answers are now intentional; WHERE predicates may use relations.
  const reads=queries.slice(sqlStart).filter(q=>/SELECT.*fragen/.test(q));assert.ok(reads.length>=5);
  for(const query of reads){const projection=query.split(/ FROM /i)[0];assert.doesNotMatch(projection,/datei|medien_id|content|bingo_matching_assets/i);}
  await db.query("UPDATE pubquiz.eventreihe_eventarten SET ist_freigeschaltet=false WHERE eventreihe_id=10 AND eventart='QUIZ'");
  try{
   assert.equal((await api.sources.listMatchingTemplates(910003,game.id)).length,0,'Bingo alone does not authorize Quiz metadata');
   assert.equal((await api.sources.searchMatchingSources(910003,game.id,{search:'Matching Pagination',template:'',kind:'',page:1})).items.length,0);
   await assert.rejects(resolveSource(910003,910310),/nicht.*berechtigt/);
  }finally{await db.query("UPDATE pubquiz.eventreihe_eventarten SET ist_freigeschaltet=true WHERE eventreihe_id=10 AND eventart='QUIZ'");}
  await db.query("UPDATE pubquiz.fragen SET freigegeben=false WHERE fragen_id=910310");
  await assert.rejects(resolveSource(910003,910310),/nicht.*berechtigt/);
  assert.equal((await api.sources.searchMatchingSources(910003,game.id,{search:'Matching Pagination',template:'',kind:'AUDIO',page:1})).items[0].id,910311,'fresh approval revocation affects subsequent reads');
  const otherEntries=initialMatchingEntries().map(e=>e.number<=75?{...e,keepNumber:false,sameText:true,presentation:{kind:'TEXT' as const,text:`Thema ${e.number}`}}:e);
  for(const [number,search,variant] of [[1,'Synthetische Flagge','question_image'],[2,'Synthetischer Länderumriss','question_image'],[3,'Gespeicherte Songtextaufnahme','lyrics_tts_audio'],[4,'Synthetische Musikquelle','music_bitcrush_audio'],[5,'Allgemeines Film-/Serienintro','question_video']] as const){const summary=(await api.sources.searchMatchingSources(910003,game.id,{search,template:'',kind:'',page:1})).items[0],q=await resolveSource(910003,summary.id),m=q.media.find(m=>m.variant===variant)!;assert.ok(m);assert.equal(q.browserSpeechOnly,false,'stored image/video/audio is not browser-only speech');const answer=q.answers[0];otherEntries[number-1]={...otherEntries[number-1],keepNumber:false,sameText:false,text:number===4?'8-Bit':answer.text,answerKey:number===4?'custom':answer.key,presentation:{kind:'MEDIA',source:{questionId:q.id,revision:q.revision,mediaId:m.id,variant:m.variant,kind:m.kind}}};}
  prep=await api.readPreparation(1,game.id);const second=prep.rounds[1];await api.matching.writeMatching(910003,{gameId:game.id,roundId:second.id,revision:prep.revision,config:{version:2,name:'Gemischte Medien',publication:'HIDDEN',entries:otherEntries}});
  prep=await api.readPreparation(1,game.id);await api.writePreparation(1,{gameId:game.id,expectedSeriesId:10,revision:prep.revision,operation:'generate',roundId:second.id,count:7,requestId:randomUUID()});
  // Immutable retained copy survives source edit/archive/deletion. New source selection does not.
  const frozenBefore=JSON.stringify(config);await db.query("UPDATE pubquiz.frage_antwortfeld_loesungen SET loesung_text='Geänderte Quelle' WHERE antwortfeld_id=910001");assert.equal(JSON.stringify((await api.matching.readMatchingEditor(910003,game.id,round.id)).current),frozenBefore);
  await db.query("UPDATE pubquiz.fragen SET ist_archiviert=true WHERE fragen_id=910000");assert.equal((await api.sources.searchMatchingSources(910003,game.id,{search:'Synthetische Musikquelle',template:'',kind:'',page:1})).items.length,0);
  await db.query('DELETE FROM pubquiz.fragen WHERE fragen_id=910000');assert.equal(JSON.stringify((await api.matching.readMatchingEditor(910003,game.id,round.id)).current),frozenBefore);
  prep=await api.readPreparation(1,game.id);
  await assert.rejects(api.writePreparation(1,{gameId:game.id,expectedSeriesId:10,revision:prep.revision,operation:'generate',roundId:round.id,count:1,requestId:randomUUID()}),/mindestens 10 pt/);
  assert.equal((await api.readPreparation(1,game.id)).rounds[0].cardCount,0,'oversized combination never persists partial cards');
  config={...config,entries:config.entries.map(e=>e.number===1?{...e,answerKey:'custom',text:'Dylan'}:e)};
  await api.matching.writeMatching(910003,{gameId:game.id,roundId:round.id,revision:prep.revision,config});
  prep=await api.readPreparation(1,game.id);const generated=await api.writePreparation(1,{gameId:game.id,expectedSeriesId:10,revision:prep.revision,operation:'generate',roundId:round.id,count:100,requestId:randomUUID()});prep=await api.readPreparation(1,game.id);
  const print=await api.readExport(1,game.id,generated.seriesId!,1,100);assert.equal(print.snapshot.version,3);assert.deepEqual(JSON.parse(JSON.stringify(print.snapshot.version===3?print.snapshot.terms:null)),JSON.parse(JSON.stringify(config)));assert.ok(print.cards.some(c=>c.cells.flat().includes(1)));const pdf=await pdfApi.createCardsPdf(JSON.parse(JSON.stringify(print.snapshot)),JSON.parse(JSON.stringify(print.cards.slice(0,4))),'duplex');assert.ok(pdf.length>1000);
  await assert.rejects(api.matching.writeMatching(910003,{gameId:game.id,roundId:round.id,revision:prep.revision,config:{...config,entries:config.entries.map(e=>e.number===1?{...e,text:'Umbenannt'}:e)}}),/Kartenbegriffe/);
  const runId=(await api.eventRun.startEventRun(910003,{gameId:game.id,expectedSeriesId:10,preparationRevision:prep.revision,requestId:randomUUID()})).runId;
  const view=()=>api.eventRun.readEventModeration(910003,game.id,runId),send=async(command:Parameters<Api['eventRun']['commandEventRun']>[1]['command'])=>{const v=await view();return api.eventRun.commandEventRun(910003,{gameId:game.id,runId,requestId:randomUUID(),revision:v.live!.revision,command});};
  const started=(await view()).live!;assert.ok(started.round.matching);assert.equal(started.round.terms,undefined);assert.equal(JSON.stringify(started.state.frozen).includes('entries'),false);
  await send({kind:'draw',number:1});let live=(await view()).live!;assert.equal(live.matchingEntry?.number,1);assert.deepEqual(live.matchingDrawTerms,{1:live.matchingEntry!.text});const key=live.audienceKey;
  const audience=await api.eventRun.readEventAudience(910003,key);assert.ok(audience.content&&audience.content.kind==='AUDIO');assert.equal(audience.matchingTerms,undefined,'mixed number/term cards retain the existing board');assert.equal(audience.draws[0].number,1);assert.equal(JSON.stringify(audience).includes('Bob Dylan'),false);assert.equal(JSON.stringify(audience).includes('Blowin'),false);assert.equal(JSON.stringify(audience).includes('source_question'),false);
  const drawId=live.state.run.rounds[0].draws[0].id;
  for(const action of ['PLAY','PAUSE','REPLAY'] as const){await send({kind:'playback',drawId,action});live=(await view()).live!;assert.equal(live.state.playback?.action,action);assert.equal(live.state.run.rounds[0].draws.length,1);}
  await send({kind:'reveal',drawId});assert.equal((await api.eventRun.readEventAudience(910003,key)).content?.kind,'AUDIO');
  await send({kind:'pause'});await assert.rejects(send({kind:'playback',drawId,action:'PLAY'}),/RUN_NOT_RUNNING/);await send({kind:'resume'});
  await send({kind:'correct',drawId,number:2,reason:'Synthetische Korrektur'});await assert.rejects(send({kind:'playback',drawId,action:'PLAY'}),/MEDIA_NOT_PLAYABLE/);assert.equal((await view()).live!.state.playback,undefined);
  queries.length=0;const corrected=(await view()).live!;assert.deepEqual(corrected.matchingDrawTerms,{2:corrected.matchingEntry!.text});const matchingReads=queries.filter(q=>/FROM pubquiz\.bingo_term_sets/.test(q));assert.equal(matchingReads.length,1,'one current-entry and draw-history projection');assert.match(matchingReads[0],/SELECT config->'entries'->\(.+::int\) AS entry,[\s\S]+AS terms\s+FROM pubquiz\.bingo_term_sets/);assert.ok(queries.every(q=>!/bingo_matching_assets/.test(q)),'full status refresh never loads frozen media');
  queries.length=0;await api.polling.readPollVersion(910003,{mode:'moderation',gameId:game.id,runId});assert.ok(queries.every(q=>!/bingo_matching_assets|bingo_term_sets|term_snapshot|round_snapshot/.test(q)));
  await send({kind:'closeRound'});await send({kind:'startRound',roundId:second.id,preparationRevision:(await view()).preparationRevision});assert.equal((await view()).live!.state.run.rounds[1].draws.length,0);const emptyTheme=await api.eventRun.readEventAudience(910003,key);assert.equal(emptyTheme.matchingTerms?.count,0);assert.deepEqual(emptyTheme.draws,[]);
  assert.equal(emptyTheme.playback,undefined);
  for(const [number,kind] of [[1,'IMAGE'],[2,'IMAGE'],[3,'AUDIO'],[4,'AUDIO'],[5,'VIDEO']] as const){
   await send({kind:'draw',number});
   const current=await api.eventRun.readEventAudience(910003,key);
   const internal=(await view()).live!.state.run.rounds[1].draws.at(-1)!;
   assert.equal(current.content?.kind,kind);
   assert.equal(internal.number,number);
   assert.ok(current.playback);
   assert.equal(current.playback.drawId,internal.id);
   assert.equal(current.playback.restartId,internal.id);
   assert.equal(current.playback.action,'PLAY');
   assert.equal(current.playback.autoplay,true);
   assert.equal(current.playback.position,0);
   assert.equal(current.matchingTerms?.count,number);
   assert.equal(current.matchingTerms?.drawId,internal.id);
   assert.deepEqual(current.draws,[]);
   assert.deepEqual(current.labels,{});
  }
  live=(await view()).live!;const videoEntry=live.matchingEntry!;assert.equal(videoEntry.presentation.kind,'MEDIA');if(videoEntry.presentation.kind==='MEDIA'){const asset=await api.matching.readMatchingAsset(910003,game.id,videoEntry.presentation.source!.assetId!);assert.equal(asset.contentType,'video/mp4');assert.equal(Buffer.from(asset.bytes).includes(Buffer.from('Film A')),false,'solution metadata removed');}
  const card=live.cards[0];for(const number of card.cells[0])if(!(await view()).live!.state.run.rounds[1].draws.some(d=>d.number===number))await send({kind:'draw',number:number!});
  live=(await view()).live!;const callId=randomUUID();await api.eventRun.commandEventRun(910003,{gameId:game.id,runId,requestId:callId,revision:live.revision,command:{kind:'check',cardId:card.id,context:live.callContext}});await send({kind:'decideCheck',checkId:callId,action:'CONFIRM',reason:'Synthetische vollständige Linie'});
  const currentRound=(await view()).live!.state.run.rounds[1],changed=currentRound.draws.find(d=>d.number===card.cells[0][0])!,replacement=Array.from({length:75},(_,i)=>i+1).find(n=>!currentRound.draws.some(d=>d.number===n))!;await send({kind:'correct',drawId:changed.id,number:replacement,reason:'Historische Prüfung'});assert.equal((await view()).live!.blocked,true);await send({kind:'decideCheck',checkId:callId,action:'REVOKE',reason:'Nachprüfung bestätigt Korrektur'});
  await send({kind:'closeRound'});await send({kind:'end'});assert.equal((await view()).live!.state.run.status,'ENDED');
  // New opt-in Sonderbingo uses the same real snapshots, cards and journal.
  await db.query("INSERT INTO pubquiz.medien(medien_id,fragen_id,medientyp_id,datei,slot_key) VALUES(919001,910012,910000,$1,'question_audio'),(919002,910010,910001,$2,'pixel_result_image')",[relative,mediaBase+'flag.png']);
  await db.query("INSERT INTO pubquiz.fragen(fragen_id,frage,freigegeben,review_status,geltungsbereich,updated_at) VALUES(919000,'Sonderbingo synthetic music',true,'APPROVED','GLOBAL',now())");
  await db.query("INSERT INTO pubquiz.medien(medien_id,fragen_id,medientyp_id,datei,slot_key) VALUES(919010,919000,910000,$1,'music_original_audio'),(919011,919000,910000,$2,'music_reverse_audio'),(919012,919000,910000,$3,'music_bitcrush_audio')",[relative,mediaBase+'reverse.wav',mediaBase+'bitcrush.wav']);
  const specialGame=await api.creation.createBingoEvent(1,{seriesId:10,title:'Sonderbingo six variants synthetic',date:'2028-07-15',time:'',roundCount:1,requestId:randomUUID()});
  let specialPrep=await api.readPreparation(1,specialGame.id);const specialRound=specialPrep.rounds[0];
  const variants=[['music_original_audio',919000],['music_reverse_audio',919000],['music_bitcrush_audio',919000],['lyrics_tts_audio',910012],['pixel_result_image',910010],['question_audio',910012]] as const;
  const entries=initialMatchingEntries();
  for(let i=0;i<75;i++){
   const [variant,question]=variants[i%6],view=await resolveSource(1,question),media=view.media.find(m=>m.variant===variant);assert.ok(media,variant);
   entries[i]={number:i+1,keepNumber:false,sameText:false,text:`Begriff ${i+1}`,answerKey:'custom',presentation:{kind:'MEDIA',source:{questionId:question,revision:view.revision,mediaId:media.id,variant,kind:media.kind}}};
  }
  const specialConfig:MatchingSet={version:2,name:'Weihnachten',publication:'HIDDEN',special:{motto:'Weihnachten',delaySeconds:3,imageSeconds:20},entries};
  await api.matching.writeMatching(1,{gameId:specialGame.id,roundId:specialRound.id,revision:specialPrep.revision,config:{...specialConfig,entries:initialMatchingEntries()}});
  specialPrep=await api.readPreparation(1,specialGame.id);
  await assert.rejects(api.writePreparation(1,{gameId:specialGame.id,expectedSeriesId:10,revision:specialPrep.revision,operation:'generate',roundId:specialRound.id,count:12,requestId:randomUUID()}),/Kartenbegriff fehlt/);
  const printDraft:MatchingSet={...specialConfig,entries:initialMatchingEntries().map(e=>e.number<=75?{...e,keepNumber:false,text:`Begriff ${e.number}`,presentation:{kind:'TEXT',text:`Begriff ${e.number}`}}:e)};
  await api.matching.writeMatching(1,{gameId:specialGame.id,roundId:specialRound.id,revision:specialPrep.revision,config:printDraft});
  specialPrep=await api.readPreparation(1,specialGame.id);
  const specialCards=await api.writePreparation(1,{gameId:specialGame.id,expectedSeriesId:10,revision:specialPrep.revision,operation:'generate',roundId:specialRound.id,count:12,requestId:randomUUID()});
  specialPrep=await api.readPreparation(1,specialGame.id);
  const beforeMedia=await api.readExport(1,specialGame.id,specialCards.seriesId!,1,12);
  await assert.rejects(api.eventRun.startEventRun(1,{gameId:specialGame.id,expectedSeriesId:10,preparationRevision:specialPrep.revision,requestId:randomUUID()}),/Kugel 1/);
  await api.matching.writeMatching(1,{gameId:specialGame.id,roundId:specialRound.id,revision:specialPrep.revision,config:specialConfig});
  // Thirty browser-speech sources extend only presentation; printed cards stay frozen.
  const mediaBeforeSpeech=(await api.matching.readMatchingEditor(1,specialGame.id,specialRound.id)).current as MatchingSet;
  const speechConfig={templateData:{kind:'TRANSLATION_READ_ALOUD',translation:'  Synthetic exact text\nSecond line  ',targetLanguage:'de',voiceId:'default',speed:1}};
  await db.query("INSERT INTO pubquiz.fragen(fragen_id,frage,freigegeben,review_status,geltungsbereich,updated_at,template_config_json) VALUES(920000,'Speech synthetic source',false,'DRAFT','GLOBAL',now(),$1::jsonb)",[JSON.stringify(speechConfig)]);
  await assert.rejects(resolveSource(1,920000),/nicht freigegeben/);
  await db.query("UPDATE pubquiz.fragen SET freigegeben=true,review_status='APPROVED' WHERE fragen_id=920000");
  const speechView=await resolveSource(1,920000);assert.ok(speechView.speech);assert.equal(speechView.speech.text,speechConfig.templateData.translation);
  const speechViews=new Map<number,typeof speechView>([[920000,speechView]]);
  for(let id=920001;id<=920029;id++){
   await db.query("INSERT INTO pubquiz.fragen(fragen_id,frage,freigegeben,review_status,geltungsbereich,updated_at,template_config_json) VALUES($1,'Speech synthetic source',true,'APPROVED','GLOBAL',now(),$2::jsonb)",[id,JSON.stringify(speechConfig)]);
   speechViews.set(id,await resolveSource(1,id));
  }
  let speechIndex=0;
  const withSpeech:MatchingSet={...mediaBeforeSpeech,entries:mediaBeforeSpeech.entries.map(e=>{
   if(!(e.number>=31&&e.number<=45||e.number>=61&&e.number<=75))return e;
   const questionId=920000+speechIndex++,source=speechViews.get(questionId)!;
   return {...e,answerType:e.number<46?'SONG':'FILM',presentation:{kind:'SPEECH',source:{questionId,revision:source.revision,speech:source.speech!}}};
  })};
  const speechPrep=await api.readPreparation(1,specialGame.id);
  const forgedSpeech=structuredClone(withSpeech);if(forgedSpeech.entries[30].presentation.kind==='SPEECH')forgedSpeech.entries[30].presentation.source.speech.text='FORGED';
  await assert.rejects(api.matching.writeMatching(1,{gameId:specialGame.id,roundId:specialRound.id,revision:speechPrep.revision,config:forgedSpeech}),/Vorlesequelle/);
  queries.length=0;
  await api.matching.writeMatching(1,{gameId:specialGame.id,roundId:specialRound.id,revision:speechPrep.revision,config:withSpeech});
  assert.equal(queries.filter(q=>q.includes('FROM "pubquiz"."fragen"')).length,2,'one bounded question read per independent validation transaction');
  assert.equal(queries.filter(q=>q.includes('FROM pubquiz.bingo_matching_assets')).length,2,'one retained asset metadata read per transaction');
  await assert.rejects(api.matching.writeMatching(1,{gameId:specialGame.id,roundId:specialRound.id,revision:speechPrep.revision,config:withSpeech}),/inzwischen/);
  const speechStored=(await api.matching.readMatchingEditor(1,specialGame.id,specialRound.id)).current as MatchingSet;
  assert.equal(speechStored.entries.filter(e=>e.presentation.kind==='SPEECH').length,30);
  const speechPrint=await api.readExport(1,specialGame.id,specialCards.seriesId!,1,12);assert.deepEqual(speechPrint.cards,beforeMedia.cards);assert.deepEqual(speechPrint.snapshot,beforeMedia.snapshot);
  await db.query("UPDATE pubquiz.fragen SET ist_archiviert=true WHERE fragen_id BETWEEN 920000 AND 920029");
  await api.matching.writeMatching(1,{gameId:specialGame.id,roundId:specialRound.id,revision:(await api.readPreparation(1,specialGame.id)).revision,config:speechStored});
  const savedSpecial=(await api.matching.readMatchingEditor(1,specialGame.id,specialRound.id)).current as MatchingSet;
  assert.deepEqual(savedSpecial.special,specialConfig.special);
  await assert.rejects(prisma.$transaction(tx=>api.matching.frozenMatching(tx,specialGame.id,{...savedSpecial,entries:savedSpecial.entries.map(e=>e.number===75?{...e,keepNumber:true}:e)})),/Kugel 75/);
  specialPrep=await api.readPreparation(1,specialGame.id);
  const specialPrint=await api.readExport(1,specialGame.id,specialCards.seriesId!,1,12);
  assert.deepEqual(JSON.parse(JSON.stringify('terms' in specialPrint.snapshot?specialPrint.snapshot.terms:null)),JSON.parse(JSON.stringify(printDraft)));
  assert.deepEqual(specialPrint.cards,beforeMedia.cards,'media completion preserves card IDs, codes and cells');
  assert.deepEqual(specialPrint.snapshot,beforeMedia.snapshot,'printed snapshot stays byte-for-byte unchanged');
  const specialPdf=await pdfApi.createCardsPdf(specialPrint.snapshot,specialPrint.cards,'duplex');assert.ok(specialPdf.length>1000);
  const specialRun=(await api.eventRun.startEventRun(1,{gameId:specialGame.id,expectedSeriesId:10,preparationRevision:specialPrep.revision,requestId:randomUUID()})).runId;
  const specialView=()=>api.eventRun.readEventModeration(1,specialGame.id,specialRun);
  const specialSend=async(command:Parameters<Api['eventRun']['commandEventRun']>[1]['command'])=>{const v=await specialView();return api.eventRun.commandEventRun(1,{gameId:specialGame.id,runId:specialRun,requestId:randomUUID(),revision:v.live!.revision,command});};
  for(let number=1;number<=6;number++){
   await specialSend({kind:'draw',number});const v=(await specialView()).live!,audience=await api.eventRun.readEventAudience(1,v.audienceKey);
   assert.equal(audience.special?.media?.kind,number===5?'IMAGE':'AUDIO');assert.equal(audience.special?.count,number);assert.deepEqual(audience.draws,[]);assert.deepEqual(audience.labels,{});assert.equal(audience.content,undefined);
   assert.doesNotMatch(JSON.stringify(audience),/Begriff|questionId|answerKey|Bob Dylan|Blowin/);
   const before=JSON.stringify(v.state.run.rounds[0].draws),draw=v.state.run.rounds[0].draws.at(-1)!;
   await specialSend({kind:'playback',drawId:draw.id,action:'REPLAY'});assert.equal(JSON.stringify((await specialView()).live!.state.run.rounds[0].draws),before);
  }
  await specialSend({kind:'draw',number:31});
  const speechLive=(await specialView()).live!,speechAudience=await api.eventRun.readEventAudience(1,speechLive.audienceKey);
  assert.equal(speechAudience.special?.media?.kind,'SPEECH');
  if(speechAudience.special?.media?.kind==='SPEECH')assert.equal(speechAudience.special.media.speech.text,speechConfig.templateData.translation);
  assert.doesNotMatch(JSON.stringify(speechAudience),/Begriff|questionId|answerKey|920000/);
  const speechDraw=speechLive.state.run.rounds[0].draws.at(-1)!;
  await specialSend({kind:'playback',drawId:speechDraw.id,action:'REPLAY'});
  assert.deepEqual((await specialView()).live!.state.run.rounds[0].draws,speechLive.state.run.rounds[0].draws);
  const specialCard=(await specialView()).live!.cards[0];
  for(const number of specialCard.cells[0])if(!(await specialView()).live!.state.run.rounds[0].draws.some(d=>d.number===number))await specialSend({kind:'draw',number:number!});
  const sv=(await specialView()).live!;await specialSend({kind:'check',cardId:specialCard.id,context:sv.callContext});const checked=(await specialView()).live!.state.checks!.at(-1)!;assert.ok(checked.original.lines.length>=1);
  assert.equal(termFor(savedSpecial,specialCard.cells[0][0]!),`Begriff ${specialCard.cells[0][0]}`);
  await specialSend({kind:'closeRound'});await specialSend({kind:'end'});
  console.info('Sonderbingo: six slots -> retained mapping -> numeric cards/duplex PDF -> automatic cue -> replay -> unchanged numeric proof, no audience solutions PASS');

  const p=await api.readPreparation(1,game.id);await assert.rejects(api.matching.readMatchingEditor(5,game.id,p.rounds[0].id));await assert.rejects(api.matching.readMatchingEditor(910003,game.id,randomUUID()));
  await db.query('DELETE FROM pubquiz.benutzer_reihenrollen WHERE benutzer_id=910003 AND eventreihe_id=10');await assert.rejects(api.matching.readMatchingEditor(910003,game.id,round.id));await assert.rejects(api.matching.writeMatching(910003,{gameId:game.id,roundId:round.id,revision:p.revision,config}));await db.query("INSERT INTO pubquiz.benutzer_reihenrollen(benutzer_id,eventreihe_id,rolle)VALUES(910003,10,'EVENT_MANAGER');UPDATE pubquiz.eventreihe_eventarten SET ist_freigeschaltet=false WHERE eventreihe_id=10 AND eventart='BINGO'");await assert.rejects(api.matching.readMatchingEditor(910003,game.id,round.id));await db.query("UPDATE pubquiz.eventreihe_eventarten SET ist_freigeschaltet=true WHERE eventreihe_id=10 AND eventart='BINGO'");
  console.info('Matching: six independent music combinations, actual media retention, source lifecycle, ranges/90, concurrency, PDF, immutable cards, lean polling, playback/correction/pause/end and authorization PASS');
 }finally{assert.ok(directory.startsWith(resolve('public/medien')+sep));rmSync(directory,{recursive:true,force:true});}
}
