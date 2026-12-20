"use client";
import {PencilSquareIcon,TrashIcon,XMarkIcon,EyeIcon} from '@heroicons/react/24/outline';
import {IconButton} from '@/components/ui';
import {SortableRound} from './SortableRounds';
import ContentFlow from './ContentFlow';
import CeremonySummary from '../CeremonySummary';
import {EventPreparationBlock} from '@/app/events/EventPreparationBlock';
import type {CeremonyState} from '@/app/rendering/ceremony/ceremony';
import {publishContent} from '../content/actions';
import PrintFormatFields from './PrintFormatFields';
import type {PrintLayout} from './printFormats';
import PdfDownloads from "./PdfDownloads";
import TermSetPanel from './TermSetPanel';
import Link from "@/app/bingo/BingoLink";
import {useBingoRouter as useRouter} from "@/app/bingo/BingoLink";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { Button, FormField, Input, Select } from "@/components/ui";
import { useContentNavigationGuard } from "@/app/components/content/useContentNavigationGuard";
import { savePreparation } from "./actions";
import {roundColor} from "../roundColors";
import type { BingoCommand, PreparationView, RoundView } from "./policy";
const subscribe = () => () => {};

export default function PreparationPanel({ data,ceremony }: { data: PreparationView;ceremony?:CeremonyState }) {
  const framing=ceremony;
  const router = useRouter(), [pending, start] = useTransition(), busy = useRef(false);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [expanded,setExpanded]=useState<Set<string>>(new Set());
  const [message, setMessage] = useState("");
  const [templateId,setTemplateId]=useState('');
  const [dirtyRounds, setDirtyRounds] = useState<Set<string>>(new Set());
  const [busyRounds, setBusyRounds] = useState<Set<string>>(new Set());
  const trackBusy = useCallback((id: string, busy: boolean) => setBusyRounds(current => {
    if (current.has(id) === busy) return current;
    const next = new Set(current); if (busy) next.add(id); else next.delete(id); return next;
  }), []);
  const trackDirty = useCallback((id: string, dirty: boolean) => setDirtyRounds(current => {
    if (current.has(id) === dirty) return current;
    const next = new Set(current); if (dirty) next.add(id); else next.delete(id); return next;
  }), []);
  const flowDisabled = !ready || pending || data.archived || dirtyRounds.size>0 || busyRounds.size>0 || data.rounds.some(r=>r.locked) || data.roundCount!==data.rounds.length;
  const base = { gameId: data.gameId, expectedSeriesId: data.seriesId, revision: data.revision };
  function run(extra: {operation:"placeContent";templateId:string;position:number|null}|Omit<Extract<BingoCommand, { operation: "createRound" }>, keyof typeof base>|{operation:"reorderRounds";roundIds:string[]}|{operation:"removeRound";roundId:string}|{operation:"moveRound";roundId:string;direction:-1|1}) {
    if (busy.current) return;
    busy.current = true;
    start(async () => { try { const result = await savePreparation({ ...base, ...extra }); if (result.success) router.refresh(); else setMessage(result.message); } catch { setMessage("Speichern fehlgeschlagen. Bitte erneut versuchen."); } finally { busy.current = false; } });
  }
  return <div className="space-y-5">
    {framing&&<CeremonySummary gameId={data.gameId} state={framing}/>}
    <p className="text-sm text-slate-600">Vorbereitung · Durchläufe werden in der Moderation bewusst gestartet. Die geplante Ziehungszahl beendet keine Runde automatisch.</p>
    {data.archived && <p role="status">Archivierte Eventreihe: nur Lesen und PDF-Export möglich.</p>}
    {message && <p role="alert">{message}</p>}
    <Button disabled={data.roundCount>=10 || !ready || pending || data.archived || dirtyRounds.size > 0 || busyRounds.size > 0} onClick={() => run({ operation: "createRound", ...(templateId?{templateId}:{}) })}>Runde hinzufügen</Button>
    <label className="block">Neue Runde aus Content<Select value={templateId} onChange={e=>setTemplateId(e.target.value)} disabled={pending||data.archived}><option value="">Standard · Zahlen-Bingo 75</option>{data.templates?.map(t=><option key={t.id} value={t.id}>{t.name} · {t.target} Ziehungen{t.special?' · Spezialkarten erforderlich':''}</option>)}</Select></label>
    {data.templates?.find(t=>t.id===templateId)?.special&&<p role="note">Diese Vorlage benötigt passende Spezialkarten. Die Runde referenziert den zentralen Content. Vorhandene Karten werden nicht ersetzt.</p>}
    <Link className="inline-flex min-h-11 items-center underline" href={`/bingo/${data.gameId}/karten#abendkartensatz`}>Kartensatz für den Bingo-Abend</Link>
    {!data.rounds.length && <p>Noch keine Runden vorhanden.</p>}
    <ContentFlow data={data} onPlace={(templateId,position)=>run({operation:"placeContent",templateId,position})} outro={framing&&<CeremonySummary gameId={data.gameId} state={framing} placement="outro"/>} disabled={flowDisabled} onChange={roundIds=>run({operation:"reorderRounds",roundIds})}>{data.rounds.map((r,index)=><SortableRound key={r.id} id={r.id} disabled={flowDisabled}>{handle=><div id={`round-${r.id}`} data-round-id={r.id}><EventPreparationBlock title={`Block ${index+1} · ${r.label}`} marker={String(index+1)} dragHandle={handle} description={`${r.terms?'Themen-Bingo 75':'Zahlen-Bingo 75'} · ${r.target} geplante Ziehungen · ${r.cardCount} Karten · Ausgabe: ${r.issued===null?'nicht erfasst':r.issued} · ${r.locked?'Gestartet · unveränderlich':r.cardCount?'Bereit':'Karten fehlen'}`} actions={<><button type="button" aria-label={`${r.label} nach oben`} title="Nach oben" className="min-h-11 min-w-11 rounded-lg border border-slate-300 bg-white text-slate-600 disabled:opacity-40" disabled={pending||data.archived||dirtyRounds.size>0||busyRounds.size>0||data.rounds.some(r=>r.locked)||data.roundCount!==data.rounds.length||index===0} onClick={()=>run({operation:'moveRound',roundId:r.id,direction:-1})}>↑</button><button type="button" aria-label={`${r.label} nach unten`} title="Nach unten" className="min-h-11 min-w-11 rounded-lg border border-slate-300 bg-white text-slate-600 disabled:opacity-40" disabled={pending||data.archived||dirtyRounds.size>0||busyRounds.size>0||data.rounds.some(r=>r.locked)||data.roundCount!==data.rounds.length||index===data.rounds.length-1} onClick={()=>run({operation:'moveRound',roundId:r.id,direction:1})}>↓</button><IconButton icon={expanded.has(r.id)?XMarkIcon:r.locked?EyeIcon:PencilSquareIcon} label={`${expanded.has(r.id)?"Schließen":r.locked?"Ansehen":"Bearbeiten"}: ${r.label}`} title={`${r.label} bearbeiten`} onClick={()=>{if(expanded.has(r.id)&&dirtyRounds.has(r.id)&&!window.confirm("Ungespeicherte Änderungen verwerfen?"))return;setExpanded(current=>{const next=new Set(current);if(next.has(r.id))next.delete(r.id);else next.add(r.id);return next;});}}/><Button variant="secondary" disabled={pending||data.archived||r.locked||r.cardCount>0||r.history.length>0||dirtyRounds.size>0||busyRounds.size>0} hidden={!r.contentTemplateId} onClick={()=>run({operation:"placeContent",templateId:r.contentTemplateId!,position:null})}>Nicht im Ablauf</Button><IconButton icon={TrashIcon} label={`${r.label} löschen`} title={r.locked||r.cardCount||r.series.length||r.issued!==null||r.history.length?"Löschen gesperrt: Karten, Ausgabe oder Historie vorhanden":`${r.label} löschen`} disabled={pending||data.archived||dirtyRounds.size>0||busyRounds.size>0||r.locked||r.cardCount>0||r.series.length>0||r.issued!==null||r.history.length>0} onClick={()=>{if(window.confirm(`${r.label} wirklich löschen? Karten und Laufhistorie werden nicht verändert.`))run({operation:'removeRound',roundId:r.id});}}/></>}>{expanded.has(r.id)&&<RoundEditor key={r.id} round={r} data={data} onDirty={trackDirty} onBusy={trackBusy} externallyBlocked={pending||[...dirtyRounds,...busyRounds].some(id=>id!==r.id)}/>}</EventPreparationBlock></div>}</SortableRound>)}</ContentFlow>
    <nav aria-label="Rundenseiten" className="flex flex-wrap gap-4">{data.page > 1 && <Link href={`?page=${data.page - 1}&seriesPage=${data.seriesPage}`}>Vorherige Runden</Link>}{data.page * 25 < data.roundCount && <Link href={`?page=${data.page + 1}&seriesPage=${data.seriesPage}`}>Weitere Runden</Link>}</nav>
  </div>;
}
export function RoundEditor({ round, data, onDirty, onBusy, externallyBlocked }: { round: RoundView; data: PreparationView; onDirty: (id: string, dirty: boolean) => void; onBusy: (id: string, busy: boolean) => void; externallyBlocked: boolean }) {
  const router = useRouter(), [pending, start] = useTransition(), busy = useRef(false);
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const initial = { label: round.label, target: String(round.target), strategy: round.strategy, issued: round.issued === null ? "" : String(round.issued), color:round.color??"" };
  const [editRevision,setEditRevision]=useState<number|null>(null);
  function changeFields(value:typeof initial){setEditRevision(current=>current??data.revision);setFields(value);}
  const [fields, setFields] = useState(initial), [message, setMessage] = useState<{ text: string; error: boolean; field?: string } | null>(null);
  const [termsDirty,setTermsDirty]=useState(false);
  const [roundTemplate,setRoundTemplate]=useState('');
  const [count, setCount] = useState("100"), [selected, setSelected] = useState("");
  const [from,setFrom]=useState(''),[to,setTo]=useState('');
  const [printLayout,setPrintLayout]=useState<PrintLayout>(data.printLayout??{format:'A4_FOUR'});
  const [layoutChanged,setLayoutChanged]=useState(false);
  const request = useRef<{ count: string; id: string } | null>(null);
  const dirty = JSON.stringify(fields) !== JSON.stringify(initial), markSaved = useContentNavigationGuard(dirty);
  useEffect(() => { onDirty(round.id, dirty||termsDirty); return () => onDirty(round.id, false); }, [round.id, dirty,termsDirty, onDirty]);
  const base = { gameId: data.gameId, expectedSeriesId: data.seriesId, revision: editRevision??data.revision, roundId: round.id };
  type Extra = Record<string, unknown> & { operation: string };
  function run(extra: Extra, saving = false) {
    if (busy.current) return;
    busy.current = true; onBusy(round.id, true); setMessage(null);
    start(async () => {
      try {
        const result = await savePreparation({ ...base, ...extra });
        if (!result.success) { setMessage({ text: result.message, error: true, field: result.field }); return; }
        if (saving) {markSaved();setEditRevision(null);}
        if(extra.operation==='applyTemplate')setFields(old=>({...old,label:result.roundLabel??old.label,target:String(result.roundTarget??old.target)}));
        router.refresh(); setMessage({ text: "Gespeichert.", error: false });
      } catch { setMessage({ text: "Speichern fehlgeschlagen. Deine Eingaben bleiben erhalten. Bitte erneut versuchen.", error: true }); }
      finally { busy.current = false; onBusy(round.id, false); }
    });
  }
  const blocked = !ready || pending || data.archived || Boolean(round.locked) || externallyBlocked;
  return <section aria-labelledby={`round-${round.id}`} className="min-w-0 space-y-4 rounded-xl border border-slate-200 bg-white p-4">
    <h2 id={`round-${round.id}`} className="text-lg">{round.label}</h2>
    <form className="space-y-3" onSubmit={e => { e.preventDefault(); run({ operation: "saveRound", label: fields.label, target: Number(fields.target), strategy: fields.strategy, color:fields.color||null, issued: fields.issued === "" ? null : Number(fields.issued) }, true); }}>
      <fieldset disabled={blocked} className="grid min-w-0 gap-3 sm:grid-cols-2">
        <FormField label="Bezeichnung" htmlFor={`label-${round.id}`}><Input id={`label-${round.id}`} required maxLength={80} value={fields.label} onChange={e => changeFields({ ...fields, label: e.target.value })} /></FormField>
        <FormField label="Geplante Ziehungen" htmlFor={`target-${round.id}`}><Input id={`target-${round.id}`} type="number" min={1} max={75} required list={`presets-${round.id}`} value={fields.target} onChange={e => changeFields({ ...fields, target: e.target.value })} /><datalist id={`presets-${round.id}`}><option value="20" /><option value="30" /><option value="40" /></datalist></FormField>
        <FormField label="Rundenfarbe" htmlFor={`color-${round.id}`} hint={`Leer = Standard ${roundColor(Math.min(10,Math.max(1,data.rounds.findIndex(r=>r.id===round.id)+1))).name}; gilt für Präsentation und neue Kartenrückseiten. Gespeicherte PDFs bleiben unverändert.`}><div className="flex gap-2"><input type="color" aria-label="Rundenfarbe auswählen" className="min-h-11 w-12 rounded border" value={fields.color||roundColor(Math.min(10,Math.max(1,data.rounds.findIndex(r=>r.id===round.id)+1))).background} onChange={e=>changeFields({...fields,color:e.target.value})}/><Input id={`color-${round.id}`} placeholder="Standardfarbe" pattern="#[0-9a-fA-F]{6}" maxLength={7} value={fields.color} onChange={e=>changeFields({...fields,color:e.target.value})}/></div></FormField>
        <FormField label="Kartenstrategie" htmlFor={`strategy-${round.id}`}><Select id={`strategy-${round.id}`} value={fields.strategy} onChange={e => changeFields({ ...fields, strategy: e.target.value as "NEW" | "EXISTING" })}><option value="NEW">Neue Karten je Runde</option><option value="EXISTING">Vorhandene Karten verwenden</option></Select></FormField>
        <FormField label="Ausgegebene Karten gesamt" htmlFor={`issued-${round.id}`} hint={`Leer = nicht erfasst; 0 = ausdrücklich keine. Höchstens ${round.cardCount}.`}><Input id={`issued-${round.id}`} type="number" min={0} max={round.cardCount} value={fields.issued} onChange={e => changeFields({ ...fields, issued: e.target.value })} /></FormField>
      </fieldset>
      <p className="text-xs text-slate-600">Die Gesamtmenge ist kein Nachweis, welche einzelne Karte spielberechtigt ist. PDF-Downloads verändern diese Angabe nicht.</p>
      {message && <p role={message.error ? "alert" : "status"} className={message.error ? "text-red-700" : "text-emerald-800"}>{message.text}</p>}
      <div className="flex flex-wrap gap-3"><Button type="submit" disabled={blocked}>{pending ? "Wird gespeichert …" : "Runde speichern"}</Button><Link className="inline-flex min-h-11 items-center underline" href={`/bingo/${data.gameId}`}>Abbrechen</Link></div>
    </form>
    <fieldset disabled={blocked||dirty||termsDirty||round.cardCount>0||round.issued!==null||round.history.length>0} className="space-y-2 rounded border p-3"><legend>Content dieser unbenutzten Runde</legend><label>Standard oder Rundenvorlage<Select value={roundTemplate} onChange={e=>setRoundTemplate(e.target.value)}><option value="">Standard · Zahlen-Bingo 75</option>{data.templates?.map(t=><option key={t.id} value={t.id}>{t.name}{t.special?' · Spezialkarten erforderlich':''}</option>)}</Select></label><Button onClick={()=>{if(window.confirm('Ausgewählten zentralen Content dieser unbenutzten Runde zuordnen? Bei einer Vorlage werden Name, Ziehungsziel und Zuordnung übernommen.'))run({operation:'applyTemplate',templateId:roundTemplate||null},true);}}>Content in Runde übernehmen</Button></fieldset>
    <Button disabled={data.archived||pending||dirty||termsDirty} onClick={()=>{start(async()=>{const result=await publishContent(data.gameId,round.id,data.revision);setMessage({text:result.success?'Zentrale Definition in Bingo-Content gespeichert und referenziert.':result.message,error:!result.success});});}}>Als Rundenvorlage in Content übernehmen</Button>
    {round.contentTemplateId&&<p>Zentraler Content: <Link className="underline" href={`/bingo/content/${round.contentTemplateId}`}>{round.contentName??'Zuordnung und Inhalte bearbeiten'}</Link>. Diese Runde hat keine unabhängig bearbeitbare Kopie.</p>}
    {round.terms&&<p role="note">Diese Runde benötigt eigene Spezialkarten passend zu ihrer gespeicherten Matching-Tabelle.</p>}
    {(round.locked||round.series.length>0||round.issued!==null||round.history.length>0)&&<p className="text-sm">Entfernen gesperrt: Runde hat Karten, Ausgabeangaben oder Laufhistorie. Gespeicherte Daten werden nicht gelöscht.</p>}
    <Link className="inline-flex min-h-11 items-center rounded border px-3" href={`/bingo/${data.gameId}/matching?round=${round.id}`}>Matching-Tabelle · Zahlen, Texte und Quizmedien</Link>
    {!round.contentTemplateId&&round.terms?.version!==2&&<TermSetPanel gameId={data.gameId} roundId={round.id} revision={data.revision} current={round.terms??null} sets={(data.termSets??[]).filter(s=>s.config.version===1)} onDirty={setTermsDirty} disabled={blocked||dirty||round.cardCount>0}/>}
    {(dirty||termsDirty) && <p className="text-sm">Bitte Änderungen an Runde oder Karteninhalt zuerst speichern. Weitere Kartenaktionen sind bis dahin gesperrt.</p>}
    <fieldset disabled={blocked || dirty||termsDirty} className="min-w-0 space-y-3 border-t pt-3">
      <legend className="text-sm">{round.cardCount} zugeordnete Karten</legend>
      <ul className="space-y-2">{round.series.map(s => <li key={s.id} className="flex flex-wrap items-center gap-3"><Link className="break-all underline" href={`/bingo/${s.gameId??data.gameId}/karten?series=${s.id}`}>{s.code} · {s.count} Karten{s.from!==undefined?` · aktiv ${String(s.from).padStart(3,'0')}–${String(s.to).padStart(3,'0')} von ${s.stockCount}`:''}</Link><Button onClick={() => run({ operation: "detach", seriesId: s.id })}>Zuordnung entfernen</Button></li>)}</ul>
      {round.strategy === "NEW" ? <form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); if (!request.current || request.current.count !== count+JSON.stringify(printLayout)) request.current = { count:count+JSON.stringify(printLayout), id: crypto.randomUUID() }; run({ operation: "generate", count: Number(count), requestId: request.current.id,...(layoutChanged?{printLayout}:{}) }); }}><div className="w-full"><PrintFormatFields value={layoutChanged?printLayout:data.printLayout??printLayout} onChange={next=>{setPrintLayout(next);setLayoutChanged(true);}}/></div><FormField label="Anzahl neuer Karten" htmlFor={`count-${round.id}`}><Input id={`count-${round.id}`} type="number" min={1} max={1000} required value={count} onChange={e => setCount(e.target.value)} /></FormField><Button type="submit">{pending ? "Wird erzeugt …" : "Kartenserie erzeugen"}</Button><p className="w-full text-xs">Bis zu 1.000 unterschiedliche Karten. Mehr als 500 werden automatisch in Teilserien erzeugt; alle bleiben eindeutig. Druckexemplare entstehen erst beim Drucken. PDF-Dateien enthalten höchstens 200 Karten.</p></form> : <form className="flex flex-wrap items-end gap-3" onSubmit={e => { e.preventDefault(); run({ operation: "attach", seriesId: selected,...(from||to?{from:Number(from),to:Number(to)}:{}) }); }}><FormField label="Vorhandenen Kartensatz verwenden" htmlFor={`series-${round.id}`}><Select required id={`series-${round.id}`} value={selected} onChange={e => setSelected(e.target.value)}><option value="">Serie auswählen …</option>{[...data.available,...(data.reusable??[])].filter(s => !round.series.some(l => l.id === s.id)).map(s => <option key={s.id} value={s.id}>{s.originTitle? s.originTitle+" · ":""}{s.code} · {s.count} Karten · {s.designName}{s.olderDesign ? " · älteres Design" : ""}</option>)}</Select></FormField><FormField label="Aktive Kartenkennung von (optional)" htmlFor={`from-${round.id}`}><Input id={`from-${round.id}`} type="number" min={1} max={1000} value={from} required={Boolean(to)} onChange={e=>setFrom(e.target.value)}/></FormField><FormField label="bis einschließlich (optional)" htmlFor={`to-${round.id}`}><Input id={`to-${round.id}`} type="number" min={from||1} max={1000} value={to} required={Boolean(from)} onChange={e=>setTo(e.target.value)}/></FormField><p className="w-full text-xs">Leer = vollständiger Bestand. Die Auswahl betrifft gedruckte Kartenkennungen, keine Bingo-Zahlen.</p><Button type="submit">Kartensatz zuordnen</Button></form>}
    </fieldset>
    {round.series.length>0&&<PdfDownloads gameId={data.gameId} series={round.series.map(s=>({...s,count:s.stockCount??s.count}))}/>}
    <details><summary className="min-h-11 cursor-pointer py-3">Ausgabehistorie (letzte 20 Änderungen)</summary>{round.history.length ? <ul className="space-y-2 text-sm">{round.history.map((h, i) => <li key={i}>{new Date(h.at).toLocaleString("de-DE")} · {h.actor}: {h.before ?? "nicht erfasst"} → {h.after ?? "nicht erfasst"}</li>)}</ul> : <p>Noch keine Ausgabeänderungen.</p>}</details>
  </section>;
}
