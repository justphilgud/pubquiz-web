export const RAFFLE_BALL_COUNTS=[75,90] as const;
export type RaffleBallCount=typeof RAFFLE_BALL_COUNTS[number];
export type RaffleAllocation={
 ballCount:RaffleBallCount;
 /** Order breaks ties after comparing the current number of balls. */
 lots:{ticketNumber:number;balls:number[]}[];
};

export function isRaffleBallCount(value:unknown):value is RaffleBallCount{
 return RAFFLE_BALL_COUNTS.some(count=>count===value);
}

function distribute(lots:RaffleAllocation['lots'],balls:readonly number[]){
 for(const ball of balls){
  const smallest=lots.reduce((best,lot)=>lot.balls.length<best.balls.length?lot:best,lots[0]);
  smallest.balls.push(ball);
 }
}

export function allocateRaffleBalls(ballCount:RaffleBallCount,tickets:readonly {number:number;roundId:string;confirmedOrder?:number}[],roundOrder:readonly string[],randomIndex:(bound:number)=>number):RaffleAllocation{
 if(!isRaffleBallCount(ballCount))throw Error('INVALID_RAFFLE_BALL_COUNT');
 if(tickets.length===0)throw Error('INVALID_RAFFLE_NUMBER');
 if(tickets.length>ballCount)throw Error('RAFFLE_OVER_CAPACITY');
 if(new Set(tickets.map(ticket=>ticket.number)).size!==tickets.length)throw Error('INVALID_RAFFLE_NUMBER');

 const byRound=new Map(roundOrder.map(roundId=>[roundId,[] as number[]]));
 for(const ticket of [...tickets].sort((a,b)=>(a.confirmedOrder??a.number)-(b.confirmedOrder??b.number)||a.number-b.number)){
  const round=byRound.get(ticket.roundId)??[];
  round.push(ticket.number);
  byRound.set(ticket.roundId,round);
 }
 const rounds=[...byRound.values()];
 const lots=Array.from({length:Math.max(...rounds.map(round=>round.length))},(_,index)=>
  rounds.flatMap(round=>round[index]===undefined?[]:[{ticketNumber:round[index],balls:[] as number[]}])
 ).flat();
 const balls=Array.from({length:ballCount},(_,index)=>index+1);
 for(let bound=balls.length;bound>1;bound--){
  const index=randomIndex(bound);
  [balls[bound-1],balls[index]]=[balls[index],balls[bound-1]];
 }
 distribute(lots,balls);
 return {ballCount,lots};
}

/** Reuse only the removed lot's balls. An already drawn ball stays out of the blower. */
export function removeRaffleLot(allocation:RaffleAllocation,ticketNumber:number,drawnBall?:number):RaffleAllocation{
 const removed=allocation.lots.find(lot=>lot.ticketNumber===ticketNumber);
 if(!removed)return allocation;
 const lots=allocation.lots.filter(lot=>lot!==removed).map(lot=>({...lot,balls:[...lot.balls]}));
 if(lots.length)distribute(lots,removed.balls.filter(ball=>ball!==drawnBall));
 return {...allocation,lots};
}

export function parseRaffleAllocation(value:unknown,draws:readonly {number:number;ticketNumber?:number}[]):RaffleAllocation{
 const invalid=()=>{throw Error('INVALID_WINNER_ROUND');};
 const allocation=value as RaffleAllocation;
 if(!allocation||Object.keys(allocation).sort().join()!=='ballCount,lots'||!isRaffleBallCount(allocation.ballCount)||!Array.isArray(allocation.lots)||allocation.lots.length>allocation.ballCount)return invalid();
 const spentBalls=new Set<number>(),ticketNumbers=new Set<number>();
 const validBall=(ball:number)=>Number.isInteger(ball)&&ball>=1&&ball<=allocation.ballCount;
 const validTicket=(ticket:number|undefined):ticket is number=>typeof ticket==='number'&&Number.isSafeInteger(ticket)&&ticket>=1;
 for(const draw of draws){
  if(!validBall(draw.number)||spentBalls.has(draw.number)||!validTicket(draw.ticketNumber)||ticketNumbers.has(draw.ticketNumber))return invalid();
  spentBalls.add(draw.number);
  ticketNumbers.add(draw.ticketNumber);
 }
 const allBalls=new Set(spentBalls);
 for(const lot of allocation.lots){
  if(!lot||Object.keys(lot).sort().join()!=='balls,ticketNumber'||!validTicket(lot.ticketNumber)||ticketNumbers.has(lot.ticketNumber)||!Array.isArray(lot.balls)||lot.balls.length===0||lot.balls.length>allocation.ballCount)return invalid();
  ticketNumbers.add(lot.ticketNumber);
  for(const ball of lot.balls){
   if(!validBall(ball)||allBalls.has(ball))return invalid();
   allBalls.add(ball);
  }
 }
 if(allocation.lots.length&&allBalls.size!==allocation.ballCount)return invalid();
 return allocation;
}
