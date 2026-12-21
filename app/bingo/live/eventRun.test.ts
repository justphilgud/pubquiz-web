import assert from "node:assert/strict";
import test from "node:test";
import {parseEventEnvelope} from './eventEnvelope';
import {generateCard} from "../core/cards";
import {activeElapsedMs} from "../core/run";
import {applyEventRunEvent,blockingCalls,callContextData,currentEventRound,initialEventRun,parseEventCommand,type EventCommand} from "./eventRun";
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,"0")}`;
const card=generateCard(id(9),()=>0),frozen={id:id(3),label:"Runde 1",target:30,issued:null,seriesIds:[id(4)]};
function fixture(){let state=initialEventRun(id(1),id(2),frozen,1000),n=20;return {get state(){return state},send(command:EventCommand,at=2000,next?:typeof frozen){const event={id:id(n++),at,actorId:1,command,...(next?{frozen:next}:{})};state=applyEventRunEvent(state,event,[card]);return event.id}}}

test('reset clears the entire operative evening even after end, preserving frozen content and cards',()=>{
 const f=fixture(),originalCard=structuredClone(card);
 f.send({kind:'draw',number:15});
 f.send({kind:'check',cardId:card.id,context:'a'.repeat(64)});
 f.send({kind:'navigateRound',roundId:id(5),preparationRevision:0},2000,{...frozen,id:id(5),label:'Zweite Runde'});
 f.send({kind:'draw',number:22});
 f.send({kind:'end'});
 const before=f.state,metadata=structuredClone(before.frozen);
 const request=f.send({kind:'reset'},3000);
 assert.ok(request);assert.equal(f.state.wasReset,true);assert.equal(f.state.run.status,'ENDED');
 assert.ok(f.state.run.rounds.every(r=>r.draws.length===0&&r.claims.length===0&&r.corrections.length===0));
 assert.deepEqual(f.state.checks,[]);assert.deepEqual(f.state.calls,[]);assert.deepEqual(f.state.tickets,[]);
 assert.deepEqual(f.state.pendingTickets,[]);assert.deepEqual(f.state.revealed,[]);assert.equal(f.state.playback,undefined);
 assert.equal(f.state.run.activeMs,0);assert.equal(f.state.run.activeSince,null);
 assert.deepEqual(f.state.frozen,metadata);assert.deepEqual(card,originalCard);
 assert.equal(before.run.rounds[0].draws.length,1);assert.equal(before.run.rounds[1].draws.length,1);
 assert.throws(()=>f.send({kind:'reset'},3000),/ALREADY_RESET/);
 assert.throws(()=>parseEventCommand({kind:'reset',deleteCards:true}),/INVALID_COMMAND/);
});

test('round navigation preserves incomplete draws, checks and frozen membership; closed rounds remain read-only',()=>{
 const f=fixture();f.send({kind:'draw',number:15});
 const original=structuredClone(currentEventRound(f.state)),context=callContextData(f.state);
 const second={...frozen,id:id(5),label:'Runde 2'};
 const command={kind:'navigateRound' as const,roundId:second.id,preparationRevision:0};
 assert.deepEqual(parseEventEnvelope({version:2,input:{revision:1,command},opened:second}).opened,second);
 f.send(command,2000,second);assert.equal(currentEventRound(f.state).id,second.id);
 assert.deepEqual(f.state.run.rounds[0],original);f.send({kind:'draw',number:22});
 f.send({kind:'navigateRound',roundId:frozen.id,preparationRevision:0});
 assert.deepEqual(currentEventRound(f.state),original);assert.notDeepEqual(callContextData(f.state),context);
 f.send({kind:'closeRound'});const closed=structuredClone(currentEventRound(f.state));
 f.send(command);assert.equal(currentEventRound(f.state).draws[0].number,22);
 f.send({kind:'navigateRound',roundId:frozen.id,preparationRevision:0});
 assert.deepEqual(currentEventRound(f.state),closed);
 assert.throws(()=>f.send({kind:'draw',number:3}),/ROUND_NOT_OPEN/);
 assert.throws(()=>parseEventCommand({...command,unexpected:true}));
});
test("independent calls keep identity, boundary, original card evidence; legacy manual history stays intact and never blocks current finishing",()=>{
 const f=fixture();for(const number of card.cells[0])f.send({kind:"draw",number:number!});
 const before=callContextData(f.state),a=f.send({kind:"call",stage:"BINGO",context:"a".repeat(64)}),b=f.send({kind:"call",stage:"DOUBLE",context:"a".repeat(64)});
 assert.notEqual(a,b);assert.deepEqual(callContextData(f.state),before);assert.equal(f.state.calls[0].throughPosition,5);assert.equal(f.state.calls[1].throughPosition,5);
 f.send({kind:"draw",number:74});assert.doesNotThrow(()=>applyEventRunEvent(f.state,{id:id(999),at:2000,actorId:1,command:{kind:"end"}},[card]));
 f.send({kind:"identify",callId:a,cardId:card.id});f.send({kind:"identify",callId:b,cardId:card.id});
 f.send({kind:"decide",callId:a,action:"CONFIRM",reason:"Linie"});f.send({kind:"decide",callId:b,action:"REJECT",reason:"Nur eine Linie"});
 assert.equal(blockingCalls(f.state),false);const first=currentEventRound(f.state).draws[0];
 f.send({kind:"correct",drawId:first.id,number:75,reason:"Frühere Ziehung"});
 assert.equal(currentEventRound(f.state).draws[0].id,first.id);assert.equal(currentEventRound(f.state).draws.at(-1)?.number,74);
 assert.equal(currentEventRound(f.state).claims[0].decisions.at(-1)?.action,"CONFIRM");assert.equal(currentEventRound(f.state).claims[0].needsReview,true);
 assert.equal(blockingCalls(f.state),false);f.send({kind:"draw",number:73});
 f.send({kind:"call",stage:"TRIPLE",context:"b".repeat(64)});assert.equal(f.state.calls.length,3);
});
test("three rounds and an extra use empty independent draws; closed history and pause time remain stable",()=>{
 const f=fixture();f.send({kind:"draw",number:3},2000);f.send({kind:"closeRound"},3000);
 const historic=structuredClone(f.state.run.rounds[0]);assert.equal(activeElapsedMs(f.state.run,9000),2000);
 assert.throws(()=>f.send({kind:"correct",drawId:historic.draws[0].id,number:4,reason:"geschlossen"},9000),/ROUND_NOT_OPEN/);
 for(let i=2;i<=4;i++){
  const r={...frozen,id:id(i+100),label:`Runde ${i}`};f.send({kind:"startRound",roundId:r.id,preparationRevision:0},i*10000,r);
  assert.equal(currentEventRound(f.state).draws.length,0);assert.deepEqual(f.state.run.rounds[0],historic);
  f.send({kind:"draw",number:i},i*10000+1000);f.send({kind:"closeRound"},i*10000+2000);
 }
 f.send({kind:"end"},50000);assert.equal(f.state.run.rounds.length,4);assert.equal(f.state.run.status,"ENDED");assert.equal(activeElapsedMs(f.state.run,99999),8000);
 assert.throws(()=>f.send({kind:"call",stage:"BINGO",context:"a".repeat(64)},99999),/RUN_ENDED/);
});
test("V2 rejects forged context, round identifiers and legacy last-draw correction syntax",()=>{
 for(const value of [{kind:"call",stage:"BINGO"},{kind:"call",stage:"BINGO",context:"a"},{kind:"startRound",roundId:"../31"},{kind:"closeRound",now:1},{kind:"correct",number:3,reason:"x"}])assert.throws(()=>parseEventCommand(value));
});

test("context cannot return to an old boundary after pause/resume or target backtracking",()=>{
 const f=fixture(),before=callContextData(f.state);f.send({kind:"pause"});f.send({kind:"resume"});assert.notDeepEqual(callContextData(f.state),before);const second=callContextData(f.state);f.send({kind:"target",number:40});f.send({kind:"target",number:30});assert.notDeepEqual(callContextData(f.state),second);
});


test('new call feedback waits for the name and queues only genuinely new stages',()=>{
 const f=fixture(),check=()=>f.send({kind:'checkAndRecord',cardId:card.id,context:'a'.repeat(64),raffleVersion:3,feedback:true},6000);
 check();assert.equal(f.state.notices?.[0].stage,undefined);assert.equal(f.state.notices?.[0].name,undefined);assert.equal(f.state.notices![0].endsAt-f.state.notices![0].startsAt,3500);
 for(const number of card.cells[0])if(number!==null)f.send({kind:'draw',number});
 check();assert.equal(f.state.pendingCelebrations?.[frozen.id+':'+card.id]?.stage,'BINGO');
 assert.equal(f.state.notices?.length,1);
 f.send({kind:'saveNickname',cardId:card.id,name:'Katja'},6500);
 assert.equal(f.state.notices?.at(-1)?.name,'Katja');assert.equal(f.state.notices?.at(-1)?.stage,'BINGO');
 const first=f.state.notices?.at(-1);assert.ok(first);assert.equal(first.endsAt-first.startsAt,5000);
 f.send({kind:'saveNickname',cardId:card.id,name:'Katja QA'},6600);
 assert.equal(f.state.notices?.at(-1)?.id,first.id);
 for(const number of card.cells[1])if(number!==null)f.send({kind:'draw',number});
 check();assert.equal(f.state.notices?.at(-1)?.stage,'DOUBLE');assert.equal(f.state.notices?.at(-1)?.name,'Katja QA');
 const doubled=f.state.notices?.at(-1);assert.ok(doubled);assert.ok(doubled.startsAt>=first.endsAt);assert.equal(doubled.endsAt-doubled.startsAt,5000);
 check();assert.equal(f.state.notices?.at(-1)?.id,doubled.id);
 for(const number of card.cells[2])if(number!==null)f.send({kind:'draw',number});
 check();assert.equal(f.state.notices?.at(-1)?.stage,'TRIPLE');const tripled=f.state.notices!.at(-1)!;assert.equal(tripled.endsAt-tripled.startsAt,5000);assert.ok(tripled.startsAt>=doubled.endsAt);
 assert.equal(f.state.tickets?.length,3);
 f.send({kind:'closeRound'});assert.deepEqual(f.state.notices,[]);
 f.send({kind:'startRound',roundId:id(5),preparationRevision:0},8000,{...frozen,id:id(5)});
 assert.equal(f.state.roundNames?.[id(5)+':'+card.id],undefined);
});

test('break countdown is journaled, can change or end, and never starts a round',()=>{
 const f=fixture();
 assert.throws(()=>f.send({kind:'breakTimer',roundId:frozen.id,seconds:60}),/ROUND_NOT_OPEN/);
 f.send({kind:'closeRound'},3000);
 f.send({kind:'breakTimer',roundId:frozen.id,seconds:120},4000);
 assert.deepEqual(f.state.breakTimer,{roundId:frozen.id,endsAt:124000,ended:false});
 f.send({kind:'breakTimer',roundId:frozen.id,seconds:180},5000);
 assert.equal(f.state.breakTimer?.endsAt,185000);
 f.send({kind:'breakTimer',roundId:frozen.id,seconds:null,ended:true},6000);
 assert.equal(f.state.breakTimer?.ended,true);
 assert.equal(f.state.run.rounds.length,1);assert.equal(currentEventRound(f.state).status,'CLOSED');
 f.send({kind:'startRound',roundId:id(5),preparationRevision:0},7000,{...frozen,id:id(5)});
 assert.equal(f.state.breakTimer,undefined);assert.equal(currentEventRound(f.state).draws.length,0);
});

test('live sound setting persists without changing checks, context or playback',()=>{
 const f=fixture();f.send({kind:'draw',number:15});
 const before=f.state;
 f.send({kind:'celebrationSound',enabled:false});
 assert.equal(f.state.celebrationSoundEnabled,false);assert.equal(f.state.run,before.run);
 assert.deepEqual(callContextData(f.state),callContextData(before));assert.equal(f.state.playback,before.playback);
 f.send({kind:'celebrationSound',enabled:true});
 assert.equal(f.state.celebrationSoundEnabled,true);
 assert.throws(()=>parseEventCommand({kind:'celebrationSound',enabled:'false'}),/INVALID_COMMAND/);
});
test('break pause freezes remaining seconds using event time, resume and reset remain explicit',()=>{
 const f=fixture();f.send({kind:'closeRound'},3000);
 f.send({kind:'breakTimer',roundId:frozen.id,seconds:120},4000);
 f.send({kind:'breakTimerControl',roundId:frozen.id,action:'PAUSE'},15500);
 assert.deepEqual(f.state.breakTimer,{roundId:frozen.id,endsAt:null,ended:false,pausedSeconds:109});
 f.send({kind:'breakTimerControl',roundId:frozen.id,action:'RESUME'},40000);
 assert.equal(f.state.breakTimer?.endsAt,149000);
 f.send({kind:'breakTimer',roundId:frozen.id,seconds:180,paused:true},50000);
 assert.equal(f.state.breakTimer?.pausedSeconds,180);assert.equal(f.state.breakTimer?.endsAt,null);
 assert.equal(currentEventRound(f.state).status,'CLOSED');
 assert.throws(()=>parseEventCommand({kind:'breakTimer',roundId:frozen.id,seconds:null,paused:true}),/INVALID_COMMAND/);
});
