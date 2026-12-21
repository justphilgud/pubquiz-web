import type {Stage} from '../core/cards';
export type PendingCelebration={stage:Stage};
export type BingoNotice={id:string;roundId:string;stage?:Stage;name?:string;startsAt:number;endsAt:number};
export const roundCardKey=(roundId:string,cardId:string)=>[roundId,cardId].join(':');
export const stageRank=(stage:Stage)=>({BINGO:1,DOUBLE:2,TRIPLE:3}[stage]);
export function appendNotice(prior:readonly BingoNotice[]|undefined,input:{id:string;roundId:string;stage?:Stage;name?:string;at:number}):BingoNotice[]{
 const current=(prior??[]).filter(n=>n.roundId===input.roundId&&n.endsAt>input.at);
 const startsAt=Math.max(input.at,current.at(-1)?.endsAt??0);
 return [...current,{id:input.id,roundId:input.roundId,stage:input.stage,name:input.name,startsAt,endsAt:startsAt+(input.stage?5000:3500)}];
}
