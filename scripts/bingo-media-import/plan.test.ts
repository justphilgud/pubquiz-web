import test from 'node:test';
import assert from 'node:assert/strict';
import {planMediaImport,type Target} from './plan';
const targets:Target[]=Array.from({length:75},(_,i)=>({number:i+1,questionId:i+101,printed:`Begriff ${i+1}`,existingMedia:false}));
const file=(name:string)=>({name,sha256:'a'.repeat(64),bytes:10,valid:true});
test('numbered semantic targets survive arbitrary order; text is always read-only',()=>{
 const plan=planMediaImport([...targets].reverse(),[file('001.mp3'),file('046.jpg'),file('031.mp3')]);
 assert.equal(plan[0].questionId,101);assert.equal(plan[0].status,'READY_LOCAL');
 assert.equal(plan[45].status,'READY_LOCAL');assert.equal(plan[30].status,'READ_ONLY');
 assert.equal(plan[1].status,'MISSING');
});
test('ambiguous, corrupt, wrong-type and existing media never become automatic replacements',()=>{
 assert.equal(planMediaImport(targets,[file('001.mp3'),file('001.wav')])[0].status,'AMBIGUOUS');
 assert.equal(planMediaImport(targets,[{...file('001.mp3'),valid:false}])[0].status,'INVALID');
 assert.equal(planMediaImport(targets,[file('001.jpg')])[0].status,'INVALID');
 assert.equal(planMediaImport(targets.map(t=>({...t,existingMedia:true})),[file('001.mp3')])[0].status,'REVIEW_EXISTING');
 assert.throws(()=>planMediaImport(targets.map(t=>({...t,number:1})),[]));
});
