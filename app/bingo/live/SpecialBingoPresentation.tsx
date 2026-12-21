'use client';
/* eslint-disable @next/next/no-img-element -- Authorized immutable Bingo media. */
import {useCallback,useEffect,useRef,useState} from 'react';
import {BingoSpeech} from './BingoSpeech';
import {usePresentationReceipt} from './mediaReceipt';
import DirectedAudio from './DirectedAudio';
import {SynchronizedMedia} from '@/app/rendering/presentation/PresentationSlideRenderer';
import {AudioTaskVisual} from './AudioTaskVisual';
import type {AudienceView} from './repository.server';
import type {SpecialAudience} from './specialAudience';
import styles from './SpecialBingoPresentation.module.css';

export default function SpecialBingoPresentation({data,connected,suspendMedia=false}:{data:AudienceView&{special:SpecialAudience};connected:boolean;suspendMedia?:boolean}) {
 const special=data.special,cue=special.cue,media=special.media;
 const delaySeconds=cue?.direction||cue?.pixelStage?0:special.delaySeconds;
 const persistentImage=media?.kind==='IMAGE'&&media.persistUntilNextDraw===true;
 const [failure,setFailure]=useState<string|null>(null);
 const [enabled,setEnabled]=useState(false),[phase,setPhase]=useState<{id:string;value:'PLAY'|'DONE'}|null>(null);
 const root=useRef<HTMLDivElement>(null);
 const id=media?.kind==='IMAGE'?cue?.id??'':[data.id,cue?.drawId??'',cue?.restartId??'',media?.kind==='SPEECH'?JSON.stringify(media.speech):media?.url??''].join(':');
 const finish=useCallback(()=>setPhase({id,value:'DONE'}),[id]);
 const active=connected&&data.status==='RUNNING'&&data.phase!=='BETWEEN'&&cue?.action!=='PAUSE'&&cue?.action!=='STOP';
 const audioKind=special.audioKind??(media?.kind==='SPEECH'?'SPEECH':media?.kind==='AUDIO'?'AUDIO':undefined);
 const played=phase?.id===id?phase.value:null;
 usePresentationReceipt(root,data.id,cue?.id,enabled,connected,suspendMedia||data.status==='PAUSED'||cue?.action==='PAUSE',cue?.action==='STOP',media?.kind==='AUDIO');
 useEffect(()=>{
  if(!cue||!media||!active||played==='DONE'||played==='PLAY'&&media.kind!=='IMAGE')return;
  const offset=Math.max(0,(data.serverAt??cue.at)-cue.at),delay=delaySeconds*1000;
  let end:ReturnType<typeof setTimeout>|undefined;
  const start=setTimeout(()=>{
   if(media.kind==='IMAGE'&&!persistentImage&&offset>=delay+special.imageSeconds*1000){setPhase({id,value:'DONE'});return;}
   setPhase({id,value:'PLAY'});
   if(media.kind==='IMAGE'&&!persistentImage)end=setTimeout(()=>setPhase({id,value:'DONE'}),Math.max(0,special.imageSeconds*1000-Math.max(0,offset-delay)));
  },Math.max(0,delay-offset));
  return()=>{clearTimeout(start);clearTimeout(end);};
 // Cue identity is persisted; ordinary status polls must not restart its timer.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[id,active,delaySeconds,special.imageSeconds,persistentImage]);
 const showing=played==='PLAY'&&cue?.action!=='STOP';
 const command=!enabled||!showing?null:active&&!suspendMedia?'play':'pause';
 return <div ref={root} className={styles.stage} data-audio-task={Boolean(audioKind)} data-video-task={media?.kind==='VIDEO'} aria-label="Sonderbingo-Rätsel">
  {media&&<div className={styles.taskMeta}>{special.column&&<strong>Spalte {special.column}</strong>}<h2>{media.prompt}</h2></div>}
  {!connected?<p role="status">Verbindung unterbrochen · Wiedergabe angehalten</p>:failure===id?<p role="alert">Rätselmedium konnte nicht geladen werden. Bitte die Moderation informieren.</p>:!media&&special.count>0?<p role="alert">Rätselmedium nicht verfügbar. Bitte die Moderation informieren.</p>:null}
  {audioKind&&<AudioTaskVisual kind={audioKind} root={root} active={active&&enabled&&showing&&!suspendMedia}/>}
  {showing&&connected&&data.status!=='ENDED'&&data.phase!=='BETWEEN'&&media?.kind==='SPEECH'&&<BingoSpeech key={id} speech={media.speech} command={command} commandId={cue?.sequence??0} onEnd={finish}/>}
  {played!=='DONE'&&cue&&cue.action!=='STOP'&&media?.kind==='AUDIO'&&<DirectedAudio key={id} src={media.url} reverse={media.reverse??false} onEnd={finish} command={command} commandId={cue?.sequence??0} context={id}/>}
  {showing&&media?.kind==='IMAGE'&&connected&&<img key={id} src={media.url} alt="Rätselbild" onError={e=>{e.currentTarget.hidden=true;setFailure(id);setPhase({id,value:'DONE'});}}/>}
  {media?.kind==='VIDEO'&&<div className={styles.videoFrame}>
    {showing&&<div className={styles.videoPlayer} onEndedCapture={finish}>
      <SynchronizedMedia key={id} kind="video" src={media.url} command={command} commandId={cue?.sequence??0}
        renderMode="PRESENTATION" resumePolicy="observed" resumeContext={id} className={styles.video}
        activationClassName={styles.videoActivation}/>
    </div>}
    {!enabled&&<button type="button" className={styles.videoActivation} onClick={()=>setEnabled(true)} aria-label="Video für diese Präsentation aktivieren">▶</button>}
  </div>}
  {!audioKind&&media?.kind!=='VIDEO'&&(!media||!showing)&&failure!==id&&<p className={styles.neutral}>Bereit für das nächste Rätsel</p>}
  {!enabled&&media?.kind!=='VIDEO'&&<button type="button" onClick={()=>setEnabled(true)}>Audio für diese Präsentation aktivieren</button>}
 </div>;
}
