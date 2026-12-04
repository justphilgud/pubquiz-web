'use client';
import {useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {Input,Select,Button,FormField} from '@/components/ui';
import {useContentNavigationGuard} from '@/app/components/content/useContentNavigationGuard';
import {saveBingoSettings} from './settingsActions';
import type {readBingoSettings} from './settingsRepository.server';
export default function BingoEventSettings({data,returnHref}:{data:Awaited<ReturnType<typeof readBingoSettings>>;returnHref:string}){
 const [game,setGame]=useState({id:data.game.id,updatedAt:data.game.updatedAt,title:data.game.title,seriesId:data.game.seriesId,date:data.game.date,time:data.game.time});
 const p=data.publication;
 const [settings,setSettings]=useState({visible:p.visible,title:p.title,description:p.description,venue:p.venue,url:p.url,imageUrl:p.imageUrl,end:p.end,cancelled:p.cancelled});
 const [message,setMessage]=useState(''),[pending,start]=useTransition(),router=useRouter();
 const initial=JSON.stringify({game,settings}),[baseline]=useState(initial),markSaved=useContentNavigationGuard(initial!==baseline);
 const defaults=data.defaults.find(s=>s.id===game.seriesId),disabled=pending||!data.canWrite;
 return <section id="bingo-settings" className="my-5 rounded-2xl border bg-white p-5"><h2>Veranstaltungseinstellungen · {data.game.title}</h2><form className="mt-4 space-y-4" onSubmit={e=>{e.preventDefault();start(async()=>{try{const result=await saveBingoSettings({game,revision:p.revision,settings});if(!result.success){setMessage(result.message);return;}markSaved();router.push(returnHref);router.refresh();}catch{setMessage('Speichern nicht bestätigt. Bitte neu laden und den Stand prüfen; deine Eingaben bleiben erhalten.');}});}}>
 <fieldset disabled={disabled} className="grid gap-4 sm:grid-cols-2">
  <FormField label="Titel" htmlFor="bingo-event-title"><Input id="bingo-event-title" required maxLength={150} value={game.title} onChange={e=>setGame({...game,title:e.target.value})}/></FormField>
  <FormField label="Eventreihe" htmlFor="bingo-event-series"><Select id="bingo-event-series" value={game.seriesId} onChange={e=>setGame({...game,seriesId:Number(e.target.value)})}>{data.choices.filter(c=>c.canCreate||c.id===game.seriesId).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</Select></FormField>
  <FormField label="Datum" htmlFor="bingo-event-date"><Input id="bingo-event-date" type="date" value={game.date} onChange={e=>setGame({...game,date:e.target.value})}/></FormField>
  <FormField label="Beginn · Europe/Berlin" htmlFor="bingo-event-time"><Input id="bingo-event-time" type="time" step={60} value={game.time} onChange={e=>setGame({...game,time:e.target.value})}/></FormField>
  <label className="sm:col-span-2"><input type="checkbox" checked={settings.visible} onChange={e=>setSettings({...settings,visible:e.target.checked})}/> Im öffentlichen Kalender und auf der Webseite anzeigen</label>
  <FormField label="Öffentlicher Titel" htmlFor="bingo-public-title"><Input id="bingo-public-title" required maxLength={150} value={settings.title} onChange={e=>setSettings({...settings,title:e.target.value})}/></FormField>
  <FormField label="Veranstaltungsort" htmlFor="bingo-public-venue" hint="Leer lassen: aus Eventreihe übernehmen."><Input id="bingo-public-venue" maxLength={200} placeholder={defaults?.venue||'Kein Reihenstandard hinterlegt'} value={settings.venue} onChange={e=>setSettings({...settings,venue:e.target.value})}/></FormField>
  <FormField label="Reservierungs-/Veranstaltungslink" htmlFor="bingo-public-url" hint="Leer lassen: Reservierungslink der Eventreihe."><Input id="bingo-public-url" type="url" maxLength={2048} placeholder={defaults?.url||'https://…'} value={settings.url} onChange={e=>setSettings({...settings,url:e.target.value})}/></FormField>
  <FormField label="Öffentliches Bild · URL" htmlFor="bingo-public-image" hint="Leer lassen: Logo/Bild der Eventreihe."><Input id="bingo-public-image" type="url" maxLength={2048} placeholder={defaults?.imageUrl||'https://…'} value={settings.imageUrl} onChange={e=>setSettings({...settings,imageUrl:e.target.value})}/></FormField>
  <label className="sm:col-span-2">Öffentliche Beschreibung · leer übernimmt die Eventreihe<textarea className="block min-h-28 w-full rounded border p-3" maxLength={2000} placeholder={defaults?.description||'Keine Reihenbeschreibung hinterlegt'} value={settings.description} onChange={e=>setSettings({...settings,description:e.target.value})}/></label>
  <label>Ende · optional, Europe/Berlin<Input type="datetime-local" value={settings.end} onChange={e=>setSettings({...settings,end:e.target.value})}/></label>
  <label><input type="checkbox" checked={settings.cancelled} onChange={e=>setSettings({...settings,cancelled:e.target.checked})}/> Öffentlich als abgesagt anzeigen</label>
 </fieldset><p className="text-sm">Die Veröffentlichung ist unabhängig vom Spielstart. Nur öffentliche, aktive Eventreihen erscheinen im Kalender. Fragen, Karten und Lösungen bleiben privat.</p>
 <div className="flex gap-3"><Button type="submit" disabled={disabled}>Veranstaltung speichern</Button><Button type="button" variant="secondary" disabled={pending} onClick={()=>{if(initial!==baseline&&!window.confirm('Ungespeicherte Einstellungen verwerfen?'))return;markSaved();router.push(returnHref);}}>Abbrechen</Button></div>{message&&<p role="alert">{message}</p>}
 </form></section>;
}
