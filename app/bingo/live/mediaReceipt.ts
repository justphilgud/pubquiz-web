'use client';
import {useEffect,useState,type RefObject} from 'react';
const labels={PLAYING:'Wiedergabe läuft',PAUSED:'Pausiert',ENDED:'Ausschnitt beendet',ERROR:'Medienfehler',PREPARING:'Medium wird vorbereitet',ACTIVATION_REQUIRED:'Medien im Präsentationsfenster aktivieren',STOPPED:'Gestoppt',DISCONNECTED:'Präsentation ohne Verbindung'} as const;
type Status=keyof typeof labels;
type Receipt={cueId:string;status:Status};
export function validMediaReceipt(value:unknown,cueId:string):value is Receipt {
 if(!value||typeof value!=='object'||Array.isArray(value))return false;
 const v=value as Record<string,unknown>;
 return Object.keys(v).sort().join()==='cueId,status'&&v.cueId===cueId&&typeof v.status==='string'&&Object.hasOwn(labels,v.status);
}
/** Local confirmation only; never used for scoring, persistence or authorization. */
export function useMediaReceipt(runId:string,cueId?:string){
 const [receipt,setReceipt]=useState<(Receipt&{at:number})|null>(null);
 useEffect(()=>{
  if(!cueId||typeof BroadcastChannel==='undefined')return;
  const channel=new BroadcastChannel(`bingo-media:${runId}`);
  channel.onmessage=({data})=>{if(validMediaReceipt(data,cueId))setReceipt({...data,at:Date.now()});};
  const timer=setInterval(()=>setReceipt(old=>old&&Date.now()-old.at>6000?null:old),2000);
  return()=>{clearInterval(timer);channel.close();};
 },[runId,cueId]);
 return receipt&&receipt.cueId===cueId?labels[receipt.status]:null;
}
export function usePresentationReceipt(root:RefObject<HTMLDivElement|null>,runId:string,cueId:string|undefined,enabled:boolean,connected:boolean,paused:boolean,stopped:boolean,hasMedia:boolean){
 useEffect(()=>{
  if(!hasMedia||!cueId||typeof BroadcastChannel==='undefined')return;
  const channel=new BroadcastChannel(`bingo-media:${runId}`);let element:HTMLMediaElement|null=null,last:Status='PREPARING',playing=false;
  const events=['playing','waiting','pause','ended','error','loadeddata','timeupdate'] as const;
  const report=(event?:Event)=>{
   const next=root.current?.querySelector<HTMLMediaElement>('audio,video')??null;
   if(next!==element){
    for(const name of events)element?.removeEventListener(name,report);
    element=next;
    playing=Boolean(element&&!element.paused&&!element.seeking&&element.currentTime>0&&element.readyState>=3);
    for(const name of events)element?.addEventListener(name,report);
   }
   if(event?.target===element&&element){
    if(event.type==='playing'||event.type==='timeupdate'&&!element.paused&&element.readyState>=3&&element.currentTime>0)playing=true;
    else if(event.type==='waiting'||event.type==='pause')playing=false;
   }
   const status:Status=!connected?'DISCONNECTED':stopped?'STOPPED':paused?'PAUSED':!enabled||root.current?.querySelector('[data-media-activation-required]')?'ACTIVATION_REQUIRED':element?.error||root.current?.querySelector('[data-bingo-audio-error]')?'ERROR':element?.ended?'ENDED':playing&&element&&!element.paused?'PLAYING':!element&&['ENDED','ERROR'].includes(last)?last:'PREPARING';
   if(status!==last||!event)channel.postMessage({cueId,status} satisfies Receipt);
   last=status;
  };
  report();const timer=setInterval(report,2000);
  return()=>{clearInterval(timer);for(const event of events)element?.removeEventListener(event,report);channel.close();};
 },[root,runId,cueId,enabled,connected,paused,stopped,hasMedia]);
}
