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
import {CheckIcon,ArrowUturnLeftIcon,EllipsisHorizontalIcon} from '@heroicons/react/24/outline';
import type {ReactNode} from 'react';
import styles from './EventModerationPanel.module.css';

export default function CardChecksPanel({gameId,runId,checks,cards,draws,claims,tickets,disabled,onCheck,onDecision,codeContext,decks,nicknames,onNickname}:{nicknames?:Record<string,string>;onNickname?:(cardId:string,name:string)=>Promise<string|null>;decks?:ReactNode;codeContext?:NumericCodeContext|null;gameId:string;runId:string;checks:readonly CardCheck[];cards:readonly StoredCard[];draws:readonly Draw[];claims:readonly Claim[];tickets?:readonly {number:number;cardId:string;valid:boolean}[];onDecision:(command:Extract<EventCommand,{kind:"undoCheck"|"decideCheck"}>)=>void;disabled:boolean;onCheck:(cardId:string)=>Promise<boolean|undefined>}) {
  const [code,setCode]=useState(''),[message,setMessage]=useState(''),[pending,setPending]=useState(false),[selected,setSelected]=useState<string|null>(null);
  const [manualReason,setManualReason]=useState(''),[manualStage,setManualStage]=useState<'BINGO'|'DOUBLE'|'TRIPLE'>('BINGO');
  const [wildcard,setWildcard]=useState(false),[fullCode,setFullCode]=useState(false);
  const numeric=Boolean(codeContext)&&!fullCode;
  const submittedCode=numeric?numericCheckCode(codeContext!,code,wildcard):code;
  const input=useRef<HTMLInputElement>(null),inflight=useRef(false),focusNext=useRef(false);
  useEffect(()=>{if(focusNext.current&&!pending&&!disabled){input.current?.focus();focusNext.current=false;}},[pending,disabled]);
  const groups=groupChecks(checks);
  return <section id="card-checks" className={styles.panel} aria-label="Automatische Kartenprüfung"><h2>Karte prüfen</h2>
    <div className={styles.checkDesk}><div><form className={styles.checkForm} onSubmit={async e=>{e.preventDefault();if(inflight.current||disabled)return;inflight.current=true;setPending(true);setMessage('');try{const result=await resolveCardCode(gameId,submittedCode);if(!result.success){setMessage(result.message);return;}if(await onCheck(result.cardId)){setCode('');focusNext.current=true;}}catch{setMessage('Prüfung fehlgeschlagen. Eingabe bleibt erhalten.');}finally{inflight.current=false;setPending(false);}}}>
      <div>{numeric&&<CardCodeFields context={codeContext!} wildcard={wildcard} disabled={pending||disabled}/>}<label><span>{numeric?'Kartennummer (3 Ziffern)':'Vollständige Kartenkennung'}</span><input ref={input} inputMode={numeric?'numeric':'text'} pattern={numeric?'[0-9]{3}':undefined} placeholder={numeric?'001':'Karte prüfen'} required maxLength={numeric?3:64} value={code} onChange={e=>setCode(numeric?e.target.value.replace(/\D/g,''):e.target.value)} disabled={pending||disabled} autoComplete="off"/></label></div><button className={styles.call} aria-label="Karte prüfen" disabled={pending||disabled||!code.trim()}><CheckIcon aria-hidden="true"/>{pending?'Prüft …':'Prüfen'}</button>
    </form>
    {codeContext&&<div className="flex flex-wrap gap-3"><button type="button" disabled={pending||disabled} aria-pressed={wildcard} onClick={()=>{setWildcard(!wildcard);setCode('');setFullCode(false);}}>{wildcard?'Rundenkarte prüfen':'Wildcard prüfen'}</button><button type="button" disabled={pending||disabled} onClick={()=>{setFullCode(!fullCode);setCode('');}}>{fullCode?'Nur Kartennummer eingeben':'Alte / vollständige Kennung eingeben'}</button></div>}
    </div>{decks}</div>
    {wildcard&&numeric&&<p className={styles.hint}>Runde 00: Die Wildcard wird für die aktuelle Runde geprüft. Ihr Inhalt muss genau passen.</p>}
    {message&&<p role="alert">{message}</p>}
    <p className={styles.hint}>Gültige neue Gewinne werden sofort erfasst. Erneute Prüfungen bleiben im Verlauf; derselbe Gewinn zählt nur einmal.</p>
    <p className={styles.legend}><span data-result="0">✕ Kein Bingo</span><span data-result="1">✓ Bingo</span><span data-result="2">✓✓ Doppel</span><span data-result="3">★ Triple</span></p>
    <div className={styles.checkScroll} tabIndex={0} aria-label="Gespeicherte Kartenprüfungen"><ol className={styles.checkGrid}>{groups.map(history=>{
      const check=history.at(-1)!,card=cards.find(c=>c.id===check.cardId);if(!card)return null;
      const result=checkResult(checkEvaluation(check,card,draws)),claim=claims.find(c=>c.id===check.id)??[...claims].reverse().find(c=>c.cardId===check.cardId&&c.decisions.at(-1)?.action==='CONFIRM'),decision=claim?.decisions.at(-1);
      const status=claim?.needsReview?'Nachprüfung':decision?.method==='MANUAL'?'Manuell anerkannt':decision?{CONFIRM:'Gewinn erfasst',REJECT:'Kein Gewinn erfasst',REVOKE:'Rückgängig gemacht'}[decision.action]:'Kein Gewinn erfasst';
      return <li key={check.cardId} data-result={result.level}><div className={styles.checkHeading}><strong>{card.shortCode??card.code}</strong><button aria-label={`${card.shortCode??card.code}: Prüfungen und Entscheidung`} onClick={()=>{setManualReason('');setManualStage('BINGO');setSelected(check.cardId);}}><EllipsisHorizontalIcon aria-hidden="true"/></button></div><Link href={`/bingo/${gameId}/pruefungen/${check.id}?run=${runId}`} target="_blank" rel="noopener"><span>{result.label}</span><small>{result.lines} Linien · Ziehung {check.throughPosition}</small></Link><small>{status}{tickets?.some(t=>t.cardId===card.id&&t.valid)?` · Lose ${tickets.filter(t=>t.cardId===card.id&&t.valid).map(t=>t.number).join(', ')}`:null}{history.length>1?` · ${history.length} Prüfungen`:''}</small>{decision?.action==='CONFIRM'&&onNickname&&<WinnerNickname name={nicknames?.[card.id]??''} disabled={disabled} onSave={name=>onNickname(card.id,name)}/>} {decision?.action==='CONFIRM'&&<button disabled={disabled} aria-label={`${card.shortCode??card.code}: Gewinn rückgängig machen`} onClick={()=>onDecision({kind:'undoCheck',checkId:claim!.id})}><ArrowUturnLeftIcon aria-hidden="true"/>Rückgängig</button>}</li>;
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
