import {validMediaReceipt} from './mediaReceipt';
import assert from 'node:assert/strict';
import test from 'node:test';
import {initialMatchingEntries,parseMatchingSet,pixelSource,pixelVariants,type MatchingEntry} from '../preparation/matching';
import {specialAudience} from './specialAudience';
import {initialEventRun,applyEventRunEvent,currentEventRound,callContextData,parseEventCommand,type EventCommand} from './eventRun';
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const settings={motto:'Pixel',delaySeconds:0,imageSeconds:1};
function pixel():MatchingEntry {
 const sources=pixelVariants.map((variant,i)=>({questionId:99,revision:'a'.repeat(64),mediaId:i+1,variant,kind:'IMAGE' as const,assetId:id(i+80)}));
 return {number:1,text:'Private answer',keepNumber:false,sameText:false,answerKey:'custom',presentation:{kind:'MEDIA',source:sources[1]},pixelSources:sources};
}
test('pixel defaults to stage two and persists editorial stages independently of manual presentation',()=>{
 const e=pixel(),entries=initialMatchingEntries();entries[0]=e;
 const parsed=parseMatchingSet({version:2,name:'Pixel',publication:'HIDDEN',entries}).entries[0];
 assert.deepEqual(pixelSource(parsed),e.pixelSources![1]);
 assert.equal(specialAudience(settings,1,parsed,id(7)).media?.kind,'IMAGE');
 for(const initialPixelStage of [1,2,3] as const){
  const entry={...e,initialPixelStage};
  assert.equal(parseMatchingSet({version:2,name:'Pixel',publication:'HIDDEN',entries:[entry,...entries.slice(1)]}).entries[0].initialPixelStage,initialPixelStage);
  assert.ok(JSON.stringify(specialAudience(settings,1,entry,id(7))).includes(id(79+initialPixelStage)));
  for(const pixelStage of [3,1,'ORIGINAL',2,1] as const){
   const cue={id:id(8),drawId:id(9),action:'REPLAY' as const,at:1,sequence:1,restartId:id(8),position:0,pixelStage};
   const audience=specialAudience(settings,1,entry,id(7),cue);
   assert.ok(JSON.stringify(audience).includes(pixelSource(entry,pixelStage)!.assetId!));
   assert.doesNotMatch(JSON.stringify(audience),/Private answer|questionId|mediaId|answerKey/);
   assert.equal(entry.initialPixelStage,initialPixelStage);
  }
 }
 assert.throws(()=>parseMatchingSet({version:2,name:'Bad',publication:'HIDDEN',entries:[{...e,initialPixelStage:4},...entries.slice(1)]}));
 assert.throws(()=>parseMatchingSet({version:2,name:'Bad',publication:'HIDDEN',entries:[{...e,pixelSources:[{...e.pixelSources![0],questionId:100}]},...entries.slice(1)]}));
 assert.throws(()=>parseMatchingSet({version:2,name:'Bad',publication:'HIDDEN',entries:[{...e,pixelSources:[e.pixelSources![0],e.pixelSources![0]]},...entries.slice(1)]}));
});
test('direction, stop and arbitrary pixel switches are persisted without a new draw or changed call context',()=>{
 const frozen={id:id(1),label:'Media',target:25,issued:null,seriesIds:[id(2)],matching:{id:id(3),hash:'a'.repeat(64),publication:'HIDDEN' as const,special:settings}};
 let state=initialEventRun(id(4),id(5),frozen,1000),n=10;
 const send=(command:EventCommand)=>{state=applyEventRunEvent(state,{id:id(n++),at:2000+n,actorId:1,command:parseEventCommand(command)},[]);};
 send({kind:'draw',number:1});const draw=currentEventRound(state).draws[0],before=callContextData(state);
 for(const direction of ['FORWARD','REVERSE','FORWARD'] as const){send({kind:'playback',drawId:draw.id,action:'REPLAY',direction});assert.equal(state.playback?.direction,direction);assert.equal(state.playback?.position,0);assert.equal(state.playback?.restartId,state.playback?.id);}
 send({kind:'playback',drawId:draw.id,action:'STOP'});assert.equal(state.playback?.action,'STOP');assert.equal(state.playback?.position,0);
 for(const pixelStage of [3,1,'ORIGINAL',2,3] as const){send({kind:'playback',drawId:draw.id,action:'REPLAY',pixelStage});assert.equal(state.playback?.pixelStage,pixelStage);}
 assert.deepEqual(currentEventRound(state).draws,[draw]);assert.deepEqual(callContextData(state),before);
 assert.throws(()=>parseEventCommand({kind:'playback',drawId:draw.id,action:'REPLAY',direction:'FORWARD',pixelStage:1}));
 assert.throws(()=>parseEventCommand({kind:'playback',drawId:draw.id,action:'PLAY',pixelStage:1}));
 assert.throws(()=>parseEventCommand({kind:'playback',drawId:draw.id,action:'REPLAY',pixelStage:0}));
});

test('media confirmation accepts only the current cue and known status, never a command payload',()=>{assert.equal(validMediaReceipt({cueId:'current',status:'PLAYING'},'current'),true);for(const data of [{cueId:'old',status:'PLAYING'},{cueId:'current',status:'CONFIRMED_WIN'},{cueId:'current',status:'PLAYING',number:1},null])assert.equal(validMediaReceipt(data,'current'),false);});
