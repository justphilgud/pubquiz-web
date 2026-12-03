import test from 'node:test';
import assert from 'node:assert/strict';
import {planChristmasQuestions} from './christmasPreparation';
import {initialMatchingEntries,type MatchingSet} from '../preparation/matching';
import {questionTemplateDefinitions} from '@/app/fragen/editor/templates/questionTemplates';
test('18 independent Christmas drafts: 17 forward, Mistletoe reverse; working number is not ball number',()=>{
 const entries=initialMatchingEntries().map(e=>({...e,text:`Printed ${e.number}`,keepNumber:false,sameText:false}));
 const current:MatchingSet={version:2,name:'Weihnachten',publication:'HIDDEN',entries};const before=structuredClone(current);
 const source=Array.from({length:75},(_,i)=>({ball:75-i,workingNumber:i+1,questionId:1800+i,solution:`Full solution ${i+1}`}));
 const plan=planChristmasQuestions(current,source);assert.equal(plan.length,18);assert.equal(plan.filter(p=>p.variant==='question_audio').length,17);
 for(const p of plan)assert.ok(questionTemplateDefinitions.find(t=>t.id===p.templateCode)?.mediaSlots.some(s=>s.slotKey===p.variant&&s.required),'planned slot must be a real required slot of its question template');
 const reverse=plan.find(p=>p.workingNumber===33)!;assert.equal(reverse.ball,43);assert.equal(reverse.printed,'Printed 43');assert.equal(reverse.variant,'music_reverse_audio');
 assert.ok(plan.every(p=>p.requiresIndependentQuestion&&p.mediaStatus==='AWAITING_USER_UPLOAD'));assert.ok(!plan.some(p=>p.workingNumber>=46));assert.deepEqual(current,before);
 assert.throws(()=>planChristmasQuestions(current,[...source.slice(0,74),source[0]]),/eindeutige/);
});
