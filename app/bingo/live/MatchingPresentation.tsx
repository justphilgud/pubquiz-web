'use client';
/* eslint-disable @next/next/no-img-element -- Authorized immutable media, opaque URL and original aspect ratio. */
import {BingoSpeech} from './BingoSpeech';
import {useState,useRef} from 'react';
import {SynchronizedMedia} from '@/app/rendering/presentation/PresentationSlideRenderer';
import {usePresentationReceipt} from './mediaReceipt';
import DirectedAudio from './DirectedAudio';
import {AudioTaskVisual} from './AudioTaskVisual';
import type {AudienceView} from './repository.server';
import styles from './board.module.css';
/** Existing Quiz media player; Bingo only supplies its own persisted command/context. */
export default function MatchingPresentation({data,connected,suspendMedia=false,initialAutoplayId}:{data:AudienceView;connected:boolean;suspendMedia?:boolean;initialAutoplayId?:string}){
 const [activation,setActivation]=useState<{enabled:boolean;beforeCue:string|null}>({enabled:false,beforeCue:null}),content=data.content,drawId=data.matchingTerms?.drawId??data.draws.at(-1)?.id,cue=data.playback,root=useRef<HTMLDivElement>(null);
 const autoplay=cue?.autoplay===true,current=!!cue&&cue.drawId===drawId;
 const enabled=autoplay||activation.enabled;
 const waitingForCommand=autoplay?cue.id===initialAutoplayId:cue?.id===activation.beforeCue;
 const paused=!connected||suspendMedia||data.status==='PAUSED'||cue?.action==='PAUSE';
 usePresentationReceipt(root,data.id,cue?.id,enabled,connected,paused,cue?.action==='STOP',content?.kind==='AUDIO'||content?.kind==='VIDEO');
 if(!content||content.kind==='TEXT')return null;
 const playable=content.kind!=='IMAGE';
 const command=!enabled||waitingForCommand||!current||data.status==='ENDED'||data.phase==='BETWEEN'
  ?null:paused||cue.action==='STOP'?'pause':'play';
 const mediaKey=`${drawId}:${cue?.restartId??''}`;
 const context=`bingo:${data.id}:${mediaKey}`;
 return <div ref={root} className={styles.matchingMedia} data-video-task={content.kind==='VIDEO'} aria-label="Zugeordneter Präsentationsinhalt">
  {content.column&&<p>Spalte {content.column} · {content.prompt}</p>}
  {content.audioKind&&<AudioTaskVisual compact={!data.matchingTerms} kind={content.audioKind} root={root} active={command==='play'}/>}
  {content.kind==='SPEECH'?<BingoSpeech key={mediaKey} speech={content.speech} command={command} commandId={cue?.sequence??0} retryActivation={autoplay}/>:content.kind==='IMAGE'?<img key={`${content.url}:${cue?.id??''}`} src={content.url} alt="Bingo-Bild" onError={e=>{e.currentTarget.hidden=true;e.currentTarget.nextElementSibling?.removeAttribute('hidden');}}/>:content.kind==='AUDIO'?<DirectedAudio key={mediaKey} src={content.url} reverse={content.reverse??false} showCountdown countdownClassName={styles.matchingCountdown} className={styles.matchingVideo} command={command} commandId={cue?.sequence??0} context={context}/>:<SynchronizedMedia key={mediaKey} kind="video" src={content.url} command={command} commandId={cue?.sequence??0} renderMode="PRESENTATION" className={styles.matchingVideo} activationClassName={styles.matchingVideoActivation} resumePolicy="observed" resumeContext={context}/>}
  {content.kind==='IMAGE'&&<p hidden role="status">Bild konnte nicht geladen werden. Bitte die Moderation informieren.</p>}
  {playable&&!enabled&&<button type="button" className={content.kind==='VIDEO'?styles.matchingVideoActivation:styles.mediaActivation} aria-label={content.kind==='VIDEO'?'Video f\u00fcr diese Pr\u00e4sentation aktivieren':undefined} onClick={()=>setActivation({enabled:true,beforeCue:cue?.id??null})}>{content.kind==='VIDEO'?'\u25b6':'Pr\u00e4sentation freigeben'}</button>}
  {playable&&enabled&&(!current||waitingForCommand)&&(autoplay||content.kind!=='VIDEO')&&<p>{autoplay?'Wiedergabe bei Bedarf in der Moderation starten.':'Freigegeben · Wiedergabe in der Moderation starten.'}</p>}
  {content.answer&&<p className={styles.matchingAnswer}>{content.answer}</p>}
 </div>;
}
