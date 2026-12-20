'use client';
import {useEffect,useState} from 'react';
import {SynchronizedMedia} from '@/app/rendering/presentation/PresentationSlideRenderer';
import {reversedWav} from './audioDirection';

/** Transformation happens only in the presentation; cleanup cancels stale switches. */
export default function DirectedAudio({src,reverse,command,commandId,context,showCountdown,countdownClassName,className,onEnd}:{src:string;reverse:boolean;command:'play'|'pause'|null;commandId:number;context:string;showCountdown?:boolean;countdownClassName?:string;className?:string;onEnd?:()=>void}) {
  const [result,setResult]=useState<{src:string;url?:string;error?:boolean}|null>(null);
  useEffect(()=>{
    if(!reverse)return;
    const controller=new AbortController();let disposed=false,url:string|undefined,decoder:AudioContext|undefined;
    void(async()=>{
      try{
        const response=await fetch(src,{signal:controller.signal});if(!response.ok)throw Error('AUDIO_LOAD_FAILED');
        const buffer=await response.arrayBuffer();if(buffer.byteLength>32_000_000)throw Error('AUDIO_TOO_LARGE');
        decoder=new AudioContext();const decoded=await decoder.decodeAudioData(buffer);if(disposed)return;
        url=URL.createObjectURL(new Blob([reversedWav(Array.from({length:decoded.numberOfChannels},(_,i)=>decoded.getChannelData(i)),decoded.sampleRate)],{type:'audio/wav'}));
        setResult({src,url});
      }catch{if(!disposed)setResult({src,error:true});}
      finally{if(decoder&&decoder.state!=='closed')await decoder.close();}
    })();
    return()=>{disposed=true;controller.abort();if(url)URL.revokeObjectURL(url);};
  },[src,reverse]);
  const url=reverse?(result?.src===src?result.url:undefined):src;
  if(!url)return <p data-bingo-audio-error={result?.src===src&&result.error||undefined} role={result?.src===src&&result.error?'alert':'status'}>{result?.src===src&&result.error?'Audio konnte nicht vorbereitet werden. Bitte in der Moderation erneut starten.':'Audio wird vorbereitet …'}</p>;
  return <div style={{display:'contents'}} onEndedCapture={onEnd}><SynchronizedMedia key={`${context}:${url}`} kind="audio" src={url} command={command} commandId={commandId} renderMode="PRESENTATION" resumeContext={context} resumePolicy="observed" showCountdown={showCountdown} countdownClassName={countdownClassName} className={className}/></div>;
}
