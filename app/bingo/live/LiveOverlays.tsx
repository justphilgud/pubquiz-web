"use client";
import {useEffect,useState,type CSSProperties} from 'react';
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

const celebrationVariants={
 BINGO:{headline:'MAKE SOME NOISE!',label:'BINGO',pieces:28},
 DOUBLE:{headline:'MAKE SOME MORE NOISE!',label:'DOUBLE BINGO',pieces:48},
 TRIPLE:{headline:'MAKE SOME FUCKING NOISE!',label:'TRIPLE BINGO',pieces:80},
} as const;

export function CelebrationOverlay({data}:{data:AudienceView}){
 const now=useBingoServerTime(data.serverAt),notice=data.notices?.find(n=>n.startsAt<=now&&now<n.endsAt);
 if(!notice)return null;
 if(!notice.stage)return <div key={notice.id} className={styles.overlay} aria-label="Bingo-Rückmeldung"><section className={styles.celebration} data-stage="NONE" role="status">{notice.name&&<p>{notice.name} hat</p>}<h2>Noch kein Bingo!</h2></section></div>;
 const {headline,label,pieces}=celebrationVariants[notice.stage];
 const name=notice.name?.toLocaleUpperCase('de-DE');
 return <div key={notice.id} className={styles.winnerOverlay} data-stage={notice.stage} aria-label="Bingo-Rückmeldung">
  {notice.stage==='TRIPLE'&&<div className={styles.rays} aria-hidden="true"/>}
  <div className={styles.confetti} aria-hidden="true">
   {Array.from({length:pieces},(_,index)=><span key={index} style={{
    '--piece-x': ((index*67)%101)+'%',
    '--piece-burst-x': (((index*67)%101)-50)+'vw',
    '--piece-delay': ((index*137)%1000)+'ms',
    '--piece-duration': (2450+(index*83)%1250)+'ms',
    '--piece-drift': (((index*43)%31)-15)+'vw',
    '--piece-spin': (index%2===0?540:-540)+'deg',
    '--piece-color': ['var(--winner-accent)','#faf8f2','var(--winner-secondary)'][index%3],
   } as CSSProperties}/>)}
  </div>
  <section className={styles.winnerCard} role="status">
   <p>{headline}</p>
   <h2>{name&&<span>{name} HAT EIN </span>}{name?'':'EIN '}{label}!</h2>
  </section>
 </div>;
}
