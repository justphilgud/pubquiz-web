"use client";
import {useEffect,useState} from 'react';
import {LightBulbIcon} from '@heroicons/react/24/outline';
import {formatMediaRemaining} from '@/app/rendering/presentation/mediaCountdown';
import {roundColor} from '../roundColors';
import type {AudienceView} from './repository.server';
import styles from './LiveOverlays.module.css';

export function HintOverlay({text}:{text:string}){
 return <div className={styles.overlay} aria-label="Hinweis"><section className={styles.hint}><LightBulbIcon aria-hidden="true"/><h2>Hinweis</h2><p>{text}</p></section></div>;
}
export function useBingoServerTime(serverAt?:number){
 const [clock,setClock]=useState(()=>({server:serverAt??Date.now(),local:Date.now(),now:Date.now()}));
 useEffect(()=>{
  const local=Date.now(),server=serverAt??local;
  const tick=()=>setClock({server,local,now:Date.now()});tick();
  const timer=setInterval(tick,200);return()=>clearInterval(timer);
 },[serverAt]);
 return clock.server+clock.now-clock.local;
}
export function RoundBreak({data}:{data:AudienceView}){
 const now=useBingoServerTime(data.serverAt),timer=data.breakTimer;
 const seconds=timer?.endsAt==null?null:Math.max(0,Math.ceil((timer.endsAt-now)/1000));
 const colors=roundColor(data.roundNumber??1,data.roundColor);
 return <section className={styles.breakSlide} style={{background:colors.background,color:colors.foreground}} aria-label="Kurze Pause">
  <h1>Kurze Pause</h1><p>Zeit zum Quatschen und Nachbestellen</p>
  {timer?.ended||seconds===0?<h2>Bereit für die nächste Runde?</h2>:seconds===null?<h2>Gleich geht’s weiter</h2>:<strong className={styles.timer} aria-label="Verbleibende Pausenzeit">{formatMediaRemaining(seconds)}</strong>}
  {data.nextRound&&<p>Als Nächstes: Runde {data.nextRound.number} · {data.nextRound.label}</p>}
 </section>;
}

export function CelebrationOverlay({data}:{data:AudienceView}){
 const now=useBingoServerTime(data.serverAt),notice=data.notices?.find(n=>n.startsAt<=now&&now<n.endsAt);
 if(!notice)return null;
 const label=notice.stage?{BINGO:'Bingo',DOUBLE:'Double Bingo',TRIPLE:'Triple Bingo'}[notice.stage]:'Noch kein Bingo!';
 return <div key={notice.id} className={styles.overlay} aria-label="Bingo-Rückmeldung"><section className={styles.celebration} data-stage={notice.stage??'NONE'} role="status">{notice.name&&<p>{notice.name} hat</p>}<h2>{label}{notice.stage?'!':''}</h2></section></div>;
}
