import test from 'node:test';
import assert from 'node:assert/strict';
import {generateCard,validateCard,type BingoCard} from '../core/cards';
import {applyEventRunEvent,initialEventRun,currentEventRound,parseEventCommand,type EventCommand} from './eventRun';
import {bingoStatistics} from './statistics';
import {raffleEntries} from './raffle';
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const a005:BingoCard={id:id(5),cells:[[12,16,31,46,61],[1,24,32,47,62],[2,17,null,48,63],[3,18,34,55,65],[4,19,35,50,64]]};
function fixture(card=a005){let state=initialEventRun(id(1),id(2),{id:id(3),label:'Runde 1',target:25,issued:null,seriesIds:[id(4)]},1000),n=100;
 const send=(command:EventCommand,frozen?:typeof state.frozen[number])=>{const event={id:id(n++),at:2000+n,actorId:1,command,...(frozen?{frozen}:{})};state=applyEventRunEvent(state,event,[card]);return event.id;};
 return {send,get state(){return state;},get round(){return currentEventRound(state);},get stats(){return bingoStatistics([card],currentEventRound(state).draws,currentEventRound(state).claims);}};}
const check={kind:'checkAndRecord' as const,cardId:a005.id,context:'a'.repeat(64)};
test('A-005 exact nine-draw reproduction: open, auto-record, repeat, undo, recheck and correction',()=>{
 validateCard(a005.cells);const f=fixture();
 for(const number of [55,33,12,18,68])f.send({kind:'draw',number});
 f.send(check);assert.equal(f.stats.recordedWins,0);assert.equal(f.stats.openBingos,0);
 for(const number of [41,7,24])f.send({kind:'draw',number});assert.equal(f.stats.waitingCards,1);
 f.send({kind:'draw',number:64});assert.equal(f.stats.openBingos,1);
 const first=f.send(check);assert.equal(f.stats.openBingos,0);assert.equal(f.stats.recordedWins,1);assert.equal(f.state.tickets?.length,1);
 const before=structuredClone(f.state.checks![0]);f.send(check);assert.equal(f.stats.recordedWins,1);assert.equal(f.state.tickets?.length,1);assert.equal(f.state.checks?.length,3);assert.deepEqual(f.state.checks![0],before);
 f.send({kind:'undoCheck',checkId:first});assert.equal(f.stats.openBingos,1);assert.equal(f.stats.recordedWins,0);assert.equal(raffleEntries(f.state.tickets!,f.state.run.rounds,[a005])[0].valid,false);
 f.send(check);assert.equal(f.stats.recordedWins,1);assert.equal(f.state.tickets?.length,1);
 f.send({kind:'correct',drawId:f.round.draws[8].id,number:71,reason:''});assert.equal(f.stats.recordedWins,0);assert.equal(f.stats.openBingos,0);assert.ok(f.round.claims.at(-1)?.needsReview);
 f.send(check);assert.equal(f.stats.recordedWins,0,'repeat never silently confirms correction review');
});
test('new stages record once per card; independent cards count, no issuance assumption',()=>{
 const card=generateCard(id(10),()=>0),f=fixture(card);
 for(let row=0;row<3;row++){
  for(const number of card.cells[row])if(number!==null&&!f.round.draws.some(d=>d.number===number))f.send({kind:'draw',number});
  f.send({...check,cardId:card.id});f.send({...check,cardId:card.id});assert.equal(f.stats.recordedWins,row+1);
 }
 assert.equal(f.stats.openBingos,0);
 const extra={...card,id:id(11)};assert.equal(bingoStatistics([card,extra],f.round.draws,f.round.claims).openBingos,1);
});
test('new automatic presentation sequence is journaled and old navigation remains compatible',()=>{
 const f=fixture();f.send({kind:'beginIntro'});assert.equal(f.state.presentation,'INTRO');assert.equal(f.state.run.status,'PAUSED');
 assert.throws(()=>f.send({kind:'draw',number:1}));f.send({kind:'showRoundTitle'});assert.equal(f.state.presentation,'ROUND_TITLE');f.send({kind:'beginRound'});assert.equal(f.state.run.status,'RUNNING');assert.equal(f.state.presentation,'PLAY');
 f.send({kind:'draw',number:1});f.send({kind:'closeRound'});
 const second={...f.state.frozen[0],id:id(9),label:'Weihnachtsbingo'};
 f.send({kind:'showRound',roundId:second.id,preparationRevision:0},second);assert.equal(f.state.presentation,'ROUND_TITLE');assert.equal(f.round.draws.length,0);assert.equal(f.state.run.status,'PAUSED');
 f.send({kind:'beginRound'});f.send({kind:'closeRound'});f.send({kind:'end'});assert.equal(f.state.run.status,'ENDED');
 const old=fixture();old.send({kind:'navigateRound',roundId:second.id,preparationRevision:0},second);assert.equal(old.state.presentation,undefined);assert.equal(old.state.run.status,'RUNNING');
});
test('new commands have strict shape and legacy decisions remain reason-required',()=>{
 assert.deepEqual(parseEventCommand(check),check);assert.deepEqual(parseEventCommand({kind:'undoCheck',checkId:id(99)}),{kind:'undoCheck',checkId:id(99)});
 for(const command of [{...check,context:'bad'},{kind:'undoCheck',checkId:id(99),reason:''},{kind:'beginIntro',unexpected:true},{kind:'decideCheck',checkId:id(99),action:'REVOKE',reason:''}])assert.throws(()=>parseEventCommand(command));
});

test('historical manual confirmation never blocks a fresh automatic direct gain or loses its evidence',()=>{
 const f=fixture();for(const number of [12,24,55,64])f.send({kind:'draw',number});
 const old=f.send({kind:'call',stage:'BINGO',context:'a'.repeat(64)});f.send({kind:'identify',callId:old,cardId:a005.id});f.send({kind:'decide',callId:old,action:'CONFIRM',reason:'Historical manual confirmation'});
 const historical=structuredClone(f.round.claims[0]);f.send(check);
 assert.equal(f.round.claims.length,2);assert.deepEqual(f.round.claims[0],historical);assert.equal(f.round.claims[1].decisions.at(-1)?.action,'CONFIRM');
 const direct=f.round.claims.filter(c=>f.state.checks?.some(check=>check.id===c.id));assert.equal(bingoStatistics([a005],f.round.draws,direct).recordedWins,1);
 f.send(check);assert.equal(f.round.claims.length,2);
});
