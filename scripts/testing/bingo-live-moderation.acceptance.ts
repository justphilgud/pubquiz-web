import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type * as Event from '../../app/bingo/live/eventRepository.server';
import type * as Prep from '../../app/bingo/preparation/repository.server';
import type * as Creation from '../../app/bingo/eventCreation.server';
import type {EventCommand} from '../../app/bingo/live/eventRun';
import {bingoStatistics} from '../../app/bingo/live/statistics';
export async function exerciseLiveModeration(api:typeof Prep&{eventRun:typeof Event;creation:typeof Creation;ceremony:typeof import('../../app/bingo/ceremonyRepository.server')}){
 const game=await api.creation.createBingoEvent(1,{seriesId:10,title:'Live moderation automatic flow QA',date:'2028-12-01',time:'',roundCount:3,requestId:randomUUID()});
 let prep=await api.readPreparation(1,game.id);
 for(const round of [prep.rounds[0],prep.rounds[2]]){await api.writePreparation(1,{gameId:game.id,expectedSeriesId:10,revision:prep.revision,operation:'generate',roundId:round.id,count:2,requestId:randomUUID()});prep=await api.readPreparation(1,game.id);}
 const start={gameId:game.id,expectedSeriesId:10,preparationRevision:prep.revision,requestId:randomUUID()};
 const run=await api.eventRun.startEventRun(1,start,{automaticPresentation:true});
 assert.equal((await api.eventRun.startEventRun(1,start,{automaticPresentation:true})).runId,run.runId);
 await assert.rejects(api.eventRun.startEventRun(1,start),/REQUEST_REUSED/);
 const view=()=>api.eventRun.readEventModeration(1,game.id,run.runId);
 const request=async(command:EventCommand)=>({gameId:game.id,runId:run.runId,revision:(await view()).live!.revision,requestId:randomUUID(),command});
 const send=async(command:EventCommand)=>api.eventRun.commandEventRun(1,await request(command));
 let v=(await view()).live!;assert.equal(v.state.presentation,'INTRO');assert.equal(v.state.run.status,'PAUSED');assert.ok((await view()).ceremony.slide);
 await send({kind:'showRoundTitle'});v=(await view()).live!;assert.equal((await api.eventRun.readEventAudience(1,v.audienceKey)).presentation,'ROUND_TITLE');
 await assert.rejects(send({kind:'draw',number:1}));await send({kind:'beginRound'});
 const original=JSON.stringify((await view()).live!.cards),card=(await view()).live!.cards[0];
 for(const number of card.cells[0])if(number!==null)await send({kind:'draw',number});
 v=(await view()).live!;const stats=()=>bingoStatistics(v.cards,v.state.run.rounds[0].draws,v.state.run.rounds[0].claims);
 assert.ok(stats().openBingos>=1);
 const one=await request({kind:'checkAndRecord',cardId:card.id,context:v.callContext,raffleVersion:2}),two={...one,requestId:randomUUID()};
 const results=await Promise.all([api.eventRun.commandEventRun(1,one),api.eventRun.commandEventRun(1,two)]);assert.ok(results.every(r=>r.revision>one.revision));
 await api.eventRun.commandEventRun(1,one);v=(await view()).live!;assert.equal(v.state.checks!.length,2);assert.equal(stats().recordedWins,1);assert.equal(v.raffle.count,1);
 const claim=v.state.run.rounds[0].claims[0];await send({kind:'undoCheck',checkId:claim.id});v=(await view()).live!;assert.equal(stats().recordedWins,0);assert.equal(v.raffle.count,0);assert.ok(stats().openBingos>=1);
 await send({kind:'checkAndRecord',cardId:card.id,context:v.callContext});v=(await view()).live!;assert.equal(stats().recordedWins,1);assert.equal(v.raffle.count,1);
 const bad=await request({kind:'checkAndRecord',cardId:card.id,context:'0'.repeat(64)});await assert.rejects(api.eventRun.commandEventRun(1,bad),/CALL_CONTEXT_CONFLICT/);
 await assert.rejects(api.eventRun.commandEventRun(2,await request({kind:'undoCheck',checkId:claim.id})));
 assert.equal(JSON.stringify(v.cards),original);

 for(const row of card.cells.slice(1,3)){
  for(const number of row)if(number!==null&&!((await view()).live!.state.run.rounds[0].draws.some(d=>d.number===number)))await send({kind:'draw',number});
  await send({kind:'checkAndRecord',cardId:card.id,context:(await view()).live!.callContext,raffleVersion:2});
 }
 assert.equal((await view()).live!.raffle.count,3);
 await send({kind:'closeRound'});
 const between=await api.eventRun.readEventAudience(1,v.audienceKey);
 assert.equal(between.phase,'BETWEEN');
 assert.deepEqual(between.nextRound,{number:2,label:prep.rounds[1].label});
 const showRound=async(index:number)=>send({kind:'showRound',roundId:prep.rounds[index].id,preparationRevision:(await view()).preparationRevision});
 await assert.rejects(showRound(1),/NO_ASSIGNED_CARDS/);
 assert.equal((await view()).live!.round.id,prep.rounds[0].id);
 await showRound(2);
 v=(await view()).live!;
 assert.equal(v.state.presentation,'ROUND_TITLE');
 assert.equal(v.round.id,prep.rounds[2].id);
 assert.equal(v.state.frozen.some(round=>round.id===prep.rounds[1].id),false);
 await api.writePreparation(1,{gameId:game.id,expectedSeriesId:10,revision:(await view()).preparationRevision,operation:'generate',roundId:prep.rounds[1].id,count:2,requestId:randomUUID()});
 await showRound(1);
 v=(await view()).live!;
 assert.equal(v.round.id,prep.rounds[1].id);
 assert.equal(v.cards.length,2);
 await send({kind:'beginRound'});await send({kind:'closeRound'});
 await showRound(2);
 await send({kind:'beginRound'});await send({kind:'closeRound'});v=(await view()).live!;const audience=await api.eventRun.readEventAudience(1,v.audienceKey);assert.ok(audience.ceremony.slide);assert.equal(audience.ceremony.placement,'outro');
 await send({kind:'end'});assert.equal((await view()).live!.state.run.status,'ENDED');

 // Winner-round commands use the same permission guard, transaction lock and CAS.
 let frame=(await view()).ceremony;
 const framing=async(command:Parameters<typeof api.ceremony.writeCeremony>[3])=>{frame=await api.ceremony.writeCeremony(1,game.id,frame.revision,command);return frame;};
 await framing({kind:'configure',config:{...frame.config,prizes:['Gold','Silver','Bronze']}});
 await framing({kind:'nickname',runId:run.runId,cardId:card.id,name:'Agatha'});
 await framing({kind:'winnerPlace',runId:run.runId,place:3});
 const stale=frame.revision;
 await assert.rejects(api.ceremony.writeCeremony(2,game.id,stale,{kind:'winnerDraw',runId:run.runId,number:1}));
 await assert.rejects(framing({kind:'winnerDraw',runId:run.runId,number:90}),/INVALID_RAFFLE_NUMBER/);
 await framing({kind:'winnerDraw',runId:run.runId,number:1});
 assert.equal(frame.winnerRound!.results[0].nickname,'Agatha');
 await assert.rejects(api.ceremony.writeCeremony(1,game.id,stale,{kind:'winnerDraw',runId:run.runId,number:1}),/REVISION_CONFLICT/);
 const published=structuredClone(frame.winnerRound!.results[0]);
 await framing({kind:'nickname',runId:run.runId,cardId:card.id,name:'Changed later'});
 assert.deepEqual(frame.winnerRound!.results[0],published);
 const publicView=await api.eventRun.readEventAudience(1,v.audienceKey);
 assert.equal(publicView.winnerRound!.result!.cardCode,card.shortCode);
 assert.equal(publicView.winnerRound!.result!.nickname,'Agatha');
 assert.equal(publicView.ceremony.nicknames,undefined);assert.equal(publicView.ceremony.winnerRound,undefined);
 assert.equal(publicView.ceremony.raffleNumber,null);
 assert.equal(JSON.stringify(publicView.winnerRound).includes('number'),false);
 await framing({kind:'winnerPlace',runId:run.runId,place:2});
 await assert.rejects(framing({kind:'winnerDraw',runId:run.runId,number:1}),/WINNER_NUMBER_USED/);

 await framing({kind:'withdrawTicket',runId:run.runId,number:1});
 assert.deepEqual(frame.winnerRound!.results[0],published);
 assert.equal((await view()).live!.raffle.entries.find(t=>t.number===1)!.valid,false);
 assert.equal((await api.eventRun.readEventAudience(1,v.audienceKey)).ceremony.ticketWithdrawals,undefined);
 await assert.rejects(framing({kind:'winnerPlace',runId:run.runId,place:2}),/WINNER_REVIEW_REQUIRED/);
 await framing({kind:'winnerPlace',runId:run.runId,place:3});await framing({kind:'winnerDraw',runId:run.runId,number:2});
 assert.equal(frame.winnerRound!.history.length,2);assert.equal(frame.winnerRound!.results[0].number,2);
 await framing({kind:'winnerPlace',runId:run.runId,place:2});await assert.rejects(framing({kind:'winnerDraw',runId:run.runId,number:1}),/INVALID_RAFFLE_NUMBER/);
 console.info('Winner round real PostgreSQL: ticket persistence, nickname snapshot, ordered manual draw, invalid/repeated numbers, CAS, authorization and public privacy PASS');
 console.info('Live moderation real PostgreSQL: automatic intro/title/play/outro, atomic check+record, concurrent dedup, retry, undo, authorization and immutable cards PASS');
}
