'use client';
import {BingoAnchor} from '@/app/bingo/BingoLink';
import {useRef,useState,useTransition,useSyncExternalStore} from 'react';
import {useBingoRouter as useRouter} from '@/app/bingo/BingoLink';
import {Button,Input} from '@/components/ui';
import {saveCardSet} from './cardSetActions';
import {sheetQuantity,cardSetSummary,parseCardSetConfig,wildcardCount} from './cardSet';
import {wholeSheetPlan,changeCardSetFormat,wildcardSheets} from './cardSetPresentation';
import type {readCardSet} from './cardSetRead.server';
import {cardSetSlot,cardSetCutMarks,CARD_SET_FORMATS,sheetGeometry,sheetCapacity,type CardSetFormat} from './cardSetGeometry';
const subscribeToClient=()=>()=>{};
const sheetLabel=(n:number)=>`${n} ${n===1?'Bogen':'Bögen'}`;
type Data=Awaited<ReturnType<typeof readCardSet>>;
function quantityProblem(value:number,format:CardSetFormat,zero=false){try{sheetQuantity(value,format,zero);return '';}catch(error){return error instanceof Error?error.message:'Ungültige Menge.';}}
export default function CardSetPanel({data}:{data:Data}){
 const ready=useSyncExternalStore(subscribeToClient,()=>true,()=>false);
 const [config,setConfig]=useState(()=>wholeSheetPlan(data.config)),[message,setMessage]=useState(''),[pending,start]=useTransition(),[extra,setExtra]=useState(1),[wildcardExtra,setWildcardExtra]=useState(1),[preview,setPreview]=useState<string|null>(null);
 const router=useRouter(),request=useRef<{body:string;id:string}|null>(null),busy=useRef(false);
 const summary=cardSetSummary(config),last=data.rounds.at(-1),g=sheetGeometry(config.format),capacity=sheetCapacity(config.format),wildcards=wildcardCount(config),numeric=config.version===3,wildcardTarget=numeric?data.rounds.findLast(r=>!r.special):last,wildcardStock=numeric?data.numericWildcardStock:data.wildcardStock;
 let validation='';try{parseCardSetConfig(config);}catch(error){validation=error instanceof Error?error.message:'Ungültige Mengen.';}
 validation ||= quantityProblem(wildcardSheets(config),config.format,true);
 const act=(operation:'save'|'prepare'|'extra',roundId?:string,wildcard=false)=>{
  if(busy.current)return;
  const extraSheets=wildcard&&numeric?wildcardExtra:extra,extraCount=extraSheets*capacity;
  if(operation==='extra'&&quantityProblem(extraSheets,config.format)){setMessage(quantityProblem(extraSheets,config.format));return;}
  if(operation==='extra'&&!window.confirm(`${extraCount} zusätzliche ${wildcard?'Wildcards':'Karten'} erzeugen? Vorhandene Karten bleiben erhalten.`))return;
  const payload={gameId:data.gameId,expectedSeriesId:data.seriesId,revision:data.revision,operation,config,...(operation==='extra'?{roundId,wildcard,count:extraCount}:{})};
  const body=JSON.stringify(payload);if(request.current?.body!==body)request.current={body,id:crypto.randomUUID()};
  busy.current=true;start(async()=>{try{
   const result=await saveCardSet({...payload,requestId:request.current!.id});
   if(!result.success){setMessage(result.message);return;}
   setMessage(operation==='save'?'Auswahl und Mengen gespeichert. Keine Karten erzeugt.':operation==='extra'?'Zusatzkarten angelegt. Zum Mitdrucken die gewünschte Menge oben erhöhen und den Drucksatz erneut vorbereiten.':'Drucksatz ist fertig. PDF unten herunterladen; erneute Downloads verwenden dieselben Karten.');
   request.current=null;if(result.setId)setPreview(result.setId);router.refresh();
  }catch{setMessage('Ergebnis unbekannt. Mit unveränderter Eingabe erneut versuchen; dieselbe Anfrage wird wiederholt.');}finally{busy.current=false;}});
 };
 return <section id="abendkartensatz" aria-labelledby="card-set-heading" className="space-y-5 rounded-xl border bg-white p-4 sm:p-6">
  <h2 id="card-set-heading">Kartensatz für den Bingo-Abend</h2>
  <p>1. Papier wählen · 2. Bögen je Runde festlegen · 3. Drucksatz vorbereiten und herunterladen.</p>
  {data.config.version===1&&<p role="note" className="rounded-lg bg-amber-50 p-3">Bisher wurden Karten einzeln geplant. Unten siehst du einen Vorschlag für volle Bögen. Erst „Auswahl und Mengen speichern“ oder „Kartensatz vorbereiten“ übernimmt diese Planung. Bestehende Karten und PDFs bleiben erhalten.</p>}
  {data.config.version===3&&data.config.wildcards%sheetCapacity(data.config.format)!==0&&<p role="note" className="rounded-lg bg-amber-50 p-3">Die bisherige Wildcard-Planung enthält {data.config.wildcards} einzelne Karten. Unten siehst du den Vorschlag für volle Bögen. Erst Speichern oder Vorbereiten übernimmt ihn; gespeicherte PDFs bleiben unverändert.</p>}
  <fieldset disabled={!ready||pending||data.archived} className="min-w-0 space-y-4">
   <label className="block max-w-sm">Papierformat<select className="block min-h-11 w-full rounded border p-2" value={config.format} onChange={e=>setConfig(changeCardSetFormat(config,e.target.value as CardSetFormat))}>{Object.entries(CARD_SET_FORMATS).map(([key,f])=><option key={key} value={key}>{f.label}</option>)}</select></label>
   <label className="block max-w-sm">Standard: Druckbögen pro Runde<Input id="card-set-default" type="number" min={1} max={Math.floor(999/capacity)} value={config.defaultSheets} onChange={e=>setConfig({...config,defaultSheets:Number(e.target.value)})}/>{quantityProblem(config.defaultSheets,config.format)&&<span role="alert" className="text-sm text-red-700">{quantityProblem(config.defaultSheets,config.format)}</span>}</label>
   <p className="text-sm">Ohne eigene Menge gilt der Standard. Bereits angelegte Karten bleiben auch bei kleineren Mengen erhalten.</p>
   {data.rounds.map((r,index)=>{const plan=config.rounds.find(c=>c.id===r.id)!,count=(plan.sheets??config.defaultSheets)*capacity;return <div key={r.id} data-card-set-round={r.id} className="space-y-2 rounded-lg border p-3">
    <label className="flex min-h-11 items-center gap-3"><input id={`card-set-selected-${r.id}`} type="checkbox" checked={plan.selected} onChange={e=>setConfig({...config,rounds:config.rounds.map(c=>c.id===r.id?{...c,selected:e.target.checked}:c)})}/><strong>Runde {index+1}: {r.label}</strong> · {r.special?'Themen-Bingo':'Zahlen-Bingo'}</label>
    <label className="block max-w-sm">Eigene Druckbögen (leer = Standard)<Input id={`card-set-count-${r.id}`} type="number" min={1} max={Math.floor(999/capacity)} placeholder={String(config.defaultSheets)} value={plan.sheets??''} onChange={e=>setConfig({...config,rounds:config.rounds.map(c=>c.id===r.id?{...c,sheets:e.target.value===''?null:Number(e.target.value)}:c)})}/>{plan.sheets!==null&&quantityProblem(plan.sheets,config.format)&&<span role="alert" className="text-sm text-red-700">{quantityProblem(plan.sheets,config.format)}</span>}</label>
    <BingoAnchor className="inline-flex min-h-11 items-center underline text-sm" href={`/bingo/${data.gameId}#round-${r.id}`}>Inhalte dieser Runde bearbeiten</BingoAnchor>
    <p className="text-sm">{sheetLabel(plan.sheets??config.defaultSheets)} · {count} Karten vorgesehen · {r.stock} angelegt{!plan.selected?' · nicht im Drucksatz; keine Erzeugung beim Vorbereiten':r.stock>=count?` · ${count} davon im Satz`:r.stock>0?` · ${count-r.stock} fehlen: ausdrücklich Zusatzkarten erzeugen`:' · werden beim ersten Vorbereiten angelegt'}</p>
    <Button type="button" variant="secondary" onClick={()=>act('extra',r.id)}>Zusatzkarten erzeugen · Runde {index+1}</Button>
   </div>;})}
   {!data.rounds.length&&<p role="note">Bitte zuerst eine Runde anlegen. Ohne letzte Runde sind keine Wildcards möglich.</p>}
   <div className="space-y-2 rounded-lg border p-3"><h3>{numeric?'Wildcards für alle Zahlenrunden':'Bisherige Wildcards für die letzte Runde'}</h3><p className="text-sm">{numeric?'Dieselben Karten gelten in jeder Zahlenrunde dieses Abends. Themen-Bingo ist ausgeschlossen.':last?`${last.label} · Bindung an die letzte Runde bleibt erhalten.`:'Keine letzte Runde vorhanden.'} Eigener Code mit Runde 00, Rückseite in STELP-Dunkelblau mit beiden Logos und Überschrift Wildcard. Im PDF stehen Wildcards am Ende.</p>
    <label className="block max-w-sm">{numeric?'Druckbögen für Wildcards':'Druckbögen für bisherige Wildcards'}<Input id="card-set-wildcards" type="number" min={0} step={1} max={Math.floor(999/capacity)} value={wildcardSheets(config)} onChange={e=>setConfig(config.version===3?{...config,wildcards:Number(e.target.value)*capacity}:{...config,wildcardSheets:Number(e.target.value)})}/></label>
    <p>{sheetLabel(wildcardSheets(config))} · {wildcards} Karten im neuen Drucksatz · {wildcardStock} bereits angelegt. {numeric?`Ein ${config.format}-Bogen enthält ${capacity} Karten. Geplant werden ausschließlich volle Bögen.`:'Bereits gedruckte Wildcards behalten ihre bisherige Gültigkeit.'}</p>
    {!wildcardTarget&&<p role="note">Bitte zuerst eine passende Runde anlegen.</p>}
    <details><summary className="min-h-11 cursor-pointer">Weitere Wildcards nachbestellen</summary><p className="text-sm">Nur für zusätzliche Karten über den vorhandenen Bestand hinaus. Diese Aktion erhöht den Bestand. Die gewünschte Gesamtmenge im Drucksatz legst du oben fest.</p>
    {numeric&&<label className="block max-w-sm">Zusätzliche Druckbögen für Wildcards<Input id="card-set-wildcard-extra" type="number" min={1} step={1} max={Math.floor(999/capacity)} value={wildcardExtra} onChange={e=>setWildcardExtra(Number(e.target.value))}/><span className="text-sm">{sheetLabel(wildcardExtra)} = {wildcardExtra*capacity} zusätzliche Karten</span></label>}
    <Button type="button" variant="secondary" disabled={!wildcardTarget||Boolean(quantityProblem(numeric?wildcardExtra:extra,config.format))} onClick={()=>act('extra',wildcardTarget?.id,true)}>Zusatzkarten erzeugen · Wildcards</Button></details>
    {config.version===2&&<Button type="button" variant="secondary" onClick={()=>{const {wildcardSheets:_,...rest}=config;void _;setConfig({...rest,version:3,wildcards:0});}}>Neue Zahlen-Wildcards planen</Button>}
   </div>
   <label className="block max-w-sm">Zusatzbögen pro Klick<Input id="card-set-extra" type="number" min={1} max={Math.floor(999/capacity)} value={extra} onChange={e=>setExtra(Number(e.target.value))}/>{quantityProblem(extra,config.format)&&<span role="alert" className="text-sm text-red-700">{quantityProblem(extra,config.format)}</span>}</label>
   {validation&&<p role="alert">{validation}</p>}
   <div className="rounded-lg bg-slate-50 p-3"><h3>Vor dem Vorbereiten prüfen</h3><ul>{summary.sections.map(s=><li key={s.id}>{data.rounds.find(r=>r.id===s.id)?.label}: {sheetLabel(s.count/capacity)} · {s.count} Karten</li>)}</ul><p>{sheetLabel(Math.ceil(wildcards/capacity))} · {wildcards} Wildcards · insgesamt {summary.cards} Karten · {summary.pages} Seiten ({summary.pages/2} Duplex-Bögen).</p><p>{CARD_SET_FORMATS[config.format].label} pro Bogen · Endformat 92,5 × 92,5 mm · gemeinsame Schnittkanten · 3 mm Außenanschnitt · 100 % · lange Kante.</p><p>Der gesamte Bogen einschließlich Stegen, Rändern und freien Plätzen ist beidseitig eingefärbt: hinten in der Rundenfarbe, vorne in der gespeicherten Karten-Hintergrundfarbe.</p></div>
   <div className="flex flex-wrap gap-3"><Button type="button" variant="secondary" disabled={Boolean(validation)} onClick={()=>act('save')}>Auswahl und Mengen speichern</Button><Button type="button" disabled={Boolean(validation)||!summary.cards} onClick={()=>act('prepare')}>Kartensatz vorbereiten</Button></div>
  </fieldset>
  {message&&<p role="status">{message}</p>}
  <details><summary className="min-h-11 cursor-pointer">Druckgeometrie ansehen: Endformat, Anschnitt und Schnittmarken</summary><p className="text-sm">Blau: Schnittkante/Endformat. Rosa: 3 mm Außenanschnitt um den Kartenblock. Innen teilen benachbarte Karten eine Schnittkante, ohne Zwischensteg. Schwarz gestrichelt: Ansatzmarken am äußeren Papierrand, rechtwinklig zur Papierkante. Die farbigen Hilfslinien erscheinen nur in dieser Vorschau.</p><svg viewBox={`0 0 ${g.width} ${g.height}`} role="img" aria-label={`${config.format} mit ${capacity} Karten, Anschnitt und außenliegenden Schnittmarken`} className="mx-auto max-h-[600px] w-full max-w-md border bg-slate-100">{Array.from({length:capacity},(_,i)=>{const {trim:[x,y,w,h],bleed:[bx,by,bw,bh]}=cardSetSlot(i,false,config.format);return <g key={i}><rect x={bx} y={g.height-by-bh} width={bw} height={bh} fill="#f8c8dc"/><rect x={x} y={g.height-y-h} width={w} height={h} fill="white" stroke="#2563eb" strokeWidth=".4"/></g>;})}{cardSetCutMarks(config.format).map((m,i)=><line key={`mark-${i}`} x1={m.start[0]} y1={g.height-m.start[1]} x2={m.end[0]} y2={g.height-m.end[1]} stroke="black" strokeWidth=".25" strokeDasharray="1 .75"/>)}</svg></details>
  {data.sets.length>0&&<div className="space-y-3"><h3>Gespeicherte Kartensätze</h3>{data.sets.map(s=><article key={s.id} className="space-y-2 rounded border p-3"><p>{new Date(s.at).toLocaleString('de-DE',{timeZone:'Europe/Berlin'})} · {s.cards} Karten · {s.pages} Seiten · {s.format}</p><ul aria-label="Enthaltene Runden und Wildcards" className="flex flex-wrap gap-x-4 gap-y-1 text-sm">{s.contents.map((part,index)=><li key={index}>{part.label} · {part.cards} Karten</li>)}</ul><div className="flex flex-wrap gap-3"><BingoAnchor className="inline-flex min-h-11 items-center underline" download={s.fileName} href={`/bingo/${data.gameId}/karten/kartensatz-pdf?set=${s.id}`}>{s.format}-PDF herunterladen</BingoAnchor>{s.themedNumericDuplex&&<BingoAnchor className="inline-flex min-h-11 items-center underline" href={`/bingo/${data.gameId}/karten/kartensatz-pdf?set=${s.id}&layout=themed-numeric-duplex`}>A4-Duplex herunterladen</BingoAnchor>}<Button type="button" variant="secondary" onClick={()=>setPreview(s.id)}>PDF-Vorschau</Button></div></article>)}</div>}
  {preview&&<div><h3>Gespeicherter Drucksatz · Vorschau</h3><p className="text-sm">Downloads und Vorschau erzeugen keine Karten. Für Druckerregistrierung einen Duplex-Testbogen bei 100 % drucken.</p><iframe title="Kartensatz PDF-Vorschau" src={`/bingo/${data.gameId}/karten/kartensatz-pdf?set=${preview}`} className="h-[650px] w-full rounded border"/></div>}
 </section>;
}
