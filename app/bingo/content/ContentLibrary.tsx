'use client';
import Link from '@/app/bingo/BingoLink';
import {useState,useTransition,useRef} from 'react';
import {useBingoRouter as useRouter} from '@/app/bingo/BingoLink';
import {Button,Input,Select} from '@/components/ui';
import {journalDateTime} from '../live/journalTime';
import {matchingVariantLabel} from '../preparation/matching';
import {saveContent,duplicateContent} from './actions';
import type {readRoundContent} from './repository.server';
import {termFor} from '../preparation/termSet';
import {useContentNavigationGuard} from '@/app/components/content/useContentNavigationGuard';
import {EventContentActionButton} from '@/app/events/EventContentActionButton';
import EveningAssignments from './EveningAssignments';

export default function ContentLibrary({data}:{data:Awaited<ReturnType<typeof readRoundContent>>}) {
  const router=useRouter(),[pending,start]=useTransition();
  const [name,setName]=useState(''),[series,setSeries]=useState(String(data.choices.find(c=>c.canCreate)?.id??'')),[target,setTarget]=useState('25'),[text,setText]=useState(''),[mode,setMode]=useState('MATCHING'),[message,setMessage]=useState(''),[editing,setEditing]=useState<string|null>(null);
  const sourceGameId='';
  const [duplicateId,setDuplicateId]=useState<string|null>(null),[copyName,setCopyName]=useState('');const copyRequest=useRef<string|null>(null),copyBusy=useRef(false);
  const template=data.templates.find(t=>t.id===editing);
  const markSaved=useContentNavigationGuard(Boolean(name||text));
  return <div className="space-y-6"><p>Hier pflegst du wiederverwendbare Themen-Bingos mit 75 Zahlenzuordnungen, Kartenbegriffen und Medien. Öffne die Matching-Tabelle, um Inhalte zu bearbeiten und Abenden oder Runden zuzuordnen. Normales Zahlen-Bingo bereitest du direkt im Abend vor.</p>
    <form className="grid gap-4 rounded-xl border p-5 sm:grid-cols-2" onSubmit={e=>{e.preventDefault();start(async()=>{
      const entries=text.split(/\r?\n/).map((value,i)=>({number:i+1,text:value.trim()}));
      const config=mode==='TEXT'?{version:1,name,publication:'DIRECT',entries}:null;
      const result=await saveContent({id:editing??undefined,seriesId:Number(series),revision:template?.revision,name,target:Number(target),config,...(!editing&&sourceGameId?{sourceGameId}:{})});
      if(!result.success){setMessage(result.message);return;}markSaved();setName('');setText('');setEditing(null);setMessage('Themen-Bingo gespeichert.');router.refresh();if(!editing)router.push(`/bingo/content/${result.id}`);
    });}}>
      <h2 className="sm:col-span-2">{editing?'Name und Einstellungen bearbeiten':'Neues Themen-Bingo'}</h2>
      <label>Eventreihe<Select required disabled={pending||Boolean(editing)} value={series} onChange={e=>setSeries(e.target.value)}>{data.choices.filter(c=>c.canCreate).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</Select></label>
      <label>Name<Input required maxLength={80} value={name} onChange={e=>setName(e.target.value)}/></label>
      <label>Geplante Ziehungen<Input type="number" min={1} max={75} required value={target} onChange={e=>setTarget(e.target.value)}/></label>
      <label>Start mit<Select value={mode} onChange={e=>setMode(e.target.value)}><option value="MATCHING">Matching-Tabelle · Begriffe, Musik, Bilder, Vorlesen</option><option value="TEXT">Spezial · 75 Textzuordnungen</option></Select></label>
      {mode==='TEXT'&&<label className="sm:col-span-2">Matching-Tabelle: eine Zeile je Kugel, genau 75 Zeilen<textarea className="block min-h-64 w-full rounded border p-3 font-mono" required value={text} onChange={e=>setText(e.target.value)}/><span>Benötigt eigene Spezialkarten. Bestehende Druckgrenzen gelten.</span></label>}
      <div className="flex gap-3"><Button disabled={pending||!series}>Speichern</Button><Button type="button" variant="secondary" onClick={()=>{setName('');setText('');setEditing(null);}}>Abbrechen</Button></div>
      {message&&<p role="status">{message}</p>}
    </form>
    <p>Zentrale Matching-Tabellen enthalten deine Themeninhalte. Abende referenzieren diese Definitionen; keine zweite unabhängige Bearbeitung pro Veranstaltung. „Duplizieren“ erstellt eine neue, unabhängige Definition ohne Zuordnungen und Karten.</p>
    <section aria-label="Rundenvorlagen" className="grid gap-4 md:grid-cols-2">{data.templates.map(t=><article key={t.id} className="space-y-3 rounded-xl border p-4"><h2>{t.name}</h2><p>{data.choices.find(c=>c.id===t.eventreihe_id)?.name} · {t.planned_draws} Ziehungen · {t.config?'Spezialkarten erforderlich':'Standardkarten'}</p><p className="text-sm">{journalDateTime(t.createdAt)} · Fassung {t.revision+1}</p>
      {t.config&&<details><summary className="min-h-11 cursor-pointer">Matching-Tabelle anzeigen</summary><ol>{Array.from({length:75},(_,i)=><li key={i}>{i+1}: {termFor(t.config!,i+1)}{t.config?.version===2?' · '+(t.config.entries[i].presentation.kind==='SPEECH'?'Vorlesen':t.config.entries[i].presentation.kind==='MEDIA'?matchingVariantLabel(t.config.entries[i].presentation.source?.variant??''):'Text'):''}</li>)}</ol></details>}
      {t.source_game_id&&<Link className="inline-flex min-h-11 items-center underline" href={`/bingo/content/${t.id}`}>Matching-Tabelle und Zuordnungen bearbeiten</Link>}
      <div className="flex flex-wrap items-start gap-2">
      {!data.choices.find(c=>c.id===t.eventreihe_id)?.isArchived&&<EventContentActionButton kind="edit" label={`Bearbeiten: ${t.name}`} onClick={()=>{if((name||text)&&!window.confirm('Ungespeicherte Eingaben verwerfen?'))return;setEditing(t.id);setName(t.name);setSeries(String(t.eventreihe_id));setTarget(String(t.planned_draws));setMode(t.config?.version===1?'TEXT':'MATCHING');setText(t.config?.version===1?t.config.entries.map(e=>e.text).join('\n'):'');}}/>}
      {!data.choices.find(c=>c.id===t.eventreihe_id)?.isArchived&&<EventContentActionButton kind="copy" label={`Duplizieren: ${t.name}`} disabled={pending} onClick={()=>{copyRequest.current=crypto.randomUUID();setCopyName(t.name.slice(0,72)+' – Kopie');setDuplicateId(t.id);}}/>}
      <EveningAssignments templateId={t.id} templateRevision={t.revision} games={data.games.map(g=>({id:g.id,title:g.titel}))} links={data.assignments.filter(a=>a.templateId===t.id)} disabled={data.choices.find(c=>c.id===t.eventreihe_id)?.isArchived}/>
      </div>
      {duplicateId===t.id&&<div className="space-y-3 rounded border p-3"><label>Name der Kopie<Input maxLength={80} required value={copyName} onChange={e=>setCopyName(e.target.value)}/></label><p>Alle Inhalte und Wiedergabeeinstellungen werden übernommen; Quizfragen und Medien werden gemeinsam referenziert. Keine Abende, Runden, Karten oder Ergebnisse werden kopiert.</p><Button disabled={pending||!copyName.trim()} onClick={()=>{if(copyBusy.current)return;copyBusy.current=true;start(async()=>{try{const result=await duplicateContent({templateId:t.id,revision:t.revision,requestId:copyRequest.current!,name:copyName});if(!result.success){setMessage(result.message);return;}setDuplicateId(null);router.refresh();router.push(`/bingo/content/${result.id}`);}catch{setMessage('Kopie nicht bestätigt. Dieselbe Anfrage kann erneut gesendet werden.');}finally{copyBusy.current=false;}});}}>Kopie erstellen</Button><Button variant="secondary" disabled={pending} onClick={()=>setDuplicateId(null)}>Abbrechen</Button></div>}
    </article>)}</section>
  </div>;
}
