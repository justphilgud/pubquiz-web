import test from 'node:test';
import assert from 'node:assert/strict';
import {initialMatchingEntries,type MatchingEntry} from '../preparation/matching';
import {matchingCompleteness,filterMatchingEntries} from './completeness';

const entries=()=>initialMatchingEntries(null);
const media=(entry:MatchingEntry):MatchingEntry=>({...entry,keepNumber:false,text:'Titel',answerKey:'custom',presentation:{kind:'MEDIA',source:{questionId:1,mediaId:1,revision:'a'.repeat(64),variant:'music_bitcrush_audio',kind:'AUDIO'}},answerType:'SONG'});

test('special readiness uses the start validator; text-only is not a recording',()=>{
 const draft=entries();draft[0]=media(draft[0]);
 const result=matchingCompleteness(draft,true);
 assert.equal(result.count,1);assert.equal(result.open,74);
 draft[0]={...draft[0],text:''};assert.equal(matchingCompleteness(draft,true).count,0);
});
test('regular text remains supported and 76–90 never inflate the 75-ball count',()=>{
 const draft=entries();assert.equal(matchingCompleteness(draft,false).count,75);
 assert.equal(filterMatchingEntries(draft,draft,matchingCompleteness(draft,false).complete,'COMPLETE').length,75);
});
test('completed unsaved row survives open filter until successful save; failed save keeps baseline',()=>{
 const saved=entries(),draft=entries();draft[0]=media(draft[0]);
 const complete=matchingCompleteness(draft,true).complete;
 assert.equal(filterMatchingEntries(draft,saved,complete,'OPEN').length,75);
 assert.equal(filterMatchingEntries(draft,draft,complete,'OPEN').length,74);
 assert.equal(filterMatchingEntries(draft,saved,complete,'OPEN')[0].number,1);
 assert.deepEqual(filterMatchingEntries(draft,draft,complete,'COMPLETE').map(e=>e.number),[1]);
 assert.equal(draft.length,90);assert.equal(saved[0].keepNumber,true);
});
test('an unsaved invalidation remains visible even under complete filter',()=>{
 const saved=entries(),draft=entries();draft[0]=media(draft[0]);draft[0].text='';
 assert.equal(filterMatchingEntries(draft,saved,matchingCompleteness(draft,true).complete,'COMPLETE').some(e=>e.number===1),true);
});
