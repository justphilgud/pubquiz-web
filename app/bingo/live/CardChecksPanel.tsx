'use client';
import WinnerNickname from './WinnerNickname';
import {journalDateTime} from './journalTime';
import Link from '@/app/bingo/BingoLink';
import CardCodeFields,{numericCheckCode,type NumericCodeContext} from './CardCodeFields';
import { useEffect, useRef, useState } from 'react';
import { resolveCardCode } from './actions';
import { checkEvaluation, checkResult, groupChecks, type CardCheck } from './cardChecks';
import type { StoredCard } from '../preparation/policy';
import type { EventCommand } from './eventRun';
import type { Claim } from '../core/round';
import type { Draw } from '../core/round';
import {Modal} from '@/components/ui';
import {CheckIcon,EllipsisHorizontalIcon} from '@heroicons/react/24/outline';
import type {ReactNode} from 'react';
import styles from './EventModerationPanel.module.css';

export default function CardChecksPanel({gameId,runId,checks,cards,draws,claims,tickets,disabled,onCheck,onDecision,codeContext,decks,nicknames,onNickname,open,onClose,operationMessage,shortLookup=false}:{shortLookup?:boolean;open:boolean;onClose:()=>void;operationMessage:string;nicknames?:Record<string,string>;onNickname?:(cardId:string,name:string)=>Promise<string|null>;decks?:ReactNode;codeContext?:NumericCodeContext|null;gameId:string;runId:string;checks:readonly CardCheck[];cards:readonly StoredCard[];draws:readonly Draw[];claims:readonly Claim[];tickets?:readonly {number:number;cardId:string;valid:boolean}[];onDecision:(command:Extract<EventCommand,{kind:"undoCheck"|"decideCheck"}>)=>void;disabled:boolean;onCheck:(cardId:string)=>Promise<boolean|undefined>}) {
  const [code,setCode]=useState(''),[message,setMessage]=useState(''),[pending,setPending]=useState(false),[selected,setSelected]=useState<string|null>(null);
  const [manualReason,setManualReason]=useState(''),[manualStage,setManualStage]=useState<'BINGO'|'DOUBLE'|'TRIPLE'>('BINGO');
  const [wildcard,setWildcard]=useState(false),[fullCode,setFullCode]=useState(false);
  const numeric=(Boolean(codeContext)||shortLookup)&&!fullCode;
  const submittedCode=numeric&&codeContext?numericCheckCode(codeContext,code,wildcard):code;
  const input=useRef<HTMLInputElement>(null),resultRef=useRef<HTMLDivElement>(null),inflight=useRef(false);
  const [checkedCard,setCheckedCard]=useState<string|null>(null),[attempted,setAttempted]=useState(false);
  useEffect(()=>{if(open&&!checkedCard&&!pending&&!disabled){const frame=requestAnimationFrame(()=>input.current?.focus());return()=>cancelAnimationFrame(frame);}},[open,checkedCard,fullCode,wildcard,pending,disabled]);
  useEffect(()=>{if(open&&checkedCard&&!disabled){const frame=requestAnimationFrame(()=>{const result=resultRef.current;const name=result?.querySelector<HTMLInputElement>('form[aria-label="Gewinnername"] input');(name??result)?.focus();});return()=>cancelAnimationFrame(frame);}},[open,checkedCard,disabled]);
  function close(){if(inflight.current)return;setCode('');setMessage('');setCheckedCard(null);setAttempted(false);setWildcard(false);setFullCode(false);onClose();}
  const groups=groupChecks(checks);
  const stageGroups=groups.flatMap<{history:CardCheck[];claim:Claim|null}>(history=>{
    const confirmed=claims.filter(c=>c.cardId===history[0].cardId&&c.decisions.at(-1)?.action==='CONFIRM');
    const stages=[...new Map(confirmed.map(c=>[c.stage,c])).values()];
    return stages.length?stages.map(claim=>({history,claim})):[{history,claim:null}];
  });
  const latest=checkedCard?groups.find(g=>g[0].cardId===checkedCard)?.at(-1):undefined;
  const checked=latest?cards.find(card=>card.id===latest.cardId):undefined;
  const evaluation=latest&&checked?checkResult(checkEvaluation(latest,checked,draws)):undefined;
  const hasWin=checked&&claims.some(claim=>claim.cardId===checked.id&&claim.decisions.at(-1)?.action==='CONFIRM'&&!claim.needsReview);
  return <section id="card-checks" className={styles.panel} aria-label="Automatische Kartenprüfung"><h2>Kartenprüfungen</h2>{decks}
    <Modal open={open} title="Bingo prüfen" className={styles.dialog} onClose={close} footer={<button type="button" disabled={pending} onClick={close}>{checkedCard?'Zurück zur Zahleneingabe':'Abbrechen'}</button>}>
    {checkedCard?<div ref={resultRef} tabIndex={-1} aria-live="polite"><h3>{checked?.shortCode??checked?.code} · {evaluation?.label??'Prüfung gespeichert'}</h3><p role="status">{operationMessage}</p>{latest&&<p>{evaluation?.lines} Gewinnlinien · Ziehung {latest.throughPosition} · <Link href={`/bingo/${gameId}/pruefungen/${latest.id}?run=${runId}`} target="_blank" rel="noopener">Karte ansehen</Link></p>}{hasWin&&checked&&onNickname&&!nicknames?.[checked.id]&&<WinnerNickname name={nicknames?.[checked.id]??''} disabled={disabled} onSave={name=>onNickname(checked.id,name)}/>}{hasWin&&checked&&nicknames?.[checked.id]&&<p>{nicknames[checked.id]}</p>}<button type="button" disabled={disabled} onClick={()=>{setCheckedCard(null);setAttempted(false);setMessage('');}}>Weitere Karte prüfen</button></div>:<>
    <form className={styles.checkForm} onSubmit={async e=>{e.preventDefault();if(inflight.current||disabled)return;inflight.current=true;setPending(true);setMessage('');setAttempted(false);try{const result=await resolveCardCode(gameId,submittedCode,{runId,ordinal:numeric?Number(code):undefined,wildcard:numeric&&wildcard});if(!result.success){setMessage(result.message);return;}setAttempted(true);if(await onCheck(result.cardId)){setCode('');setCheckedCard(result.cardId);}}catch{setMessage('Prüfung fehlgeschlagen. Eingabe bleibt erhalten.');}finally{inflight.current=false;setPending(false);}}}>
      <div>{numeric&&codeContext&&<CardCodeFields context={codeContext} wildcard={wildcard} disabled={pending||disabled}/>}<label><span>{numeric?'Kartennummer (3 Ziffern)':'Vollständige Kartenkennung'}</span><input ref={input} inputMode={numeric?'numeric':'text'} pattern={numeric?'[0-9]{3}':undefined} placeholder={numeric?'001':'Karte prüfen'} required maxLength={numeric?3:64} value={code} onChange={e=>setCode(numeric?e.target.value.replace(/\D/g,''):e.target.value)} disabled={pending||disabled} autoComplete="off" aria-label={numeric?'Kartennummer (3 Ziffern)':'Vollständige Kartenkennung'} onKeyDown={e=>{if(e.key==='Enter'&&e.repeat)e.preventDefault();}}/></label></div><button type="submit" className={styles.call} aria-label="Prüfen und erfassen" disabled={pending||disabled||!code.trim()}><CheckIcon aria-hidden="true"/>{pending?'Prüft …':'Prüfen und erfassen'}</button>
    </form>
    {(codeContext||shortLookup)&&<div className="flex flex-wrap gap-3"><button type="button" disabled={pending||disabled} aria-pressed={wildcard} onClick={()=>{setWildcard(!wildcard);setCode('');setFullCode(false);}}>{wildcard?'Rundenkarte prüfen':'Wildcard prüfen'}</button><button type="button" disabled={pending||disabled} onClick={()=>{setFullCode(!fullCode);setCode('');}}>{fullCode?'Nur Kartennummer eingeben':'Alte / vollständige Kennung eingeben'}</button></div>}
    {wildcard&&numeric&&<p className={styles.hint}>Runde 00: Die Wildcard wird für die aktuelle Runde geprüft. Ihr Inhalt muss genau passen.</p>}
    {(message||attempted&&operationMessage)&&<p role="alert">{message||operationMessage}</p>}
    </>}
    </Modal>
    <p className={styles.legend}><span data-result="0">✕ Kein Bingo</span><span data-result="1">✓ Bingo</span><span data-result="2">✓✓ Doppel</span><span data-result="3">★ Triple</span></p>
    <div className={styles.checkScroll} tabIndex={0} aria-label="Gespeicherte Kartenprüfungen"><ol className={styles.checkGrid}>{stageGroups.map(({history,claim:stageClaim})=>{
      const check=history.find(c=>c.id===stageClaim?.id)??history.at(-1)!,card=cards.find(c=>c.id===check.cardId);if(!card)return null;
      const result=checkResult(checkEvaluation(check,card,draws)),claim=stageClaim??claims.find(c=>c.id===check.id),decision=claim?.decisions.at(-1);
      const level=stageClaim?{BINGO:1,DOUBLE:2,TRIPLE:3}[stageClaim.stage]:result.level;
      const label=stageClaim?{BINGO:'Bingo',DOUBLE:'Doppel-Bingo',TRIPLE:'Triple-Bingo'}[stageClaim.stage]:result.label;
      const status=claim?.needsReview?'Nachprüfung':decision?.method==='MANUAL'?'Manuell anerkannt':decision?{CONFIRM:'Gewinn erfasst',REJECT:'Kein Gewinn erfasst',REVOKE:'Rückgängig gemacht'}[decision.action]:'Kein Gewinn erfasst';
      return <li key={stageClaim?.id??check.id} data-result={level}><div className={styles.checkHeading}><strong>{card.shortCode??card.code}</strong><button aria-label={`${card.shortCode??card.code}: Prüfungen und Entscheidung`} onClick={()=>{setManualReason('');setManualStage('BINGO');setSelected(check.cardId);}}><EllipsisHorizontalIcon aria-hidden="true"/></button></div><Link href={`/bingo/${gameId}/pruefungen/${check.id}?run=${runId}`} target="_blank" rel="noopener"><span>{label}</span><small>{result.lines} Linien · Ziehung {check.throughPosition}</small></Link><small>{status}{tickets?.some(t=>t.cardId===card.id&&t.valid)?` · Lose ${tickets.filter(t=>t.cardId===card.id&&t.valid).map(t=>t.number).join(', ')}`:null}{history.length>1?` · ${history.length} Prüfungen`:''}</small>{decision?.action==='CONFIRM'&&onNickname&&<WinnerNickname name={nicknames?.[card.id]??''} disabled={disabled} onSave={name=>onNickname(card.id,name)}/>}</li>;
    })}</ol></div>
    {selected&&(()=>{
      const history=groups.find(g=>g[0].cardId===selected);if(!history)return null;
      const check=history.at(-1)!,card=cards.find(c=>c.id===check.cardId);if(!card)return null;
      const result=checkResult(checkEvaluation(check,card,draws));
      const changed=check.original.lines.join()!==checkEvaluation(check,card,draws).lines.join();
      return <section className={styles.claim} aria-label="Ausgewählte Kartenprüfung"><h3>{card.shortCode??card.code} · {result.label}</h3><button onClick={()=>setSelected(null)}>Details schließen</button>{changed&&<p>Nach Korrektur geändert. Ursprüngliche Nachweise bleiben erhalten.</p>}
        {result.level===0&&!claims.some(c=>c.id===check.id&&c.decisions.at(-1)?.action==='CONFIRM'&&!c.needsReview)&&<form onSubmit={e=>{e.preventDefault();if(!disabled&&manualReason.trim())onDecision({kind:'decideCheck',checkId:check.id,action:'CONFIRM',reason:manualReason.trim(),manualStage});}}><h3>Bingo-Ruf manuell anerkennen</h3><p>Die automatische Prüfung bleibt negativ dokumentiert. Du entscheidest bewusst über diesen konkreten Ruf. Zahlen, Karten und Lösungszuordnung bleiben unverändert.</p><label>Gerufene Gewinnstufe<select value={manualStage} disabled={disabled} onChange={e=>setManualStage(e.target.value as typeof manualStage)}><option value="BINGO">Bingo</option><option value="DOUBLE">Doppel-Bingo</option><option value="TRIPLE">Triple-Bingo</option></select></label><label>Begründung<textarea required maxLength={1000} value={manualReason} disabled={disabled} onChange={e=>setManualReason(e.target.value)}/></label><button disabled={disabled||!manualReason.trim()}>Diesen Bingo-Ruf trotz negativem Befund anerkennen</button></form>}
        <h3>Entscheidungen</h3>{claims.filter(c=>c.cardId===card.id).flatMap(c=>c.decisions.map(d=><p key={d.id}>{d.method==='MANUAL'?'Manuell anerkannt':d.action} · {c.stage} · {d.reason}</p>))}<h3>Prüfhistorie</h3>{history.map(c=><p key={c.id}><Link target="_blank" rel="noopener" href={`/bingo/${gameId}/pruefungen/${c.id}?run=${runId}`}>{journalDateTime(c.at)} · Ziehung {c.throughPosition} · {checkResult(c.original).label}</Link></p>)}
        {claims.filter(claim=>claim.cardId===card.id&&claim.decisions.at(-1)?.action==='CONFIRM').map(claim=><p key={claim.id}>{claim.needsReview?'Nachprüfung erforderlich':'Gewinn erfasst'} · {claim.stage}<button disabled={disabled} onClick={()=>onDecision({kind:'undoCheck',checkId:claim.id})}>Rückgängig</button></p>)}
      </section>;
    })()}
  </section>;
}
