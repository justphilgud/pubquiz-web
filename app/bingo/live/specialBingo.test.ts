import assert from 'node:assert/strict';
import test from 'node:test';
import {initialMatchingEntries,parseMatchingSet,type MatchingEntry} from '../preparation/matching';
import {parseSpecialBingo,specialEntryError,specialPrompt} from '../preparation/specialBingo';
import {specialAudience} from './specialAudience';
import {initialEventRun,applyEventRunEvent,currentEventRound,callContextData,type EventCommand} from './eventRun';
import {parseRoundSnapshot} from './roundSnapshot';
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
const settings={motto:'Film & Musik',delaySeconds:3,imageSeconds:20};
export const specialEntry=(variant:string,kind:'AUDIO'|'IMAGE'='AUDIO'):MatchingEntry=>({number:1,text:'Geheime Lösung',keepNumber:false,sameText:false,answerKey:'custom',presentation:{kind:'MEDIA',source:{questionId:123,revision:'a'.repeat(64),mediaId:321,assetId:id(99),variant,kind}}});

test('special settings are opt-in, strictly validated and frozen without rewriting old sets',()=>{
 const entries=initialMatchingEntries(),old={version:2,name:'Alt',publication:'HIDDEN',entries};
 assert.deepEqual(parseMatchingSet(old),old);
 assert.deepEqual(parseMatchingSet({...old,special:settings}).special,settings);
 for(const bad of [{...settings,delaySeconds:-1},{...settings,imageSeconds:0},{...settings,delaySeconds:1.5},{...settings,motto:''},{...settings,url:'https://example.com'}])assert.throws(()=>parseSpecialBingo(bad));
 const frozen={id:id(1),label:'Runde 1',target:30,issued:null,seriesIds:[id(2)],matching:{id:id(3),hash:'a'.repeat(64),publication:'HIDDEN',special:settings}};
 assert.deepEqual(parseRoundSnapshot(frozen).matching?.special,settings);
 assert.throws(()=>parseRoundSnapshot({...frozen,matching:{...frozen.matching,special:{...settings,imageSeconds:0}}}));
});

test('six real media slots have safe prompts, no number, answer, filename or source metadata in audience data',()=>{
 for(const [variant,kind,prompt] of [['music_original_audio','AUDIO','Künstler'],['music_reverse_audio','AUDIO','Künstler'],['music_bitcrush_audio','AUDIO','Songtitel'],['lyrics_tts_audio','AUDIO','Songtitel'],['pixel_result_image','IMAGE','Person'],['question_audio','AUDIO','Filmtitel']] as const){
  const entry=specialEntry(variant,kind);assert.equal(specialEntryError(entry),null);assert.match(specialPrompt(entry),new RegExp(prompt));
  const projected=specialAudience(settings,1,entry,id(5));assert.equal(projected.media?.kind,kind);
  assert.doesNotMatch(JSON.stringify(projected),/Geheime|questionId|mediaId|answerKey|number|revision/);
 }
 assert.ok(specialEntryError({...specialEntry('question_audio'),keepNumber:true}));
 assert.ok(specialEntryError(specialEntry('music_reverse_audio','IMAGE')));
 for(const variant of ['pixel_stage_3_image','pixel_stage_2_image','pixel_stage_1_image'])assert.equal(specialEntryError(specialEntry(variant,'IMAGE')),null);
 assert.ok(specialEntryError(specialEntry('pixel_original_image','IMAGE')));
});

test('automatic cue and replay preserve numeric draws, checks, context and round boundaries',()=>{
 const frozen=parseRoundSnapshot({id:id(1),label:'Runde',target:30,issued:null,seriesIds:[id(2)],matching:{id:id(3),hash:'a'.repeat(64),publication:'HIDDEN',special:settings}});
 let state=initialEventRun(id(4),id(5),frozen,1000),n=10;
 const send=(command:EventCommand)=>{state=applyEventRunEvent(state,{id:id(n++),at:2000+n,actorId:1,command},[]);};
 send({kind:'draw',number:7});const draw=currentEventRound(state).draws[0],before=callContextData(state);
 assert.equal(state.playback?.drawId,draw.id);assert.equal(state.playback?.action,'PLAY');
 send({kind:'playback',drawId:draw.id,action:'REPLAY'});assert.equal(state.playback?.position,0);assert.deepEqual(callContextData(state),before);assert.equal(currentEventRound(state).draws.length,1);assert.equal(state.checks,undefined);
 send({kind:'draw',number:8});assert.notEqual(state.playback?.drawId,draw.id);
 assert.throws(()=>send({kind:'playback',drawId:draw.id,action:'REPLAY'}),/MEDIA_CONTEXT_CHANGED/);
 const latest=currentEventRound(state).draws.at(-1)!;send({kind:'correct',drawId:latest.id,number:9,reason:'Korrektur'});assert.equal(state.playback,undefined);
 send({kind:'closeRound'});assert.equal(state.playback,undefined);
});
