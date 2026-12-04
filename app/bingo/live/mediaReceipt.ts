'use client';
import {useEffect,useState,type RefObject} from 'react';
const labels={PLAYING:'Wiedergabe läuft',PAUSED:'Pausiert',ENDED:'Ausschnitt beendet',ERROR:'Medienfehler',PREPARING:'Audio wird vorbereitet',ACTIVATION_REQUIRED:'Audio im Präsentationsfenster aktivieren',STOPPED:'Gestoppt',DISCONNECTED:'Präsentation ohne Verbindung'} as const;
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
export function usePresentationReceipt(root:RefObject<HTMLDivElement|null>,runId:string,cueId:string|undefined,enabled:boolean,connected:boolean,paused:boolean,stopped:boolean,audio:boolean){
 useEffect(()=>{
  if(!audio||!cueId||typeof BroadcastChannel==='undefined')return;
  const channel=new BroadcastChannel(`bingo-media:${runId}`);let element:HTMLAudioElement|null=null,last:Status='PREPARING';
  const events=['playing','pause','ended','error','loadeddata'] as const;
  const report=()=>{
   const next=root.current?.querySelector('audio')??null;
   if(next!==element){for(const event of events)element?.removeEventListener(event,report);element=next;for(const event of events)element?.addEventListener(event,report);}
   const status:Status=!connected?'DISCONNECTED':stopped?'STOPPED':paused?'PAUSED':!enabled?'ACTIVATION_REQUIRED':element?.error||root.current?.querySelector('[data-bingo-audio-error]')?'ERROR':element?.ended?'ENDED':element&&!element.paused?'PLAYING':element?'PAUSED':['ENDED','ERROR'].includes(last)?last:'PREPARING';
   last=status;
   channel.postMessage({cueId,status} satisfies Receipt);
  };
  report();const timer=setInterval(report,2000);
  return()=>{clearInterval(timer);for(const event of events)element?.removeEventListener(event,report);channel.close();};
 },[root,runId,cueId,enabled,connected,paused,stopped,audio]);
}
