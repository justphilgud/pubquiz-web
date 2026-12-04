'use client';
import {useId,type ReactNode} from 'react';
import Link from '@/app/bingo/BingoLink';
import {DndContext,PointerSensor,KeyboardSensor,closestCenter,pointerWithin,useSensor,useSensors,useDroppable,type CollisionDetection} from '@dnd-kit/core';
import {SortableContext,sortableKeyboardCoordinates,verticalListSortingStrategy,arrayMove} from '@dnd-kit/sortable';
import {SortableRound} from './SortableRounds';
import type {PreparationView} from './policy';

// Wrapped content rows have a different centre from the grabbed handle. Mouse
// drops follow the actual pointer; keyboard navigation keeps sortable geometry.
const contentCollision:CollisionDetection=args=>args.pointerCoordinates?pointerWithin(args):closestCenter(args);

function WaitingArea({children}:{children:ReactNode}){
 const {setNodeRef,isOver}=useDroppable({id:'content-waiting'});
 return <section ref={setNodeRef} aria-label="Vorgemerkter Themen-Content" className={`space-y-3 rounded-xl border p-4 ${isOver?'border-black bg-yellow-50':'bg-white'}`}><h2>Nicht im Ablauf</h2><p>Diesem Abend zugeordnet, aber noch nicht als Runde eingeplant. Inhalte hierher zurückziehen oder bewusst in den Ablauf einordnen.</p>{children}</section>;
}
function EndOfFlow(){
 const {setNodeRef,isOver}=useDroppable({id:'content-flow-end'});
 return <div ref={setNodeRef} className={`min-h-11 rounded-lg border border-dashed p-3 ${isOver?'bg-yellow-50':'bg-transparent'}`}>Themen-Content hier als letzte Runde einordnen</div>;
}
export default function ContentFlow({data,disabled,onChange,onPlace,outro,children}:{data:PreparationView;disabled:boolean;onChange:(ids:string[])=>void;onPlace:(templateId:string,position:number|null)=>void;outro?:ReactNode;children:ReactNode}){
 const id=useId(),ids=data.rounds.map(r=>r.id),waiting=data.contentReferences??[];
 const sensors=useSensors(useSensor(PointerSensor,{activationConstraint:{distance:8}}),useSensor(KeyboardSensor,{coordinateGetter:sortableKeyboardCoordinates}));
 return <DndContext id={id} sensors={sensors} collisionDetection={contentCollision} onDragEnd={({active,over})=>{
  if(disabled||!over||active.id===over.id)return;
  const source=String(active.id),target=String(over.id),template=waiting.find(c=>`content:${c.id}`===source);
  if(template){if(ids.includes(target))onPlace(template.id,ids.indexOf(target)+1);else if(target==='content-flow-end')onPlace(template.id,ids.length+1);return;}
  const round=data.rounds.find(r=>r.id===source);
  if(target==='content-waiting'||target.startsWith('content:')){if(round?.contentTemplateId)onPlace(round.contentTemplateId,null);return;}
  const from=ids.indexOf(source),to=ids.indexOf(target);if(from>=0&&to>=0)onChange(arrayMove(ids,from,to));
 }}><SortableContext items={ids} strategy={verticalListSortingStrategy}>{children}{!disabled&&data.roundCount<10&&<EndOfFlow/>}</SortableContext>{outro}<WaitingArea><SortableContext items={waiting.map(c=>`content:${c.id}`)} strategy={verticalListSortingStrategy}>{waiting.map(c=><SortableRound key={c.id} id={`content:${c.id}`} disabled={disabled}>{handle=><div className="flex flex-wrap items-center gap-3 rounded-lg border p-3">{handle}<Link className="min-h-11 content-center underline" href={`/bingo/content/${c.id}`}>{c.name}</Link><label className="ml-auto">In den Ablauf einordnen<select aria-label={`${c.name} einordnen`} disabled={disabled||data.roundCount>=10} value="" className="ml-2 min-h-11 rounded border px-3" onChange={e=>{if(e.target.value)onPlace(c.id,Number(e.target.value));}}><option value="">Position auswählen</option>{Array.from({length:data.rounds.length+1},(_,i)=><option key={i} value={i+1}>{i<data.rounds.length?`Vor ${data.rounds[i].label}`:'Nach letzter Runde'}</option>)}</select></label></div>}</SortableRound>)}</SortableContext>{!waiting.length&&<p>Noch kein weiterer Content vorgemerkt.</p>}</WaitingArea></DndContext>;
}
