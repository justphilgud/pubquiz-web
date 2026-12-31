import {randomInt} from 'node:crypto';
import {chooseWinnerPlace,publishWinner,publishAllocatedWinner,invalidWinnerResults,allocationMatchesPool,cleanWinnerName,type WinnerPlace} from './live/winnerRound';
import {allocateRaffleBalls,isRaffleBallCount,removeRaffleLot,type RaffleBallCount} from './live/raffleAllocation';
import 'server-only';
import type {Prisma} from '@/app/generated/prisma/client';
import {prisma} from '@/app/lib/prisma';
import {preparationContext} from './preparation/access.server';
import {winnerRoundEnabled,ceremonyAt,parseCeremony,parseCeremonyConfig,CEREMONY_SLIDES,type CeremonyState,type CeremonySlideId} from '@/app/rendering/ceremony/ceremony';
import {allEventRoundsClosed,raffleForCeremony,winnerRoundPool} from './live/eventRepository.server';
import {selectRaffleWinner} from './live/raffle';

export async function readCeremony(tx:Prisma.TransactionClient,gameId:string):Promise<CeremonyState>{
  const [available]=await tx.$queryRaw<{present:string|null}[]>`SELECT to_regclass('pubquiz.game_ceremonies')::text present`;
  if(!available.present)return parseCeremony(null);
  const [row]=await tx.$queryRaw<{state:unknown}[]>`SELECT state FROM pubquiz.game_ceremonies WHERE game_id=${gameId}::uuid`;
  return parseCeremony(row?.state);
}
export type CeremonyCommand={kind:'withdrawTicket';runId:string;number:number}|{kind:'winnerPlace';place:WinnerPlace;runId:string;ballCount?:RaffleBallCount}|{kind:'winnerDraw';number:number;runId:string;correction?:true}|{kind:'nickname';cardId:string;runId:string;name:string}|{kind:'configure';config:unknown}|{kind:'show';slide:CeremonySlideId|null;placement?:string}|{kind:'reveal'}|{kind:'draw';number:number;runId:string}|{kind:'media';action:'play'|'pause'|'stop'};
export async function writeCeremony(userId:number,gameId:string,revision:number,command:CeremonyCommand){
  if(!Number.isSafeInteger(revision)||revision<0)throw Error('INVALID_REVISION');
  return prisma.$transaction(async tx=>{
    await preparationContext(tx,userId,gameId,true);
    const previous=await readCeremony(tx,gameId);
    if(previous.revision!==revision)throw Error('REVISION_CONFLICT');
    const active=ceremonyAt(previous);
    let next={...previous,revision:revision+1};
    if(command.kind==='withdrawTicket'){
      const pool=await winnerRoundPool(tx,gameId,command.runId,false);
      if(!Number.isSafeInteger(command.number)||command.number<1||!pool.entries.some(t=>t.number===command.number))throw Error('INVALID_RAFFLE_NUMBER');
      const old=previous.ticketWithdrawals??[];
      next={...next,ticketWithdrawals:old.some(w=>w.runId===command.runId&&w.number===command.number)?old:[...old,{runId:command.runId,number:command.number,revision:next.revision}]};
      const round=previous.winnerRound;
      if(round?.runId===command.runId&&round.allocation)next.winnerRound={...round,allocation:removeRaffleLot(round.allocation,command.number)};
    }else if(command.kind==='nickname'){
      const pool=await winnerRoundPool(tx,gameId,command.runId,false);
      if(!pool.entries.some(t=>t.cardId===command.cardId&&t.valid))throw Error('INVALID_RAFFLE_NUMBER');
      next={...next,nicknames:{...previous.nicknames,[`${command.runId}:${command.cardId}`]:cleanWinnerName(command.name)}};
    }else if(command.kind==='winnerPlace'||command.kind==='winnerDraw'){
      if(!winnerRoundEnabled(previous.config))throw Error('WINNER_DISABLED');
      const pool=await winnerRoundPool(tx,gameId,command.runId);
      const round=previous.winnerRound?.runId===command.runId?previous.winnerRound:undefined;
      const entries=round&&!round.allocation?pool.legacyEntries:pool.entries;
      const valid=entries.filter(ticket=>ticket.valid);
      if(!round&&valid.length===0)throw Error('INVALID_RAFFLE_NUMBER');
      if(round&&!round.allocation&&pool.pending)throw Error('RAFFLE_OVER_CAPACITY');
      if(entries.some(ticket=>ticket.needsReview&&ticket.blocksDraw!==false))throw Error('RAFFLE_REVIEW_REQUIRED');
      if(round&&!allocationMatchesPool(round,entries))throw Error('RAFFLE_POOL_CHANGED');
      const invalid=invalidWinnerResults(round,entries);
      const target=command.kind==='winnerPlace'?command.place:round?.place;
      if(invalid.length&&!invalid.some(r=>r.place===target))throw Error('WINNER_REVIEW_REQUIRED');
      if(command.kind==='winnerPlace'){
       const chosen=chooseWinnerPlace(round,command.runId,command.place,previous.config.prizes);
       if(!round){
        if(!isRaffleBallCount(command.ballCount))throw Error('INVALID_RAFFLE_BALL_COUNT');
        chosen.allocation=allocateRaffleBalls(command.ballCount,valid,pool.roundOrder,randomInt);
       }
       if(!chosen.results.some(result=>result.place===chosen.place)&&chosen.allocation?.lots.length===0)throw Error('RAFFLE_EMPTY');
       next={...next,placement:'outro',slide:'raffle',raffleNumber:null,runId:command.runId,winnerRound:chosen,media:{action:'stop',commandId:next.revision}};
      }else{
       if(previous.slide!=='raffle'||!round)throw Error('RAFFLE_NOT_READY');
       const published=round.results.some(result=>result.place===round.place);
       if(round.allocation&&published!==(command.correction===true))throw Error(published?'WINNER_ALREADY_PUBLISHED':'RAFFLE_NOT_READY');
       const selected=entries.find(t=>t.number===command.number);
       next={...next,winnerRound:round.allocation
        ?publishAllocatedWinner(round,entries,command.number,previous.config.prizes,next.revision)
        :publishWinner(round,entries,command.number,previous.config.prizes,selected?.nickname??'',next.revision)};
      }
    }else if(command.kind==='configure'){
      next={...next,placement:undefined,config:parseCeremonyConfig(command.config),slide:null,revealCount:0,media:{action:'stop',commandId:next.revision}};
    }else if(command.kind==='show'){
      const outro=command.placement==='outro'||CEREMONY_SLIDES.some(s=>s.id===command.slide&&s.phase==='OUTRO');
      const placement=outro?'outro':command.placement;
      if(outro&&!await allEventRoundsClosed(tx,gameId))throw Error('OUTRO_NOT_READY');
      if(outro&&command.slide!==null&&!CEREMONY_SLIDES.some(s=>s.id===command.slide&&s.phase==='OUTRO'))throw Error('INVALID_CEREMONY');
      const selection={...previous,placement};
      if(placement&&placement!=='outro'&&!previous.config.insertions?.[placement])throw Error('INVALID_CEREMONY');
      if(command.slide!==null&&!ceremonyAt(selection).config.enabled.includes(command.slide))throw Error('CEREMONY_DISABLED');
      if(command.slide!==null&&!CEREMONY_SLIDES.some(s=>s.id===command.slide))throw Error('INVALID_CEREMONY');
      const [run]=await tx.$queryRaw<{status:string}[]>`SELECT status FROM pubquiz.bingo_live_runs WHERE game_id=${gameId}::uuid ORDER BY started_at DESC,id DESC LIMIT 1`;
      if(command.slide==='raffle'&&run?.status!=='ENDED')throw Error('RAFFLE_NOT_READY');
      next={...next,placement,slide:command.slide,revealCount:command.slide==='raffle'?previous.raffleRevealCount??0:0,media:{action:'stop',commandId:next.revision}};
    }else if(command.kind==='media'){
      if(!['play','pause','stop'].includes(command.action))throw Error('INVALID_CEREMONY');
      if(previous.slide!=='countdown'&&previous.slide!=='announcements')throw Error('INVALID_CEREMONY');
      next={...next,media:{action:command.action,commandId:next.revision}};
    }else if(command.kind==='draw'){
      if(previous.winnerRound)throw Error('RAFFLE_NOT_READY');
      if(previous.slide!=='raffle'||previous.revealCount!==1||previous.raffleNumber!==null)throw Error('RAFFLE_NOT_READY');
      const entries=await raffleForCeremony(tx,gameId,command.runId);
      selectRaffleWinner(entries,command.number);
      next={...next,raffleNumber:command.number,runId:command.runId};
    }else if(command.kind==='reveal'){
      if(previous.slide==='raffle'&&previous.winnerRound)throw Error('RAFFLE_NOT_READY');
      const maximum=previous.slide==='prizes'?active.config.prizes.filter(p=>p.trim()).length:previous.slide==='raffle'?3:0;
      if(previous.revealCount>=maximum)throw Error('CEREMONY_COMPLETE');
      if(previous.slide==='raffle'&&previous.revealCount>=1){
        if(!previous.runId||previous.raffleNumber===null)throw Error('RAFFLE_NOT_READY');
        selectRaffleWinner(await raffleForCeremony(tx,gameId,previous.runId),previous.raffleNumber);
      }
      next={...next,revealCount:previous.revealCount+1,...(previous.slide==='raffle'?{raffleRevealCount:previous.revealCount+1}:{})};
    }else throw Error('INVALID_CEREMONY');
    if(next.placement===undefined)delete next.placement;
    next=parseCeremony(next);
    await tx.$executeRaw`INSERT INTO pubquiz.game_ceremonies(game_id,state) VALUES(${gameId}::uuid,${JSON.stringify(next)}::jsonb) ON CONFLICT(game_id) DO UPDATE SET state=EXCLUDED.state,updated_at=clock_timestamp()`;
    // The existing conditional polling already incorporates the event timestamp.
    await tx.$executeRaw`UPDATE pubquiz.game_drafts SET updated_at=greatest(clock_timestamp(),updated_at+interval '1 millisecond') WHERE id=${gameId}::uuid`;
    return next;
  },{timeout:30000});
}
