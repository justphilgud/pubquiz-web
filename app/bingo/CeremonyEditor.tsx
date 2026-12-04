'use client';
import {useState} from 'react';
import {useBingoHref} from '@/app/bingo/BingoLink';
import {FixedSlideEditor,FixedSlideForm,FixedSlideEnabledField,type EditorItem} from '@/app/quiz/[quizId]/slides/FixedSlideEditor';
import BlobUploadFieldClient from '@/app/quiz/[quizId]/slides/BlobUploadFieldClient';
import {FixedSlideFields} from '@/app/quiz/[quizId]/slides/FixedSlideFields';
import {INTRO_SLIDES,OUTRO_SLIDES,type FixedSlideId} from '@/app/quiz/fixedSlidesPolicy';
import {outroConfig,defaultCeremony,type CeremonyState} from '@/app/rendering/ceremony/ceremony';
import {applyFixedSlideForm,ceremonyFixedSlide} from '@/app/rendering/ceremony/fixedSlideConfig';
import {saveCeremony} from './ceremonyActions';
import {useContentNavigationGuard} from '@/app/components/content/useContentNavigationGuard';
import type {BlobEnvironmentPrefix} from '@/app/lib/blobPath';
import type {SlideMediaUploadSlot} from '@/app/quiz/slideMediaUpload';
const insertionConfig=(value:CeremonyState,placement?:string)=>placement==='outro'?outroConfig(value.config):placement?value.config.insertions?.[placement]??defaultCeremony().config:value.config;
export default function CeremonyEditor({gameId,initial,placement,onSaved,label='Intro vor der ersten Runde',readOnly=false,initialSlide,eventTitle='Bingoabend',environmentPrefix='dev'}:{gameId:string;initial:CeremonyState;placement?:string;label?:string;readOnly?:boolean;onSaved?:(state:CeremonyState)=>void;initialSlide?:string;eventTitle?:string;environmentPrefix?:BlobEnvironmentPrefix}){
 const [state,setState]=useState(initial),[dirty,setDirty]=useState<Record<string,boolean>>({}),[uploading,setUploading]=useState<Record<string,boolean>>({}),[saving,setSaving]=useState(false);
 useContentNavigationGuard(Object.values(dirty).some(Boolean)||Object.values(uploading).some(Boolean));
 const short=useBingoHref(),own=insertionConfig(state,placement),section=placement==='outro'?'outro':'intro';
 const dirtySlide=(id:string,value:boolean)=>setDirty(previous=>({...previous,[id]:value}));
 const upload=(id:FixedSlideId,slot:SlideMediaUploadSlot,name:string,label:string)=>{
  const c=ceremonyFixedSlide(own,id,eventTitle);
  return <BlobUploadFieldClient gameId={gameId} environmentPrefix={environmentPrefix} label={label} slot={slot} hiddenFieldName={name} currentUrl={slot==='INTRO_VIDEO'?c.videoUrl:c.audioUrl} accept={slot==='INTRO_VIDEO'?'.mp4,.webm,.mov,video/mp4,video/webm,video/quicktime':'.mp3,audio/mpeg,audio/mp3'} onDirtyChange={()=>dirtySlide(id,true)} onBusyChange={busy=>setUploading(previous=>({...previous,[id]:busy}))}/>;
 };
 const items:EditorItem[]=(section==='outro'?OUTRO_SLIDES:INTRO_SLIDES).map(slide=>{
  const id=slide.id,c=ceremonyFixedSlide(own,id,label);
  return {...slide,status:own.enabled.includes(id)?'configured':'notice',panel:<FixedSlideForm readOnly={readOnly} busy={saving||Object.values(uploading).some(Boolean)} onDirtyChange={value=>dirtySlide(id,value)} previewHref={short(`/bingo/${gameId}/slides/${placement??'intro'}/preview?slide=${id}`)} action={async(_previous,data)=>{
   if(readOnly||saving||Object.values(uploading).some(Boolean))return {status:'error',message:'Bitte laufenden Upload oder Speichervorgang abwarten.'};
   setSaving(true);
   try{
    const config=applyFixedSlideForm(insertionConfig(state,placement),id,data,eventTitle);
    const result=await saveCeremony(gameId,state.revision,{kind:'configure',config:placement==='outro'?{...state.config,outro:config}:placement?{...state.config,insertions:{...state.config.insertions,[placement]:config}}:config});
    if(!result.success)return {status:'error',message:result.message};
    setState(result.state);onSaved?.(result.state);return {status:'success',message:'Slide gespeichert.'};
   }catch(error){return {status:'error',message:error instanceof Error?error.message:'Nicht gespeichert. Deine Eingaben bleiben erhalten.'};}
   finally{setSaving(false);}
  }}>
   <FixedSlideEnabledField defaultEnabled={own.enabled.includes(id)}/>
   <FixedSlideFields id={id} config={c} prizes={own.prizes} media={id==='waiting'?upload(id,'INTRO_VIDEO','introVideoUrl','Intro-Video'):id==='countdown'?upload(id,'INTRO_AUDIO','introMusikUrl','Intro-Musik'):id==='announcements'?upload(id,'OUTRO_AUDIO','outroMusikUrl','Outro-Musik'):undefined}/>
   {id==='prizes'&&own.prizes.length>3&&<p>Weitere bestehende Preisplätze bleiben erhalten: {own.prizes.slice(3).join(' · ')}</p>}
   {id==='calendar'&&<p className="rounded-2xl bg-cyan-50 p-5 text-sm">Zwei öffentliche Kalender: nur Bingo oder alle Veranstaltungen. Private Termine erscheinen niemals.</p>}
  </FixedSlideForm>};
 });
 if(section==='outro')items.unshift({id:'raffle',title:'Gewinnerrunde',description:'Bingo-Platzierungen mit den Preisen aus dem Intro',status:'configured',panel:<FixedSlideForm readOnly={readOnly} busy={saving} previewHref={short(`/bingo/${gameId}/moderation`)} onDirtyChange={value=>dirtySlide('raffle',value)} action={async(_previous,data)=>{
  if(readOnly||saving)return {status:'error',message:'Speichern derzeit nicht möglich.'};setSaving(true);
  try{const c=insertionConfig(state,placement),enabled=data.get('enabled')==='on';const config={...c,winnerRoundEnabled:enabled,enabled:[...c.enabled.filter(id=>id!=='raffle'),...(enabled?['raffle' as const]:[])]};const result=await saveCeremony(gameId,state.revision,{kind:'configure',config:{...state.config,outro:config}});if(!result.success)return {status:'error',message:result.message};setState(result.state);onSaved?.(result.state);return {status:'success',message:'Gewinnerrunde gespeichert.'};}catch{return {status:'error',message:'Nicht gespeichert. Deine Eingaben bleiben erhalten.'};}finally{setSaving(false);}
 }}><FixedSlideEnabledField defaultEnabled={(own.winnerRoundEnabled??true)&&own.enabled.includes('raffle')}/><p>Preise aus dem Intro (Platz 1 zuerst): {state.config.prizes.filter(p=>p.trim()).join(' · ')||'Noch keine Preise gepflegt'}. Ohne Preise findet keine Gewinnerrunde statt.</p></FixedSlideForm>});
 return <FixedSlideEditor eyebrow="Bingo · Folien" title={label} description={readOnly?'Archivierter Bingoabend: nur Lesen.':'Dieselben Folien und Pflegefelder wie beim Quiz. Jede Folie wird einzeln gespeichert; die Vorschau verändert die laufende Präsentation nicht.'} initialItemId={items.some(item=>item.id===initialSlide)?initialSlide!:items[0].id} backHref={short(`/bingo/${gameId}`)} backLabel="Zurück zur Bingo-Vorbereitung" items={items}/>;
}
