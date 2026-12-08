import assert from 'node:assert/strict';
import test from 'node:test';
import {initialMatchingEntries,type MatchingEntry,type MatchingSource} from '../preparation/matching';
import {specialAudience} from './specialAudience';
import {assertRoundPlayback,currentRoundMedia} from './currentRoundMedia';

const settings={motto:'Film und Musik',delaySeconds:0,imageSeconds:20};
function source(id:number,kind:MatchingSource['kind'],variant:string):MatchingSource{
 return {questionId:id,mediaId:id,kind,variant,assetId:`00000000-0000-4000-8000-${String(id).padStart(12,'0')}`,revision:'a'.repeat(64)};
}
test('balls 31–45 project the current audio on draw and replay without changing frozen answers',()=>{
 for(const old of initialMatchingEntries().slice(30,45)){
  const frozen:MatchingEntry={...old,keepNumber:false,sameText:false,text:`Song ${old.number}`,answerType:'SONG',
   presentation:{kind:'MEDIA',source:source(old.number,'AUDIO','lyrics_tts_audio')}};
  const audio=source(100+old.number,'AUDIO','music_original_audio');
  const current:MatchingEntry={...frozen,answerKey:'answer:500',presentation:{kind:'MEDIA',source:audio}};
  const entry=currentRoundMedia(frozen,current,true);
  const replay={kind:'playback',action:'REPLAY',drawId:'synthetic-draw'} as const;
  assertRoundPlayback(entry,replay,true);
  for(const playback of [undefined,{...replay,id:'replay',position:0,restartId:'replay',at:10,sequence:2}]){
   const output=specialAudience(settings,1,entry,'content-workspace',playback);
   assert.equal(output.media?.kind,'AUDIO');
   assert.match(JSON.stringify(output),new RegExp(audio.assetId!));
   assert.doesNotMatch(JSON.stringify(output),new RegExp(frozen.text));
  }
  assert.equal(entry.answerKey,frozen.answerKey);
  assert.equal(currentRoundMedia(frozen,{...current,text:'Different card term'},true),frozen);
  assert.equal(currentRoundMedia(frozen,{...current,presentation:{kind:'MEDIA',source:{...audio,assetId:undefined}}},true),frozen);
 }
});
test('existing pixel rows use available current assets, with stage two as the next draw default',()=>{
 const media=[1,2,3].map(stage=>source(40+stage,'IMAGE',`pixel_stage_${stage}_image`));
 const frozen:MatchingEntry={...initialMatchingEntries()[45],text:'Kevin',keepNumber:false,answerType:'PERSON',presentation:{kind:'MEDIA',source:media[1]}};
 const selected=currentRoundMedia(frozen,{...frozen,pixelSources:media,initialPixelStage:2},true);
 for(const pixelStage of [1,3,2] as const){
  const command={kind:'playback',action:'REPLAY',drawId:'synthetic-draw',pixelStage} as const;
  assertRoundPlayback(selected,command,true);
  assertRoundPlayback(selected,command,false);
  assert.match(JSON.stringify(specialAudience(settings,1,selected,'content-workspace',{...command,id:'cue',sequence:1,at:1,position:0,restartId:'cue'})),new RegExp(media[pixelStage-1].assetId!));
 }
 assert.match(JSON.stringify(specialAudience(settings,1,selected,'content-workspace')),new RegExp(media[1].assetId!));
 assert.throws(()=>assertRoundPlayback(frozen,{kind:'playback',action:'REPLAY',drawId:'synthetic-draw',pixelStage:1},true),/PIXEL_STAGE_UNAVAILABLE/);
});
