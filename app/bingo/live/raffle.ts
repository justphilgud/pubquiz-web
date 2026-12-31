import {evaluateClaim,isConfirmed,type BingoRound} from '../core/round';
import type {BingoCard,LineId,Stage} from '../core/cards';

export type RaffleTicket = {number:number;roundId:string;cardId:string;line:LineId|null;claimIds:string[];stage?:Stage;registeredAt?:number};
export type RaffleEntry = RaffleTicket & {valid:boolean;needsReview:boolean;blocksDraw?:boolean};
const stageSize={BINGO:1,DOUBLE:2,TRIPLE:3} as const;
/** Stable allocation order follows confirmed journal events, never ball numbers. */
export function registerTickets(tickets:readonly RaffleTicket[],round:BingoRound,claimId:string,card:BingoCard, registeredAt?:number):RaffleTicket[] {
  const claim=round.claims.find(c=>c.id===claimId);
  if(!claim||!isConfirmed(claim))return [...tickets];
  const achieved=evaluateClaim(round,claim,card).lines;
  const prior=tickets.filter(t=>t.roundId===round.id&&t.cardId===card.id&&t.line!==null&&achieved.includes(t.line)).map(t=>t.line).filter((line):line is LineId=>line!==null);
  const lines=registeredAt===undefined?[...new Set([...prior,...achieved])].slice(0,stageSize[claim.stage]):achieved;
  const next=tickets.map(t=>({...t,claimIds:[...t.claimIds]}));
  for(const line of lines){
    const existing=next.find(t=>t.roundId===round.id&&t.cardId===card.id&&t.line===line);
    if(existing){if(!existing.claimIds.includes(claimId))existing.claimIds.push(claimId);}
    else next.push({number:next.length+1,roundId:round.id,cardId:card.id,line,claimIds:[claimId],...(registeredAt===undefined?{}:{registeredAt})});
  }
  return next;
}
export function raffleEntries(tickets:readonly RaffleTicket[],rounds:readonly BingoRound[],cards:readonly BingoCard[],reviewableClaimIds?:readonly string[]):RaffleEntry[]{
  return tickets.map(ticket=>{
    const round=rounds.find(r=>r.id===ticket.roundId),card=cards.find(c=>c.id===ticket.cardId);
    const claims=round?.claims.filter(c=>ticket.claimIds.includes(c.id)&&isConfirmed(c))??[];
    const direct=reviewableClaimIds?claims.filter(c=>reviewableClaimIds.includes(c.id)):[];
    // An explicit current confirmation may support an existing ticket without
    // rewriting its old manual evidence. Legacy-only uncertain tickets stay void.
    const relevant=direct.length?direct:claims;
    const needsReview=relevant.some(c=>c.needsReview);
    return {...ticket,needsReview,valid:!!round&&!!card&&!needsReview&&relevant.some(c=>(ticket.stage?(c.stage===ticket.stage&&c.decisions.at(-1)?.method==='MANUAL'||evaluateClaim(round,c,card).lines.length>=stageSize[ticket.stage]):ticket.line!==null&&evaluateClaim(round,c,card).lines.includes(ticket.line))),...(reviewableClaimIds?{blocksDraw:direct.some(c=>c.needsReview)}:{})};
  });
}
export function raffleSummary(entries:readonly RaffleEntry[]){
  const valid=entries.filter(e=>e.valid),max=valid.at(-1)?.number??0;
  return {count:valid.length,max,overCapacity:max>90,needsReview:entries.some(e=>e.needsReview&&e.blocksDraw!==false),voidNumbers:entries.filter(e=>!e.valid).map(e=>e.number)};
}
export function selectRaffleWinner(entries:readonly RaffleEntry[],number:number){
  const summary=raffleSummary(entries);
  if(summary.overCapacity)throw Error('RAFFLE_OVER_CAPACITY');
  if(summary.needsReview)throw Error('RAFFLE_REVIEW_REQUIRED');
  const winner=entries.find(e=>e.number===number&&e.valid);
  if(!Number.isInteger(number)||!winner)throw Error('INVALID_RAFFLE_NUMBER');
  return winner;
}

/** New journal writes allocate once per confirmed stage; legacy line tickets replay unchanged. */
export type PendingTicket={roundId:string;cardId:string;stage:Stage;claimIds:string[]};

/** Historic stages above the old ball limit still have a stable identity in the new raffle. */
export function winnerRoundTickets(tickets:readonly RaffleTicket[],pending:readonly PendingTicket[]):RaffleTicket[]{
 // A separate numeric ID range keeps these IDs stable if a newer journal entry adds a line ticket.
 const historicStageOffset=1_000_000_000;
 return [...tickets,...pending.map((ticket,index)=>({...ticket,line:null,number:historicStageOffset+index+1}))];
}

/** Some older journals and manual confirmations record one stage instead of its individual lots. */
export function includeStageLots(tickets:readonly RaffleEntry[],rounds:readonly BingoRound[]):RaffleEntry[]{
 const confirmations=new Map(rounds.flatMap(round=>round.claims
  .filter(claim=>!claim.needsReview&&isConfirmed(claim)&&claim.decisions.at(-1)?.method==='MANUAL')
  .map(claim=>[claim.id,claim.stage] as const)));
 if(confirmations.size===0&&!tickets.some(ticket=>ticket.stage))return [...tickets];

 const byCard=new Map<string,RaffleEntry[]>();
 for(const ticket of tickets.filter(ticket=>ticket.valid)){
  const key=`${ticket.roundId}:${ticket.cardId}`;
  const group=byCard.get(key)??[];
  group.push(ticket);
  byCard.set(key,group);
 }
 const supplemental:RaffleEntry[]=[];
 const manualStageOffset=2_000_000_000;
 for(const group of byCard.values()){
  let strongest:{ticket:RaffleEntry;stage:Stage;claimId:string}|undefined;
  for(const ticket of group)for(const claimId of ticket.claimIds){
   const stage=confirmations.get(claimId)??ticket.stage;
   if(stage&&(!strongest||stageSize[stage]>stageSize[strongest.stage]))strongest={ticket,stage,claimId};
  }
  if(!strongest)continue;
  const {ticket,stage,claimId}=strongest;
  for(let index=0;index<stageSize[stage]-group.length;index++){
   supplemental.push({...ticket,stage,line:null,claimIds:[claimId,...ticket.claimIds.filter(id=>id!==claimId)],number:manualStageOffset+ticket.number*3+index});
  }
 }
 return [...tickets,...supplemental];
}

export function registerStageTicket(tickets:readonly RaffleTicket[],pending:readonly PendingTicket[],round:BingoRound,claimId:string,card:BingoCard){
 const claim=round.claims.find(c=>c.id===claimId);
 const next=tickets.map(t=>({...t,claimIds:[...t.claimIds]})),waiting=pending.map(t=>({...t,claimIds:[...t.claimIds]}));
 if(!claim||!isConfirmed(claim))return {tickets:next,pending:waiting};
 const prior=next.find(t=>t.roundId===round.id&&t.cardId===card.id&&t.stage===claim.stage)??next.filter(t=>t.roundId===round.id&&t.cardId===card.id&&!t.stage)[stageSize[claim.stage]-1];
 const stalled=waiting.find(t=>t.roundId===round.id&&t.cardId===card.id&&t.stage===claim.stage);
 if(prior||stalled){const item=(prior??stalled)!;if(!item.claimIds.includes(claimId))item.claimIds.push(claimId);return {tickets:next,pending:waiting};}
 const item={roundId:round.id,cardId:card.id,stage:claim.stage,claimIds:[claimId]};
 // Historical numbers are never renumbered/recycled; overflow remains recorded without a ball number.
 const max=Math.max(0,...next.map(t=>t.number));
 if(max>=90)waiting.push(item);else next.push({...item,number:max+1,line:evaluateClaim(round,claim,card).lines[0]??null});
 return {tickets:next,pending:waiting};
}
