'use client';
import {useCallback,useState} from 'react';
import {Button} from '@/components/ui';
import {SynchronizedSpeech} from '@/app/rendering/presentation/SynchronizedSpeech';
import type {BingoSpeech as Speech} from '../preparation/speech';

/** Local output only: never prints the spoken text or writes game state. */
export function BingoSpeech({speech,command,commandId,onEnd,retryActivation=false}:{speech:Speech;command:'play'|'pause'|null;commandId:number;onEnd?:()=>void;retryActivation?:boolean}){
 const [blocked,setBlocked]=useState(false),[retry,setRetry]=useState(0);
 const markBlocked=useCallback(()=>setBlocked(true),[]);
 return <>
  <SynchronizedSpeech key={retry} {...speech} text={speech.text} language={speech.language} command={command} commandId={commandId} requireVoiceMatch onEnd={onEnd} onPlaybackBlocked={retryActivation?markBlocked:undefined}/>
  {retryActivation&&blocked&&command==='play'&&<Button type="button" onClick={()=>{setBlocked(false);setRetry(value=>value+1);}}>Medienwiedergabe einmalig aktivieren</Button>}
 </>;
}
export function SpeechPreview({speech}:{speech:Speech}){
 const [command,setCommand]=useState<'play'|'pause'|null>(null),[sequence,setSequence]=useState(0);
 return <div><p>Vorlesen · {speech.language} · {speech.speed}× · {speech.voiceId}. Die Stimme muss auf dem Präsentationsgerät verfügbar sein.</p>
  <Button type="button" onClick={()=>{setSequence(n=>n+1);setCommand('play');}}>Vorlesen probehören</Button>
  <Button type="button" variant="secondary" onClick={()=>setCommand('pause')}>Vorlesen pausieren</Button>
  <Button type="button" variant="secondary" onClick={()=>setCommand(null)}>Vorlesen stoppen</Button>
  <BingoSpeech key={sequence} speech={speech} command={command} commandId={sequence}/>
 </div>;
}
