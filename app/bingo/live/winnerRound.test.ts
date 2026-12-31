import test from 'node:test';
import assert from 'node:assert/strict';
import {initialEventRun,applyEventRunEvent,currentEventRound,parseEventCommand} from './eventRun';
import {generateCard,type BingoCard} from '../core/cards';
import {raffleEntries,registerStageTicket,registerTickets,raffleSummary,winnerRoundTickets,includeStageLots,type RaffleTicket} from './raffle';
import {parseTicketWithdrawals,withoutWithdrawnTickets,chooseWinnerPlace,publishWinner,publishAllocatedWinner,allocationMatchesPool,parseWinnerRound,cleanWinnerName,winnerPlaces,type WinnerRound} from './winnerRound';
import {allocateRaffleBalls,removeRaffleLot,RAFFLE_BALL_COUNTS,type RaffleAllocation} from './raffleAllocation';
import {defaultCeremony,parseCeremony,parseCeremonyConfig,winnerRoundEnabled,audienceCeremony} from '@/app/rendering/ceremony/ceremony';
import {parseTermSet} from '../preparation/termSet';
import {bingoStatistics} from './statistics';
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const card={...generateCard(id(10),()=>0),shortCode:'A-001'},context='a'.repeat(64);
function fixture(){let state=initialEventRun(id(1),id(2),{id:id(3),label:'Round',target:25,issued:null,seriesIds:[id(4)]},1000),seq=100;return {get state(){return state;},send(command:Parameters<typeof applyEventRunEvent>[1]['command'],cards:readonly BingoCard[]=[card],frozen?:Parameters<typeof applyEventRunEvent>[1]['frozen']){state=applyEventRunEvent(state,{id:id(seq++),actorId:1,at:seq+2000,command,frozen},cards);}};}
test('new journal discriminator allocates one stable ticket per stage, repeat/undo/history remain coherent',()=>{
 const f=fixture(),check={kind:'checkAndRecord' as const,cardId:card.id,context,raffleVersion:2 as const};
 assert.deepEqual(parseEventCommand(check),check);assert.throws(()=>parseEventCommand({...check,raffleVersion:4}));
 f.send(check);assert.equal(f.state.tickets?.length??0,0);
 for(let row=0;row<3;row++){
  for(const n of card.cells[row])if(n!==null&&!currentEventRound(f.state).draws.some(d=>d.number===n))f.send({kind:'draw',number:n});
  f.send(check);f.send(check);assert.equal(f.state.tickets?.length,row+1);
 }
 assert.deepEqual(f.state.tickets?.map(t=>[t.number,t.stage]),[[1,'BINGO'],[2,'DOUBLE'],[3,'TRIPLE']]);
 const first=f.state.tickets![0];f.send({kind:'undoCheck',checkId:first.claimIds[0]});
 const entries=raffleEntries(f.state.tickets!,f.state.run.rounds,[card]);assert.equal(entries[0].valid,false);assert.equal(entries[1].number,2);
 f.send({kind:'decideCheck',checkId:first.claimIds[0],action:'CONFIRM',reason:'Erneut kontrolliert'});assert.equal(f.state.tickets!.length,3);assert.equal(f.state.tickets![0].stage,'BINGO');
});
test('new policy retains overflow gains without inventing ball 91 or recycling revoked numbers',()=>{
 const f=fixture();for(const n of card.cells[0])if(n!==null)f.send({kind:'draw',number:n});f.send({kind:'checkAndRecord',cardId:card.id,context,raffleVersion:2});
 const round=currentEventRound(f.state),claim=round.claims[0];
 const occupied:RaffleTicket[]=Array.from({length:90},(_,i)=>({number:i+1,roundId:id(1000+i),cardId:id(2000+i),line:'row:0' as RaffleTicket['line'],claimIds:[id(3000+i)]}));
 const result=registerStageTicket(occupied,[],round,claim.id,card);assert.equal(result.tickets.length,90);assert.equal(result.pending.length,1);assert.equal(result.pending[0].claimIds[0],claim.id);
 const repeat=registerStageTicket(result.tickets,result.pending,round,claim.id,card);assert.deepEqual(repeat,result);
});
test('winner draws are manual ordered, explicit corrections audited, repeat ticket rejected but same card allowed',()=>{
 const prizes=['Gold','Silver','Bronze'];const entries=[1,2,3].map(number=>({number,roundId:id(3),cardId:card.id,cardCode:'A-001',line:'row:0' as RaffleTicket['line'],claimIds:[id(100+number)],valid:true,needsReview:false}));
 assert.throws(()=>chooseWinnerPlace(undefined,id(1),1,prizes),/ORDER/);
 let r=chooseWinnerPlace(undefined,id(1),3,prizes);assert.throws(()=>publishWinner(r,entries,90,prizes,'',1));
 r=publishWinner(r,entries,1,prizes,'Agatha',1);const frozen=structuredClone(r.results[0]);
 assert.deepEqual(publishWinner(r,entries,1,prizes,'New name',2),r);
 r=chooseWinnerPlace(r,id(1),2,prizes);assert.throws(()=>publishWinner(r,entries,1,prizes,'',2),/USED/);
 r=publishWinner(r,entries,2,prizes,'Agatha',2);r=chooseWinnerPlace(r,id(1),1,prizes);r=publishWinner(r,entries,3,prizes,'Agatha',3);
 assert.equal(r.results.length,3);assert.deepEqual(r.results[0],frozen);
 r=chooseWinnerPlace(r,id(1),2,prizes);r=publishWinner(r,[...entries,{...entries[0],number:4}],4,prizes,'Corrected',4);assert.equal(r.history.length,4);assert.equal(r.results.find(v=>v.place===2)?.number,4);
 assert.deepEqual(parseWinnerRound(r),r);assert.throws(()=>publishWinner(r,entries.map(t=>({...t,valid:false})),2,prizes,'',5));
});
test('default opt-in uses intro prizes only, explicit opt-out/no prizes; public transport removes all private mappings',()=>{
 const s=defaultCeremony();assert.equal(winnerRoundEnabled(s.config),false);s.config.prizes=['Gold'];assert.equal(winnerRoundEnabled(s.config),true);
 s.config.outro={...defaultCeremony().config,winnerRoundEnabled:false};assert.equal(winnerRoundEnabled(s.config),false);s.config.outro.winnerRoundEnabled=true;assert.equal(winnerRoundEnabled(s.config),true);
 assert.deepEqual(winnerPlaces(['Gold']),[1]);assert.deepEqual(winnerPlaces(['Gold','','Bronze']),[3,1]);
 const round=chooseWinnerPlace(undefined,id(1),1,['Gold']);const privateState={...s,winnerRound:round,nicknames:{[`${id(1)}:${card.id}`]:'Secret name'}};
 assert.deepEqual(parseCeremony(privateState),privateState);const safe=JSON.stringify(audienceCeremony(privateState));assert.ok(!safe.includes('Secret name'));assert.ok(!safe.includes('winnerRound"'));assert.throws(()=>cleanWinnerName('<script>'));assert.equal(cleanWinnerName(' Agatha '),'Agatha');assert.throws(()=>parseCeremonyConfig({...s.config,winnerRoundEnabled:'true'}));
});

test('explicit ticket withdrawal preserves number/history, is scoped by run, blocks reuse and stays private',()=>{
 const entries=[{number:1,valid:true,needsReview:false,cardId:card.id},{number:2,valid:true,needsReview:false,cardId:card.id}],withdrawals=[{runId:id(1),number:1,revision:8}];
 assert.deepEqual(parseTicketWithdrawals(withdrawals),withdrawals);assert.throws(()=>parseTicketWithdrawals([...withdrawals,...withdrawals]));
 assert.equal(withoutWithdrawnTickets(entries,withdrawals,id(2))[0].valid,true);
 const current=withoutWithdrawnTickets(entries,withdrawals,id(1));assert.equal(current[0].number,1);assert.equal(current[0].valid,false);assert.equal(current[1].valid,true);assert.equal(entries[0].valid,true);
 const state={...defaultCeremony(),ticketWithdrawals:withdrawals};assert.deepEqual(parseCeremony(state).ticketWithdrawals,withdrawals);assert.equal(audienceCeremony(state).ticketWithdrawals,undefined);
});

test('line-based checks allocate simultaneous wins, preserve journal order and deduplicate rechecks',()=>{
 const f=fixture(),check={kind:'checkAndRecord' as const,cardId:card.id,context,raffleVersion:3 as const};
 assert.deepEqual(parseEventCommand(check),check);
 for(const n of card.cells.slice(0,3).flat())if(n!==null)f.send({kind:'draw',number:n});
 f.send(check);
 const first=f.state.tickets!;
 assert.deepEqual(first.map(t=>[t.number,t.line]),[[1,'ROW_1'],[2,'ROW_2'],[3,'ROW_3']]);
 assert.ok(first.every(t=>t.registeredAt!==undefined));
 f.send(check);
 assert.deepEqual(f.state.tickets,first);
 for(const n of card.cells[3])if(n!==null)f.send({kind:'draw',number:n});
 f.send(check);
 assert.deepEqual(f.state.tickets?.map(t=>t.number),[1,2,3,4]);
 assert.equal(f.state.tickets?.at(-1)?.line,'ROW_4');
 const firstRound=currentEventRound(f.state);
 const occupied=Array.from({length:90},(_,i)=>({...first[0],number:i+1,cardId:id(1000+i)}));
 const overflow=registerTickets(occupied,firstRound,first[0].claimIds[0],card,3000);
 assert.deepEqual(overflow.slice(90).map(ticket=>ticket.number),[91,92,93]);
 assert.equal(raffleSummary(raffleEntries(overflow,[firstRound],[card])).overCapacity,true);

 f.send({kind:'closeRound'});
 const themed={...f.state.frozen[0],id:id(5),label:'Themenbingo',terms:parseTermSet({
  version:1,name:'Themenbingo',publication:'HIDDEN',
  entries:Array.from({length:75},(_,i)=>({number:i+1,text:`Lösung ${i+1}`}))
 })};
 f.send({kind:'startRound',roundId:themed.id,preparationRevision:0},[card],themed);
 for(const n of card.cells[0])if(n!==null)f.send({kind:'draw',number:n});
 assert.deepEqual(bingoStatistics([card],currentEventRound(f.state).draws).openCardIds,[card.id]);
 f.send(check);
 const current=currentEventRound(f.state),entries=raffleEntries(f.state.tickets!,f.state.run.rounds,[card]);
 assert.deepEqual(entries.map(ticket=>ticket.number),[1,2,3,4,5]);
 assert.equal(entries.at(-1)?.roundId,themed.id);
 assert.deepEqual(bingoStatistics([card],current.draws,current.claims,entries.filter(ticket=>ticket.roundId===current.id)).openCardIds,[]);

});

test('draw target acknowledgement is round-scoped and does not prevent continuing',()=>{
 const f=fixture(),ack={kind:'acknowledgeTarget' as const,roundId:id(3)};
 f.send({kind:'target',number:1});
 assert.throws(()=>f.send(ack),/TARGET_NOT_REACHED/);
 f.send({kind:'draw',number:1});
 f.send(ack);
 f.send({kind:'draw',number:2});
 assert.deepEqual(f.state.acknowledgedTargets,[id(3)]);
 assert.equal(currentEventRound(f.state).draws.length,2);
 f.send({kind:'closeRound'});
 const next={...f.state.frozen[0],id:id(5)};
 f.send({kind:'startRound',roundId:next.id,preparationRevision:0},[card],next);
 f.send({kind:'target',number:1});
 f.send({kind:'draw',number:1});
 f.send({kind:'acknowledgeTarget',roundId:next.id});
 assert.deepEqual(f.state.acknowledgedTargets,[id(3),id(5)]);
});

const prizeNames=['Gold','Silver','Bronze'];
const keepOrder=(bound:number)=>bound-1;
function confirmedLots(roundSizes:readonly number[]){
 let number=0;
 return roundSizes.flatMap((size,roundIndex)=>Array.from({length:size},()=>{
  number++;
  return {number,roundId:id(roundIndex+1),cardId:card.id,cardCode:card.shortCode,nickname:'Agatha',line:null,claimIds:[id(100+number)],valid:true,needsReview:false};
 }));
}
function assertPool(allocation:RaffleAllocation,spent:readonly number[]=[]){
 const available=Array.from({length:allocation.ballCount},(_,index)=>index+1).filter(ball=>!spent.includes(ball));
 const assigned=allocation.lots.flatMap(lot=>lot.balls);
 assert.deepEqual([...assigned].sort((a,b)=>a-b),available,'Each remaining physical ball has exactly one owner');
 assert.equal(new Set(assigned).size,assigned.length);
 const sizes=allocation.lots.map(lot=>lot.balls.length);
 assert.ok(sizes.every(size=>size>0));
 assert.ok(Math.max(...sizes)-Math.min(...sizes)<=1);
}

test('75 and 90 balls are randomly assigned with the expected quotas and alternating round precedence',()=>{
 const entries=confirmedLots([5,5]),order=[id(1),id(2)];
 for(const count of RAFFLE_BALL_COUNTS){
  const allocation=allocateRaffleBalls(count,[...entries].reverse(),order,()=>0);
  assertPool(allocation);
  assert.deepEqual(allocation.lots.map(lot=>lot.ticketNumber),[1,6,2,7,3,8,4,9,5,10]);
  assert.deepEqual(allocation.lots.map(lot=>lot.balls.length),count===75?[8,8,8,8,8,7,7,7,7,7]:Array(10).fill(9));
  assert.notDeepEqual(allocation.lots,allocateRaffleBalls(count,entries,order,keepOrder).lots);
 }
});

test('priorities skip empty rounds, exhaust short rounds and use confirmation order even for historic lots',()=>{
 const entries=confirmedLots([3,0,1,6]);
 const late=entries[0],early=entries[1];
 const ordered=entries.map(ticket=>({...ticket,confirmedOrder:ticket===early?1:ticket===late?2:ticket.number}));
 const allocation=allocateRaffleBalls(75,ordered,[id(1),id(2),id(3),id(4)],keepOrder);
 assert.deepEqual(allocation.lots.map(lot=>lot.ticketNumber),[2,4,5,1,6,3,7,8,9,10]);
 assertPool(allocation);
 for(const sizes of [[7],[0,2],[1,1,0,1,5],[2,5,1,7,3,0,8,5]]){
  const lots=confirmedLots(sizes);
  assertPool(allocateRaffleBalls(75,lots,sizes.map((_,index)=>id(index+1)),keepOrder));
 }
});

test('first and second prize reassign only the winning lot’s spare balls, even for the same card',()=>{
 const entries=confirmedLots([5,5]);
 let round:WinnerRound={...chooseWinnerPlace(undefined,id(20),3,prizeNames),allocation:allocateRaffleBalls(75,entries,[id(1),id(2)],keepOrder)};
 const spent:number[]=[];
 for(const [index,ticketNumber] of [5,10].entries()){
  const before=structuredClone(round.allocation!);
  const winningLot=before.lots.find(lot=>lot.ticketNumber===ticketNumber)!;
  assert.equal(winningLot.balls.length,index===0?7:8);
  const ball=winningLot.balls[0];
  spent.push(ball);
  round=publishAllocatedWinner(round,entries,ball,prizeNames,index+1);
  assertPool(round.allocation!,spent);
  assert.ok(round.allocation!.lots.every(lot=>before.lots.find(old=>old.ticketNumber===lot.ticketNumber)!.balls.every(oldBall=>lot.balls.includes(oldBall))));
  assert.ok(!round.allocation!.lots.some(lot=>lot.ticketNumber===ticketNumber));
  assert.deepEqual(parseWinnerRound(JSON.parse(JSON.stringify(round))),round);
  assert.equal(round.history.at(-1)?.ticketNumber,ticketNumber);
  round=chooseWinnerPlace(round,id(20),index===0?2:1,prizeNames);
  assert.throws(()=>publishAllocatedWinner(round,entries,ball,prizeNames,8),/WINNER_NUMBER_USED/);
 }
 assert.equal(round.results.length,2);
 assert.equal(new Set(round.results.map(result=>result.cardId)).size,1);
 assert.equal(round.allocation!.lots.length,8);
 assert.equal(round.allocation!.lots.flatMap(lot=>lot.balls).length,73);
});

test('double and triple Bingo line lots stay independent and the raffle runs out before a fourth draw',()=>{
 for(const size of [1,2,3]){
  const f=fixture();
  for(const row of card.cells.slice(0,size))for(const number of row)if(number!==null)f.send({kind:'draw',number});
  f.send({kind:'checkAndRecord',cardId:card.id,context,raffleVersion:3});
  const eligible=raffleEntries(f.state.tickets!,f.state.run.rounds,[card]).filter(entry=>entry.valid);
  assert.equal(eligible.length,size);
  const entries=eligible.map(ticket=>({...ticket,cardCode:card.shortCode,nickname:'Agatha'}));
  const allocation=allocateRaffleBalls(75,entries,f.state.run.rounds.map(round=>round.id),keepOrder);
  let round:WinnerRound={...chooseWinnerPlace(undefined,id(20),3,prizeNames),allocation};
  for(let index=0;index<size;index++){
   const chosen=round.allocation!.lots[0].balls[0];
   round=publishAllocatedWinner(round,entries,chosen,prizeNames,index+1);
   if(index+1<size)round=chooseWinnerPlace(round,id(20),index===0?2:1,prizeNames);
  }
  assert.equal(round.results.length,size);
  assert.equal(round.allocation?.lots.length,0);
  assert.equal(parseWinnerRound(round).history.length,size);
  assert.throws(()=>publishAllocatedWinner(round,entries,75,prizeNames,5),/INVALID_RAFFLE_NUMBER|WINNER_NUMBER_USED/);
 }
});

test('a manually recognized Double or Triple still supplies two or three distinct lots',()=>{
 for(const [stage,count] of [['DOUBLE',2],['TRIPLE',3]] as const){
  const f=fixture();
  f.send({kind:'check',cardId:card.id,context});
  f.send({kind:'decideCheck',checkId:f.state.checks![0].id,action:'CONFIRM',reason:'Explizit anerkannt',manualStage:stage});
  const journalLots=raffleEntries(f.state.tickets!,f.state.run.rounds,[card]);
  const eligible=includeStageLots(journalLots,f.state.run.rounds);
  assert.equal(eligible.length,count);
  assert.ok(eligible.every(ticket=>ticket.valid&&ticket.cardId===card.id));
  assert.equal(new Set(eligible.map(ticket=>ticket.number)).size,count);
  assert.equal(journalLots.length,1);
 }
});

test('a direct Triple in a historical stage-only journal also supplies three lots',()=>{
 const f=fixture();
 for(const row of card.cells.slice(0,3))for(const number of row)if(number!==null)f.send({kind:'draw',number});
 f.send({kind:'checkAndRecord',cardId:card.id,context,raffleVersion:2});
 const journalLots=raffleEntries(f.state.tickets!,f.state.run.rounds,[card]);
 assert.equal(journalLots.length,1);
 assert.deepEqual(includeStageLots(journalLots,f.state.run.rounds).map(ticket=>ticket.stage),['TRIPLE','TRIPLE','TRIPLE']);
});

test('overflow fails before assignment, and an eligible historic pending lot keeps its identity',()=>{
 const seventySix=confirmedLots([76]),ninetyOne=confirmedLots([91]);
 assert.throws(()=>allocateRaffleBalls(75,seventySix,[id(1)],keepOrder),/RAFFLE_OVER_CAPACITY/);
 assert.throws(()=>allocateRaffleBalls(90,ninetyOne,[id(1)],keepOrder),/RAFFLE_OVER_CAPACITY/);
 assertPool(allocateRaffleBalls(90,seventySix,[id(1)],keepOrder));
 const pending=[{roundId:id(1),cardId:card.id,stage:'BINGO' as const,claimIds:[id(30)]}];
 const last=winnerRoundTickets(seventySix,pending).at(-1)!;
 assert.equal(last.number,winnerRoundTickets(ninetyOne,pending).at(-1)?.number);
 assert.ok(allocateRaffleBalls(75,[last],[id(1)],keepOrder).lots[0].balls.includes(75));
});

test('withdrawal redistributes balls and malformed or public projections cannot expose the allocation',()=>{
 const entries=confirmedLots([3,4]);
 const allocation=allocateRaffleBalls(75,entries,[id(1),id(2)],keepOrder);
 const round={...chooseWinnerPlace(undefined,id(20),3,prizeNames),allocation};
 const missing=entries.map(ticket=>ticket.number===1?{...ticket,valid:false}:ticket);
 assert.equal(allocationMatchesPool(round,missing),false);
 const reduced={...round,allocation:removeRaffleLot(allocation,1)};
 assert.equal(allocationMatchesPool(reduced,missing),true);
 assertPool(reduced.allocation);
 const corrupt=structuredClone(round);corrupt.allocation.lots[0].balls[0]=corrupt.allocation.lots[1].balls[0];
 assert.throws(()=>parseWinnerRound(corrupt),/INVALID_WINNER_ROUND/);
 const state={...defaultCeremony(),winnerRound:reduced};
 assert.deepEqual(parseCeremony(JSON.parse(JSON.stringify(state))),state);
 assert.equal(Object.hasOwn(audienceCeremony(state),'winnerRound'),false);
});
