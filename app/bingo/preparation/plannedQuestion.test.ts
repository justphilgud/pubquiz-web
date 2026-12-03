import assert from 'node:assert/strict';
import test from 'node:test';
import {clearPlannedQuestion,initialMatchingEntries,parseMatchingSet,printedMatchingText} from './matching';
import {matchingCompleteness} from '../matching/completeness';
import {specialEntryError,specialPrompt} from './specialBingo';

test('planning stores only a strict question reference, preserves labels and never reports playback readiness',()=>{
 const entries=initialMatchingEntries();entries[0]={...entries[0],text:'Santa Baby',keepNumber:false,sameText:false,presentation:{kind:'MEDIA',source:null},plannedQuestion:{questionId:17,revision:'a'.repeat(64)}};
 const value={version:2,name:'Weihnachten',publication:'HIDDEN',entries};
 const parsed=parseMatchingSet(value);assert.equal(printedMatchingText(parsed.entries[0]),'Santa Baby');
 assert.deepEqual(parsed.entries[0].plannedQuestion,entries[0].plannedQuestion);
 const ready=clearPlannedQuestion(parsed.entries[0]);assert.equal(ready.plannedQuestion,undefined);assert.ok(parsed.entries[0].plannedQuestion);assert.equal(printedMatchingText(ready),'Santa Baby');
 assert.ok(!matchingCompleteness(parsed.entries,false).complete.has(1));assert.ok(specialEntryError(parsed.entries[0]));
 for(const p of [{questionId:0,revision:'a'.repeat(64)},{questionId:17,revision:'stale'},{questionId:17,revision:'a'.repeat(64),mediaId:99}])assert.throws(()=>parseMatchingSet({...value,entries:[{...entries[0],plannedQuestion:p},...entries.slice(1)]}),/vorgemerkte/);
 assert.throws(()=>parseMatchingSet({...value,entries:[{...entries[0],presentation:{kind:'TEXT',text:'Santa Baby'}},...entries.slice(1)]}),/vorgemerkte/);
 assert.throws(()=>parseMatchingSet({...value,entries:[{...entries[0],plannedQuestion:undefined},...entries.slice(1)]}));
});

test('explicit SONG is supported for Christmas forward/reverse; existing default still asks for artist',()=>{
 for(const variant of ['music_original_audio','music_reverse_audio']){
  const entry={...initialMatchingEntries()[0],keepNumber:false,sameText:false,text:'Mistletoe',presentation:{kind:'MEDIA' as const,source:{questionId:17,mediaId:9,revision:'a'.repeat(64),kind:'AUDIO' as const,variant}}};
  assert.equal(specialEntryError({...entry,answerType:'SONG'}),null);assert.equal(specialPrompt({...entry,answerType:'SONG'}),'Gesucht: Songtitel');
  assert.match(specialPrompt(entry),/Künstler/);assert.match(specialEntryError({...entry,answerType:'PERSON'})!,/Songtitel/);
 }
});
