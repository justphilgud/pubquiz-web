import {selectRaffleWinner,type RaffleEntry} from './raffle';
export type WinnerPlace=1|2|3;
export type WinnerResult={place:WinnerPlace;number:number;cardId:string;cardCode:string;nickname:string;prize:string;revision:number};
export type WinnerRound={version:1;runId:string;place:WinnerPlace;results:WinnerResult[];history:WinnerResult[]};
export function cleanWinnerName(value:unknown):string{
 if(typeof value!=='string'||value.trim().length>80||/[\u0000-\u001f\u007f<>]/.test(value))throw Error('INVALID_WINNER_NAME');
 return value.trim();
}
export function parseWinnerRound(value:unknown):WinnerRound{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('INVALID_WINNER_ROUND');
 const r=value as WinnerRound;
 if(Object.keys(r).sort().join()!=='history,place,results,runId,version'||r.version!==1||!/^[a-f0-9-]{36}$/i.test(r.runId)||![1,2,3].includes(r.place)||!Array.isArray(r.results)||r.results.length>3||!Array.isArray(r.history)||r.history.length>100)throw Error('INVALID_WINNER_ROUND');
 for(const row of [...r.results,...r.history]){
  if(!row||Object.keys(row).sort().join()!=='cardCode,cardId,nickname,number,place,prize,revision'||![1,2,3].includes(row.place)||!Number.isInteger(row.number)||row.number<1||row.number>90||!/^[a-f0-9-]{36}$/i.test(row.cardId)||typeof row.cardCode!=='string'||row.cardCode.length>64||typeof row.prize!=='string'||!row.prize.trim()||row.prize.length>300||cleanWinnerName(row.nickname)!==row.nickname||!Number.isSafeInteger(row.revision)||row.revision<0)throw Error('INVALID_WINNER_ROUND');
 }
 if(new Set(r.results.map(v=>v.place)).size!==r.results.length||new Set(r.results.map(v=>v.number)).size!==r.results.length)throw Error('INVALID_WINNER_ROUND');
 return structuredClone(r);
}
export function winnerPlaces(prizes:readonly string[]):WinnerPlace[]{return ([3,2,1] as const).filter(n=>prizes[n-1]?.trim());}
export function chooseWinnerPlace(previous:WinnerRound|undefined,runId:string,place:WinnerPlace,prizes:readonly string[]):WinnerRound{
 const places=winnerPlaces(prizes),old=previous?.runId===runId?previous:undefined;
 if(!places.includes(place)||!old&&place!==places[0])throw Error('WINNER_ORDER');
 if(old){const target=places.indexOf(place);if(places.slice(0,target).some(p=>!old.results.some(r=>r.place===p)))throw Error('WINNER_ORDER');}
 return {version:1,runId,place,results:old?.results??[],history:old?.history??[]};
}
export function publishWinner(state:WinnerRound,entries:readonly (RaffleEntry&{cardCode:string})[],number:number,prizes:readonly string[],nickname:string,revision:number):WinnerRound{
 if(state.history.length>=100)throw Error('WINNER_CORRECTION_LIMIT');
 selectRaffleWinner(entries,number);
 const ticket=entries.find(t=>t.number===number)!;
 if(state.results.some(r=>r.number===number&&r.place!==state.place))throw Error('WINNER_NUMBER_USED');
 if(!prizes[state.place-1]?.trim())throw Error('WINNER_PRIZE_MISSING');
 const existing=state.results.find(r=>r.place===state.place);
 if(existing?.number===number)return state;
 const result:WinnerResult={place:state.place,number,cardId:ticket.cardId,cardCode:ticket.cardCode,nickname:cleanWinnerName(nickname),prize:prizes[state.place-1],revision};
 return {...state,results:[...state.results.filter(r=>r.place!==state.place),result],history:[...state.history,result]};
}

export type TicketWithdrawal={runId:string;number:number;revision:number};
export function parseTicketWithdrawals(value:unknown):TicketWithdrawal[]{
 if(!Array.isArray(value)||value.length>3000)throw Error('INVALID_CEREMONY');
 const identities=new Set<string>();
 for(const row of value){if(!row||Object.keys(row).sort().join()!=='number,revision,runId'||!/^[a-f0-9-]{36}$/i.test(row.runId)||!Number.isInteger(row.number)||row.number<1||row.number>90||!Number.isSafeInteger(row.revision)||row.revision<0)throw Error('INVALID_CEREMONY');const key=row.runId+':'+row.number;if(identities.has(key))throw Error('INVALID_CEREMONY');identities.add(key);}
 return structuredClone(value);
}
export function withoutWithdrawnTickets<T extends {number:number;valid:boolean;needsReview:boolean;blocksDraw?:boolean}>(entries:readonly T[],withdrawals:readonly TicketWithdrawal[]|undefined,runId:string):(T&{withdrawn:boolean})[]{
 const removed=new Set(withdrawals?.filter(w=>w.runId===runId).map(w=>w.number));
 return entries.map(t=>({...t,withdrawn:removed.has(t.number),...(removed.has(t.number)?{valid:false,needsReview:false,blocksDraw:false}:{})}));
}
