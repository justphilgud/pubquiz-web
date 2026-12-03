import assert from 'node:assert/strict';
import test from 'node:test';
import {initialMatchingEntries,type MatchingSet} from '../preparation/matching';
import {inspectFilmMusicConsolidation,assertApprovedFilmConflict} from './consolidation';
test('all 75 exact film/music groups and the expressly approved printed label conflict are checked',()=>{
 const entries=initialMatchingEntries(null);
 for(const e of entries.filter(e=>e.number<=75)){
  const n=e.number;e.keepNumber=false;e.sameText=false;e.text=n===38?'I Wanna Dance with Somebody':`Synthetic ${n}`;
  e.presentation=n>=31&&n<=45||n>=61?{kind:'SPEECH',source:{questionId:1000+n,revision:'a'.repeat(64),speech:{text:`Synthetic clue ${n}`,language:'nl',voiceId:'default',speed:1.2}}}:{kind:'MEDIA',source:{questionId:1000+n,mediaId:2000+n,revision:'b'.repeat(64),kind:n>=46?'IMAGE':'AUDIO',variant:n<=10?'music_original_audio':n<=20?'music_reverse_audio':n<=30?'question_audio':'pixel_stage_2_image'}};
 }
 const actual:MatchingSet={version:2,name:'Film und Musik',publication:'HIDDEN',entries},before=structuredClone(actual);
 for(const e of before.entries.filter(e=>e.number<=75)){e.presentation={kind:'TEXT',text:e.text};e.sameText=true;}
 before.entries[37].text='I Wanna Dance with Somebody (Who Loves Me)';before.entries[37].presentation={kind:'TEXT',text:before.entries[37].text};
 const plan=inspectFilmMusicConsolidation(before,actual);
 assert.deepEqual(plan.conflicts,[{number:38,before:'I Wanna Dance with Somebody (Who Loves Me)',printed:'I Wanna Dance with Somebody'}]);
 assert.throws(()=>assertApprovedFilmConflict(plan.conflicts,false));assert.doesNotThrow(()=>assertApprovedFilmConflict(plan.conflicts,true));
 assert.deepEqual(plan.groups,{original:10,reverse:10,eightBit:10,songSpeech:15,pixelStage2:15,filmSpeech:15});
 const wrong=structuredClone(actual);wrong.entries[45].presentation={kind:'MEDIA',source:{questionId:1046,mediaId:2046,revision:'b'.repeat(64),kind:'IMAGE',variant:'pixel_stage_1_image'}};
 assert.throws(()=>inspectFilmMusicConsolidation(before,wrong),/Kugel 46/);
 assert.throws(()=>assertApprovedFilmConflict([{number:39,before:'Other',printed:'Unexpected'}],true));
 assert.notEqual(plan.beforeHash,plan.roundHash);assert.equal(actual.entries[30].presentation.kind,'SPEECH');
});
