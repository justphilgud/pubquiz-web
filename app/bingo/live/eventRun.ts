import {cleanWinnerName} from './winnerRound';
import {appendNotice,stageRank,roundCardKey,type BingoNotice,type PendingCelebration} from './liveNotices';
import {registerStageTicket,registerTickets,type PendingTicket,type RaffleTicket} from "./raffle";
import type { CardCheck } from './cardChecks';
import { evaluateCard, requireNumber, type BingoCard, type Stage } from "../core/cards";
import { addRound, closeRound, endRun, openRound, pauseRun, resumeRun, type BingoRun } from "../core/run";
import { createRound, correctDraw, decideClaim, recordClaim, evaluateClaim, isConfirmed } from "../core/round";
import { applyLiveEvent, assertUuid, initialState, parseLiveCommand, type Call, type FrozenRound, type LiveCommand, type LiveEvent } from "./live";

/** V2 is opt-in. AP3 replay and its one-round histories are deliberately unchanged. */
export type EventCall = Call & { roundId: string; recordedAt: number };
export type AudioDirection = 'FORWARD'|'REVERSE';
export type BingoPlayback = {id:string;drawId:string;action:'PLAY'|'PAUSE'|'REPLAY'|'STOP';autoplay?:true;direction?:AudioDirection;pixelStage?:1|2|3|'ORIGINAL';at:number;sequence:number;restartId:string|null;position:number};
export type EventRunState = { roundNames?:Record<string,string>;pendingCelebrations?:Record<string,PendingCelebration>;notices?:BingoNotice[];celebrationSoundEnabled?:boolean;feedbackChecks?:string[]; hint?:{drawId:string;text:string}; breakTimer?:{roundId:string;endsAt:number|null;ended:boolean;pausedSeconds?:number}; wasReset?:boolean; presentation?: 'INTRO'|'ROUND_TITLE'|'PLAY'; selectedRoundId?:string; acknowledgedTargets?:readonly string[]; tickets?:readonly RaffleTicket[]; pendingTickets?:readonly PendingTicket[]; stageChecks?:readonly string[]; checks?: readonly CardCheck[]; playback?:BingoPlayback; revealed?:readonly string[]; version: 2; contextRevision:number; run: BingoRun; calls: readonly EventCall[]; frozen: readonly FrozenRound[] };
export type EventCommand = {kind:'saveNickname';cardId:string;name:string}|{kind:'hint';drawId:string;text:string|null}|{kind:'celebrationSound';enabled:boolean}|{kind:'breakTimerControl';roundId:string;action:'PAUSE'|'RESUME'}|{kind:'breakTimer';roundId:string;seconds:number|null;ended?:true;paused?:true}|{kind:'reset'} | {kind:'beginIntro'} | {kind:'showRoundTitle'} | {kind:'beginRound'} | {kind:'acknowledgeTarget';roundId:string} | {kind:'checkAndRecord';cardId:string;context:string;raffleVersion?:2|3;feedback?:true} | {kind:'undoCheck';checkId:string} | Exclude<LiveCommand, { kind: "call" } | { kind: "correct" }> |
  { kind: "call"; stage: Stage; context: string } | {kind:"check";cardId:string;context:string} | {kind:"decideCheck";checkId:string;action:"CONFIRM"|"REJECT"|"REVOKE";reason:string;manualStage?:Stage} | {kind:"reveal";drawId:string} |
  {kind:'playback';drawId:string;action:'PLAY'|'PAUSE'|'REPLAY'|'STOP';direction?:AudioDirection;pixelStage?:1|2|3|'ORIGINAL'} |
  { kind: "correct"; drawId: string; number: number; reason: string } |
  {kind:"navigateRound";roundId:string;preparationRevision:number} | {kind:"showRound";roundId:string;preparationRevision:number} | { kind: "closeRound" } | { kind: "startRound"; roundId: string; preparationRevision:number } | {kind:"appendRound";label:string;target:number;preparationRevision:number};
export type EventRunEvent = Omit<LiveEvent, "command"> & { command: EventCommand; frozen?: FrozenRound };
export function parseEventCommand(value: unknown): EventCommand {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("INVALID_COMMAND");
  const r = value as Record<string, unknown>;
  if(['reset','beginIntro','showRoundTitle','beginRound'].includes(String(r.kind))){if(Object.keys(r).join()!=='kind')throw Error('INVALID_COMMAND');return r as EventCommand;}
  if(r.kind==='saveNickname'){
    assertUuid(r.cardId);if(Object.keys(r).sort().join()!=='cardId,kind,name'||typeof r.name!=='string'||cleanWinnerName(r.name)!==r.name)throw Error('INVALID_COMMAND');return r as EventCommand;
  }
  if(r.kind==='hint'){
    assertUuid(r.drawId);if(Object.keys(r).sort().join()!=='drawId,kind,text'||r.text!==null&&(typeof r.text!=='string'||!r.text.trim()||r.text.length>1000))throw Error('INVALID_COMMAND');return r as EventCommand;
  }
  if(r.kind==='celebrationSound'){
    if(Object.keys(r).sort().join()!=='enabled,kind'||typeof r.enabled!=='boolean')throw Error('INVALID_COMMAND');return r as EventCommand;
  }
  if(r.kind==='breakTimerControl'){
    assertUuid(r.roundId);if(Object.keys(r).sort().join()!=='action,kind,roundId'||!['PAUSE','RESUME'].includes(String(r.action)))throw Error('INVALID_COMMAND');return r as EventCommand;
  }
  if(r.kind==='breakTimer'){
    assertUuid(r.roundId);if(Object.keys(r).sort().join()!==(Object.hasOwn(r,'ended')?'ended,kind,roundId,seconds':Object.hasOwn(r,'paused')?'kind,paused,roundId,seconds':'kind,roundId,seconds')||Object.hasOwn(r,'paused')&&(r.paused!==true||r.seconds===null)||r.seconds!==null&&(!Number.isInteger(r.seconds)||Number(r.seconds)<1||Number(r.seconds)>3600)||Object.hasOwn(r,'ended')&&(r.ended!==true||r.seconds!==null))throw Error('INVALID_COMMAND');return r as EventCommand;
  }
  if(r.kind==='acknowledgeTarget'){assertUuid(r.roundId);if(Object.keys(r).sort().join()!=='kind,roundId')throw Error('INVALID_COMMAND');return r as EventCommand;}
  if(r.kind==='undoCheck'){assertUuid(r.checkId);if(Object.keys(r).sort().join()!=='checkId,kind')throw Error('INVALID_COMMAND');return r as EventCommand;}
  if(r.kind==='decideCheck'){assertUuid(r.checkId);if(Object.keys(r).sort().join()!==('action,checkId,kind'+(Object.hasOwn(r,'manualStage')?',manualStage':'')+',reason'))throw Error('INVALID_COMMAND');if(Object.hasOwn(r,'manualStage')&&(r.action!=='CONFIRM'||!['BINGO','DOUBLE','TRIPLE'].includes(String(r.manualStage))))throw Error('INVALID_COMMAND');parseLiveCommand({kind:'decide',callId:r.checkId,action:r.action,reason:r.reason});return r as EventCommand;}
  if(r.kind==='check'||r.kind==='checkAndRecord') {assertUuid(r.cardId);if(Object.keys(r).sort().join()!==('cardId,context'+(r.kind==='checkAndRecord'&&Object.hasOwn(r,'feedback')?',feedback':'')+',kind'+(r.kind==='checkAndRecord'&&Object.hasOwn(r,'raffleVersion')?',raffleVersion':''))||Object.hasOwn(r,'feedback')&&(r.kind!=='checkAndRecord'||r.feedback!==true)||Object.hasOwn(r,'raffleVersion')&&r.raffleVersion!==2&&r.raffleVersion!==3||typeof r.context!=='string'||! /^[a-f0-9]{64}$/.test(r.context))throw Error('INVALID_CALL_CONTEXT');return r as EventCommand;}
  if(r.kind==='playback'){assertUuid(r.drawId);if(Object.keys(r).sort().join()!==('action,'+(Object.hasOwn(r,'direction')?'direction,':'')+'drawId,kind'+(Object.hasOwn(r,'pixelStage')?',pixelStage':''))||!['PLAY','PAUSE','REPLAY','STOP'].includes(String(r.action))||Object.hasOwn(r,'direction')&&(!['FORWARD','REVERSE'].includes(String(r.direction))||r.action!=='REPLAY')||Object.hasOwn(r,'pixelStage')&&(![1,2,3,'ORIGINAL'].includes(r.pixelStage as number|string)||r.action!=='REPLAY'||Object.hasOwn(r,'direction')))throw Error('INVALID_COMMAND');return r as EventCommand;}
  if(r.kind==='reveal'){assertUuid(r.drawId);if(Object.keys(r).sort().join()!=='drawId,kind')throw Error('INVALID_COMMAND');return r as EventCommand;}
  if (r.kind === "closeRound") { if (Object.keys(r).join() !== "kind") throw Error("INVALID_COMMAND"); return {kind:"closeRound"}; }
  if(r.kind==="appendRound") {if(Object.keys(r).sort().join()!=="kind,label,preparationRevision,target"||typeof r.label!=="string"||!r.label.trim()||r.label.length>80||!Number.isSafeInteger(r.preparationRevision)||Number(r.preparationRevision)<0||!Number.isInteger(r.target)||Number(r.target)<1||Number(r.target)>75)throw Error("INVALID_COMMAND");return r as EventCommand;}
  if (r.kind === "startRound" || r.kind === "navigateRound" || r.kind === "showRound") { assertUuid(r.roundId); if(Object.keys(r).sort().join()!=="kind,preparationRevision,roundId"||!Number.isSafeInteger(r.preparationRevision)||Number(r.preparationRevision)<0)throw Error("INVALID_COMMAND");return {kind:r.kind,roundId:r.roundId,preparationRevision:Number(r.preparationRevision)}; }
  if (r.kind === "call") {
    if (Object.keys(r).sort().join() !== "context,kind,stage" || typeof r.context !== "string" || !/^[a-f0-9]{64}$/.test(r.context)) throw Error("INVALID_CALL_CONTEXT");
    parseLiveCommand({kind:"call",stage:r.stage}); return r as EventCommand;
  }
  if (r.kind === "correct") {
    assertUuid(r.drawId); if(Object.keys(r).sort().join()!=="drawId,kind,number,reason")throw Error("INVALID_COMMAND");
    if(r.reason==='') requireNumber(r.number as number);
    else parseLiveCommand({kind:"correct",number:r.number,reason:r.reason});
    return r as EventCommand;
  }
  return parseLiveCommand(value) as EventCommand;
}
export function initialEventRun(runId: string, gameId: string, round: FrozenRound, at: number): EventRunState {
  return {version:2,contextRevision:0,...initialState(runId,gameId,round,at),calls:[],frozen:[round]};
}
export function currentEventRound(state: EventRunState) { return state.run.rounds.find(r=>r.id===state.selectedRoundId) ?? state.run.rounds.find(r=>r.status==="OPEN") ?? state.run.rounds.at(-1)!; }
export function blockingCalls(state: EventRunState): boolean {
  const round=currentEventRound(state);
  return state.calls.filter(c=>c.roundId===round.id&&state.checks?.some(check=>check.id===c.id)).some(call=>{
    const claim=round.claims.find(c=>c.id===call.id);
    return !claim || !claim.decisions.length || claim.needsReview;
  });
}
/** Applied only to new writes, never to journal parsing/replay or old retries. */
export function assertCurrentEventCommand(command: EventCommand): void {
  if (['call','identify','decide'].includes(command.kind)) throw Error('LEGACY_CALL_READ_ONLY');
}
/** Pure context, subsequently hashed by the service. Calls/identifications/decisions do not move a draw boundary. */
export function callContextData(state: EventRunState) {
  const r=currentEventRound(state);
  return {contextRevision:state.contextRevision,runId:state.run.id,status:state.run.status,roundId:r.id,roundStatus:r.status,target:r.plannedDraws,draws:r.draws,corrections:r.corrections};
}
function applyEventRunEventInner(state: EventRunState, event: EventRunEvent, cards: readonly BingoCard[]): EventRunState {
  const c=parseEventCommand(event.command),run=state.run,round=currentEventRound(state);
  assertUuid(event.id);
  if (!Number.isSafeInteger(event.at)||event.at<run.lastTransitionAt||!Number.isSafeInteger(event.actorId)||event.actorId<1)throw Error("INVALID_EVENT");
  if(c.kind==='reset'){
    if(state.wasReset)throw Error('ALREADY_RESET');
    return {...state,wasReset:true,hint:undefined,breakTimer:undefined,roundNames:{},pendingCelebrations:{},notices:[],feedbackChecks:[],presentation:undefined,calls:[],checks:[],stageChecks:[],tickets:[],pendingTickets:[],revealed:[],playback:undefined,
      run:{...run,status:'ENDED',activeMs:0,activeSince:null,lastTransitionAt:event.at,rounds:run.rounds.map(r=>({...createRound(r.id,r.plannedDraws),status:'CLOSED' as const}))}};
  }
  if(run.status==="ENDED")throw Error("RUN_ENDED");
  const replace=(next:typeof round):EventRunState=>({...state,run:{...run,rounds:run.rounds.map(r=>r.id===round.id?next:r)}});
  if(c.kind==='saveNickname'){
    const claim=round.claims.find(item=>item.cardId===c.cardId&&isConfirmed(item)&&!item.needsReview);
    if(!claim||round.status!=='OPEN')throw Error('CARD_OR_CALL_NOT_FOUND');
    const key=roundCardKey(round.id,c.cardId),candidate=state.pendingCelebrations?.[key];
    const pending=candidate&&round.claims.some(item=>item.cardId===c.cardId&&item.stage===candidate.stage&&isConfirmed(item)&&!item.needsReview)?candidate:undefined;
    if(pending&&!c.name)throw Error('INVALID_WINNER_NAME');
    const pendingCelebrations={...state.pendingCelebrations};delete pendingCelebrations[key];
    return {...state,roundNames:{...state.roundNames,[key]:c.name},pendingCelebrations,
      ...(pending&&c.name?{notices:appendNotice(state.notices,{id:event.id,roundId:round.id,stage:pending.stage,name:c.name,at:event.at})}:{})};
  }
  if(c.kind==='hint'){
    if(round.status!=='OPEN'||round.draws.at(-1)?.id!==c.drawId||!state.frozen.find(f=>f.id===round.id)?.matching)throw Error('MEDIA_CONTEXT_CHANGED');
    return {...state,hint:c.text===null?undefined:{drawId:c.drawId,text:c.text}};
  }
  if(c.kind==='celebrationSound')return {...state,celebrationSoundEnabled:c.enabled};
  if(c.kind==='breakTimer'||c.kind==='breakTimerControl'){
    if(round.status!=='CLOSED'||round.id!==c.roundId)throw Error('ROUND_NOT_OPEN');
    if(c.kind==='breakTimer'){
      return {...state,breakTimer:{roundId:round.id,endsAt:c.seconds===null||c.paused?null:event.at+c.seconds*1000,ended:c.ended===true,...(c.paused&&c.seconds!==null?{pausedSeconds:c.seconds}:{})}};
    }
    const timer=state.breakTimer;
    if(!timer||timer.ended)throw Error('INVALID_COMMAND');
    if(c.action==='PAUSE'){
      if(timer.endsAt===null||timer.endsAt<=event.at)throw Error('INVALID_COMMAND');
      return {...state,breakTimer:{roundId:round.id,endsAt:null,ended:false,pausedSeconds:Math.ceil((timer.endsAt-event.at)/1000)}};
    }
    if(timer.pausedSeconds===undefined)throw Error('INVALID_COMMAND');
    return {...state,breakTimer:{roundId:round.id,endsAt:event.at+timer.pausedSeconds*1000,ended:false}};
  }
  if(c.kind==='acknowledgeTarget'){
    if(c.roundId!==round.id||round.status!=='OPEN'||round.draws.length<round.plannedDraws)throw Error('TARGET_NOT_REACHED');
    if(state.acknowledgedTargets?.includes(round.id))return state;
    return {...state,acknowledgedTargets:[...(state.acknowledgedTargets??[]),round.id]};
  }
  if(c.kind==='beginIntro') {
    if(state.presentation||state.checks?.length||run.rounds.length!==1||round.draws.length)throw Error('INVALID_PRESENTATION_TRANSITION');
    return {...state,presentation:'INTRO',run:pauseRun(run,event.at)};
  }
  if(c.kind==='showRoundTitle') {
    if(state.presentation!=='INTRO')throw Error('INVALID_PRESENTATION_TRANSITION');
    return {...state,presentation:'ROUND_TITLE'};
  }
  if(c.kind==='beginRound') {
    if(state.presentation!=='ROUND_TITLE'||round.status!=='OPEN'||run.status!=='PAUSED')throw Error('INVALID_PRESENTATION_TRANSITION');
    return {...state,presentation:'PLAY',run:resumeRun(run,event.at)};
  }
  if(c.kind==='checkAndRecord') {
    if(state.presentation&&state.presentation!=='PLAY')throw Error('ROUND_NOT_STARTED');
    const checked=applyEventRunEventInner(state,{...event,command:{kind:'check',cardId:c.cardId,context:c.context}},cards);
    const check=checked.checks!.at(-1)!,card=cards.find(item=>item.id===c.cardId)!;
    const stage=check.original.stages.at(-1);
    const directIds=new Set(checked.checks!.map(item=>item.id));
    const prior=round.claims.filter(claim=>directIds.has(claim.id)&&claim.cardId===card.id&&isConfirmed(claim));
    // A recheck never silently resolves an outstanding correction review.
    const hasNewLine=check.original.lines.some(line=>!state.tickets?.some(ticket=>ticket.roundId===round.id&&ticket.cardId===card.id&&ticket.line===line&&ticket.claimIds.some(id=>prior.some(claim=>claim.id===id))));
    if(!stage||prior.some(claim=>claim.needsReview)||(c.raffleVersion===3?!hasNewLine:prior.some(claim=>claim.stage===stage)))return checked;
    const directRound={...round,claims:round.claims.filter(claim=>directIds.has(claim.id))};
    const claimed=recordClaim(directRound,check.id,card,stage);
    const decided=decideClaim(claimed,check.id,card,{id:event.id,action:'CONFIRM',reason:''},{allowEmptyReason:true,allowRepeatedStage:c.raffleVersion===3});
    const merged={...decided,claims:[...round.claims,...decided.claims.filter(claim=>!round.claims.some(old=>old.id===claim.id))]};
    return {...checked,run:{...run,rounds:run.rounds.map(item=>item.id===round.id?merged:item)},calls:[...state.calls,{id:check.id,roundId:round.id,recordedAt:check.at,stage,throughPosition:check.throughPosition,draws:check.draws,cardId:card.id}]};
  }
  if(c.kind==='undoCheck') {
    const check=state.checks?.find(item=>item.id===c.checkId&&item.roundId===round.id),card=cards.find(item=>item.id===check?.cardId);
    if(!check||!card||round.status!=='OPEN')throw Error('CARD_OR_CALL_NOT_FOUND');
    return replace(decideClaim(round,check.id,card,{id:event.id,action:'REVOKE',reason:''},{allowEmptyReason:true}));
  }
  if(c.kind==="appendRound")return state;
  if(c.kind==='navigateRound'||c.kind==='showRound') {
    const existing=run.rounds.find(r=>r.id===c.roundId),frozen=event.frozen;
    if(existing&&frozen)throw Error('INVALID_NEXT_ROUND');
    if(!existing&&(!frozen||frozen.id!==c.roundId))throw Error('INVALID_NEXT_ROUND');
    return {...state,...(c.kind==='showRound'?{presentation:'ROUND_TITLE' as const}:{}),selectedRoundId:c.roundId,run:{...(c.kind==='showRound'&&run.status==='RUNNING'?pauseRun(run,event.at):run),rounds:existing?run.rounds:[...run.rounds,{...createRound(frozen!.id,frozen!.target),status:'OPEN'}]},frozen:existing?state.frozen:[...state.frozen,frozen!]};
  }
  if(c.kind==="startRound") {
    if(run.rounds.some(r=>r.status==="OPEN")||run.status!=="PAUSED")throw Error("ROUND_STILL_OPEN");
    const frozen=event.frozen;
    if(!frozen||frozen.id!==c.roundId||run.rounds.some(r=>r.id===c.roundId))throw Error("INVALID_NEXT_ROUND");
    const next=openRound(addRound(resumeRun(run,event.at),frozen.id,frozen.target),frozen.id);
    return {...state,selectedRoundId:frozen.id,run:next,frozen:[...state.frozen,frozen]};
  }
  if(c.kind==="end") {
    if(run.rounds.some(r=>blockingCalls({...state,selectedRoundId:r.id})))throw Error("OPEN_CLAIMS");
    return {...state,run:endRun(run,event.at)};
  }
  if(round.status!=="OPEN")throw Error("ROUND_NOT_OPEN");
  if(c.kind==="closeRound") {
    if(blockingCalls(state))throw Error("OPEN_CLAIMS");
    const closed=closeRound(run,round.id);
    return {...state,run:closed.status==="RUNNING"?pauseRun(closed,event.at):closed};
  }
  if(c.kind==='reveal'){const frozen=state.frozen.find(f=>f.id===round.id);if(!round.draws.some(d=>d.id===c.drawId)||!frozen?.terms&&!frozen?.matching)throw Error('DRAW_NOT_FOUND');if(state.revealed?.includes(c.drawId))throw Error('ALREADY_REVEALED');return {...state,revealed:[...(state.revealed??[]),c.drawId]};}
  if(c.kind==='playback'){
    const matching=state.frozen.find(f=>f.id===round.id)?.matching;
    if(!matching||round.draws.at(-1)?.id!==c.drawId)throw Error('MEDIA_CONTEXT_CHANGED');
    if(!['PAUSE','STOP'].includes(c.action)&&run.status!=='RUNNING')throw Error('RUN_NOT_RUNNING');
    const prior=state.playback,autoplay=!matching.special;
    const position=autoplay||c.action==='REPLAY'||c.action==='STOP'?0:prior?prior.position+(['PAUSE','STOP'].includes(prior.action)?0:Math.max(0,event.at-prior.at)/1000):0;
    return {...state,playback:{id:event.id,drawId:c.drawId,action:c.action,...(autoplay?{autoplay:true as const}:{}),...(c.direction?{direction:c.direction}:prior?.direction?{direction:prior.direction}:{}),...(c.pixelStage?{pixelStage:c.pixelStage}:prior?.pixelStage?{pixelStage:prior.pixelStage}:{}),at:event.at,sequence:(prior?.sequence??0)+1,restartId:c.action==='REPLAY'?event.id:prior?.restartId??null,position}};
  }
  if(c.kind==='draw'&&state.presentation&&state.presentation!=='PLAY')throw Error('ROUND_NOT_STARTED');
  if(c.kind==='resume'&&state.presentation&&state.presentation!=='PLAY')throw Error('ROUND_NOT_STARTED');
  if(c.kind==="resume" && !run.rounds.some(r=>r.status==="OPEN"))throw Error("ROUND_NOT_OPEN");

  if(c.kind==='decideCheck') {
    const check=state.checks?.find(check=>check.id===c.checkId&&check.roundId===round.id),card=cards.find(card=>card.id===check?.cardId);
    if(!check||!card)throw Error('CARD_OR_CALL_NOT_FOUND');
    const evaluation=evaluateCard(card.cells,round.draws.slice(0,check.throughPosition).map(d=>d.number));
    const stage=c.manualStage??evaluation.stages.at(-1)??'BINGO';
    const directIds=new Set(state.checks?.map(item=>item.id));
    const directRound={...round,claims:round.claims.filter(claim=>directIds.has(claim.id))};
    const existing=directRound.claims.find(claim=>claim.id===check.id);
    if(c.manualStage&&existing&&isConfirmed(existing)&&!existing.needsReview)throw Error('ALREADY_CONFIRMED');
    const withClaim=existing?directRound:recordClaim({...directRound,draws:check.draws},check.id,card,stage);
    if(c.manualStage&&existing&&existing.stage!==c.manualStage)throw Error('CALL_STAGE_CHANGED');
    const next=decideClaim({...withClaim,draws:round.draws},check.id,card,{id:event.id,action:c.action,reason:c.reason,...(c.manualStage?{method:'MANUAL' as const}:{})},{allowRepeatedStage:Boolean(state.tickets?.some(ticket=>ticket.registeredAt!==undefined&&ticket.claimIds.includes(check.id)))});
    const merged={...next,claims:[...round.claims.map(claim=>next.claims.find(item=>item.id===claim.id)??claim),...next.claims.filter(claim=>!round.claims.some(item=>item.id===claim.id))]};
    return {...replace(merged),calls:state.calls.some(call=>call.id===check.id)?state.calls:[...state.calls,{id:check.id,roundId:round.id,recordedAt:check.at,stage,throughPosition:check.throughPosition,draws:check.draws,cardId:card.id}]};
  }
  if(c.kind==='check') {
    if(run.status!=='RUNNING'&&run.status!=='PAUSED')throw Error('RUN_NOT_RUNNING');
    const card=cards.find(card=>card.id===c.cardId);
    if(!card)throw Error('CARD_OR_CALL_NOT_FOUND');
    return {...state,checks:[...(state.checks??[]),{id:event.id,roundId:round.id,cardId:card.id,at:event.at,throughPosition:round.draws.length,draws:round.draws,original:evaluateCard(card.cells,round.draws.map(d=>d.number))}]};
  }
  if(c.kind==="call") {
    if(run.status!=="RUNNING")throw Error("RUN_NOT_RUNNING");
    if(state.calls.some(call=>call.id===event.id))throw Error("DUPLICATE_CLAIM_ID");
    return {...state,calls:[...state.calls,{id:event.id,roundId:round.id,recordedAt:event.at,stage:c.stage,throughPosition:round.draws.length,draws:round.draws,cardId:null}]};
  }
  if(c.kind==="identify") {
    const call=state.calls.find(call=>call.id===c.callId&&call.roundId===round.id),card=cards.find(card=>card.id===c.cardId);
    if(!call||call.cardId||!card)throw Error("CARD_OR_CALL_NOT_FOUND");
    const original=recordClaim({...round,draws:call.draws},call.id,card,call.stage).claims.at(-1)!;
    return {...replace({...round,claims:[...round.claims,original]}),calls:state.calls.map(item=>item.id===call.id?{...item,cardId:card.id}:item)};
  }
  if(c.kind==="decide") {
    const claim=round.claims.find(claim=>claim.id===c.callId),card=cards.find(card=>card.id===claim?.cardId);
    if(!card)throw Error("CARD_OR_CALL_NOT_FOUND");
    return replace(decideClaim(round,c.callId,card,{id:event.id,action:c.action,reason:c.reason}));
  }
  if(c.kind==="correct") {
    if(run.status!=="RUNNING"&&run.status!=="PAUSED")throw Error("RUN_NOT_ACTIVE");
    const corrected=correctDraw(round,c.drawId,c.number,{id:event.id,reason:c.reason},cards,{allowEmptyReason:true}).round;
    const claims=corrected.claims.map(claim=>{
      const card=cards.find(card=>card.id===claim.cardId);
      const lost=card&&isConfirmed(claim)&&(state.tickets??[]).some(ticket=>ticket.roundId===round.id&&ticket.claimIds.includes(claim.id)&&(ticket.stage?evaluateClaim(corrected,claim,card).lines.length<({BINGO:1,DOUBLE:2,TRIPLE:3}[ticket.stage]):(ticket.line===null||!evaluateClaim(corrected,claim,card).lines.includes(ticket.line))));
      return lost?{...claim,needsReview:true}:claim;
    });
    return {...replace({...corrected,claims}),...(state.revealed?{revealed:state.revealed.filter(id=>id!==c.drawId)}:{})};
  }
  // Existing AP3 adapter is reused only for single-current-round arithmetic/clock commands.
  const partial=applyLiveEvent({run:{...run,rounds:[round]},calls:[]},{...event,command:c},cards);
  return {...state,run:{...partial.run,rounds:run.rounds.map(r=>r.id===round.id?partial.run.rounds[0]:r)}};
}

export function applyEventRunEvent(state:EventRunState,event:EventRunEvent,cards:readonly BingoCard[]):EventRunState {
 const next=applyEventRunEventInner(state,event,cards);
 if(event.command.kind==='reset')return {...next,contextRevision:state.contextRevision+1};
 let tickets=next.tickets,pendingTickets=next.pendingTickets;
 let feedbackChecks=next.feedbackChecks,pendingCelebrations=next.pendingCelebrations,notices=next.notices;
 const command=event.command;
 if(command.kind==='checkAndRecord'&&command.feedback)feedbackChecks=[...(feedbackChecks??[]),event.id];
 if(command.kind==='checkAndRecord'&&command.feedback||command.kind==='decideCheck'&&command.action==='CONFIRM'&&feedbackChecks?.includes(command.checkId)){
  const round=currentEventRound(next),previous=currentEventRound(state);
  const check=next.checks?.find(item=>item.id===(command.kind==='checkAndRecord'?event.id:command.checkId));
  const claim=round.claims.find(item=>item.id===check?.id&&isConfirmed(item)&&!item.needsReview);
  if(check&&!claim&&command.kind==='checkAndRecord'&&check.original.lines.length===0)
    notices=appendNotice(notices,{id:event.id,roundId:round.id,at:event.at});
  if(claim&&check){
    const rank=Math.max(0,...previous.claims.filter(item=>item.cardId===claim.cardId&&isConfirmed(item)).map(item=>stageRank(item.stage)));
    if(stageRank(claim.stage)>rank){
      const key=roundCardKey(round.id,claim.cardId),name=next.roundNames?.[key];
      if(name)notices=appendNotice(notices,{id:event.id,roundId:round.id,stage:claim.stage,name,at:event.at});
      else pendingCelebrations={...pendingCelebrations,[key]:{stage:claim.stage}};
    }
  }
 }
 const stageChecks=event.command.kind==='checkAndRecord'&&event.command.raffleVersion===2?[...(state.stageChecks??[]),event.id]:event.command.kind==='decideCheck'&&event.command.manualStage?[...new Set([...(state.stageChecks??[]),event.command.checkId])]:state.stageChecks;
 if(event.command.kind==='checkAndRecord'){const round=currentEventRound(next),claim=round.claims.find(c=>c.id===event.id),card=cards.find(c=>c.id===claim?.cardId);if(card){if(event.command.raffleVersion===2){const allocated=registerStageTicket(tickets??[],pendingTickets??[],round,event.id,card);tickets=allocated.tickets;pendingTickets=allocated.pending;}else tickets=registerTickets(tickets??[],round,event.id,card,event.command.raffleVersion===3?event.at:undefined);}}
 if((event.command.kind==="decideCheck"||event.command.kind==="decide")&&event.command.action==="CONFIRM"){const id=event.command.kind==="decideCheck"?event.command.checkId:event.command.callId;const round=currentEventRound(next),claim=round.claims.find(c=>c.id===id),card=cards.find(c=>c.id===claim?.cardId);if(card){if(stageChecks?.includes(id)){const allocated=registerStageTicket(tickets??[],pendingTickets??[],round,id,card);tickets=allocated.tickets;pendingTickets=allocated.pending;}else tickets=registerTickets(tickets??[],round,id,card,tickets?.some(ticket=>ticket.registeredAt!==undefined&&ticket.claimIds.includes(id))?event.at:undefined);}}
 const clear=['draw','closeRound','startRound','navigateRound','showRound','end'].includes(event.command.kind)||event.command.kind==='correct'&&currentEventRound(state).draws.at(-1)?.id===event.command.drawId;
 const matching=next.frozen.find(f=>f.id===currentEventRound(next).id)?.matching;
 // Derive the cue from the existing draw event. The stored journal stays readable on rollback.
 const automatic=matching&&command.kind==='draw'?{playback:{id:event.id,drawId:event.id,action:'PLAY' as const,at:event.at,sequence:(state.playback?.sequence??0)+1,restartId:event.id,position:0,...(!matching.special?{autoplay:true as const}:{})}}:{};
 const paused=event.command.kind==='pause'&&state.playback?{playback:{...state.playback,id:event.id,action:'PAUSE' as const,at:event.at,sequence:state.playback.sequence+1,position:state.playback.position+(state.playback.autoplay||state.playback.action==='PAUSE'?0:Math.max(0,event.at-state.playback.at)/1000)}}:{};
 return {...next,...(clear?{hint:undefined}:{}),...(['closeRound','startRound','navigateRound','showRound','end'].includes(command.kind)?{notices:[]}:notices?{notices}:{}),...(pendingCelebrations?{pendingCelebrations}:{}),...(feedbackChecks?{feedbackChecks}:{}),...(['startRound','navigateRound','showRound','beginRound','end'].includes(event.command.kind)?{breakTimer:undefined}:{}),...(stageChecks?{stageChecks}:{}),...(tickets?{tickets}:{}),...(pendingTickets?{pendingTickets}:{}),...(clear?{playback:undefined}:paused),...automatic,contextRevision:["call","check","checkAndRecord","undoCheck","decideCheck","identify","decide","reveal","playback","acknowledgeTarget","hint","breakTimer","breakTimerControl","celebrationSound","saveNickname"].includes(event.command.kind)?state.contextRevision:state.contextRevision+1};
}
