import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_SPEECH_VOICE,DEFAULT_SPEECH_SPEED,preferredDutchVoice} from './speechDefaults';
import {getDefaultQuestionTemplateData,parseQuestionTemplateData} from './templates/questionTemplateData';
import {questionTemplateIds} from './templates/questionTemplateRegistry';

test('Dutch preference prefers nl-NL, permits Dutch regional voices and never substitutes another language',()=>{
 const belgian={lang:'nl-BE'},dutch={lang:'nl-NL'},german={lang:'de-DE'};
 assert.equal(preferredDutchVoice([german,belgian,dutch]),dutch);
 assert.equal(preferredDutchVoice([german,belgian]),belgian);
 assert.equal(preferredDutchVoice([german]),null);
});
test('new defaults use Dutch speech and 1.2 without translating stored text or changing explicit settings',()=>{
 const defaults=getDefaultQuestionTemplateData(questionTemplateIds.translationReadAloud);
 assert.ok(defaults?.kind==='TRANSLATION_READ_ALOUD');
 assert.equal(defaults.voiceId,DEFAULT_SPEECH_VOICE);assert.equal(defaults.speed,DEFAULT_SPEECH_SPEED);
 const existing={...defaults,voiceId:'saved-de-voice',speed:0.8,translation:'Unveränderter deutscher Text'};
 const parsed=parseQuestionTemplateData(existing,questionTemplateIds.translationReadAloud,false);
 assert.ok(parsed?.kind==='TRANSLATION_READ_ALOUD');
 assert.equal(parsed.voiceId,'saved-de-voice');assert.equal(parsed.speed,0.8);assert.equal(parsed.translation,existing.translation);
});
