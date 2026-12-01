import assert from 'node:assert/strict';
import test from 'node:test';
import {questionSpeech,parseSpeechSource} from './speech';
import {initialMatchingEntries,parseMatchingSet,printedMatchingText,type MatchingEntry} from './matching';
import {samePrintedCardTerms} from './cardTerms';
import {specialEntryError} from './specialBingo';
import {specialAudience} from '../live/specialAudience';

test('thirty spoken riddles preserve exact text, explicit settings and frozen printed labels',()=>{
 const entries:MatchingEntry[]=initialMatchingEntries().map(e=>({...e,text:`Karte ${e.number}`,keepNumber:false,sameText:false,presentation:{kind:'TEXT' as const,text:`Karte ${e.number}`}}));
 const old={version:2,name:'Film und Musik',publication:'HIDDEN',entries};
 const changed=structuredClone(entries);
 for(const n of [...Array.from({length:15},(_,i)=>31+i),...Array.from({length:15},(_,i)=>61+i)]){
  const text=`  Rätsel ${n}\nZweite Zeile — unverändert!  `;
  const speech=questionSpeech({templateData:{kind:'TRANSLATION_READ_ALOUD',translation:text,targetLanguage:'de',voiceId:'default',speed:1}})!;
  assert.equal(speech.text,text);assert.equal(speech.speed,1);assert.equal(speech.voiceId,'default');
  changed[n-1]={...changed[n-1],answerType:n<46?'SONG':'FILM',presentation:{kind:'SPEECH',source:{questionId:1900+n,revision:'a'.repeat(64),speech}}};
 }
 const result=parseMatchingSet({...old,entries:changed});
 assert.equal(samePrintedCardTerms(old,result),true);
 assert.deepEqual(result.entries.map(printedMatchingText),entries.map(printedMatchingText));
 for(const e of result.entries.filter(e=>e.presentation.kind==='SPEECH')){
  assert.equal(specialEntryError(e),null);
  const audience=specialAudience({motto:'Thema',delaySeconds:3,imageSeconds:20},1,e,'game');
  const serialized=JSON.stringify(audience);
  assert.equal(audience.media?.kind,'SPEECH');assert.ok(!serialized.includes('Karte '));
  assert.ok(!serialized.includes('questionId'));assert.ok(!serialized.includes('revision'));assert.ok(!serialized.includes('answer'));
 }
});
test('strict spoken sources reject forged fields, invalid settings and empty text; defaults apply only when absent',()=>{
 const value={questionId:1,revision:'a'.repeat(64),speech:{text:' Text\n ',language:'de',voiceId:'default',speed:1}};
 assert.deepEqual(parseSpeechSource(value),value);
 for(const invalid of [{...value,mediaId:9},{...value,questionId:0},{...value,revision:'old'},...['', ' '.repeat(3), 'x'.repeat(20001)].map(text=>({...value,speech:{...value.speech,text}})),...[0,3,NaN].map(speed=>({...value,speech:{...value.speech,speed}}))])assert.throws(()=>parseSpeechSource(invalid));
 assert.equal(questionSpeech({templateData:{kind:'OTHER',translation:'Text'}}),null);
 const defaults=questionSpeech({templateData:{kind:'TRANSLATION_READ_ALOUD',translation:'Text'}})!;
 assert.equal(defaults.voiceId,'auto:nl-NL');assert.equal(defaults.speed,1.2);
 assert.equal(questionSpeech({templateData:{kind:'TRANSLATION_READ_ALOUD',translation:'Text',speed:99}}),null);
});
