'use client';
import {useEffect,useRef,useState} from 'react';
import {saveCeremony} from '../ceremonyActions';
import {winnerRoundEnabled,CEREMONY_SLIDES,type CeremonyState} from '@/app/rendering/ceremony/ceremony';
import {isEditableKeyboardTarget} from '@/app/quiz/keyboardShortcuts';
import {journalDateTime} from './journalTime';
import {allocationMatchesPool,invalidWinnerResults,winnerPlaces} from './winnerRound';
import {RAFFLE_BALL_COUNTS,isRaffleBallCount,type RaffleBallCount} from './raffleAllocation';
import type {EventModerationView} from './eventRepository.server';
import styles from './EventModerationPanel.module.css';

type Live=NonNullable<EventModerationView['live']>;

export default function WinnerRoundControls({gameId,live,state,ready,disabled,onSaved}:{gameId:string;live:Live;state:CeremonyState;ready:boolean;disabled:boolean;onSaved:()=>Promise<void>}){
 const [withdrawing,setWithdrawing]=useState<number|null>(null);
 const [number,setNumber]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[correcting,setCorrecting]=useState(false);
 const [ballCount,setBallCount]=useState<RaffleBallCount>(RAFFLE_BALL_COUNTS[0]);
 const input=useRef<HTMLInputElement>(null),inflight=useRef(false);
 const round=state.winnerRound?.runId===live.id?state.winnerRound:undefined;
 const allocation=round?.allocation;
 const active=state.slide==='raffle'&&!!round,selected=round?.results.find(result=>result.place===round.place);
 const enabled=winnerRoundEnabled(state.config),places=winnerPlaces(state.config.prizes);

 useEffect(()=>{
  if(!active)return;
  const timer=setTimeout(()=>input.current?.focus(),0);
  const focus=(event:KeyboardEvent)=>{
   if((event.key==='+'||event.code==='NumpadAdd')&&!event.repeat&&!document.querySelector('[aria-modal=true]')&&input.current&&!input.current.disabled&&(event.target===input.current||!isEditableKeyboardTarget(event.target))){
    event.preventDefault();
    input.current.focus();
   }
  };
  window.addEventListener('keydown',focus);
  return()=>{clearTimeout(timer);window.removeEventListener('keydown',focus);};
 },[active,round?.place,correcting]);

 async function send(command:Parameters<typeof saveCeremony>[2]){
  if(disabled||inflight.current)return;
  inflight.current=true;
  setBusy(true);
  setError('');
  try{
   const response=await saveCeremony(gameId,state.revision,command);
   if(!response.success)setError(response.message);
   else{setNumber('');setCorrecting(false);setWithdrawing(null);}
   await onSaved();
  }catch{setError('Speicherstand unklar. Bitte neu laden, bevor du erneut veröffentlichst.');}
  finally{inflight.current=false;setBusy(false);}
 }

 const legacy=Boolean(round&&!allocation);
 const entries=legacy?live.raffle.entries:[...live.raffle.entries,...(live.raffle.additionalPrizeEntries??[])];
 const validCount=entries.filter(ticket=>ticket.valid).length;
 const invalidPublished=invalidWinnerResults(round,entries);
 const lotByTicket=new Map(allocation?.lots.map(lot=>[lot.ticketNumber,lot.balls]));
 const wonTickets=new Set(round?.results.map(result=>result.ticketNumber??result.number));
 const usedTickets=new Set((allocation?round?.history:round?.results)?.map(result=>result.ticketNumber??result.number));
 const remainingLots=allocation?.lots.length??entries.filter(ticket=>ticket.valid&&!wonTickets.has(ticket.number)).length;
 const remainingBalls=allocation?.lots.reduce((total,lot)=>total+lot.balls.length,0);
 const drawnBall=Number(number);
 const ticketNumber=allocation?allocation.lots.find(lot=>lot.balls.includes(drawnBall))?.ticketNumber:drawnBall;
 const candidate=entries.find(ticket=>ticket.valid&&ticket.number===ticketNumber);
 const numberUsed=Boolean(allocation
  ?round?.history.some(result=>result.number===drawnBall)
  :round?.results.some(result=>result.place!==round.place&&result.number===drawnBall));
 const nextPlace=places.find(place=>!round?.results.some(result=>result.place===place));
 const nextPending=active&&!selected;
 const overCapacity=legacy?(live.raffle.overCapacity||Boolean(live.raffle.pending)):!allocation&&validCount>ballCount;
 const reviewRequired=entries.some(ticket=>ticket.needsReview&&ticket.blocksDraw!==false);
 const poolChanged=Boolean(round&&!allocationMatchesPool(round,entries));
 const unavailable=disabled||busy||overCapacity||poolChanged||reviewRequired;
 const canPublish=active&&Boolean(candidate)&&!unavailable&&!numberUsed&&(!invalidPublished.length||invalidPublished.some(result=>result.place===round.place));

 return <section className={styles.panel} aria-label="Gewinnerrunde">
  <h2>{active?`Gewinnerrunde · Platz ${round.place}`:'Lose des Abends'}</h2>
  <p>{remainingLots} verbleibende Bingo-Lose{remainingBalls!==undefined&&` · ${remainingBalls} verfügbare Kugeln`}{Boolean(round)&&` · ${round?.results.length} von ${places.length} Hauptpreisen vergeben`}</p>
  {overCapacity&&<p role="alert">Es gibt mehr gültige Lose als Kugeln im gewählten Satz. Die Ziehung ist gesperrt. Als Alternative kann jedes gültige Los einen eigenen Zettel für eine separate Ziehung erhalten.</p>}
  {poolChanged&&<p role="alert">Die bestätigten Lose stimmen nicht mehr mit der gespeicherten Zuordnung überein. Bitte die Losübersicht prüfen.</p>}
  {round&&!allocation&&live.raffle.voidNumbers.length>0&&<p>Diese ungültigen Losnummern aus der Trommel nehmen: {live.raffle.voidNumbers.join(', ')}.</p>}
  {invalidPublished.length>0&&<p role="alert">Veröffentlichte Gewinner nachprüfen: Platz {invalidPublished.map(result=>result.place).join(', ')}. Vor Fortsetzung ausdrücklich korrigieren.</p>}
  {reviewRequired&&<p role="alert">Bestätigte Bingos müssen nachgeprüft werden.</p>}

  {ready&&enabled&&<nav aria-label="Platzierungen auslosen" className={styles.actions}>
   {!round&&<label className={styles.raffleBallSet}>Kugelsatz <select aria-label="Kugelsatz für die Hauptpreise" value={ballCount} disabled={disabled||busy} onChange={event=>{
    const count=Number(event.target.value);
    if(isRaffleBallCount(count))setBallCount(count);
   }}>{RAFFLE_BALL_COUNTS.map(count=><option key={count} value={count}>{count} Kugeln</option>)}</select></label>}
   {nextPlace&&remainingLots>0&&!nextPending?<><button className={styles.primary} disabled={unavailable||invalidPublished.length>0} onClick={()=>void send({kind:'winnerPlace',place:nextPlace,runId:live.id,...(!round?{ballCount}:{})})}>Platz {nextPlace} auslosen</button><span>Preis: {state.config.prizes[nextPlace-1]}</span></>
    :nextPlace&&remainingLots===0?<p role="status">Die übrigen Hauptpreise bleiben offen. Es sind keine Lose mehr verfügbar.</p>
    :nextPending?<p role="status">Gezogene {allocation?'Kugelnummer':'Losnummer'} für Platz {round.place} eingeben.</p>
    :<p role="status">Alle vorgesehenen Platzierungen veröffentlicht.</p>}
  </nav>}
  {ready&&enabled&&!round&&<p>Alle Kugeln von 1 bis {ballCount} in den Blower geben. Die Zuordnung wird beim Öffnen des ersten Preisplatzes gespeichert.</p>}
  {allocation&&<p role="status">{round.history.length?'Kugelzuordnung nach den Ziehungen automatisch aktualisiert. Gezogene Kugeln bleiben außerhalb des Blowers.':'Kugeln automatisch zugeordnet. Die Zuordnung bleibt beim Neuladen erhalten.'}</p>}
  {ready&&enabled&&!!round?.results.length&&<details><summary>Veröffentlichte Platzierung erneut anzeigen / korrigieren</summary>
   {round.results.map(result=><button key={result.place} disabled={unavailable||active&&round.place===result.place||invalidPublished.length>0&&!invalidPublished.some(item=>item.place===result.place)} onClick={()=>void send({kind:'winnerPlace',place:result.place,runId:live.id})}>Platz {result.place} anzeigen</button>)}
  </details>}
  {ready&&!enabled&&<p>Keine Gewinnerrunde: Preise fehlen oder die Option ist deaktiviert.</p>}
  {ready&&enabled&&validCount<places.length&&<p role="status">Es gibt weniger gültige Lose als Preise. Übrige Preise bleiben offen.</p>}

  {active&&<><h3>{selected?.prize??state.config.prizes[round.place-1]}</h3>
   {selected&&!correcting?<div><p>Veröffentlicht: {selected.cardCode}{selected.nickname?` · ${selected.nickname}`:''}</p>
    <button disabled={unavailable||remainingLots===0} onClick={()=>{setCorrecting(true);setNumber(allocation?'':String(selected.number));}}>{allocation?'Ersatzkugel ziehen':'Gezogene Losnummer korrigieren'}</button>
   </div>:<form onSubmit={event=>{event.preventDefault();if(canPublish)void send({kind:'winnerDraw',number:drawnBall,runId:live.id,...(allocation&&correcting?{correction:true as const}:{})});}}>
    {allocation&&correcting&&<p>Eine Ersatzkugel aus dem aktuellen Kugelsatz ziehen. Bisher gezogene Kugeln und Lose bleiben im Verlauf und scheiden weiterhin aus.</p>}
    <label>Gezogene {allocation?'Kugelnummer':'Losnummer'}<input ref={input} inputMode="numeric" value={number} maxLength={2} onChange={event=>setNumber(event.target.value.replace(/\D/g,''))} onKeyDown={event=>{if(event.key==='Enter'&&event.repeat)event.preventDefault();}}/></label>
    {candidate&&<p>Los {candidate.number} · {candidate.cardCode}{candidate.nickname?` · ${candidate.nickname}`:null}</p>}
    {number&&(!candidate||numberUsed)&&<p role="alert">{numberUsed?'Diese Kugel wurde bereits gezogen.':'Diese Nummer ist keinem gültigen verfügbaren Los zugeordnet.'}</p>}
    <button className={styles.primary} disabled={!canPublish}>Gewinner veröffentlichen</button>
    {correcting&&<button type="button" onClick={()=>{setCorrecting(false);setNumber('');}}>Abbrechen</button>}
   </form>}
  </>}

  <details><summary>Losübersicht aller Runden</summary><ol>{entries.map(ticket=>{
   const balls=lotByTicket.get(ticket.number);
   return <li key={ticket.number}>
    Los {ticket.number} · {ticket.cardCode}{ticket.nickname?` · ${ticket.nickname}`:''} · {ticket.roundLabel} · {ticket.stage??ticket.line}
    {ticket.registeredAt!==undefined&&` · ${journalDateTime(ticket.registeredAt)}`}
    {ticket.withdrawn?' · ausdrücklich zurückgezogen':!ticket.valid?' · ungültig / Nachprüfung':usedTickets.has(ticket.number)?' · bereits gezogen':null}
    {balls&&<p>Kugeln {[...balls].sort((a,b)=>a-b).join(', ')}</p>}
    {!ticket.withdrawn&&(withdrawing===ticket.number?<><p>Los {ticket.number} endgültig aus der Verlosung nehmen? Der ursprüngliche Bingo-Nachweis und veröffentlichte Gewinner bleiben erhalten.</p>
     <button disabled={disabled||busy} onClick={()=>void send({kind:'withdrawTicket',runId:live.id,number:ticket.number})}>Los {ticket.number} endgültig zurückziehen</button>
     <button onClick={()=>setWithdrawing(null)}>Abbrechen</button></>:<button disabled={disabled||busy} onClick={()=>setWithdrawing(ticket.number)}>Los {ticket.number} zurückziehen</button>)}
   </li>;
  })}</ol></details>
  {round&&<details><summary>Ausgeloste Platzierungen und Korrekturen</summary>{round.history.map(result=><p key={result.revision}>Platz {result.place}: {allocation?`Kugel ${result.number} · `:''}Los {result.ticketNumber??result.number} · {result.prize} · {result.cardCode}{result.nickname?` · ${result.nickname}`:''}</p>)}</details>}
  {active&&<button disabled={disabled||busy} onClick={()=>void send({kind:'show',placement:'outro',slide:CEREMONY_SLIDES.find(slide=>slide.phase==='OUTRO'&&slide.id!=='raffle'&&(state.config.outro??state.config).enabled.includes(slide.id))?.id??null})}>Outro fortsetzen</button>}
  {error&&<p role="alert">{error}</p>}
 </section>;
}
