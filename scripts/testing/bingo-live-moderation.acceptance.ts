import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import type * as Event from '../../app/bingo/live/eventRepository.server';
import type * as Prep from '../../app/bingo/preparation/repository.server';
import type * as Creation from '../../app/bingo/eventCreation.server';
import type {EventCommand} from '../../app/bingo/live/eventRun';
import {bingoStatistics} from '../../app/bingo/live/statistics';
export async function exerciseLiveModeration(api:typeof Prep&{eventRun:typeof Event;creation:typeof Creation}){
 const game=await api.creation.createBingoEvent(1,{seriesId:10,title:'Live moderation automatic flow QA',date:'2028-12-01',time:'',roundCount:2,requestId:randomUUID()});
 let prep=await api.readPreparation(1,game.id);
 for(const round of prep.rounds){await api.writePreparation(1,{gameId:game.id,expectedSeriesId:10,revision:prep.revision,operation:'generate',roundId:round.id,count:2,requestId:randomUUID()});prep=await api.readPreparation(1,game.id);}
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
 const one=await request({kind:'checkAndRecord',cardId:card.id,context:v.callContext}),two={...one,requestId:randomUUID()};
 const results=await Promise.all([api.eventRun.commandEventRun(1,one),api.eventRun.commandEventRun(1,two)]);assert.ok(results.every(r=>r.revision>one.revision));
 await api.eventRun.commandEventRun(1,one);v=(await view()).live!;assert.equal(v.state.checks!.length,2);assert.equal(stats().recordedWins,1);assert.equal(v.raffle.count,1);
 const claim=v.state.run.rounds[0].claims[0];await send({kind:'undoCheck',checkId:claim.id});v=(await view()).live!;assert.equal(stats().recordedWins,0);assert.equal(v.raffle.count,0);assert.ok(stats().openBingos>=1);
 await send({kind:'checkAndRecord',cardId:card.id,context:v.callContext});v=(await view()).live!;assert.equal(stats().recordedWins,1);assert.equal(v.raffle.count,1);
 const bad=await request({kind:'checkAndRecord',cardId:card.id,context:'0'.repeat(64)});await assert.rejects(api.eventRun.commandEventRun(1,bad),/CALL_CONTEXT_CONFLICT/);
 await assert.rejects(api.eventRun.commandEventRun(2,await request({kind:'undoCheck',checkId:claim.id})));
 assert.equal(JSON.stringify(v.cards),original);
 await send({kind:'closeRound'});await send({kind:'showRound',roundId:prep.rounds[1].id,preparationRevision:(await view()).preparationRevision});v=(await view()).live!;assert.equal(v.state.presentation,'ROUND_TITLE');assert.equal(v.round.id,prep.rounds[1].id);assert.equal(v.cards.length,2);
 await send({kind:'beginRound'});await send({kind:'closeRound'});v=(await view()).live!;const audience=await api.eventRun.readEventAudience(1,v.audienceKey);assert.ok(audience.ceremony.slide);assert.equal(audience.ceremony.placement,'outro');
 await send({kind:'end'});assert.equal((await view()).live!.state.run.status,'ENDED');
 console.info('Live moderation real PostgreSQL: automatic intro/title/play/outro, atomic check+record, concurrent dedup, retry, undo, authorization and immutable cards PASS');
}
