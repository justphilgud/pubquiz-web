'use client';
import MoveMatchingToolbar from '../content/MoveMatchingToolbar';
import {moveMatchingEntry} from '../content/moveEntry';
import {SpeechPreview} from '../live/BingoSpeech';
import {journalDateTime} from '../live/journalTime';
import Link from '@/app/bingo/BingoLink';
import {useRef,useState,useTransition,type SetStateAction} from 'react';
import {useBingoRouter as useRouter} from '@/app/bingo/BingoLink';
import {MagnifyingGlassIcon,CheckIcon,ArrowDownTrayIcon} from '@heroicons/react/24/outline';
import {Button,Input,Select,IconButton} from '@/components/ui';
import {useContentNavigationGuard} from '@/app/components/content/useContentNavigationGuard';
import {pixelSource,matchingVariantLabel,initialMatchingEntries,matchingErrors,printedMatchingText,type MatchingEntry,type SourceAnswer} from '../preparation/matching';
import type {readMatchingEditor} from './repository.server';
import {getMatchingSource,saveMatching} from './actions';
import SourcePicker,{MatchingPreview} from './SourcePicker';
import styles from './MatchingEditor.module.css';
import {matchingCompleteness,filterMatchingEntries,type CompletenessFilter} from './completeness';
import {type SpecialBingo,specialEntryError,specialPrompt} from '../preparation/specialBingo';
type Data=Awaited<ReturnType<typeof readMatchingEditor>>&{templateId?:string};
export default function MatchingEditor({data}:{data:Data}){
 const [completenessFilter,setCompletenessFilter]=useState<CompletenessFilter>('ALL');
 return <MatchingEditorForm key={`${data.templateId??data.roundId}:${data.revision}`} data={data} completenessFilter={completenessFilter} setCompletenessFilter={setCompletenessFilter}/>;
}
function MatchingEditorForm({data,completenessFilter,setCompletenessFilter}:{data:Data;completenessFilter:CompletenessFilter;setCompletenessFilter:(filter:CompletenessFilter)=>void}){
 const router=useRouter(),initial={special:data.current?.version===2?data.current.special:undefined as SpecialBingo|undefined,name:data.current?.name??'Zuordnung 1',publication:data.current?.publication??'DIRECT',entries:initialMatchingEntries(data.current).map(e=>data.printed?{...e,sameText:false,text:printedMatchingText(e)}:e)};
 const [draft,setDraftState]=useState(initial),[baseline,setBaseline]=useState(JSON.stringify(initial)),[from,setFrom]=useState('1'),[to,setTo]=useState('75'),[selected,setSelected]=useState<Set<number>>(new Set()),[sourceNumber,setSourceNumber]=useState<number|null>(null),[answers,setAnswers]=useState<Record<number,SourceAnswer[]>>({}),[message,setMessage]=useState(''),[pending,start]=useTransition();
 const loadingAnswers=useRef(new Set<number>());
 const answerGeneration=useRef(0);
 const [moveFrom,setMoveFrom]=useState(1),[moveTo,setMoveTo]=useState(2),[dragFrom,setDragFrom]=useState<number|null>(null),[dropTarget,setDropTarget]=useState<number|null>(null),[undoMoves,setUndoMoves]=useState<{from:number;to:number}[]>([]);
 const dirty=JSON.stringify(draft)!==baseline,markSaved=useContentNavigationGuard(dirty),errors=matchingErrors(draft.entries),blocked=data.locked||pending,printed=data.printed===true;
 function setDraft(next:SetStateAction<typeof initial>){setMessage('');setDraftState(next);}
 function update(n:number,change:Partial<MatchingEntry>){setDraft(d=>({...d,entries:d.entries.map(e=>e.number===n?(()=>{const next={...e,...change};if(change.presentation&&!Object.hasOwn(change,'pixelSources')){delete next.pixelSources;delete next.initialPixelStage;}if(change.presentation&&(change.presentation.kind!=='MEDIA'||change.presentation.source))delete next.plannedQuestion;return next;})():e)}));}
 function preparePixelStages(){
  start(async()=>{
   try{
    const replacements=new Map<number,MatchingEntry>(),sources=new Map<number,Awaited<ReturnType<typeof getMatchingSource>>>();
    for(const entry of draft.entries){
     const source=entry.presentation.kind==='MEDIA'?entry.presentation.source:null;
     if(!source?.variant.startsWith('pixel_stage_'))continue;
     let result=sources.get(source.questionId);
     if(!result){result=await getMatchingSource(data.gameId,source.questionId);sources.set(source.questionId,result);}
     if(!result.success||!('id' in result.item))throw Error(`Kugel ${entry.number}: Quizquelle nicht mehr verfügbar oder berechtigt.`);
     const current=result.item;
     if(!current.pixelMedia.some(m=>m.id===source.mediaId&&m.kind===source.kind&&m.variant===source.variant))throw Error(`Kugel ${entry.number}: Hauptmedium geändert. Bitte über die Lupe neu auswählen.`);
     let primary=source;
     if(current.revision!==source.revision){
      const retained=source.assetId?await getMatchingSource(data.gameId,source.questionId,source.assetId):null;
      const ordered=(answers:SourceAnswer[])=>JSON.stringify([...answers].sort((a,b)=>a.key.localeCompare(b.key)));
      if(!retained?.success||ordered(retained.item.answers)!==ordered(current.answers))throw Error(`Kugel ${entry.number}: Quellfassung geändert. Bitte über die Lupe neu auswählen.`);
      primary={questionId:source.questionId,mediaId:source.mediaId,kind:source.kind,variant:source.variant,revision:current.revision};
     }
     const pixelSources=current.pixelMedia.map(m=>entry.pixelSources?.find(s=>s.assetId&&s.revision===primary.revision&&s.mediaId===m.id&&s.kind===m.kind&&s.variant===m.variant)??{questionId:source.questionId,revision:primary.revision,mediaId:m.id,kind:m.kind,variant:m.variant});
     if(!pixelSources.some(s=>s.variant==='pixel_stage_2_image'))throw Error(`Kugel ${entry.number}: Pixelstufe 2 fehlt im Fragenbestand.`);
     replacements.set(entry.number,{...entry,presentation:{kind:'MEDIA',source:primary},pixelSources,initialPixelStage:entry.initialPixelStage??2});
    }
    if(!replacements.size){setMessage('Keine nummerierten Pixelaufgaben vorhanden.');return;}
    setDraft(d=>({...d,entries:d.entries.map(e=>replacements.get(e.number)??e)}));
    setMessage('Verfügbare Pixelstufen übernommen – noch nicht gespeichert. Kartenbegriffe bleiben unverändert.');
   }catch(error){setMessage(error instanceof Error?error.message:'Pixelstufen konnten nicht geladen werden.');}
  });
 }
 function clearAnswerCache(){answerGeneration.current++;loadingAnswers.current.clear();setAnswers({});}
 function move(from:number,to:number,undo=false){if(blocked||printed||!data.templateId)return;try{const result=moveMatchingEntry(draft.entries,from,to);if(result.effect==='unchanged')return;clearAnswerCache();setDraft({...draft,entries:result.entries});setUndoMoves(old=>undo?old.slice(0,-1):[...old,{from,to}]);setMessage(`${from} ${result.effect==='swap'?'und':'auf'} ${to} ${result.effect==='swap'?'getauscht':'verschoben'} · noch nicht gespeichert.`);}catch(error){setMessage(error instanceof Error?error.message:'Umordnung nicht übernommen.');}}
 async function loadAnswers(entry:MatchingEntry){
  if(entry.presentation.kind!=='MEDIA'||!entry.presentation.source||answers[entry.number]||loadingAnswers.current.has(entry.number))return;
  loadingAnswers.current.add(entry.number);const generation=answerGeneration.current;
  try{const q=await getMatchingSource(data.gameId,entry.presentation.source.questionId,entry.presentation.source.assetId);if(generation!==answerGeneration.current)return;if(q.success)setAnswers(a=>({...a,[entry.number]:q.item.answers}));else setMessage('Kartenantworten konnten nicht geladen werden. Deine Eingaben bleiben erhalten.');}
  catch{if(generation!==answerGeneration.current)return;setMessage('Kartenantworten konnten nicht geladen werden. Bitte das Feld erneut öffnen.');}
  finally{if(generation===answerGeneration.current)loadingAnswers.current.delete(entry.number);}
 }
 const completeness=matchingCompleteness(draft.entries,Boolean(draft.special));
 const filtered=filterMatchingEntries(draft.entries,(JSON.parse(baseline) as typeof initial).entries,completeness.complete,completenessFilter);
 const validRange=/^\d+$/.test(from)&&/^\d+$/.test(to)&&Number(from)>=1&&Number(to)<=90&&Number(from)<=Number(to),visible=validRange?filtered.filter(e=>e.number>=Number(from)&&e.number<=Number(to)):[];
 const readiness=new Map<number,string>();
 if(draft.special)for(const entry of draft.entries.filter(e=>e.number<=75)){const error=specialEntryError(entry);if(error)readiness.set(entry.number,error);}
 const changedCount=draft.entries.filter(e=>e.number<=75&&!e.keepNumber).length;
 return <div className={styles.editor}>
  <form onSubmit={e=>{e.preventDefault();start(async()=>{try{const result=await saveMatching({gameId:data.gameId,roundId:data.roundId,revision:data.revision,config:{version:2,...draft,...(!draft.special?{special:undefined}:{})},...(data.templateId?{templateId:data.templateId}:{})});if(!result.success){setMessage(result.message);return;}markSaved();setUndoMoves([]);setBaseline(JSON.stringify(draft));setMessage('Neue Zuordnungsfassung gespeichert.');router.refresh();}catch{setMessage('Nicht gespeichert. Verbindung prüfen; deine Eingaben bleiben erhalten.');}});}}>
   {printed&&!data.locked&&<p className={styles.notice}>Karten sind bereits gedruckt: Nummern, Kartenbegriffe und Prüfcodes bleiben fest. Medien können bis zum Rundenstart ergänzt werden.</p>}
   {data.locked&&<p className={styles.notice}>Diese Runde ist schreibgeschützt: Bereits verwendete Karten und Durchläufe bleiben unverändert. Zum Ändern eine neue Runde anlegen.</p>}
   <section className={styles.settings} aria-labelledby="matching-settings-title">
    <div className={styles.sectionTitle}><h2 id="matching-settings-title">Deine Zuordnung</h2><span>{data.label} · 75er-Bingo</span></div>
    <fieldset disabled={blocked} className={styles.settingsGrid}>
     <label>Zuordnungssatz<Input required maxLength={80} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
     <label>Gespeicherte Fassung übernehmen<Select disabled={printed} defaultValue="" onChange={e=>{const set=data.sets.find(s=>s.id===e.target.value);if(set)setDraft({name:set.config.name,publication:set.config.publication,entries:initialMatchingEntries(set.config),special:set.config.version===2?set.config.special:undefined});}}><option value="">Fassung auswählen …</option>{data.sets.map(s=><option key={s.id} value={s.id}>{s.config.name} · {journalDateTime(s.createdAt)}</option>)}</Select></label>
     <label>Veröffentlichung<Select value={draft.publication} onChange={e=>setDraft({...draft,publication:e.target.value as typeof draft.publication})}><option value="DIRECT">Direkt veröffentlichen</option><option value="APPROVAL">Nach Moderationsfreigabe</option><option value="HIDDEN">Antwort erst bei Auflösung</option></Select></label>
     <label><input type="checkbox" checked={Boolean(draft.special)} onChange={e=>setDraft({...draft,special:e.target.checked?{motto:draft.name,delaySeconds:3,imageSeconds:20}:undefined})}/>Sonderbingo · Rätsel automatisch zeigen</label>
     {draft.special&&<><label>Motto<Input required maxLength={80} value={draft.special.motto} onChange={e=>setDraft({...draft,special:{...draft.special!,motto:e.target.value}})}/></label><label>Startverzögerung in Sekunden<Input type="number" min={0} max={30} required value={draft.special.delaySeconds} onChange={e=>setDraft({...draft,special:{...draft.special!,delaySeconds:Number(e.target.value)}})}/></label><label className={styles.compactDuration}>Bilddauer in Sekunden<Input type="number" min={1} max={300} required value={draft.special.imageSeconds} onChange={e=>setDraft({...draft,special:{...draft.special!,imageSeconds:Number(e.target.value)}})}/></label><p className={styles.fullWidthHint}>Pixelbilder bleiben bis zum nächsten Rätsel oder einem bewussten Wechsel sichtbar. Die Bilddauer gilt nur für andere Bilder. Alle Kugeln 1–75 benötigen Audio, Bild oder einen verknüpften Vorlesetext und einen passenden Kartenbegriff. Künstler/Band oder ausdrücklich gewählter Songtitel für Musik vorwärts/rückwärts, Songtitel für 8-Bit und übersetzte Texte, Person/Figur für Pixelbilder, Filmtitel für Filmbeschreibungen. Publikum und reguläre Moderation zeigen keine Lösungen. Kartenbegriffe vor der Kartenproduktion vollständig vorbereiten; Medien dürfen bis zum Rundenstart ergänzt werden.</p></>}    </fieldset>
   </section>
   {data.templateId&&<MoveMatchingToolbar entries={draft.entries} disabled={blocked||sourceNumber!==null} protectedCards={printed} from={moveFrom} to={moveTo} onFrom={setMoveFrom} onTo={setMoveTo} onMove={()=>move(moveFrom,moveTo)} undo={undoMoves.length>0} onUndo={()=>{const last=undoMoves.at(-1);if(last)move(last.to,last.from,true);}} onDiscard={()=>{if(!window.confirm('Alle ungespeicherten Tabellenänderungen verwerfen?'))return;clearAnswerCache();setDraft({...draft,entries:(JSON.parse(baseline) as typeof initial).entries});setUndoMoves([]);}}/>}
   <section className={styles.workspace} aria-labelledby="matching-table-title">
    <div className={styles.workspaceHeader}>
     <div><h2 id="matching-table-title">Zahlen & Inhalte</h2><p>Was sieht das Publikum – und was steht auf der Karte?</p></div>
     <span className={styles.count}>{changedCount} von 75 individuell belegt</span>
    </div>
    <div className={styles.completenessBar}>
     <div role="group" aria-label="Vollständigkeit">{([['ALL','Alle'],['OPEN','Noch offen'],['COMPLETE','Vollständig']] as const).map(([value,label])=><Button key={value} type="button" variant="secondary" aria-pressed={completenessFilter===value} onClick={()=>setCompletenessFilter(value)}>{label}</Button>)}</div>
     <p role="status">{completeness.count} von 75 vollständig – {completeness.open} offen</p>
     <small>Ungespeicherte Zeilen bleiben bis zum erfolgreichen Speichern sichtbar.</small>
    </div>
    {draft.entries.some(e=>e.presentation.kind==='MEDIA'&&e.presentation.source?.variant.startsWith('pixel_stage_'))&&<Button type="button" variant="secondary" disabled={blocked} onClick={preparePixelStages}>Verfügbare Pixelstufen ergänzen</Button>}
    <p className={styles.keepHint}>„Zahl beibehalten“ lässt die Kugelnummer wirksam. Vorbereitete alternative Inhalte bleiben gespeichert und werden erst nach dem Ausschalten verwendet.</p>
    <div className={styles.rangeBar}>
     <div className={styles.presets} aria-label="Sichtbarer Zahlenbereich"><Button variant="secondary" type="button" aria-pressed={from==='1'&&to==='75'} onClick={()=>{setFrom('1');setTo('75');}}>1–75</Button><Button variant="secondary" type="button" aria-pressed={from==='1'&&to==='90'} onClick={()=>{setFrom('1');setTo('90');}}>1–90</Button></div>
     <div className={styles.rangeInputs}><label>Von<Input aria-label="Bereich von" type="number" min={1} max={90} value={from} onChange={e=>setFrom(e.target.value)}/></label><span aria-hidden="true">–</span><label>Bis<Input aria-label="Bereich bis" type="number" min={1} max={90} value={to} onChange={e=>setTo(e.target.value)}/></label></div>
     <Button variant="secondary" type="button" disabled={blocked||printed||!visible.length} onClick={()=>setSelected(new Set(visible.map(e=>e.number)))}>Bereich auswählen</Button>
     <span className={styles.rangeHint}>Der Bereich filtert nur diese Ansicht.</span>
    </div>
    {selected.size>0&&<div className={styles.bulkBar} aria-label="Aktionen für ausgewählte Kugeln"><strong>{selected.size} ausgewählt{[...selected].some(n=>!visible.some(e=>e.number===n))?' – einschließlich ausgeblendeter Zeilen':''}</strong><Button variant="secondary" type="button" disabled={blocked||printed} onClick={()=>setDraft(d=>({...d,entries:d.entries.map(e=>selected.has(e.number)?{...e,keepNumber:true}:e)}))}>Zahl beibehalten aktivieren</Button><Button variant="secondary" type="button" disabled={blocked||printed} onClick={()=>setDraft(d=>({...d,entries:d.entries.map(e=>selected.has(e.number)?{...e,keepNumber:false}:e)}))}>Zahl beibehalten deaktivieren</Button><Button variant="ghost" type="button" onClick={()=>setSelected(new Set())}>Auswahl aufheben</Button></div>}
    {!validRange&&<p role="alert" className={styles.notice}>Bitte einen Bereich zwischen 1 und 90 angeben.</p>}
    <table className={styles.table} aria-label="Bingo-Matching-Tabelle">
     <thead><tr><th>Auswahl / Zahl</th><th>Zahl beibehalten</th><th>Präsentation</th><th>Bingokarte</th></tr></thead>
     <tbody>{visible.map(entry=>{
      const n=entry.number,media=entry.presentation.kind==='MEDIA'?entry.presentation.source:null,choices=answers[n]??[];
      return <tr key={n} data-drop-target={dropTarget===n} onDragOver={e=>{if(dragFrom!==null&&n<=75&&!printed&&!blocked){e.preventDefault();e.dataTransfer.dropEffect='move';setDropTarget(n);setMoveTo(n);}}} onDragLeave={()=>setDropTarget(null)} onDrop={e=>{e.preventDefault();if(dragFrom!==null)move(dragFrom,n);setDragFrom(null);setDropTarget(null);}} data-matching-number={n} data-selected={selected.has(n)} data-number-only={entry.keepNumber}>
       <td className={styles.numberCell}>{data.templateId&&n<=75&&<button type="button" className={styles.dragHandle} draggable={!blocked&&!printed} disabled={blocked||printed} aria-label={`Zuordnung Kugel ${n} verschieben`} title="Vollständigen Inhalt auf eine andere Zahl ziehen oder Ziel oben wählen" onClick={()=>setMoveFrom(n)} onDragStart={e=>{setDragFrom(n);setMoveFrom(n);e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(n));}} onDragEnd={()=>{setDragFrom(null);setDropTarget(null);}}>⠿</button>}<label className={styles.numberLabel}><input type="checkbox" aria-label={`Kugel ${n} auswählen`} checked={selected.has(n)} onChange={e=>setSelected(old=>{const s=new Set(old);if(e.target.checked)s.add(n);else s.delete(n);return s;})}/><strong className={styles.ball}>{n}</strong></label>{n>75&&<span className={styles.outside}>Außerhalb 75er-Modus</span>}</td>
       <td className={styles.keepCell}><label className={styles.keepLabel}><input type="checkbox" aria-label={`Kugel ${n}: Zahl beibehalten`} disabled={blocked||printed} checked={entry.keepNumber} onChange={e=>update(n,{keepNumber:e.target.checked})}/><span>Zahl beibehalten</span></label></td>
       <td className={styles.presentationCell}><span className={styles.mobileLabel}>Präsentation</span><fieldset disabled={blocked}>
        <div className={styles.mediaControl}><label className="sr-only" htmlFor={`kind-${n}`}>Präsentationsart Kugel {n}</label><Select id={`kind-${n}`} value={entry.presentation.kind} onChange={e=>update(n,{sameText:!printed&&e.target.value==='TEXT'?entry.sameText:false,...(e.target.value==='TEXT'?{answerKey:'custom'}:{}),presentation:e.target.value==='TEXT'?{kind:'TEXT',text:''}:{kind:'MEDIA',source:null}})}><option value="TEXT">Text</option><option value="MEDIA">Medien aus Quiz-Bestand</option>{entry.presentation.kind==='SPEECH'&&<option value="SPEECH" disabled>Vorlesen aus Quizbestand</option>}</Select>{entry.presentation.kind!=='TEXT'&&<IconButton className={styles.searchButton} icon={MagnifyingGlassIcon} label={`Kugel ${n}: Aus Quizbestand auswählen`} title="Aus Quizbestand auswählen" onClick={()=>setSourceNumber(n)}/>}</div>
        {entry.presentation.kind==='TEXT'?<Input aria-label={`Präsentationstext Kugel ${n}`} placeholder={entry.keepNumber?`Alternativer Text für ${n}`:'Text fürs Publikum'} maxLength={120} value={entry.presentation.text} onChange={e=>update(n,{presentation:{kind:'TEXT',text:e.target.value}})}/>:<p className={styles.mediaDescription}>{entry.presentation.kind==='SPEECH'?'Vorlesen · Text aus Quizbestand':media?matchingVariantLabel(media.variant):entry.plannedQuestion?`Frage #${entry.plannedQuestion.questionId} vorgemerkt · Medien/Freigabe offen`:'Über die Lupe ein Medium auswählen'}</p>}
       </fieldset>{media?.variant.startsWith('pixel_')&&<label>Initiale Pixelstufe<Select aria-label={`Initiale Pixelstufe Kugel ${n}`} disabled={blocked} value={entry.initialPixelStage??2} onChange={e=>update(n,{initialPixelStage:Number(e.target.value) as 1|2|3})}>{([1,2,3] as const).map(stage=><option key={stage} value={stage} disabled={!pixelSource(entry,stage)}>{`Stufe ${stage} · ${stage===3?'stark':stage===2?'mittel':'wenig'} verpixelt`}</option>)}</Select><small>Gilt beim nächsten Spielstart; manuelle Wechsel verändern diese Einstellung nicht.</small></label>}{entry.presentation.kind==='SPEECH'&&<details><summary>Vorlesen prüfen</summary><SpeechPreview speech={entry.presentation.source.speech}/></details>}{media&&<details className={styles.preview}><summary>Vorschau</summary><MatchingPreview kind={media.kind} url={media.assetId?`/api/bingo/matching/${data.gameId}/assets/${media.assetId}`:`/api/bingo/matching/${data.gameId}/source/${media.questionId}/${media.mediaId}`}/></details>}</td>
       <td className={styles.cardCell}><span className={styles.mobileLabel}>Bingokarte</span><fieldset disabled={blocked||printed||entry.presentation.kind==='TEXT'&&entry.sameText}>
        <Select aria-label={`Kartenantwort Kugel ${n}`} value={entry.answerKey} onFocus={()=>void loadAnswers(entry)} onChange={e=>{const answer=choices.find(a=>a.key===e.target.value);update(n,{answerKey:e.target.value,...(answer?{text:answer.text}:{})});}}>{entry.answerKey!=='custom'&&!choices.some(a=>a.key===entry.answerKey)&&<option value={entry.answerKey}>{entry.answerKey?`Gespeicherte Antwort — ${entry.text}`:'Kartenantwort neu auswählen …'}</option>}{choices.map(a=><option key={a.key} value={a.key}>{a.label} — {a.text}</option>)}<option value="custom">Eigener Text</option></Select>
        {entry.answerKey==='custom'&&<Input aria-label={`Eigener Kartentext Kugel ${n}`} placeholder="Text auf der Karte" maxLength={120} value={entry.presentation.kind==='TEXT'&&entry.sameText?entry.presentation.text:entry.text} onChange={e=>update(n,{text:e.target.value})}/>}</fieldset>
        {entry.presentation.kind==='TEXT'&&<label className={styles.sameText}><input type="checkbox" aria-label={`Kugel ${n}: Gleicher Text`} disabled={blocked||printed} checked={entry.sameText} onChange={e=>update(n,{sameText:e.target.checked})}/>Gleicher Text wie in der Präsentation</label>}
        {draft.special&&<label>Gesuchter Antworttyp<Select aria-label={`Gesuchter Antworttyp Kugel ${n}`} value={entry.answerType??(media?.kind==='VIDEO'?'':specialPrompt(entry).includes('Künstler')?'ARTIST':specialPrompt(entry).includes('Songtitel')?'SONG':specialPrompt(entry).includes('Person')?'PERSON':'FILM')} onChange={e=>update(n,{answerType:e.target.value?e.target.value as MatchingEntry['answerType']:undefined})}>{media?.kind==='VIDEO'&&<option value="">Passender Kartenbegriff</option>}<option value="ARTIST">Künstler/Band</option><option value="SONG">Songtitel</option><option value="PERSON">Person/Figur</option><option value="FILM">Filmtitel</option></Select></label>}
        <p className={styles.printed}>Gedruckt: <strong>{printedMatchingText(entry)||'Beschriftung fehlt'}</strong></p>{errors.has(n)&&<p role="alert" className={styles.error}>{errors.get(n)}</p>}{readiness.has(n)&&!errors.has(n)&&<p className={styles.error}>Vor dem Rundenstart: {readiness.get(n)}</p>}
       </td>
      </tr>;
     })}</tbody>
    </table>
    <p className={styles.footnote}>Kugelnummern bleiben die Spielgrundlage. 76–90 werden gespeichert, im 75er-Bingo aber weder gezogen noch gedruckt.</p>
    {draft.special&&readiness.size>0&&<p role="status">Entwurf kann gespeichert werden. Vor dem Rundenstart noch {readiness.size} Rätselzuordnungen vervollständigen.</p>}
   </section>
   {data.locked&&<p className={styles.notice}>Bereits verwendete Karten und Durchläufe bleiben unverändert. Zum Ändern eine neue Runde anlegen.</p>}
   <div className={styles.saveBar}>
    <div className={styles.saveState}><CheckIcon aria-hidden="true"/><span>{pending?'Wird gespeichert …':dirty?'Ungespeicherte Änderungen':'Keine ungespeicherten Änderungen'}{message&&<small role="status">{message}</small>}{errors.size>0&&<small role="alert">{errors.size} Zeilen prüfen – auch außerhalb des sichtbaren Bereichs.</small>}</span></div>
    <div className={styles.saveActions}><Link href={data.templateId?'/bingo/content':`/bingo/${data.gameId}/vorbereitung`}>Abbrechen</Link><Button className={styles.saveButton} type="submit" disabled={blocked||!dirty||errors.size>0}><ArrowDownTrayIcon aria-hidden="true"/>Zuordnungssatz speichern</Button></div>
   </div>
  </form>
  {sourceNumber!==null&&<SourcePicker gameId={data.gameId} entry={draft.entries[sourceNumber-1]} onClose={()=>setSourceNumber(null)} onApply={(entry,items)=>{const old=draft.entries.find(e=>e.number===entry.number)!;update(entry.number,printed?{...entry,keepNumber:old.keepNumber,sameText:false,text:printedMatchingText(old),answerKey:'custom'}:entry);setAnswers(a=>({...a,[entry.number]:items}));setSourceNumber(null);}}/>}
 </div>;
}
