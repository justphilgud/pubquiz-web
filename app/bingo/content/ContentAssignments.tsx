 'use client';
import {useState,useTransition,useRef} from 'react';
import {useRouter} from 'next/navigation';
import {Button,Select} from '@/components/ui';
import {assignContent} from './actions';
import type {readContentAssignments} from './links.server';
export default function ContentAssignments({data}:{data:Awaited<ReturnType<typeof readContentAssignments>>}){
 const initial=data.links[0];
 const router=useRouter(),[pending,start]=useTransition(),busy=useRef(false),[id,setId]=useState<string|null>(initial?.id??null),[gameId,setGameId]=useState(initial?.gameId??''),[roundId,setRoundId]=useState(initial?.roundId??''),[message,setMessage]=useState('');
 const current=data.links.find(l=>l.id===id),game=data.games.find(g=>g.id===gameId);
 function save(remove=false){if(busy.current)return;busy.current=true;start(async()=>{try{
  const result=await assignContent({templateId:data.templateId,templateRevision:data.templateRevision,...(current?{id:current.id,revision:current.revision}:{}),gameId:remove?null:gameId||null,roundId:remove?null:roundId||null});
  if(!result.success){setMessage(result.message);return;}
  setMessage(remove?'Zuordnung entfernt. Content und gebundene Karten bleiben erhalten.':'Zuordnung gespeichert. Die Runde verwendet den zentralen Content.');setId(null);setGameId('');setRoundId('');router.refresh();
 }catch{setMessage('Zuordnung nicht bestätigt. Bitte neu laden.');}finally{busy.current=false;}});}
 return <section aria-label="Bingo-Zuordnungen" className="my-6 space-y-4 rounded-xl border bg-white p-5"><h2>In Bingoabenden verwenden</h2><p>Eine Definition, mehrere Abende. Änderungen wirken in noch nicht gestarteten Runden; gedruckte Begriffe und historische Fassungen bleiben geschützt.</p>
 <div className="grid gap-3 sm:grid-cols-2"><label>Bingoabend<Select disabled={pending} value={gameId} onChange={e=>{setGameId(e.target.value);setRoundId('');}}><option value="">Kein Bingoabend zugeordnet</option>{current?.archived&&!game&&<option value={current.gameId} disabled>{current.title} · archiviert</option>}{data.games.map(g=><option key={g.id} value={g.id}>{g.title}{g.date?' · '+g.date:''}</option>)}</Select></label>
 <label>Runde<Select disabled={pending||!gameId||!game} value={roundId} onChange={e=>setRoundId(e.target.value)}><option value="">Keine Runde zugeordnet</option>{current?.roundId&&!game&&<option value={current.roundId} disabled>{current.round}</option>}{game?.rounds.map(r=><option key={r.id} value={r.id} disabled={r.occupied&&r.id!==current?.roundId}>{r.position}. {r.label}{r.occupied&&r.id!==current?.roundId?' · bereits belegt':''}</option>)}</Select></label></div>
 <p className="text-sm">Ohne Runde wird der Content im Abend vorgemerkt. Belegte Runden werden nicht überschrieben. Archivierte Abende bleiben nachvollziehbar und sind keine neuen Ziele.</p>
 <div className="flex flex-wrap gap-3"><Button disabled={pending||(!id&&!gameId)} onClick={()=>save()}>{pending?'Wird gespeichert …':'Zuordnung speichern'}</Button>{id&&<><Button variant="secondary" disabled={pending} onClick={()=>save(true)}>Aus diesem Abend entfernen</Button><Button variant="secondary" disabled={pending} onClick={()=>{setId(null);setGameId('');setRoundId('');}}>Neue Zuordnung</Button></>}</div>
 {message&&<p role="status">{message}</p>}<ul className="space-y-2">{data.links.map(link=><li key={link.id} className="flex flex-wrap items-center justify-between gap-2 rounded border p-3"><span>{link.title} · {link.round??'Ohne konkrete Runde'}{link.archived?' · Archiviert':''}</span><Button disabled={pending} variant="secondary" onClick={()=>{setId(link.id);setGameId(link.gameId);setRoundId(link.roundId??'');}}>Zuordnung bearbeiten</Button></li>)}</ul>{!data.links.length&&<p>Kein Bingoabend und keine Runde zugeordnet.</p>}</section>;
}
