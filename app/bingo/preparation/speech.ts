import {DEFAULT_SPEECH_SPEED,DEFAULT_SPEECH_VOICE} from '@/app/fragen/editor/speechDefaults';

/** Immutable question text, separate from the printed answer. No trimming or rewriting. */
export type BingoSpeech={text:string;language:string;voiceId:string;speed:number};
export type SpeechSource={questionId:number;revision:string;speech:BingoSpeech};
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
export function parseSpeech(value:unknown):BingoSpeech {
 if(!object(value)||Object.keys(value).sort().join()!=='language,speed,text,voiceId'||typeof value.text!=='string'||!value.text.trim()||value.text.length>20000||typeof value.language!=='string'||! /^[a-z]{2,3}(?:-[a-zA-Z0-9]{2,8})*$/.test(value.language)||typeof value.voiceId!=='string'||!value.voiceId||value.voiceId.length>300||typeof value.speed!=='number'||!Number.isFinite(value.speed)||value.speed<0.5||value.speed>2)throw Error('Vorlesetext oder Stimmeinstellungen sind ungültig.');
 return {text:value.text,language:value.language,voiceId:value.voiceId,speed:value.speed};
}
export function parseSpeechSource(value:unknown):SpeechSource {
 if(!object(value)||Object.keys(value).sort().join()!=='questionId,revision,speech'||!Number.isSafeInteger(value.questionId)||Number(value.questionId)<1||typeof value.revision!=='string'||! /^[a-f0-9]{64}$/.test(value.revision))throw Error('Vorlesequelle fehlt oder ist ungültig.');
 return {questionId:Number(value.questionId),revision:value.revision,speech:parseSpeech(value.speech)};
}
export function questionSpeech(config:unknown):BingoSpeech|null {
 if(!object(config)||!object(config.templateData))return null;
 const t=config.templateData;
 if(t.kind!=='TRANSLATION_READ_ALOUD'||t.voiceProvider&&t.voiceProvider!=='BROWSER')return null;
 try{return parseSpeech({text:t.translation,language:t.targetLanguage??'nl-NL',voiceId:t.voiceId??DEFAULT_SPEECH_VOICE,speed:t.speed??DEFAULT_SPEECH_SPEED});}catch{return null;}
}
