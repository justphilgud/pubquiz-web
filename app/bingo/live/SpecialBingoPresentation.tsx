'use client';
/* eslint-disable @next/next/no-img-element -- Authorized immutable Bingo media. */
import {useCallback,useEffect,useRef,useState} from 'react';
import {BingoSpeech} from './BingoSpeech';
import {usePresentationReceipt} from './mediaReceipt';
import DirectedAudio from './DirectedAudio';
import type {AudienceView} from './repository.server';
import type {SpecialAudience} from './specialAudience';
import styles from './SpecialBingoPresentation.module.css';
export default function SpecialBingoPresentation({data,connected}:{data:AudienceView&{special:SpecialAudience};connected:boolean}) {
 const special=data.special,cue=special.cue,media=special.media;
 const delaySeconds=cue?.direction||cue?.pixelStage?0:special.delaySeconds;
 const persistentImage=media?.kind==='IMAGE'&&media.persistUntilNextDraw===true;
 const [failure,setFailure]=useState<string|null>(null);
 const [enabled,setEnabled]=useState(false),[phase,setPhase]=useState<{id:string;value:'PLAY'|'DONE'}|null>(null);
 const root=useRef<HTMLDivElement>(null),received=useRef({id:'',serverAt:0,local:0});
 const id=`${data.id}:${media?.kind==='SPEECH'?`${cue?.drawId??''}:${cue?.restartId??''}`:cue?.id??''}:${(media?.kind==='SPEECH'?JSON.stringify(media.speech):media?.url)??''}`;
 const finishSpeech=useCallback(()=>setPhase({id,value:'DONE'}),[id]);
 const active=connected&&data.status==='RUNNING'&&data.phase!=='BETWEEN'&&cue?.action!=='PAUSE'&&cue?.action!=='STOP';
 usePresentationReceipt(root,data.id,cue?.id,enabled,connected,data.status==='PAUSED'||cue?.action==='PAUSE',cue?.action==='STOP',media?.kind==='AUDIO');
 useEffect(()=>{
  if(!cue||!media||!active)return;
  if(phase?.id===id&&phase.value==='DONE')return;
  const clock={id,serverAt:data.serverAt??cue.at,local:performance.now()};received.current=clock;
  const offset=Math.max(0,clock.serverAt-cue.at),delay=delaySeconds*1000;
  let end:ReturnType<typeof setTimeout>|undefined;
  const start=setTimeout(()=>{
   if(media.kind==='IMAGE'&&!persistentImage&&offset>=delay+special.imageSeconds*1000){setPhase({id,value:'DONE'});return;}
   setPhase({id,value:'PLAY'});
   if(media.kind==='IMAGE'&&!persistentImage)end=setTimeout(()=>setPhase({id,value:'DONE'}),Math.max(0,special.imageSeconds*1000-Math.max(0,offset-delay)));
  },Math.max(0,delay-offset));
  return()=>{clearTimeout(start);clearTimeout(end);};
 // Each persisted cue is applied once. A poll must not restart its timer.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[id,active,delaySeconds,special.imageSeconds,persistentImage]);
 const speechVisible=media?.kind==='SPEECH'&&phase?.id===id&&phase.value==='PLAY';
 const showing=active&&phase?.id===id&&phase.value==='PLAY';
 useEffect(()=>{
  const audio=root.current?.querySelector('audio');if(!audio||!cue||!showing)return;
  const finish=()=>setPhase({id,value:'DONE'});
  const seek=()=>{
   if(!Number.isFinite(audio.duration)||audio.duration<=0)return;
   const clock=received.current;
   const offset=Math.max(0,clock.serverAt-cue.at+performance.now()-clock.local-delaySeconds*1000)/1000;
   audio.currentTime=Math.min(offset,audio.duration);
   if(offset>=audio.duration){audio.pause();finish();}
  };
  audio.addEventListener('ended',finish);audio.addEventListener('loadedmetadata',seek);
  if(audio.readyState>=1)seek();
  return()=>{audio.pause();audio.removeEventListener('ended',finish);audio.removeEventListener('loadedmetadata',seek);};
 // Cue object identity changes on polling; only persisted timing changes matter.
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[id,showing,enabled,cue?.at,delaySeconds]);
 return <div ref={root} className={styles.stage} aria-label="Sonderbingo-Rätsel">
  {!connected?<p role="status">Verbindung unterbrochen · Wiedergabe angehalten</p>:failure===id?<p role="alert">Rätselmedium konnte nicht geladen werden. Bitte die Moderation informieren.</p>:!media&&special.count>0?<p role="alert">Rätselmedium nicht verfügbar. Bitte die Moderation informieren.</p>:(showing||speechVisible)&&media?<>
   <h2>{media.prompt}</h2>
   {media.kind==='SPEECH'?<>
    {!enabled&&<button type="button" onClick={()=>setEnabled(true)}>Audio für diese Präsentation aktivieren</button>}
    <BingoSpeech key={id} speech={media.speech} command={!enabled||!connected||data.status==='ENDED'||data.phase==='BETWEEN'?null:data.status==='PAUSED'||cue?.action==='PAUSE'?'pause':showing?'play':null} commandId={cue?.sequence??0} onEnd={finishSpeech}/>
   </>:media.kind==='IMAGE'?<img key={id} src={media.url} alt="Rätselbild" onError={e=>{e.currentTarget.hidden=true;setFailure(id);setPhase({id,value:'DONE'});}}/>:<>
    {!enabled&&<button type="button" onClick={()=>setEnabled(true)}>Audio für diese Präsentation aktivieren</button>}
    <DirectedAudio key={id} src={media.url} reverse={media.reverse??false} onEnd={finishSpeech} command={enabled?'play':null} commandId={cue?.sequence??0} context={id}/>
   </>}
  </>:<p className={styles.neutral}>Bereit für das nächste Rätsel</p>}
  {!enabled&&(!showing||media?.kind!=='AUDIO'&&media?.kind!=='SPEECH')&&<button type="button" onClick={()=>setEnabled(true)}>Audio für diese Präsentation aktivieren</button>}
 </div>;
}
