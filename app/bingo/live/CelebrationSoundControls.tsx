'use client';
import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {PHIL_GUD} from '@/app/branding/philGud';
import {CelebrationOverlay} from './LiveOverlays';
import {useCelebrationSound} from './CelebrationSounds';
import type {BingoNotice} from './liveNotices';
import type {Stage} from '../core/cards';
import styles from './EventModerationPanel.module.css';

const samples:[Stage|undefined,string][]=[['BINGO','Bingo'],['DOUBLE','Double Bingo'],['TRIPLE','Triple Bingo'],[undefined,'Ungültiges Bingo']];

export default function CelebrationSoundControls({enabled,canChange,onChange}:{enabled:boolean;canChange:boolean;onChange:(enabled:boolean)=>void}){
 const [notice,setNotice]=useState<BingoNotice>();
 const [pending,setPending]=useState<Omit<BingoNotice,'startsAt'|'endsAt'>>();
 const sound=useCelebrationSound(notice,true);
 useEffect(()=>{
  if(!pending||!sound.ready)return;
  // Start the preview once the local audio engine has been unlocked.
  const timer=setTimeout(()=>{const at=Date.now();setNotice({...pending,startsAt:at,endsAt:at+(pending.stage?5000:3500)});setPending(undefined);},0);
  return()=>clearTimeout(timer);
 },[pending,sound.ready]);
 useEffect(()=>{
  if(!notice)return;
  const timeout=setTimeout(()=>setNotice(undefined),Math.max(0,notice.endsAt-Date.now()));
  return()=>clearTimeout(timeout);
 },[notice]);
 function preview(stage?:Stage){
  setNotice(undefined);
  setPending({id:crypto.randomUUID(),roundId:'preview',stage,name:stage?'Kerstin':undefined});
  sound.activate();
 }
 return <details className={styles.celebrationSettings}>
  <summary>Gewinneranimationen und Sound</summary>
  <label><input type="checkbox" checked={enabled} disabled={!canChange} onChange={event=>onChange(event.target.checked)}/> Soundeffekte in der Live-Präsentation</label>
  <p>Lokale Vorschau mit Sound · ohne Kartenprüfung</p>
  <div className={styles.actions}>{samples.map(([stage,label])=><button type="button" key={label} onClick={()=>preview(stage)}>{label} testen</button>)}</div>
  {pending&&!sound.ready&&<p role="status">{sound.status==='error'?'Sound konnte nicht geladen werden. Erneut auf Testen klicken.':'Sound wird vorbereitet …'}</p>}
  {notice&&createPortal(<div role="dialog" aria-modal="true" aria-label="Lokale Gewinneranimation" onKeyDown={event=>{event.stopPropagation();if(event.key==='Escape')setNotice(undefined);}} style={{position:'fixed',inset:0,zIndex:1000,background:'#171717',fontFamily:'"Bingo Audience Display",sans-serif'}}>
    <style>{'@font-face{font-family:"Bingo Audience Display";src:url("'+PHIL_GUD.displayFontSource+'") format("woff");font-display:swap}'}</style>
    <CelebrationOverlay notice={notice}/>
    <button type="button" autoFocus style={{position:'absolute',right:16,top:16,zIndex:50,background:'#faf8f2',color:'#171717',padding:10}} onClick={()=>setNotice(undefined)}>Vorschau schließen</button>
  </div>,document.body)}
 </details>;
}
