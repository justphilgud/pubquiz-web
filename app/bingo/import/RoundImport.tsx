'use client';
import {useState,useRef} from 'react';
import {uploadPresigned} from '@vercel/blob/client';
import {previewRoundImport,confirmRoundImport} from './actions';
import {answerNames,mediaMime,type Preview,type FileDescriptor,type Receipt} from './model';

export default function RoundImport({gameId,roundId}:{gameId:string;roundId:string}){
 const [workbook,setWorkbook]=useState<File|null>(null),[files,setFiles]=useState<File[]>([]),[global,setGlobal]=useState(false);
 const [preview,setPreview]=useState<Preview|null>(null),[busy,setBusy]=useState(false),[progress,setProgress]=useState(''),[error,setError]=useState(''),[receipt,setReceipt]=useState<Receipt|null>(null);
 const descriptors=useRef<FileDescriptor[]>([]),uploaded=useRef(new Map<string,string>());
 function reset(){setPreview(null);setReceipt(null);setError('');setProgress('');descriptors.current=[];uploaded.current.clear();}
 function form(){const data=new FormData();if(workbook)data.append('file',workbook);data.append('gameId',gameId);data.append('roundId',roundId);data.append('scope',global?'GLOBAL':'EVENT_SERIES');data.append('files',JSON.stringify(descriptors.current));return data;}
 async function check(){
  if(!workbook)return;
  setBusy(true);setError('');setPreview(null);uploaded.current.clear();
  try{
   const selected:FileDescriptor[]=[];
   let ignored=0;
   for(const [index,file] of files.entries()){
    if(!/^0*\d{1,2}(?:-(?:original|stufe[123]))?\.[a-z0-9]+$/i.test(file.name)){ignored++;continue;}
    setProgress(`Datei ${index+1} von ${files.length} wird geprüft …`);
    if(selected.length>=400)throw Error('Maximal 400 nummerierte Dateien pro Runde.');
    if(file.size>100*1024*1024)throw Error("Die Datei überschreitet die maximale Mediengröße.");
    const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
    selected.push({id:String(index),name:file.name,size:file.size,type:file.type,sha256:Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')});
   }
   descriptors.current=selected;setProgress('Excel und Medienzuordnung werden geprüft …');const result=await previewRoundImport(form());
   if(ignored)result.warnings.push({sheet:'Medienordner',field:'Dateien',message:`${ignored} Dateien ohne passende Nummer werden ignoriert.`});
   setPreview(result);setProgress('');
  }catch(e){setError(e instanceof Error?e.message:'Dateien konnten nicht geprüft werden.');setProgress('');}finally{setBusy(false);}
 }
 async function confirm(){
  if(!preview?.token||!preview.grants||preview.errors.length)return;
  setBusy(true);setError('');
  try{
   for(const [index,grant] of preview.grants.entries()){
    if(uploaded.current.has(grant.id))continue;
    const original=files[Number(grant.id)],mime=mediaMime(original.name,grant.kind);
    const file=original.type?original:new File([original],original.name,{type:mime??'',lastModified:original.lastModified});
    setProgress(`Upload ${index+1} von ${preview.grants.length}: ${original.name}`);
    const blob=await uploadPresigned(grant.pathname,file,{access:'public',handleUploadUrl:'/api/question-media-upload',
     clientPayload:JSON.stringify({target:'BINGO_IMPORT',gameId,roundId,slotKey:grant.slot,mediaType:grant.kind,token:grant.token}),
     onUploadProgress:({percentage})=>setProgress(`Upload ${index+1}/${preview.grants!.length}: ${original.name} · ${percentage.toFixed(0)} %`)});
    uploaded.current.set(grant.id,blob.url);
   }
   setProgress('Alle Medien hochgeladen. Integrität prüfen und 75 Fragen samt Zuordnung speichern …');
   const data=form();data.append('token',preview.token);data.append('uploads',JSON.stringify([...uploaded.current].map(([id,url])=>({id,url}))));
   const result=await confirmRoundImport(data);
   if(result.ok){setReceipt(result.questions);setProgress('Import abgeschlossen.');}else{setError(result.message);setProgress('Bereits erfolgreiche Uploads bleiben für einen erneuten Versuch erhalten.');}
  }catch{setError('Ein Upload konnte nicht abgeschlossen werden. Erneut bestätigen setzt bei den fehlenden Uploads fort.');}
  finally{setBusy(false);}
 }
 return <div className="space-y-5">
  <section className="rounded-xl border bg-white p-5 space-y-3">
   <h2 className="text-xl font-semibold">1. Excel-Datei und Medienordner</h2>
   <div className="flex flex-wrap gap-3"><a className="rounded-lg border px-4 py-2" href="/bingo/import/download" download>Excel-Vorlage herunterladen</a><a className="rounded-lg border px-4 py-2" href="/bingo/import/download?example=1" download>Beispiel mit 75 Zahlen</a></div>
   <div className="grid gap-4 md:grid-cols-2"><label className="block font-medium">Excel-Datei (.xlsx)<input disabled={busy||!!receipt} className="mt-2 block w-full rounded border p-2" type="file" accept=".xlsx" onChange={event=>{reset();setWorkbook(event.target.files?.[0]??null);}}/></label>
   <label className="block font-medium">Medienordner<input disabled={busy||!!receipt} className="mt-2 block w-full rounded border p-2" type="file" multiple {...{webkitdirectory:''}} onChange={event=>{reset();setFiles(Array.from(event.target.files??[]));}}/><span className="text-sm text-slate-600">{files.length} Dateien ausgewählt</span></label></div>
   <label className="flex items-center gap-2"><input type="checkbox" checked={global} disabled={busy||!!receipt} onChange={event=>{reset();setGlobal(event.target.checked);}}/>Global freigeben (serienübergreifend, entsprechende Berechtigung erforderlich)</label>
   <p className="text-sm text-slate-600">Die Fragen werden als reguläre, freigegebene Quizfragen angelegt. Eine neue leere Zielrunde sowie redaktionelle Freigaberechte sind erforderlich. Dateien mit vorbereiteten Rückwärts-, 8-Bit- oder Pixelvarianten werden direkt zugeordnet.</p>
   <button type="button" className="rounded-lg bg-slate-900 px-4 py-3 text-white disabled:opacity-40" disabled={busy||!workbook||!!receipt} onClick={check}>Importvorschau prüfen</button>
  </section>
  {progress&&<p role="status" className="rounded border bg-slate-50 p-3">{progress}</p>}
  {error&&<p role="alert" className="rounded border border-red-400 bg-red-50 p-3">{error}</p>}
  {preview&&!receipt&&<section className="rounded-xl border bg-white p-5 space-y-4">
   <h2 className="text-xl font-semibold">2. Importvorschau</h2>
   <p>{preview.rows.length}/75 Fragen · {preview.grants?.length??preview.rows.reduce((sum,r)=>sum+r.media.length,0)} Mediendateien · {preview.errors.length} Fehler · {preview.warnings.length} Warnungen</p>
   {preview.errors.length>0&&<div role="alert" className="rounded bg-red-50 p-3"><h3 className="font-semibold">Fehler</h3><ul className="list-disc pl-5">{preview.errors.map((e,i)=><li key={i}>{e.sheet}{e.row? ` · Zeile ${e.row}`:''} · {e.field}: {e.message}</li>)}</ul></div>}
   {preview.warnings.length>0&&<details className="rounded bg-amber-50 p-3"><summary className="font-semibold">Warnungen ({preview.warnings.length}) – bitte prüfen</summary><ul className="list-disc pl-5">{preview.warnings.map((e,i)=><li key={i}>{e.sheet}{e.row?` · Zeile ${e.row}`:''}: {e.message}</li>)}</ul></details>}
   <div className="overflow-auto max-h-[50vh]"><table className="w-full text-sm"><thead className="sticky top-0 bg-slate-100"><tr>{['Kugel','Template','Kartenbegriff','Lösung','Gesucht','Medien','Kategorie','Hinweis','Notizen'].map(h=><th key={h} className="p-2 text-left">{h}</th>)}</tr></thead><tbody>{preview.rows.map((r,i)=><tr key={i} className="border-b"><td className="p-2">{r.number}</td><td className="p-2">{r.sheet}</td><td className="p-2">{r.term}</td><td className="p-2">{r.solution}</td><td className="p-2">{answerNames[r.answerType]}</td><td className="p-2">{r.media.map(m=>m.file.name).join(', ')||'Vorlesen'}</td><td className="p-2">{r.category}</td><td className="p-2">{r.hint}</td><td className="p-2">{r.notes}</td></tr>)}</tbody></table></div>
   <button type="button" className="rounded-lg bg-emerald-700 px-4 py-3 text-white disabled:opacity-40" disabled={busy||!preview.token||preview.errors.length>0} onClick={confirm}>Import bestätigen und Fragen freigeben</button>
  </section>}
  {receipt&&<section className="rounded-xl border border-emerald-400 bg-emerald-50 p-5"><h2 className="text-xl font-semibold">{receipt.length} Fragen importiert und zugeordnet</h2><p>Die Zielrunde kann nun in der Vorbereitung geprüft werden.</p><a className="mt-3 inline-block underline" href={`/bingo/${gameId}/matching?round=${roundId}`}>Zuordnung ansehen</a><ul className="mt-4 max-h-80 overflow-auto">{receipt.map(r=><li key={r.id}>Kugel {r.number} · {r.term} · Frage #{r.id}</li>)}</ul></section>}
 </div>;
}
