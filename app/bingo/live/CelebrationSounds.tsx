'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import type {BingoNotice} from './liveNotices';

const files={BINGO:'bingo',DOUBLE:'double',TRIPLE:'triple',NONE:'invalid'} as const;
type Sound=keyof typeof files;
type AudioEngine={context:AudioContext;buffers:Map<Sound,AudioBuffer>};
const entries=Object.entries(files) as [Sound,string][];

function playedBefore(key:string){
 try{return sessionStorage.getItem(key)==='1';}catch{return false;}
}
function remember(key:string){
 try{sessionStorage.setItem(key,'1');}catch{/* In-memory tracking still prevents repeat polls. */}
}

/** Each active notice owns at most one audio source. No polling response restarts it. */
export function useCelebrationSound(notice:BingoNotice|undefined,enabled:boolean,runId?:string,remainingMs?:number){
 const engine=useRef<AudioEngine|null>(null);
 const loading=useRef<Promise<void>|null>(null);
 const seen=useRef(new Set<string>());
 const timeLeft=useRef(remainingMs);
 useEffect(()=>{timeLeft.current=remainingMs;},[remainingMs]);
 const [status,setStatus]=useState<'locked'|'loading'|'ready'|'error'>('locked');
 const activate=useCallback(()=>{
  if(!enabled||loading.current||engine.current?.context.state==='running'&&engine.current.buffers.size===entries.length)return;
  try{
   const current=engine.current??{context:new AudioContext(),buffers:new Map<Sound,AudioBuffer>()};
   engine.current=current;
   setStatus('loading');
   // Resume is called inside the user gesture, before any asynchronous loading.
   const resume=current.context.resume();
   loading.current=Promise.all([resume,...entries.map(async([stage,file])=>{
    if(current.buffers.has(stage))return;
    const response=await fetch('/bingo/sounds/'+file+'.mp3');
    if(!response.ok)throw Error('SOUND_LOAD_FAILED');
    const buffer=await current.context.decodeAudioData(await response.arrayBuffer());
    current.buffers.set(stage,buffer);
   })]).then(()=>{
    if(engine.current===current)setStatus(current.context.state==='running'?'ready':'locked');
   }).catch(()=>{if(engine.current===current)setStatus('error');})
   .finally(()=>{loading.current=null;});
  }catch{setStatus('error');}
 },[enabled]);
 useEffect(()=>()=>{const current=engine.current;engine.current=null;if(current&&current.context.state!=='closed')void current.context.close();},[]);
 const noticeId=notice?.id,stage=notice?.stage??'NONE';
 useEffect(()=>{
  if(!noticeId||!enabled||status!=='ready')return;
  const current=engine.current,buffer=current?.buffers.get(stage);
  const key='pubquiz:bingo-celebration:'+runId+':'+noticeId;
  if(!current||current.context.state!=='running'||!buffer||seen.current.has(noticeId)||runId&&playedBefore(key))return;
  const source=current.context.createBufferSource(),gain=current.context.createGain();
  const duration=Math.min(buffer.duration,(timeLeft.current??buffer.duration*1000)/1000);
  if(duration<=0)return;
  source.buffer=buffer;source.connect(gain);gain.connect(current.context.destination);
  const at=current.context.currentTime;
  gain.gain.setValueAtTime(1,at+Math.max(0,duration-.18));
  gain.gain.linearRampToValueAtTime(0,at+duration);
  try{source.start();source.stop(at+duration);}catch{source.disconnect();gain.disconnect();return;}
  seen.current.add(noticeId);
  if(runId)remember(key);
  return()=>{try{source.stop();}catch{/* Already ended. */}source.disconnect();gain.disconnect();};
 },[noticeId,stage,enabled,status,runId]);
 return {activate,status,ready:status==='ready'};
}
