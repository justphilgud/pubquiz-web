import assert from 'node:assert/strict';
import test from 'node:test';
import {generateCard} from '../core/cards';
import {initialEventRun,applyEventRunEvent,currentEventRound,parseEventCommand} from './eventRun';
import {raffleEntries,selectRaffleWinner} from './raffle';
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
test('manual negative decision retains geometric proof and cards, allocates a real stage ticket, deduplicates and revokes',()=>{
 const card=generateCard(id(9),()=>0),before=structuredClone(card);
 let state=initialEventRun(id(1),id(2),{id:id(3),label:'Theme or numbers',target:25,issued:null,seriesIds:[id(4)]},1000),seq=20;
 const send=(command:Parameters<typeof applyEventRunEvent>[1]['command'])=>{const key=id(seq++);state=applyEventRunEvent(state,{id:key,at:2000+seq,actorId:7,command},[card]);return key;};
 const checkId=send({kind:'checkAndRecord',cardId:card.id,context:'a'.repeat(64),raffleVersion:2});
 const check=structuredClone(state.checks![0]);assert.equal(check.original.lines.length,0);
 assert.throws(()=>send({kind:'decideCheck',checkId,action:'CONFIRM',reason:'No manual override'}),/NOT_COVERED/);
 const command={kind:'decideCheck' as const,checkId,action:'CONFIRM' as const,manualStage:'BINGO' as const,reason:'Olaf als Snowman nachvollziehbar markiert'};
 assert.deepEqual(parseEventCommand(command),command);send(command);
 assert.equal(currentEventRound(state).claims[0].decisions.at(-1)?.method,'MANUAL');
 assert.deepEqual(state.checks![0],check);assert.deepEqual(card,before);assert.equal(currentEventRound(state).draws.length,0);
 const entries=raffleEntries(state.tickets!,state.run.rounds,[card],[checkId]);assert.equal(entries.length,1);assert.equal(entries[0].valid,true);assert.equal(entries[0].line,null);assert.equal(selectRaffleWinner(entries,1).cardId,card.id);
 assert.throws(()=>send(command),/ALREADY_CONFIRMED/);assert.equal(state.tickets!.length,1);
 send({kind:'undoCheck',checkId});assert.equal(raffleEntries(state.tickets!,state.run.rounds,[card],[checkId])[0].valid,false);
 assert.deepEqual(state.checks![0],check);assert.deepEqual(card,before);
});
test('manual decision needs a valid stage and explicit reason, never re-enables legacy calls',()=>{
 const base={kind:'decideCheck',checkId:id(10),action:'CONFIRM',manualStage:'BINGO',reason:'Reason'};
 for(const change of [{manualStage:'INVALID'},{action:'REJECT'},{reason:''},{reason:' '},{other:true}])assert.throws(()=>parseEventCommand({...base,...change}));
});
