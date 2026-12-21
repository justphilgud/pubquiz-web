"use client";
import BreakControls from './BreakControls';
import CelebrationSoundControls from './CelebrationSoundControls';
import WinnerRoundControls from './WinnerRoundControls';
import {journalDateTime} from './journalTime';
import {ChevronRightIcon} from '@heroicons/react/24/outline';
import {IconButton} from '@/components/ui';
import {isEditableKeyboardTarget} from '@/app/quiz/keyboardShortcuts';
import {EventActionLink} from '@/app/events/EventActionLink';
import CeremonyControls from "../CeremonyControls";
import RoundDecks from './RoundDecks';
import HistoricalCalls from "./HistoricalCalls";
import CardChecksPanel from './CardChecksPanel';
import DrawCorrection from './DrawCorrection';
import LiveTimes from './LiveTimes';
import {roundColor} from "../roundColors";
import {parseNumericCardCode} from '../preparation/numericCardCode';
import {bingoStatistics} from './statistics';
import {bingoLetter,bingoNumber,parseNumberInput} from './numberDisplay';
import { termFor } from "../preparation/termSet";
import Link from "@/app/bingo/BingoLink";
import {useCallback,useEffect,useMemo,useRef,useState,type CSSProperties} from "react";
import {useBingoRouter as useRouter} from '@/app/bingo/BingoLink';
import {Modal} from "@/components/ui";
import {PHIL_GUD} from "@/app/branding/philGud";
import {useContentNavigationGuard} from "@/app/components/content/useContentNavigationGuard";
import {RoundEditor} from "../preparation/PreparationPanel";

import {currentEventRound,type EventCommand} from "./eventRun";
import type {EventModerationView} from "./eventRepository.server";
import {saveEventRun} from "./actions";
import {createLiveViewReader} from "./liveViewReader";
import styles from "./EventModerationPanel.module.css";
import MatchingModeration from './MatchingModeration';
type Input=Parameters<typeof saveEventRun>[0];
export default function EventModerationPanel({initial}:{initial:EventModerationView}){
 const router=useRouter(),[data,setData]=useState(initial),current=useRef(initial);
 const [connected,setConnected]=useState(true),[message,setMessage]=useState(''),[number,setNumber]=useState('');
 const [drawError,setDrawError]=useState('');
 const [failedRoundId,setFailedRoundId]=useState<string|null>(null);
 const [target,setTarget]=useState(''),[extraLabel,setExtraLabel]=useState('Zusatzrunde'),[extraOpen,setExtraOpen]=useState(false);
 const [busy,setBusy]=useState<Set<string>>(new Set()),inflight=useRef(new Set<string>()),[retries,setRetries]=useState<Input[]>([]);
 const [confirmation,setConfirmation]=useState<{title:string;input:Input}|null>(null);
 const [prepDirty,setPrepDirty]=useState<Set<string>>(new Set()),[prepBusy,setPrepBusy]=useState<Set<string>>(new Set());
 const trackDirty=useCallback((id:string,value:boolean)=>setPrepDirty(s=>{const n=new Set(s);if(value)n.add(id);else n.delete(id);return n;}),[]);
 const trackBusy=useCallback((id:string,value:boolean)=>setPrepBusy(s=>{const n=new Set(s);if(value)n.add(id);else n.delete(id);return n;}),[]);
 useContentNavigationGuard(Boolean(number||target||prepDirty.size));
 const drawInput=useRef<HTMLInputElement>(null);
 const [checkScope,setCheckScope]=useState<string|null>(null);
 const runId=initial.live?.id;
 const accept=useCallback((next:EventModerationView)=>{
  const old=current.current.live,fresh=next.live;
  if(fresh&&current.current.resetStartedAt&&fresh.startedAt<=current.current.resetStartedAt)return;
  if(old&&fresh&&(fresh.startedAt<old.startedAt||fresh.id===old.id&&fresh.revision<old.revision))return;
  if(old&&!fresh&&(next.resetRunId!==old.id||Number(next.resetRevision)<=old.revision))return;
  current.current=next;setData(next);setConnected(true);
 },[]);
 const url=`/api/bingo/live/${initial.gameId}${runId?`?run=${runId}`:initial.prepareNew?'?new=1':''}`;
 const reader=useMemo(()=>createLiveViewReader<EventModerationView>(url),[url]);
 const refresh=useCallback(async(signal?:AbortSignal)=>{
  const next=await reader.read(signal);
  if(next.protocol!==2)throw Error('PROTOCOL_CHANGED');if(!signal?.aborted)accept(next);
 },[reader,accept]);
 useEffect(()=>{let stopped=false,timer:ReturnType<typeof setTimeout>;const controller=new AbortController();
  const poll=async()=>{try{await refresh(controller.signal);}catch{if(!stopped)setConnected(false);}if(!stopped)timer=setTimeout(poll,1500);};void poll();
  return()=>{stopped=true;controller.abort();reader.cancel();clearTimeout(timer);};
 },[refresh,reader]);
 const live=data.live,round=live?currentEventRound(live.state):null;
 const currentNicknames=live&&round?Object.fromEntries([
  ...live.raffle.entries.filter(ticket=>ticket.roundId===round.id&&!live.state.pendingCelebrations?.[`${round.id}:${ticket.cardId}`]).map(ticket=>[ticket.cardId,ticket.nickname]),
  ...Object.entries(live.state.roundNames??{}).filter(([key])=>key.startsWith(round.id+':')).map(([key,name])=>[key.slice(round.id.length+1),name])
 ]):{};
 const targetWarning=Boolean(live&&round?.status==='OPEN'&&round.draws.length>=round.plannedDraws&&!live.state.acknowledgedTargets?.includes(round.id));
 const historyTerms=live?.round.terms&&round?Object.fromEntries(round.draws.map(draw=>[draw.number,termFor(live.round.terms!,draw.number)])):live?.matchingDrawTerms;
 const stats=useMemo(()=>bingoStatistics(live?.cards??[],round?.draws??[],round?.claims.filter(claim=>live?.state.checks?.some(check=>check.id===claim.id))??[],live?.raffle.entries.filter(ticket=>ticket.roundId===round?.id)),[live,round]);
 const numeric=parseNumberInput(number),validNumber=numeric!==null&&!round?.draws.some(d=>d.number===numeric);
 const active=live?.state.run.status==='RUNNING'&&!live.between&&(!live.state.presentation||live.state.presentation==='PLAY'),ended=live?.state.run.status==='ENDED';
 const disabled=!connected||data.archived,callPending=[...busy].some(key=>key.startsWith('call-'));
 const checkAvailable=Boolean(live&&round&&!disabled&&!ended&&!live.between&&!busy.size&&(!live.state.presentation||live.state.presentation==='PLAY'));
 const currentCheckScope=live&&round?`${live.id}:${round.id}`:null;
 const checkOpen=Boolean(currentCheckScope&&checkScope===currentCheckScope&&!ended&&!live?.between&&!confirmation&&!targetWarning);
 const openCheck=useCallback(()=>{if(checkAvailable&&currentCheckScope&&!confirmation&&!targetWarning)setCheckScope(currentCheckScope);},[checkAvailable,currentCheckScope,confirmation,targetWarning]);
 const closeCheck=useCallback(()=>{setCheckScope(null);requestAnimationFrame(()=>drawInput.current?.focus());},[]);
 useEffect(()=>{
  const handleKey=(event:KeyboardEvent)=>{
   if(event.defaultPrevented||event.repeat||event.ctrlKey||event.metaKey||event.altKey||document.querySelector('[aria-modal="true"]'))return;
   const target=event.target;
   if(target!==drawInput.current&&isEditableKeyboardTarget(target))return;
   if((event.key==='+'||event.code==='NumpadAdd')&&drawInput.current&&!drawInput.current.disabled){event.preventDefault();drawInput.current.focus();}
   if(event.code==='NumpadSubtract'&&checkAvailable){event.preventDefault();openCheck();}
  };
  window.addEventListener('keydown',handleKey);return()=>window.removeEventListener('keydown',handleKey);
 },[openCheck,checkAvailable]);
 function command(c:EventCommand):Input{if(!live)throw Error('NO_RUN');return{operation:'command',gameId:data.gameId,runId:live.id,requestId:crypto.randomUUID(),revision:live.revision,command:c};}
 async function submit(input:Input,key:string){
  if(inflight.current.has(key))return;inflight.current.add(key);setBusy(new Set(inflight.current));
  try{
   const result=await saveEventRun(input);
   setRetries(old=>old.filter(r=>r.requestId!==input.requestId));
   if(!result.success){
    if(input.operation==='command'&&input.command.kind==='showRound'){
     const roundId=input.command.roundId;
     const destination=data.rounds.find(item=>item.id===roundId);
     setFailedRoundId(roundId);
     setMessage(`${destination?.label??'Runde'} konnte nicht angezeigt werden. ${result.message}`);
    }else setMessage(result.message);
    await refresh();return false;
   }
   setMessage('');
   if(input.operation==='start'&&'runId' in result){router.replace(`/bingo/${data.gameId}/moderation?run=${result.runId}`);router.refresh();return;}
   if(input.operation==='command'){
    if(input.command.kind==='reset'){setNumber('');setTarget('');setFailedRoundId(null);router.replace(`/bingo/${data.gameId}/moderation`);}
    if(input.command.kind==='draw'){setDrawError('');setNumber('');requestAnimationFrame(()=>drawInput.current?.focus());}
    if(input.command.kind==='target')setTarget('');
    if(['closeRound','startRound','navigateRound','showRound','end'].includes(input.command.kind)){setNumber('');setTarget('');setFailedRoundId(null);}
    }
   await refresh();
   const updated=current.current;
   if(input.operation==='command'&&input.command.kind==='checkAndRecord'&&updated.live){
    const state=updated.live.state;
    const check=state.checks?.find(item=>item.id===input.requestId);
    const checkedRound=state.run.rounds.find(item=>item.id===check?.roundId);
    const recorded=checkedRound?.claims.some(claim=>claim.id===input.requestId&&claim.decisions.at(-1)?.action==='CONFIRM'&&!claim.needsReview);
    if(check){
     setMessage(recorded?'Bingo registriert.':check.original.lines.length?'Karte geprüft. Kein neuer Gewinn registriert.':'Karte geprüft. Kein Bingo.');
    }
   }
   return true;
  }catch{setConnected(false);setMessage('Speicherergebnis unbekannt. Verbindung prüfen und dieselbe Anfrage erneut senden.');setRetries(old=>old.some(r=>r.requestId===input.requestId)?old:[...old,input]);}
  finally{inflight.current.delete(key);setBusy(new Set(inflight.current));}
 }
 function send(c:EventCommand,key:string=c.kind){void submit(command(c),key);}
 function confirm(title:string,c:EventCommand){setConfirmation({title,input:command(c)});}
 const currentPosition=data.plan.findIndex(p=>p.round_id===round?.id);
 const nextRound=data.rounds.find(r=>r.id===data.plan[currentPosition+1]?.round_id);
 const failedPosition=data.plan.findIndex(item=>item.round_id===failedRoundId);
 const skipDestination=failedPosition>currentPosition?data.plan[failedPosition+1]:undefined;
 function navigateTo(position:number){
  const destination=data.plan[position];
  if(!destination||!round||ended)return;
  const target=data.rounds.find(r=>r.id===destination.round_id);
  const c:EventCommand={kind:'showRound',roundId:destination.round_id,preparationRevision:data.preparationRevision};
  if(round.status==='OPEN'&&round.draws.length<round.plannedDraws)confirm(`${live!.round.label} ist mit ${round.draws.length} von ${round.plannedDraws} Ziehungen unvollständig. Zu ${target?.label??'dieser Runde'} wechseln? Ziehungen bleiben erhalten.`,c);
  else send(c);
 }
 const winnerActive=data.ceremony.slide==='raffle'&&data.ceremony.winnerRound?.runId===live?.id;
 const raffleReady=Boolean(live&&(ended||data.plan.every(p=>live.state.run.rounds.some(r=>r.id===p.round_id&&r.status==='CLOSED'))));
 const last=round?.draws.at(-1),style={'--bingo-yellow':PHIL_GUD.colors.yellow,'--bingo-pink':PHIL_GUD.colors.pink,'--bingo-ink':PHIL_GUD.colors.ink,'--bingo-paper':PHIL_GUD.colors.paper} as CSSProperties;
 const matchingPanel=live?.round.matching&&<MatchingModeration playback={live.state.playback} notes={live.matchingNotes} hintVisible={Boolean(live.state.hint)} special={Boolean(live.round.matching.special)} gameId={data.gameId} runId={live.id} number={validNumber?numeric:null} entry={live.matchingEntry} drawId={last?.id} publication={live.round.matching.publication} revealed={last?live.state.revealed?.includes(last.id)??false:false} disabled={disabled||busy.size>0||!active} onCommand={send}/>;
 const contentPanel=live&&<>{matchingPanel}{live.round.terms&&validNumber&&<p>Zuordnung: <strong>{termFor(live.round.terms,numeric!)}</strong>{live.round.terms.publication==='HIDDEN'?' · bis zur Auflösung verborgen':''}</p>}{live.round.terms&&last&&<p>Aktueller Begriff: <strong>{termFor(live.round.terms,last.number)}</strong>{live.round.terms.publication==='HIDDEN'&&!live.state.revealed?.includes(last.id)&&<button disabled={disabled||busy.size>0||live.between||ended} onClick={()=>send({kind:'reveal',drawId:last.id})}>Begriff auflösen</button>}</p>}</>;
 const startButton=<button className={styles.primary} disabled={disabled||busy.size>0||!data.rounds[0]?.series.length} onClick={()=>setConfirmation({title:'Bingoabend starten?',input:{operation:'start',gameId:data.gameId,requestId:crypto.randomUUID(),expectedSeriesId:data.seriesId,preparationRevision:data.preparationRevision}})}>Bingo starten</button>;
 const summaryPanel=<section className={styles.panel}>{ended&&<Link href={`/bingo/${data.gameId}/moderation?new=1`}>Neuen Eventdurchlauf vorbereiten</Link>}<h2>{ended?'Abschlussübersicht':'Rundenübersicht'}</h2>{live?.summary.map(s=><p key={s.id}>{s.label} · {s.draws} Ziehungen · {s.confirmed} bestätigte Gewinne · {Math.floor(s.activeMs/60000)}:{String(Math.floor(s.activeMs/1000)%60).padStart(2,'0')} aktiv</p>)}</section>;
 const framingControls=live&&<CeremonyControls compact section={ended||live.between&&!nextRound?'outro':undefined} outroReady={raffleReady} gameId={data.gameId} state={data.ceremony} runId={live.id} ended={Boolean(ended)} disabled={disabled||busy.size>0} onSaved={refresh} raffle={live.raffle}/>;
 const savedRuns=<details><summary>Gespeicherte Durchläufe</summary>{data.runs.map(r=><p key={r.id}><Link href={`?run=${r.id}`}>{journalDateTime(r.startedAt)} · {r.status}</Link></p>)}</details>;
 return <main className={styles.root} style={style}>
  <header className={styles.header}><div className={styles.title}><h1>{data.title}</h1><span className={styles.badge} style={{borderInlineStartColor:roundColor(Math.min(10,Math.max(1,currentPosition+1))).background,borderInlineStartWidth:8}}>{live?`${live.round.label} · ${ended?'Beendet':live.state.presentation==='INTRO'?'Intro':live.state.presentation==='ROUND_TITLE'&&!live.between?'Rundentitel':live.between?'Zwischen den Runden':active?'Läuft':'Pause'}`:'Bereit zum Start'}</span></div>
   <nav>{!live&&startButton}{live&&<button className={styles.danger} disabled={disabled||busy.size>0||prepDirty.size>0||prepBusy.size>0} onClick={()=>confirm('Gesamten Bingoabend zurücksetzen? Ziehungen, Rufe, Kartenprüfungen, Gewinne und Präsentationsfortschritt aller Runden beginnen wieder bei null. Karten, Prüfcodes, Inhalte, Medien und Einstellungen bleiben erhalten.',{kind:'reset'})}>Bingo zurücksetzen</button>}
    <EventActionLink kind="presentation" href={`/bingo/${data.gameId}/praesentation`} label="Präsentation öffnen" newWindow/><Link href={`/bingo/${data.gameId}`}>← Vorbereiten</Link><Link href="/events">Alle Events</Link>
    {live&&!ended&&<details className={styles.more}><summary aria-label="Weitere Aktionen"><span>Weitere Aktionen</span></summary><button className={styles.danger} disabled={disabled||busy.size>0||live.blocked||prepDirty.size>0||prepBusy.size>0} onClick={()=>confirm('Event abschließen? Dieser Durchlauf wird endgültig beendet. Ungespeicherte Rundeneingaben werden verworfen.',{kind:'end'})}>Event abschließen</button></details>}
   </nav></header>
  {live&&!ended&&!winnerActive&&<div className={styles.toolbar} aria-label="Hauptaktionen"><button className={styles.call} disabled={!checkAvailable} title="Bingo prüfen (Nummernblock −)" onClick={openCheck}>Bingo prüfen</button><button className={styles.pause} disabled={disabled||busy.size>0||live.between||live.state.presentation==='INTRO'||live.state.presentation==='ROUND_TITLE'} onClick={()=>confirm(active?'Runde pausieren?':'Runde fortsetzen?',{kind:active?'pause':'resume'})}>{active?'Pausieren':'Fortsetzen'}</button><button disabled={disabled||busy.size>0||live.between||live.blocked} onClick={()=>confirm('Aktuelle Runde abschließen? Abgeschlossene Runden sind nicht korrigierbar. Ungespeicherte Rundeneingaben werden verworfen.',{kind:'closeRound'})}>Runde abschließen</button><button disabled={disabled} onClick={()=>{if(extraOpen&&prepDirty.size&&!window.confirm("Ungespeicherte Rundeneingaben verwerfen?"))return;setExtraOpen(v=>!v);}}>Zusatzrunde vorbereiten</button></div>}
  <CelebrationSoundControls enabled={live?.state.celebrationSoundEnabled!==false} canChange={Boolean(live&&!ended&&!disabled&&!busy.size)} onChange={enabled=>send({kind:'celebrationSound',enabled})}/>
  {data.archived&&<p role="status">Archivierte Eventreihe · nur Lesen.</p>}
  {live?.raffle.overCapacity&&<p role="alert" className={styles.error}>Abschlussverlosung: Der benötigte Kugelbereich überschreitet 90. Eine alternative Ziehungsmethode muss fachlich abgestimmt werden; die Abschlussziehung ist gesperrt.</p>}
  <div className={styles.operationFeedback}>
   <p role="status" className={styles.operationMessage}>{message}</p>
   {skipDestination&&<button disabled={disabled||busy.size>0||ended} onClick={()=>navigateTo(failedPosition+1)}>Runde {failedPosition+1} überspringen</button>}
  </div>
  {retries.map(input=><button key={input.requestId} disabled={busy.has(input.requestId)} onClick={()=>void submit(input,input.requestId)}>Unbestätigte Anfrage erneut senden</button>)}
  {!live?<div className={styles.layout}><div className={styles.workspace}><section className={`${styles.panel} ${styles.central}`} aria-label="Zahlenarbeitsfläche"><h2>{data.rounds[0]?.label??'Durchlauf vorbereiten'}</h2><div className={styles.intermission}><h2>Bereit für Runde 1</h2><p>{data.rounds[0]?.series.length?'Die Karten sind vorbereitet. Starte das Bingo im Kopfbereich.':'Bitte zuerst Karten ausdrücklich in der Vorbereitung zuordnen.'}</p><Link href={`/bingo/${data.gameId}`}>Vorbereitung und Karten</Link></div></section><div className={styles.toolbar} aria-label="Hauptaktionen"><span>Kartenprüfung nach Rundenstart</span><button disabled>Pausieren</button></div></div><aside className={styles.sidebar} aria-label="Runden und Status"><RoundDecks data={data}/><section className={styles.panel}><h2>Runden</h2><p>{data.rounds.length} geplante Runden</p>{data.rounds.map(r=><p key={r.id}>{r.label} · {r.series.length?'Karten vorbereitet':'Karten fehlen'}</p>)}</section><section className={styles.panel}><h2>Zeit</h2><p>Noch nicht gestartet</p></section>{savedRuns}</aside></div>:<div className={styles.layout}>

    <div className={styles.workspace}>{live&&(winnerActive||raffleReady)&&<WinnerRoundControls gameId={data.gameId} live={live} state={data.ceremony} ready={raffleReady} disabled={disabled||busy.size>0} onSaved={refresh}/>}<section hidden={winnerActive} className={`${styles.panel} ${styles.central}`} aria-label="Zahlenarbeitsfläche"><nav aria-label="Rundennavigation" className={styles.actions}><button disabled={disabled||busy.size>0||ended||currentPosition<=0} onClick={()=>navigateTo(currentPosition-1)}>← Vorherige Runde</button><button disabled={disabled||busy.size>0||ended||currentPosition>=data.plan.length-1} onClick={()=>navigateTo(currentPosition+1)}>Nächste Runde →</button></nav><div className={styles.roundHeading}><h2>Runde {currentPosition+1} von {data.plan.length} · {round!.draws.length} von {round!.plannedDraws} Ziehungen</h2></div>{!ended&&live.state.presentation==='INTRO'&&<div className={styles.intermission}><h2>Intro läuft</h2>{framingControls}<button className={styles.primary} disabled={disabled||busy.size>0} onClick={()=>send({kind:'showRoundTitle'})}>Runde 1 anzeigen</button></div>}{!ended&&!live.between&&live.state.presentation==='ROUND_TITLE'&&<div className={styles.intermission}><h2>Runde {currentPosition+1} · {live.round.label}</h2><button className={styles.primary} disabled={disabled||busy.size>0||round!.status!=='OPEN'} onClick={()=>send({kind:'beginRound'})}>Runde starten</button></div>}    {!ended&&!live.between&&(!live.state.presentation||live.state.presentation==='PLAY')&&<div className={styles.publishPanel}><div className={styles.numberRow}><div aria-live="polite" className={styles.current}><span>Aktuelle Zahl</span><strong>{bingoNumber(last?.number)}</strong></div><form className={styles.publish} onSubmit={e=>{e.preventDefault();if(disabled||!active||busy.has('draw'))return;if(!validNumber){setDrawError(numeric!==null?'Diese Zahl wurde bereits gezogen.':'Bitte eine ganze Zahl von 1 bis 75 eingeben.');return;}setDrawError('');send({kind:'draw',number:numeric!});}}><label>Neue Zahl<div className={styles.numberInput}><span className={styles.inputLetter} aria-label="Bingo-Buchstabe" aria-live="polite">{numeric===null?'–':bingoLetter(numeric)}</span><input ref={drawInput} value={number} onChange={e=>{setNumber(e.target.value);setDrawError('');}} onKeyDown={e=>{if(e.key==="Enter"&&e.repeat)e.preventDefault();}} type="text" inputMode="numeric" maxLength={2} aria-label="Neue Zahl" disabled={disabled||!active||busy.has('draw')||callPending}/></div></label><IconButton icon={ChevronRightIcon} label="Zahl veröffentlichen" title="Zahl veröffentlichen" className={styles.primary} type="submit" disabled={disabled||!active||busy.has('draw')||callPending||!number}/></form></div>
     <div className={styles.drawMessage} aria-live="polite">{!connected?<span role="alert">Statusabruf unterbrochen · letzter bestätigter Stand. Schreibaktionen sind gesperrt.</span>:drawError?<span role="alert">{drawError}</span>:null}</div><p className={styles.hint}>Enter veröffentlicht die Zahl. Plus fokussiert die Zahleneingabe. Minus auf dem Nummernblock öffnet die Bingo-Prüfung.</p>
     {live.blocked&&<p role="status">Nachprüfung einer Kartenentscheidung erforderlich. Weitere Ziehungen sind möglich; bei Bedarf manuell pausieren.</p>}
    </div>}
    {!winnerActive&&live.between&&!ended&&<div className={styles.intermission}><h2>Runde abgeschlossen</h2><p>{nextRound?`Als Nächstes: ${nextRound.label}`:'Keine weitere Runde im Ablauf.'}</p>{nextRound&&<BreakControls timer={live.state.breakTimer} roundId={round!.id} serverAt={live.serverAt} disabled={disabled||busy.size>0} onCommand={send}/>}{!nextRound&&framingControls}{!nextRound&&!raffleReady&&<button className={styles.primary} disabled={disabled||busy.size>0||live.blocked||prepDirty.size>0||prepBusy.size>0} onClick={()=>confirm('Abend abschließen und Outro anzeigen? Noch offene Runden werden geschlossen. Dieser Durchlauf wird endgültig beendet.',{kind:'end'})}>Abend abschließen und Outro anzeigen</button>}{nextRound&&<button className={styles.primary} disabled={disabled||busy.size>0||prepDirty.size>0||prepBusy.size>0} onClick={()=>navigateTo(currentPosition+1)}>Nächste Runde anzeigen</button>}</div>}
    {!ended&&!live.between&&<DrawCorrection key={round!.id} draws={round!.draws} terms={historyTerms} disabled={disabled||busy.size>0} onCorrect={c=>send(c)}/>}
{!ended&&!live.between&&(!live.state.presentation||live.state.presentation==='PLAY')&&contentPanel}
{ended&&!winnerActive&&<div className={styles.intermission}><h2>Bingo beendet</h2>{framingControls}<p>Runden und Ergebnisse stehen rechts in der Abschlussübersicht.</p></div>}</section>{!winnerActive&&<CardChecksPanel open={checkOpen} onClose={closeCheck} operationMessage={message} onNickname={async(cardId,name)=>{const saved=await submit(command({kind:'saveNickname',cardId,name:name.trim()}),'nickname');return saved?null:'Name nicht bestätigt gespeichert.';}} nicknames={currentNicknames} decks={<RoundDecks data={data} compact/>} key={`${live.id}:${round!.id}`} codeContext={live.codeContext} shortLookup={live.cards.some(card=>Boolean(parseNumericCardCode(card.shortCode??'')))} gameId={data.gameId} runId={live.id} checks={(live.state.checks??[]).filter(c=>c.roundId===round?.id)} cards={live.checkCards} draws={round!.draws} claims={round!.claims.filter(claim=>live.state.checks?.some(check=>check.id===claim.id))} tickets={live.raffle.entries.filter(t=>t.roundId===round!.id)} onDecision={c=>send(c)} disabled={disabled||live.between||Boolean(ended)||busy.size>0||live.state.presentation==='INTRO'||live.state.presentation==='ROUND_TITLE'} onCheck={cardId=>submit(command({kind:'checkAndRecord',cardId,context:live.callContext,raffleVersion:3,feedback:true}),'check')}/>} {!ended&&<section className={`${styles.panel} ${styles.preparationPanel}`} hidden={!extraOpen}><button disabled={disabled||data.rounds.length>=10} onClick={()=>{if(extraOpen&&prepDirty.size&&!window.confirm("Ungespeicherte Rundeneingaben verwerfen?"))return;setExtraOpen(v=>!v);}}>Zusatzrunde schließen</button>{extraOpen&&<><form onSubmit={e=>{e.preventDefault();send({kind:'appendRound',label:extraLabel,target:30,preparationRevision:data.preparationRevision});}}><label>Bezeichnung<input required maxLength={80} value={extraLabel} onChange={e=>setExtraLabel(e.target.value)}/></label><button disabled={disabled||busy.size>0||prepDirty.size>0||prepBusy.size>0}>Zusatzrunde anlegen</button></form><div className={styles.preparation}>{data.preparation.rounds.filter(r=>!live.state.frozen.some(f=>f.id===r.id)).map(r=><RoundEditor key={r.id} round={r} data={data.preparation} onDirty={trackDirty} onBusy={trackBusy} externallyBlocked={disabled||busy.size>0||[...prepDirty,...prepBusy].some(id=>id!==r.id)}/>)}</div></>}</section>}
</div><aside className={styles.sidebar} aria-label="Runden und Status">{ended&&summaryPanel}<section className={styles.panel} aria-label="Live-Bingo-Wahrscheinlichkeit"><h2>Live-Statistik</h2><div className={styles.statistics}><details><summary><strong>{stats.openBingos}</strong> Karten mit Bingo · noch nicht registriert</summary>{stats.openBingos ? <ul>{live.cards.filter(card=>stats.openCardIds.includes(card.id)).map(card=><li key={card.id}>{card.shortCode??card.code}</li>)}</ul> : <p>Alle Bingos sind registriert.</p>}</details><span><strong>{stats.waitingCards}</strong> Karten eine Zahl vor Bingo</span><span><strong>{stats.recordedWins}</strong> Registrierte Bingos</span><span><strong>{stats.probability.toLocaleString('de-DE',{maximumFractionDigits:1})} %</strong> Chance bei der nächsten Ziehung</span></div></section><section className={styles.panel}><h2>Zeit</h2><div className={styles.time}><LiveTimes sample={live} running={Boolean(active&&connected)}/></div></section><section className={styles.panel}>     {!ended&&!live.between&&<><details><summary>Ziehungsziel ändern</summary><form onSubmit={e=>{e.preventDefault();send({kind:'target',number:Number(target)});}}><label>Geplante Ziehungen<input required min={Math.max(1,round!.draws.length)} max="75" type="number" value={target} onChange={e=>setTarget(e.target.value)}/></label><button disabled={disabled||busy.size>0}>Ziehungsziel speichern</button></form></details></>}
     <details><summary>Ziehungs- und Korrekturhistorie</summary><ol aria-label="Ziehungshistorie">{round!.draws.map(d=><li key={d.id}>{d.position}. Ziehung: {bingoNumber(d.number)}{historyTerms?.[d.number]&&` · ${historyTerms[d.number]}`}</li>)}</ol>{round!.corrections.map(c=><p key={c.id}>Korrektur {c.position}: {bingoNumber(c.before)} → {bingoNumber(c.after)}{c.reason?` · ${c.reason}`:''} · Person #{live.events.find(e=>e.id===c.id)?.actorId??'–'} · {journalDateTime(live.events.find(e=>e.id===c.id)?.at??live.serverAt)}</p>)}</details>
</section>{!winnerActive&&!raffleReady&&<WinnerRoundControls gameId={data.gameId} live={live} state={data.ceremony} ready={raffleReady} disabled={disabled} onSaved={refresh}/>}<HistoricalCalls state={live.state} round={round!} cards={live.cards} events={live.events}/>{savedRuns}</aside>

  </div>}
  <Modal className={styles.dialog} open={targetWarning&&!confirmation} title="Ziehungsziel erreicht" onClose={()=>{if(!disabled&&!busy.size&&round)send({kind:'acknowledgeTarget',roundId:round.id});}} footer={<button disabled={disabled||busy.size>0} onClick={()=>{if(round)send({kind:'acknowledgeTarget',roundId:round.id});}}>Verstanden</button>}><p>Die geplanten {round?.plannedDraws} Ziehungen sind erreicht. Du kannst weiterziehen.</p></Modal>
  <Modal className={styles.dialog} open={Boolean(confirmation)} title={confirmation?.title??''} onClose={()=>setConfirmation(null)} footer={<div className={styles.actions}><button onClick={()=>setConfirmation(null)}>Abbrechen</button><button disabled={busy.size>0||disabled} onClick={()=>{const value=confirmation;setConfirmation(null);if(value)void submit(value.input,value.input.requestId);}}>{confirmation?.input.operation==='command'&&['navigateRound','showRound'].includes(confirmation.input.command.kind)?'Wechsel fortsetzen':'Bestätigen'}</button></div>}><p>Die Aktion gilt für den angezeigten Stand. Zwischenzeitliche Änderungen werden als Konflikt gemeldet.</p></Modal>
 </main>;
}
