import test from 'node:test';
import assert from 'node:assert/strict';
import {initialMatchingEntries,type MatchingSet} from '../preparation/matching';
import {newContentQuestionIds} from './questionReferences';
test('new revisions require target authorization even when a question ID was previously retained',()=>{
 const entries=initialMatchingEntries(null);entries[0].sameText=false;entries[0].presentation={kind:'MEDIA',source:{questionId:11,mediaId:22,revision:'a'.repeat(64),variant:'music_original_audio',kind:'AUDIO'}};
 entries[1].sameText=false;entries[1].presentation={kind:'SPEECH',source:{questionId:33,revision:'b'.repeat(64),speech:{text:'Synthetic',language:'nl',voiceId:'default',speed:1.2}}};
 const old:MatchingSet={version:2,name:'Scope QA',publication:'HIDDEN',entries};
 assert.deepEqual(newContentQuestionIds(old,old),[]);assert.deepEqual(newContentQuestionIds(old,null),[11,33]);
 const changed=structuredClone(old);if(changed.entries[0].presentation.kind!=='MEDIA'||!changed.entries[0].presentation.source)throw Error('fixture');changed.entries[0].presentation.source.revision='c'.repeat(64);
 assert.deepEqual(newContentQuestionIds(changed,old),[11]);
 if(changed.entries[1].presentation.kind!=='SPEECH')throw Error('fixture');changed.entries[1].presentation.source.revision='d'.repeat(64);assert.deepEqual(newContentQuestionIds(changed,old),[11,33]);
 const reordered={...old,entries:[...old.entries].reverse()};assert.deepEqual(newContentQuestionIds(reordered,old),[]);
});
