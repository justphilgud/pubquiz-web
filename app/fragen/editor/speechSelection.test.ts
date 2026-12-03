import assert from 'node:assert/strict';
import test from 'node:test';
import {selectedSpeech} from './speechSelection';
import {parseQuestionTemplateData,getQuestionTemplateValidationIssue} from './templates/questionTemplateData';
import {normalizeQuestionTemplateConfig} from './pixelTemplateConfig';
import {questionSpeech} from '@/app/bingo/preparation/speech';
const base={kind:'TRANSLATION_READ_ALOUD' as const,originalText:'Deutsche Filmbeschreibung unverändert.',translation:'',sourceLanguage:'de',targetLanguage:'de',voiceProvider:'BROWSER' as const,voiceId:'default',speed:1.2};
const template='uebersetzt_vorgelesen';
test('German original-only question validates and Quiz/Bingo use exactly the selected text',()=>{
 const value={...base,speechSource:'ORIGINAL' as const};
 const parsed=parseQuestionTemplateData(value,template,true);assert.ok(parsed?.kind==='TRANSLATION_READ_ALOUD');
 assert.deepEqual(selectedSpeech(parsed),{text:base.originalText,language:'de'});
 assert.deepEqual(questionSpeech({templateData:parsed}),{text:base.originalText,language:'de',voiceId:'default',speed:1.2});
 assert.equal(getQuestionTemplateValidationIssue(value,template),null);
 assert.equal(parsed.translation,'');
});
test('legacy defaults to translation; only selected text is mandatory; no fallback or rewrite',()=>{
 const value={...base,originalText:'',translation:'  Twee regels\nblijven exact.  ',targetLanguage:'nl'};
 const parsed=parseQuestionTemplateData(value,template,true);assert.ok(parsed?.kind==='TRANSLATION_READ_ALOUD');
 assert.equal(selectedSpeech(parsed).text,value.translation);assert.equal(parsed.speechSource,undefined);
 assert.equal(parseQuestionTemplateData({...value,speechSource:'ORIGINAL'},template,true),null);
 assert.match(getQuestionTemplateValidationIssue({...value,speechSource:'ORIGINAL'},template)!.message,/ausgewählte Originaltext fehlt/);
 assert.match(getQuestionTemplateValidationIssue({...base,originalText:'exists'},template)!.message,/Übersetzungstext fehlt/);
 assert.equal(parseQuestionTemplateData({...value,speechSource:'unknown'},template,false),null);
});
test('pure speech never fails on unrelated Pixel duration limits; Pixel still validates them',()=>{
 const config={stageDurationsSeconds:{stage1:0,stage2:0,stage3:0},templateData:{...base,speechSource:'ORIGINAL'}};
 for(const pixel of [null,'irrelevant',{stage1:NaN},config.stageDurationsSeconds])assert.ok(normalizeQuestionTemplateConfig({...config,stageDurationsSeconds:pixel,createPixelQuestionByAnswer:'irrelevant'},template));
 assert.equal(normalizeQuestionTemplateConfig({stageDurationsSeconds:config.stageDurationsSeconds},'pixelbild'),null);
});
