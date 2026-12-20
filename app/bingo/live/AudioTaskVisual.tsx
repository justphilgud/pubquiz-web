'use client';
import {useEffect,useState,type RefObject} from 'react';
import {PresentationAudioWaveform} from '@/app/rendering/presentation/PresentationAudioWaveform';
import type {AudioPresentationKind} from './audioPresentation';
import styles from './AudioTaskVisual.module.css';
const labels:Record<AudioPresentationKind,string>={FORWARD:'Musik vorwärts',REVERSE:'Musik rückwärts',EIGHT_BIT:'8-Bit-Musik',SPEECH:'Gesprochene Erklärung',AUDIO:'Audioaufnahme'};
export function AudioTaskVisual({kind,root,active,compact=false}:{compact?:boolean;kind:AudioPresentationKind;root:RefObject<HTMLDivElement|null>;active:boolean}){
 const [playing,setPlaying]=useState(false);
 useEffect(()=>{
  let element:HTMLMediaElement|null=null;
  const events=['playing','pause','ended','error','waiting','stalled','seeking','seeked'] as const;
  const read=()=>{
   const next=root.current?.querySelector<HTMLMediaElement>('audio')??null;
   if(next!==element){for(const event of events)element?.removeEventListener(event,read);element=next;for(const event of events)element?.addEventListener(event,read);}
   const speech=root.current?.querySelector('[data-speech-position]');
   setPlaying(Boolean(active&&(element?(!element.paused&&!element.ended&&!element.error&&!element.seeking&&element.readyState>=3):speech?.textContent==='Text wird vorgelesen')));
  };
  read();const observer=new MutationObserver(read);if(root.current)observer.observe(root.current,{childList:true,subtree:true,characterData:true});
  const timer=setInterval(read,200);
  return()=>{observer.disconnect();clearInterval(timer);for(const event of events)element?.removeEventListener(event,read);};
 },[root,active,kind]);
 return <div className={styles.visual} data-compact={compact} data-audio-kind={kind} data-playing={active&&playing} aria-label={labels[kind]}>
  <div className={styles.mark} aria-hidden="true">{kind==='SPEECH'?<span className={styles.orb}/>:kind==='EIGHT_BIT'?<div className={styles.pixels}>{Array.from({length:35},(_,i)=><span key={i}/>)}</div>:<><span className={styles.direction}>{kind==='REVERSE'?'◀':'▶'}</span><PresentationAudioWaveform/></>}</div>
  <strong>{labels[kind]}</strong><span aria-live="polite">{active&&playing?'Wiedergabe läuft':'Wiedergabe bereit / angehalten'}</span>
 </div>;
}
