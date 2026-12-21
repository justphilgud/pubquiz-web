'use client';

import {useMediaReceipt} from './mediaReceipt';
import {useEffect,useState} from 'react';

import {PlayIcon,PauseIcon,ArrowPathIcon,LightBulbIcon} from '@heroicons/react/24/solid';

import {IconButton} from '@/components/ui';

import {pixelSource,matchingVariantLabel,printedMatchingText,type MatchingEntry} from '../preparation/matching';

import {MatchingPreview} from '../matching/SourcePicker';

import type {BingoPlayback,EventCommand} from './eventRun';

export default function MatchingModeration({gameId,runId,number,entry,drawId,publication,revealed,disabled,onCommand,special=false,playback,notes,hintVisible}:{notes?:string|null;hintVisible?:boolean;playback?:BingoPlayback;special?:boolean;gameId:string;runId:string;number:number|null;entry:MatchingEntry|null;drawId?:string;publication:string;revealed:boolean;disabled:boolean;onCommand:(command:EventCommand)=>void}){

 const receipt=useMediaReceipt(runId,playback?.id);
 const [preview,setPreview]=useState<{number:number;entry:MatchingEntry}|null>(null);

 useEffect(()=>{if(number===null)return;const controller=new AbortController(),timer=setTimeout(()=>{void fetch(`/api/bingo/matching/${gameId}/content?run=${runId}&number=${number}`,{signal:controller.signal}).then(async r=>{if(r.ok){const value:MatchingEntry=await r.json();if(!controller.signal.aborted)setPreview({number,entry:value});}}).catch(()=>{});},250);return()=>{clearTimeout(timer);controller.abort();};},[gameId,runId,number]);

 const selected=number!==null?preview?.number===number?preview.entry:null:entry;

 const liveSource=entry?.presentation.kind==='MEDIA'?entry.presentation.source:null;

 const music=!!liveSource&&['music_original_audio','music_reverse_audio'].includes(liveSource.variant);

 const transport=drawId&&(entry?.presentation.kind==='SPEECH'||liveSource?.kind==='AUDIO'||liveSource?.kind==='VIDEO')?<div className="flex flex-wrap gap-2"><IconButton icon={PlayIcon} label="Präsentationsmedium starten / fortsetzen" disabled={disabled} onClick={()=>onCommand({kind:'playback',drawId,action:'PLAY'})}/><IconButton icon={PauseIcon} label="Präsentationsmedium pausieren" disabled={disabled} onClick={()=>onCommand({kind:'playback',drawId,action:'PAUSE'})}/><IconButton icon={ArrowPathIcon} label="Präsentationsmedium erneut abspielen" disabled={disabled} onClick={()=>onCommand({kind:'playback',drawId,action:'REPLAY'})}/></div>:null;
 const audioControls=drawId&&music?<div className="space-y-2" aria-label="Audiosteuerung"><div className="flex flex-wrap gap-2">{(['FORWARD','REVERSE'] as const).map(direction=><button type="button" key={direction} disabled={disabled} aria-pressed={playback?.direction===direction&&playback.action!=='STOP'} onClick={()=>onCommand({kind:'playback',drawId,action:'REPLAY',direction})}>{direction==='FORWARD'?'Vorwärts abspielen':'Rückwärts abspielen'}</button>)}<button type="button" disabled={disabled} onClick={()=>onCommand({kind:'playback',drawId,action:'STOP'})}>Stopp</button></div><p role="status">{receipt??(playback?.action==='STOP'?'Stopp angefordert':playback?.direction?`${playback.direction==='FORWARD'?'Vorwärts':'Rückwärts'} angefordert`:'Konfigurierte Erstwiedergabe')} · Ausgabe im Präsentationsfenster. Dort muss Audio aktiviert sein. Statusbestätigung gilt für Fenster im selben Browser.</p></div>:null;

 const hintText=entry?.hintText??notes;
 const hint=drawId&&(notes||hintText||hintVisible)?<div className="space-y-2">{notes&&<p>Moderationsnotizen: {notes}</p>}{entry?.hintText&&<p>Hinweis: {entry.hintText}</p>}{(hintText||hintVisible)&&<IconButton icon={LightBulbIcon} label={hintVisible?'Hinweis ausblenden':'Hinweis anzeigen'} title={hintVisible?'Hinweis ausblenden':'Hinweis anzeigen'} aria-pressed={Boolean(hintVisible)} disabled={disabled} onClick={()=>onCommand({kind:'hint',drawId,text:hintVisible?null:hintText??null})}/>}</div>:null;
 const pixel=liveSource?.variant.startsWith('pixel_')&&entry&&drawId?<div aria-label="Pixelsteuerung" className="space-y-2"><div className="flex flex-wrap gap-2">{([1,2,3,'ORIGINAL'] as const).map(stage=><button type="button" key={stage} disabled={disabled||!pixelSource(entry,stage)?.assetId} aria-pressed={(playback?.pixelStage??entry.initialPixelStage??2)===stage} onClick={()=>onCommand({kind:'playback',drawId,action:'REPLAY',pixelStage:stage})}>{stage==='ORIGINAL'?'Originalbild anzeigen':`Stufe ${stage}`}</button>)}</div><p>Fehlende Bildstufen in Content → Bingo über „Verfügbare Pixelstufen ergänzen“ vorbereiten und speichern. Originalbild ohne Lösungstext.</p></div>:null;
 if(special)return <section aria-label="Sonderbingo-Steuerung"><p>Rätsellösungen bleiben in der Vorbereitung und auf den Karten.</p>{pixel??audioControls??<button type="button" disabled={disabled||!drawId||!entry||entry.keepNumber||(entry.presentation.kind!=='MEDIA'&&entry.presentation.kind!=='SPEECH')||!entry.presentation.source} onClick={()=>{if(drawId)onCommand({kind:'playback',drawId,action:'REPLAY'});}}>Rätsel erneut zeigen/abspielen</button>}{transport}{hint}</section>;

 if(!selected)return <p>Zuordnung wird bei Bedarf geladen.</p>;

 const source=selected.presentation.kind==='MEDIA'?selected.presentation.source:null;

 return <section aria-label="Matching-Inhalt" className="space-y-2"><p>Kugel {selected.number} · Kartenbeschriftung: <strong>{printedMatchingText(selected)}</strong></p><p>Präsentation: {selected.keepNumber?selected.number:selected.presentation.kind==='TEXT'?selected.presentation.text:selected.presentation.kind==='SPEECH'?'Vorlesen':source?matchingVariantLabel(source.variant):'Medium fehlt'}</p>

 {!selected.keepNumber&&source&&<details><summary>Medium in der Moderation prüfen</summary><MatchingPreview kind={source.kind} url={`/api/bingo/matching/${gameId}/assets/${source.assetId}`}/></details>}

 {number===null&&(pixel??audioControls)}{number===null&&music&&transport}{hint}

 {number===null&&!music&&drawId&&!selected.keepNumber&&(selected.presentation.kind==='SPEECH'||source&&source.kind!=='IMAGE')&&<div className="flex flex-wrap gap-2"><IconButton icon={PlayIcon} label="Präsentationsmedium starten" disabled={disabled} onClick={()=>onCommand({kind:'playback',drawId,action:'PLAY'})}/><IconButton icon={PauseIcon} label="Präsentationsmedium pausieren" disabled={disabled} onClick={()=>onCommand({kind:'playback',drawId,action:'PAUSE'})}/><IconButton icon={ArrowPathIcon} label="Präsentationsmedium erneut abspielen" disabled={disabled} onClick={()=>onCommand({kind:'playback',drawId,action:'REPLAY'})}/></div>}

 {number===null&&drawId&&publication==='HIDDEN'&&!revealed&&<button type="button" disabled={disabled} onClick={()=>onCommand({kind:'reveal',drawId})}>Begriff auflösen</button>}</section>;

}
