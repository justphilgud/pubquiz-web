import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {PDFDocument} from 'pdf-lib';
import type {Client} from 'pg';
import {initialMatchingEntries,parseMatchingSet} from '@/app/bingo/preparation/matching';
type Api=typeof import('@/app/bingo/preparation/repository.server')&{
 creation:typeof import('@/app/bingo/eventCreation.server');cardSet:typeof import('@/app/bingo/preparation/cardSetRead.server');cardSetWrite:typeof import('@/app/bingo/preparation/cardSetRepository.server');cardSetPdf:typeof import('@/app/bingo/preparation/cardSetPdf.server');
 eventRun:typeof import('@/app/bingo/live/eventRepository.server');terms:typeof import('@/app/bingo/preparation/termRepository.server');
};
export async function exerciseCardSet(db:Client,api:Api){
 const before=(await db.query('SELECT id,cells,printed_code,layout_hash FROM pubquiz.bingo_cards ORDER BY id')).rows;
 const created=await api.creation.createBingoEvent(1,{seriesId:10,title:'SRA3 Abendkartensatz',date:'2028-02-15',time:'',roundCount:3,defaultCardCount:13,requestId:randomUUID()});
 let view=await api.cardSet.readCardSet(1,created.id);assert.equal(view.config.version,1);if(view.config.version!==1)throw Error('legacy fixture');assert.equal(view.config.defaultCount,13);assert.equal(view.rounds.length,3);
 const last=view.rounds.at(-1)!;
 const terms={version:1,name:'Musik',publication:'DIRECT',entries:Array.from({length:75},(_,i)=>({number:i+1,text:`Band ${i+1}`}))};
 await api.terms.writeRoundTerms(1,{gameId:created.id,roundId:last.id,revision:view.revision,config:terms});view=await api.cardSet.readCardSet(1,created.id);
 const config={version:2,format:'SRA3',defaultSheets:1,wildcardSheets:1,rounds:view.rounds.map((r,i)=>({id:r.id,selected:i!==1,sheets:i===2?2:null}))};
 const command=()=>({gameId:created.id,expectedSeriesId:10,revision:view.revision,config,requestId:randomUUID()});
 const count=async()=>Number((await db.query('SELECT count(*) n FROM pubquiz.bingo_cards c JOIN pubquiz.bingo_card_series s ON s.id=c.series_id WHERE s.game_id=$1',[created.id])).rows[0].n);
 await api.cardSetWrite.writeCardSet(1,{...command(),operation:'save'});assert.equal(await count(),0,'selection/save never generates');
 view=await api.cardSet.readCardSet(1,created.id);
 const request={...command(),operation:'prepare'};
 for(const user of [2,4,5,6])await assert.rejects(api.cardSetWrite.writeCardSet(user,request));
 const prepared=await api.cardSetWrite.writeCardSet(1,request);assert.ok(prepared.setId);await api.cardSetWrite.writeCardSet(1,request);assert.equal(await count(),48);
 const saved=await api.cardSetPdf.readCardSetPrint(1,created.id,prepared.setId!);assert.equal(saved.sections.length,3);assert.deepEqual(saved.sections.map(s=>s.cards.length),[12,24,12]);const wildcardPrint=saved.sections.at(-1)!.section.snapshot;assert.equal((wildcardPrint.version===3||wildcardPrint.version===4)?wildcardPrint.wildcardHeading:undefined,'Wildcard');assert.deepEqual(wildcardPrint.version===3?wildcardPrint.terms:null,terms);
 const wc=saved.sections.at(-1)!.cards[0];assert.match(wc.shortCode!,/^\d{2}-\d{2}-[1-9]-00-\d{3}$/);assert.equal(await api.eventRun.resolveEveningCard(1,created.id,wc.shortCode!),wc.id);await assert.rejects(api.eventRun.resolveEveningCard(1,created.id,wc.shortCode!.slice(3)));
 const described=(await api.cardSet.readCardSet(1,created.id)).sets.find(s=>s.id===prepared.setId)!;
 assert.deepEqual(described.contents,saved.manifest.sections.map(s=>({label:s.label,cards:s.cardIds.length,wildcard:s.wildcard})),'list describes frozen selected sections');
 assert.match(described.fileName,/runden-1-3-plus-12-wildcards-48-karten-sra3/);
 const firstCard=saved.sections[0].cards[0];assert.match(firstCard.shortCode!,/^\d{2}-\d{2}-[1-9]-01-\d{3}$/);assert.equal(await api.eventRun.resolveEveningCard(1,created.id,firstCard.shortCode!),firstCard.id);
 const pdf=await api.cardSetPdf.createCardSetPdf(1,created.id,prepared.setId!);const document=await PDFDocument.load(pdf);assert.equal(document.getPageCount(),8);
 for(const page of document.getPages()){assert.ok(Math.abs(page.getWidth()*25.4/72-320)<.001);assert.ok(Math.abs(page.getHeight()*25.4/72-450)<.001);assert.deepEqual(page.getTrimBox(),page.getMediaBox());assert.deepEqual(page.getBleedBox(),page.getMediaBox());}
 mkdirSync('output/pdf',{recursive:true});writeFileSync('output/pdf/bingo-abendkartensatz-sra3.pdf',pdf);
 await api.cardSetPdf.createCardSetPdf(1,created.id,prepared.setId!);assert.equal(await count(),48,'repeat downloads are read-only');
 view=await api.cardSet.readCardSet(1,created.id);
 await api.cardSetWrite.writeCardSet(1,{...command(),operation:'prepare'});assert.equal(await count(),48,'new manifest reuses stock');
 view=await api.cardSet.readCardSet(1,created.id);
 const higher={...config,defaultSheets:2};await assert.rejects(api.cardSetWrite.writeCardSet(1,{...command(),config:higher,operation:'prepare'}),/Zusatzkarten/);assert.equal(await count(),48);
 const extra={...command(),operation:'extra',roundId:view.rounds[0].id,wildcard:false,count:12};await api.cardSetWrite.writeCardSet(1,extra);await api.cardSetWrite.writeCardSet(1,extra);assert.equal(await count(),60);
 view=await api.cardSet.readCardSet(1,created.id);await api.cardSetWrite.writeCardSet(1,{...command(),config:higher,operation:'prepare'});assert.equal(await count(),60);
 const wildcardSeries=(await db.query('SELECT series_id FROM pubquiz.bingo_wildcard_series WHERE game_id=$1',[created.id])).rows[0].series_id;
 view=await api.cardSet.readCardSet(1,created.id);
 await api.cardSetWrite.writeCardSet(1,{...command(),operation:'extra',roundId:last.id,wildcard:true,count:504});
 assert.equal((await api.cardSet.readCardSet(1,created.id)).wildcardStock,516,'wildcard extras split atomically into immutable chunks');
 assert.equal((await db.query('SELECT count(*)::int n FROM pubquiz.bingo_wildcard_series WHERE game_id=$1',[created.id])).rows[0].n,3);
 assert.deepEqual((await api.cardSetPdf.readCardSetPrint(1,created.id,prepared.setId!)).sections.map(s=>s.cards.map(c=>c.id)),saved.sections.map(s=>s.cards.map(c=>c.id)),'extra stock never changes an existing print set');
 await assert.rejects(db.query('INSERT INTO pubquiz.bingo_round_series(game_id,round_id,series_id) VALUES($1,$2,$3)',[created.id,view.rounds[0].id,wildcardSeries]));
 await assert.rejects(db.query('UPDATE pubquiz.bingo_evening_card_sets SET request_hash=request_hash WHERE id=$1',[prepared.setId]));
 await assert.rejects(db.query('DELETE FROM pubquiz.bingo_wildcard_series WHERE series_id=$1',[wildcardSeries]));
 const start=await api.eventRun.startEventRun(1,{gameId:created.id,requestId:randomUUID(),expectedSeriesId:10,preparationRevision:(await api.readPreparation(1,created.id)).revision});
 const active=await api.eventRun.readEventModeration(1,created.id,start.runId);
 assert.equal(active.frozenDecks.some(d=>d.wildcard),false,'first round never includes final-round wildcards');
 view=await api.cardSet.readCardSet(1,created.id);
 await assert.rejects(api.cardSetWrite.writeCardSet(1,{...command(),operation:'extra',roundId:last.id,wildcard:true,count:12}),/laufenden/);
 const preserved=(await db.query('SELECT id,cells,printed_code,layout_hash FROM pubquiz.bingo_cards WHERE NOT series_id IN (SELECT id FROM pubquiz.bingo_card_series WHERE game_id=$1) ORDER BY id',[created.id])).rows;assert.deepEqual(preserved,before);
 const sheetGame=await api.creation.createBingoEvent(1,{seriesId:10,title:'Druckbögen E2E',date:'2029-02-15',time:'19:00',roundCount:2,defaultSheets:1,requestId:randomUUID()});
 let sheetView=await api.cardSet.readCardSet(1,sheetGame.id);assert.equal(sheetView.config.version,2);
 const sheetLast=sheetView.rounds[1];await api.terms.writeRoundTerms(1,{gameId:sheetGame.id,roundId:sheetLast.id,revision:sheetView.revision,config:terms});sheetView=await api.cardSet.readCardSet(1,sheetGame.id);
 const sheetConfig={version:2,format:'SRA3',defaultSheets:1,wildcardSheets:1,rounds:sheetView.rounds.map((r,i)=>({id:r.id,selected:true,sheets:i===1?2:null}))};
 const sheetCommand=()=>({gameId:sheetGame.id,expectedSeriesId:10,revision:sheetView.revision,requestId:randomUUID(),operation:'prepare',config:sheetConfig});
 const sheetResult=await api.cardSetWrite.writeCardSet(1,sheetCommand()),sheetPrint=await api.cardSetPdf.readCardSetPrint(1,sheetGame.id,sheetResult.setId!);
 assert.deepEqual(sheetPrint.sections.map(s=>s.cards.length),[12,24,12]);assert.equal(sheetPrint.manifest.version,2);
 const codes=sheetPrint.sections.flatMap(s=>s.cards.map(c=>c.shortCode!));assert.equal(new Set(codes).size,48);assert.ok(codes.every(c=>/^29-02-1-\d{2}-\d{3}$/.test(c)));
 const sheetPdf=await api.cardSetPdf.createCardSetPdf(1,sheetGame.id,sheetResult.setId!);assert.equal((await PDFDocument.load(sheetPdf)).getPageCount(),8);
 sheetView=await api.cardSet.readCardSet(1,sheetGame.id);
 const a4=await api.cardSetWrite.writeCardSet(1,{...sheetCommand(),config:{...sheetConfig,format:'A4'}}),a4Pdf=await api.cardSetPdf.createCardSetPdf(1,sheetGame.id,a4.setId!);
 for(const p of (await PDFDocument.load(a4Pdf)).getPages()){assert.ok(Math.abs(p.getWidth()*25.4/72-210)<.001);assert.ok(Math.abs(p.getHeight()*25.4/72-297)<.001);}
 assert.equal((await db.query('SELECT count(*)::int n FROM pubquiz.bingo_cards c JOIN pubquiz.bingo_card_series s ON s.id=c.series_id WHERE s.game_id=$1',[sheetGame.id])).rows[0].n,48);
 await api.cardSetPdf.createCardSetPdf(1,sheetGame.id,a4.setId!);
 const sheetRun=await api.eventRun.startEventRun(1,{gameId:sheetGame.id,requestId:randomUUID(),expectedSeriesId:10,preparationRevision:(await api.readPreparation(1,sheetGame.id)).revision});
 const sheetLive=(await api.eventRun.readEventModeration(1,sheetGame.id,sheetRun.runId)).live!;assert.equal(sheetLive.codeContext?.round_number,1);
 await assert.rejects(api.eventRun.commandEventRun(1,{gameId:sheetGame.id,runId:sheetRun.runId,requestId:randomUUID(),revision:sheetLive.revision,command:{kind:'check',cardId:sheetPrint.sections[2].cards[0].id,context:sheetLive.callContext}}),/WILDCARD_CONTENT_CONFLICT/);
 const compatible=await api.creation.createBingoEvent(1,{seriesId:10,title:'Kompatible Wildcard',date:'2029-03-15',time:'',roundCount:2,defaultSheets:1,requestId:randomUUID()});
 const compatibleView=await api.cardSet.readCardSet(1,compatible.id),compatibleConfig={version:2,format:'SRA3',defaultSheets:1,wildcardSheets:1,rounds:compatibleView.rounds.map(r=>({id:r.id,selected:true,sheets:null}))};
 const compatibleSet=await api.cardSetWrite.writeCardSet(1,{gameId:compatible.id,expectedSeriesId:10,revision:compatibleView.revision,requestId:randomUUID(),operation:'prepare',config:compatibleConfig});
 const compatiblePrint=await api.cardSetPdf.readCardSetPrint(1,compatible.id,compatibleSet.setId!);
 const compatibleRun=await api.eventRun.startEventRun(1,{gameId:compatible.id,requestId:randomUUID(),expectedSeriesId:10,preparationRevision:(await api.readPreparation(1,compatible.id)).revision});
 const compatibleLive=(await api.eventRun.readEventModeration(1,compatible.id,compatibleRun.runId)).live!,compatibleCard=compatiblePrint.sections[2].cards[0];
 await api.eventRun.commandEventRun(1,{gameId:compatible.id,runId:compatibleRun.runId,requestId:randomUUID(),revision:compatibleLive.revision,command:{kind:'check',cardId:compatibleCard.id,context:compatibleLive.callContext}});
 const checked=(await api.eventRun.readEventModeration(1,compatible.id,compatibleRun.runId)).live!;
 assert.equal(checked.state.checks!.at(-1)!.roundId,compatibleView.rounds[0].id);assert.equal(checked.state.checks!.at(-1)!.cardId,compatibleCard.id);
 assert.ok(!checked.cards.some(c=>c.id===compatibleCard.id),'checking must not mutate frozen deck membership');
 mkdirSync('output/pdf',{recursive:true});writeFileSync('output/pdf/bingo-druckboegen-sra3.pdf',sheetPdf);writeFileSync('output/pdf/bingo-druckboegen-a4.pdf',a4Pdf);
 console.info('Abendkartensatz: defaults, selection, terms, wildcard codes/target, immutable stock, explicit extras, retry and read-only SRA3 export PASS');
 await exerciseNumericWildcards(db,api);
}

async function exerciseNumericWildcards(db:Client,api:Api){
 const created=await api.creation.createBingoEvent(1,{seriesId:10,title:'Numeric wildcard isolation',date:'2030-02-15',time:'19:00',roundCount:3,defaultSheets:1,requestId:randomUUID()});
 let view=await api.cardSet.readCardSet(1,created.id);
 const themed=view.rounds[2].id;
 const themeConfig=parseMatchingSet({version:2,name:'Theme',publication:'DIRECT',entries:initialMatchingEntries({entries:Array.from({length:75},(_,i)=>({number:i+1,text:`Theme ${i+1}`}))})});
 await api.terms.writeRoundTerms(1,{gameId:created.id,roundId:themed,revision:view.revision,config:themeConfig});
 view=await api.cardSet.readCardSet(1,created.id);
 const config={version:3,format:'SRA3',defaultSheets:1,wildcards:13,rounds:view.rounds.map(r=>({id:r.id,selected:true,sheets:null}))};
 const command=()=>({gameId:created.id,expectedSeriesId:10,revision:view.revision,config,requestId:randomUUID()});
 const request={...command(),operation:'prepare'};
 const result=await api.cardSetWrite.writeCardSet(1,request);await api.cardSetWrite.writeCardSet(1,request);
 const printed=await api.cardSetPdf.readCardSetPrint(1,created.id,result.setId!);
 assert.equal(printed.manifest.version,3);assert.deepEqual(printed.sections.map(s=>s.cards.length),[12,12,12,13]);
 const wildcard=printed.sections[3];assert.equal(wildcard.section.label,'Wildcards · alle Zahlenrunden');
 assert.ok(!('terms' in wildcard.section.snapshot)||wildcard.section.snapshot.terms===null);
 const row=(await db.query('SELECT scope,round_id,series_id FROM pubquiz.bingo_wildcard_series WHERE game_id=$1',[created.id])).rows[0];assert.equal(row.scope,'NUMERIC');
 assert.equal((await db.query('SELECT count(*)::int n FROM pubquiz.bingo_round_series WHERE series_id=$1',[row.series_id])).rows[0].n,0,'numeric wildcards are not ordinary cards of the origin round');
 await assert.rejects(db.query('INSERT INTO pubquiz.bingo_round_series(game_id,round_id,series_id)VALUES($1,$2,$3)',[created.id,themed,row.series_id]));
 await assert.rejects(db.query("UPDATE pubquiz.bingo_wildcard_series SET scope='FINAL' WHERE series_id=$1",[row.series_id]));
 const pdf=await api.cardSetPdf.createCardSetPdf(1,created.id,result.setId!);assert.equal((await PDFDocument.load(pdf)).getPageCount(),10);
 view=await api.cardSet.readCardSet(1,created.id);assert.equal(view.numericWildcardStock,13);assert.equal(view.wildcardStock,0);
 for(const user of [2,4,5,6])await assert.rejects(api.cardSetWrite.writeCardSet(user,{...command(),operation:'extra',roundId:themed,wildcard:true,count:1}));
 const extra={...command(),operation:'extra',roundId:themed,wildcard:true,count:1};await api.cardSetWrite.writeCardSet(1,extra);await api.cardSetWrite.writeCardSet(1,extra);
 assert.equal((await api.cardSet.readCardSet(1,created.id)).numericWildcardStock,14);
 assert.deepEqual((await api.cardSetPdf.readCardSetPrint(1,created.id,result.setId!)).sections[3].cards.map(c=>c.id),wildcard.cards.map(c=>c.id));
 // Reuse one genuinely retained synthetic asset from the existing matching suite.
 // Media may be added after printing while all card labels/IDs/codes stay frozen.
 const assetId=randomUUID();
 const asset=(await db.query(`INSERT INTO pubquiz.bingo_matching_assets(id,game_id,source_question_id,source_media_id,source_revision,kind,variant,content_type,sha256,answers,content)
 SELECT $1,$2,source_question_id,source_media_id,source_revision,kind,variant,content_type,sha256,answers,content FROM pubquiz.bingo_matching_assets WHERE kind='AUDIO' ORDER BY created_at LIMIT 1
 RETURNING source_question_id,source_media_id,source_revision,kind,variant`,[assetId,created.id])).rows[0];assert.ok(asset);
 const withMedia=structuredClone(themeConfig);withMedia.entries[0]={...withMedia.entries[0],sameText:false,presentation:{kind:'MEDIA',source:{assetId,questionId:asset.source_question_id,mediaId:asset.source_media_id,revision:asset.source_revision,kind:asset.kind,variant:asset.variant}}};
 const cardsBefore=(await db.query('SELECT c.id,c.cells,c.public_code,c.printed_code FROM pubquiz.bingo_cards c JOIN pubquiz.bingo_card_series s ON s.id=c.series_id WHERE s.game_id=$1 ORDER BY c.id',[created.id])).rows;
 view=await api.cardSet.readCardSet(1,created.id);await api.terms.writeRoundTerms(1,{gameId:created.id,roundId:themed,revision:view.revision,config:withMedia});
 assert.deepEqual((await db.query('SELECT c.id,c.cells,c.public_code,c.printed_code FROM pubquiz.bingo_cards c JOIN pubquiz.bingo_card_series s ON s.id=c.series_id WHERE s.game_id=$1 ORDER BY c.id',[created.id])).rows,cardsBefore);
 view=await api.cardSet.readCardSet(1,created.id);const relabel=structuredClone(withMedia);relabel.entries[0].text='Forbidden relabel';
 await assert.rejects(api.terms.writeRoundTerms(1,{gameId:created.id,roundId:themed,revision:view.revision,config:relabel}),/Gedruckte Karten/);
 const started=await api.eventRun.startEventRun(1,{gameId:created.id,requestId:randomUUID(),expectedSeriesId:10,preparationRevision:(await api.readPreparation(1,created.id)).revision});
 const live=async()=>(await api.eventRun.readEventModeration(1,created.id,started.runId)).live!;
 const send=async(command:Parameters<typeof api.eventRun.commandEventRun>[1]['command'])=>api.eventRun.commandEventRun(1,{gameId:created.id,runId:started.runId,requestId:randomUUID(),revision:(await live()).revision,command});
 for(const round of view.rounds.slice(0,2)){
  if(round.id!==view.rounds[0].id)await send({kind:'navigateRound',roundId:round.id,preparationRevision:(await api.readPreparation(1,created.id)).revision});
  await send({kind:'check',cardId:wildcard.cards[0].id,context:(await live()).callContext});
  assert.equal((await live()).state.checks!.at(-1)!.cardId,wildcard.cards[0].id);
  for(const number of wildcard.cards[0].cells[0])if(number!==null)await send({kind:'draw',number});
  await send({kind:'checkAndRecord',cardId:wildcard.cards[0].id,context:(await live()).callContext,raffleVersion:2});
  const afterBingo=await live();assert.ok(afterBingo.raffle.entries.some(t=>t.valid&&t.cardId===wildcard.cards[0].id));
  const next=wildcard.cards[0].cells[1].find(n=>n!==null)!;await send({kind:'draw',number:next});
  const afterDraw=await live();assert.equal(afterDraw.state.run.rounds.find(r=>r.id===round.id)!.draws.length,6);
  assert.ok(afterDraw.raffle.entries.some(t=>t.valid&&t.cardId===wildcard.cards[0].id));

 }
 await send({kind:'navigateRound',roundId:themed,preparationRevision:(await api.readPreparation(1,created.id)).revision});
 await assert.rejects(send({kind:'check',cardId:wildcard.cards[0].id,context:(await live()).callContext}),/WILDCARD_CONTENT_CONFLICT/);
 console.info('Numeric wildcards: exact 13+1, immutable codes, two numeric rounds accepted, theme rejected, authorization and DB constraints PASS');
}
