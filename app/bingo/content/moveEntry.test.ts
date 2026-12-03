import assert from 'node:assert/strict';
import test from 'node:test';
import {initialMatchingEntries} from '../preparation/matching';
import {moveMatchingEntry} from './moveEntry';

test('cross-category swap moves complete contents and retains all fixed numbers and original',()=>{
 const entries=initialMatchingEntries(null);
 entries[11]={...entries[11],keepNumber:false,sameText:false,text:'Original label',answerKey:'field:4',answerType:'SONG',presentation:{kind:'MEDIA',source:{questionId:11,mediaId:22,revision:'a'.repeat(64),assetId:'00000000-0000-4000-8000-000000000001',kind:'AUDIO',variant:'music_reverse_audio'}}};
 entries[37]={...entries[37],keepNumber:false,sameText:false,text:'Speech label',answerKey:'custom',answerType:'FILM',presentation:{kind:'SPEECH',source:{questionId:44,revision:'b'.repeat(64),speech:{text:'  Unchanged words\nSecond line',language:'nl',voiceId:'default',speed:1.2}}}};
 const before=structuredClone(entries),moved=moveMatchingEntry(entries,12,38);
 assert.equal(moved.effect,'swap');assert.deepEqual(moved.entries[37],{...before[11],number:38});assert.deepEqual(moved.entries[11],{...before[37],number:12});
 assert.deepEqual(entries,before);assert.deepEqual(moved.entries.map(e=>e.number),Array.from({length:90},(_,i)=>i+1));
 assert.deepEqual(moveMatchingEntry(moved.entries,12,38).entries,before);
 for(let i=0;i<90;i++)if(i!==11&&i!==37)assert.deepEqual(moved.entries[i],before[i]);
});
test('empty target is a move; inactive saved alternatives remain occupied and swap',()=>{
 const entries=initialMatchingEntries(null);entries[0]={...entries[0],text:'Filled',presentation:{kind:'TEXT',text:'Question'},keepNumber:false};
 const moved=moveMatchingEntry(entries,1,75);assert.equal(moved.effect,'move');assert.deepEqual(moved.entries[0],initialMatchingEntries(null)[0]);assert.equal(moved.entries[74].text,'Filled');
 entries[74]={...entries[74],text:'Inactive saved answer'};assert.equal(moveMatchingEntry(entries,1,75).effect,'swap');
 assert.throws(()=>moveMatchingEntry(entries,1,76));assert.throws(()=>moveMatchingEntry(entries,0,3));
});
