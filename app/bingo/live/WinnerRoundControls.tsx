'use client';
import {useEffect,useRef,useState} from 'react';
import {saveCeremony} from '../ceremonyActions';
import {winnerRoundEnabled,CEREMONY_SLIDES,type CeremonyState} from '@/app/rendering/ceremony/ceremony';
import {isEditableKeyboardTarget} from '@/app/quiz/keyboardShortcuts';
import {journalDateTime} from './journalTime';
import {winnerPlaces} from './winnerRound';
import type {EventModerationView} from './eventRepository.server';
import styles from './EventModerationPanel.module.css';
type Live=NonNullable<EventModerationView['live']>;
export default function WinnerRoundControls({gameId,live,state,ready,disabled,onSaved}:{gameId:string;live:Live;state:CeremonyState;ready:boolean;disabled:boolean;onSaved:()=>Promise<void>}){
 const [withdrawing,setWithdrawing]=useState<number|null>(null);
 const [number,setNumber]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[correcting,setCorrecting]=useState(false);
 const input=useRef<HTMLInputElement>(null),inflight=useRef(false),round=state.winnerRound?.runId===live.id?state.winnerRound:undefined;
 const active=state.slide==='raffle'&&!!round,selected=round?.results.find(r=>r.place===round.place),enabled=winnerRoundEnabled(state.config),places=winnerPlaces(state.config.prizes);
 useEffect(()=>{if(!active)return;const timer=setTimeout(()=>input.current?.focus(),0);const focus=(e:KeyboardEvent)=>{if((e.key==='+'||e.code==='NumpadAdd')&&!e.repeat&&(!document.querySelector('[aria-modal=true]'))&&input.current&&!input.current.disabled&&(e.target===input.current||!isEditableKeyboardTarget(e.target))){e.preventDefault();input.current.focus();}};window.addEventListener('keydown',focus);return()=>{clearTimeout(timer);window.removeEventListener('keydown',focus);};},[active,round?.place,correcting]);
 async function send(command:Parameters<typeof saveCeremony>[2]){
  if(disabled||inflight.current)return;inflight.current=true;setBusy(true);setError('');
  try{const response=await saveCeremony(gameId,state.revision,command);if(!response.success)setError(response.message);else{setNumber('');setCorrecting(false);setWithdrawing(null);}await onSaved();}catch{setError('Speicherstand unklar. Bitte neu laden, bevor du erneut veröffentlichst.');}finally{inflight.current=false;setBusy(false);}
 }
 const invalidPublished=round?.results.filter(r=>!live.raffle.entries.some(t=>t.valid&&t.number===r.number&&t.cardId===r.cardId))??[];
 const candidate=live.raffle.entries.find(ticket=>ticket.valid&&ticket.number===Number(number));
 const max=live.raffle.max;
 const nextPlace=places.find(place=>!round?.results.some(result=>result.place===place));
 const nextPending=active&&!selected;
 const unavailable=disabled||busy||live.raffle.overCapacity||Boolean(live.raffle.pending)||live.raffle.needsReview;
 const numberAlreadyUsed=Boolean(candidate&&round?.results.some(result=>result.place!==round.place&&result.number===candidate.number));
 const canPublish=active&&Boolean(candidate)&&!unavailable&&!numberAlreadyUsed;
 return <section className={styles.panel} aria-label="Gewinnerrunde">
  <h2>{active?`Gewinnerrunde · Platz ${round.place}`:'Lose des Abends'}</h2>
  <p>{live.raffle.count} gültige Lose · {max?`Kugeln 1–${Math.min(90,max)}`:'noch keine Kugeln'}</p>
  {(live.raffle.overCapacity||(live.raffle.pending??0)>0)&&<p role="alert">Der Kugelsatz deckt die Losnummern nicht ab. {Boolean(live.raffle.pending)&&`${live.raffle.pending} historische Gewinnstufen ohne Losnummer. `}Vor der Ziehung einen vollständigen Kugelsatz und das Verfahren abstimmen.</p>}
  {live.raffle.voidNumbers.length>0&&<p>Diese ungültigen Lose aus der Trommel nehmen: {live.raffle.voidNumbers.join(', ')}.</p>}
  {invalidPublished.length>0&&<p role="alert">Veröffentlichte Gewinner nachprüfen: Platz {invalidPublished.map(r=>r.place).join(', ')}. Gewinner bleiben unverändert; vor Fortsetzung ausdrücklich korrigieren.</p>}
  {live.raffle.needsReview&&<p role="alert">Bestätigte Bingos müssen nachgeprüft werden.</p>}
  {ready&&enabled&&<nav aria-label="Platzierungen auslosen" className={styles.actions}>{nextPlace&&!nextPending?<><button className={styles.primary} disabled={unavailable||invalidPublished.length>0||live.raffle.count<=(round?.results.length??0)} onClick={()=>void send({kind:'winnerPlace',place:nextPlace,runId:live.id})}>Platz {nextPlace} auslosen</button><span>Preis: {state.config.prizes[nextPlace-1]}</span></>:nextPending?<p role="status">Nächster Schritt: Losnummer für Platz {round.place} eingeben.</p>:<p role="status">Alle vorgesehenen Platzierungen veröffentlicht.</p>}</nav>}
  {ready&&enabled&&!!round?.results.length&&<details><summary>Veröffentlichte Platzierung erneut anzeigen / korrigieren</summary>{round.results.map(result=><button key={result.place} disabled={unavailable||active&&round.place===result.place||invalidPublished.length>0&&!invalidPublished.some(r=>r.place===result.place)} onClick={()=>void send({kind:'winnerPlace',place:result.place,runId:live.id})}>Platz {result.place} anzeigen</button>)}</details>}
  {ready&&!enabled&&<p>Keine Gewinnerrunde: Preise fehlen oder die Option ist deaktiviert.</p>}
  {ready&&enabled&&places.length<3&&<p>Es werden nur die {places.length} gepflegten Platzierungen ausgelost.</p>}
  {ready&&enabled&&live.raffle.count<places.length&&<p role="alert">Weniger gültige Lose als Preise. Nur verfügbare, noch ungezogene Lose veröffentlichen; übrige Preise bleiben offen.</p>}
  {active&&<><h3>{selected?.prize??state.config.prizes[round.place-1]}</h3>{selected&&!correcting?<div><p>Veröffentlicht: {selected.cardCode}{selected.nickname?` · ${selected.nickname}`:''}</p><button disabled={disabled||busy} onClick={()=>{setCorrecting(true);setNumber(String(selected.number));}}>Gezogene Losnummer korrigieren</button></div>:<form onSubmit={e=>{e.preventDefault();if(canPublish)void send({kind:'winnerDraw',number:Number(number),runId:live.id});}}><label>Gezogene Losnummer<input ref={input} inputMode="numeric" value={number} maxLength={2} onChange={e=>setNumber(e.target.value.replace(/\D/g,''))} onKeyDown={e=>{if(e.key==='Enter'&&e.repeat)e.preventDefault();}}/></label>{candidate&&<p>Los {candidate.number} · {candidate.cardCode}{candidate.nickname?` · ${candidate.nickname}`:null}</p>}{number&&(!candidate||numberAlreadyUsed)&&<p role="alert">{numberAlreadyUsed?'Diese Losnummer wurde bereits für einen anderen Platz veröffentlicht.':'Diese Losnummer ist kein gültiges Los des Abends.'}</p>}<button className={styles.primary} disabled={!canPublish}>Gewinner veröffentlichen</button>{correcting&&<button type="button" onClick={()=>setCorrecting(false)}>Abbrechen</button>}</form>}</>}
  <details><summary>Losübersicht aller Runden</summary><ol>{live.raffle.entries.map(t=><li key={t.number}>Los {t.number} · {t.cardCode}{t.nickname?` · ${t.nickname}`:''} · {t.roundLabel} · {t.stage??t.line}{t.registeredAt!==undefined&&` · ${journalDateTime(t.registeredAt)}`}{t.withdrawn?' · ausdrücklich zurückgezogen':!t.valid?' · ungültig / Nachprüfung':''}{!t.withdrawn&&(withdrawing===t.number?<><p>Los {t.number} endgültig aus der Verlosung nehmen? Der ursprüngliche Bingo-Nachweis und veröffentlichte Gewinner bleiben erhalten.</p><button disabled={disabled||busy} onClick={()=>void send({kind:'withdrawTicket',runId:live.id,number:t.number})}>Los {t.number} endgültig zurückziehen</button><button onClick={()=>setWithdrawing(null)}>Abbrechen</button></>:<button disabled={disabled||busy} onClick={()=>setWithdrawing(t.number)}>Los {t.number} zurückziehen</button>)}</li>)}</ol></details>
  {round&&<details><summary>Ausgeloste Platzierungen und Korrekturen</summary>{round.history.map(r=><p key={r.revision}>Platz {r.place}: Los {r.number} · {r.cardCode}{r.nickname?` · ${r.nickname}`:''}</p>)}</details>}
  {active&&<button disabled={disabled||busy} onClick={()=>void send({kind:'show',placement:'outro',slide:CEREMONY_SLIDES.find(s=>s.phase==='OUTRO'&&s.id!=='raffle'&&(state.config.outro??state.config).enabled.includes(s.id))?.id??null})}>Outro fortsetzen</button>}
  {error&&<p role="alert">{error}</p>}
 </section>;
}
