'use client';
import {useRef,useState,useTransition} from 'react';
import {useBingoRouter as useRouter} from '@/app/bingo/BingoLink';
import {assignContentEvening} from './actions';
import {membershipRevision,type Membership} from './eveningMembership';

type Link=Membership&{gameId:string;title:string;archived?:boolean};
export default function EveningAssignments({templateId,templateRevision,games,links,disabled=false}:{templateId:string;templateRevision:number;games:{id:string;title:string}[];links:Link[];disabled?:boolean}){
 const router=useRouter(),busy=useRef(false),[pending,start]=useTransition(),[message,setMessage]=useState('');
 const targets=[...games,...links.filter(l=>!games.some(g=>g.id===l.gameId)).map(l=>({id:l.gameId,title:l.title}))].filter((g,i,all)=>all.findIndex(v=>v.id===g.id)===i);
 function toggle(gameId:string,selected:boolean){if(busy.current)return;busy.current=true;start(async()=>{try{
  const result=await assignContentEvening({templateId,templateRevision,gameId,selected,expectedLinks:membershipRevision(links.filter(l=>l.gameId===gameId))});
  setMessage(result.success?(selected?'Im Abend unter „Nicht im Ablauf“ vorgemerkt.':'Abendzuordnung entfernt.'):result.message);
  if(result.success)router.refresh();
 }catch{setMessage('Zuordnung nicht bestätigt. Bitte neu laden.');}finally{busy.current=false;}});}
 return <div><details className="relative"><summary className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold">Bingoabende · {new Set(links.map(l=>l.gameId)).size} ausgewählt</summary><fieldset disabled={disabled||pending} className="mt-2 max-h-80 space-y-1 overflow-y-auto rounded-xl border bg-white p-3"><legend className="sr-only">Bingoabende auswählen</legend>{targets.map(g=>{const assigned=links.filter(l=>l.gameId===g.id),archived=assigned.some(l=>l.archived);return <label key={g.id} className="flex min-h-11 items-center gap-3"><input type="checkbox" checked={!!assigned.length} disabled={archived} onChange={e=>toggle(g.id,e.target.checked)}/>{g.title}{archived?' · archiviert':''}</label>;})}{!targets.length&&<p>Keine berechtigten Bingoabende vorhanden.</p>}</fieldset></details>{message&&<p role="status" className="mt-2 text-sm">{message}</p>}</div>;
}
