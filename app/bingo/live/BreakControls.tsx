"use client";
import {useState} from 'react';
import type {EventCommand,EventRunState} from './eventRun';
import {useBingoServerTime} from './LiveOverlays';
import {formatMediaRemaining} from '@/app/rendering/presentation/mediaCountdown';
export default function BreakControls({timer,roundId,serverAt,disabled,onCommand}:{timer:EventRunState['breakTimer'];roundId:string;serverAt:number;disabled:boolean;onCommand:(command:EventCommand)=>void}){
 const [minutes,setMinutes]=useState('5');
 const now=useBingoServerTime(serverAt);
 const remaining=timer?.endsAt==null?null:Math.max(0,Math.ceil((timer.endsAt-now)/1000));
 const set=(seconds:number|null,ended?:true)=>onCommand({kind:'breakTimer',roundId,seconds,...(ended?{ended}:{})});
 return <section aria-label="Rundenpause">
  <p>{timer?.ended||remaining===0?'Pause beendet':remaining===null?'Pause ohne Countdown':formatMediaRemaining(remaining)}</p>
  <form onSubmit={e=>{e.preventDefault();set(Number(minutes)*60);}}><label>Pause (Minuten)<input type="number" min={1} max={60} required value={minutes} onChange={e=>setMinutes(e.target.value)} disabled={disabled}/></label><button disabled={disabled}>Countdown starten / ändern</button></form>
  <div className="flex flex-wrap gap-2"><button disabled={disabled||remaining===null} onClick={()=>set(Math.min(3600,(remaining??0)+60))}>+ 1 Min.</button><button disabled={disabled||remaining===null} onClick={()=>remaining!<=60?set(null,true):set(remaining!-60)}>− 1 Min.</button><button disabled={disabled} onClick={()=>set(null)}>Ohne Countdown</button><button disabled={disabled} onClick={()=>set(null,true)}>Pause beenden</button></div>
 </section>;
}
