import test from 'node:test';
import assert from 'node:assert/strict';
import {printedCardTerms,samePrintedCardTerms} from './cardTerms';
import {initialMatchingEntries,parseMatchingSet} from './matching';
import {parseTermSet} from './termSet';

test('printed labels survive later media and source revisions without changing numeric identity',()=>{
 const terms=parseTermSet({version:1,name:'Weihnachten',publication:'HIDDEN',entries:Array.from({length:75},(_,i)=>({number:i+1,text:`Begriff ${i+1}`}))});
 const entries=initialMatchingEntries(terms);
 const media=parseMatchingSet({version:2,name:'Fertige Medien',publication:'HIDDEN',special:{motto:'Weihnachten',delaySeconds:3,imageSeconds:20},entries:entries.map(e=>e.number<=75?{...e,sameText:false,answerType:'SONG',presentation:{kind:'MEDIA',source:{questionId:1,revision:'a'.repeat(64),mediaId:e.number,variant:'lyrics_tts_audio',kind:'AUDIO'}}}:e)});
 assert.ok(samePrintedCardTerms(terms,media));
 assert.equal(printedCardTerms(media)?.length,75);
 const changed=structuredClone(media);changed.entries[0].text='Andere Lösung';
 assert.equal(samePrintedCardTerms(terms,changed),false);
 const swapped=structuredClone(media);[swapped.entries[0].text,swapped.entries[1].text]=[swapped.entries[1].text,swapped.entries[0].text];
 assert.equal(samePrintedCardTerms(media,swapped),false);
 const alternate=structuredClone(media);alternate.entries[89].text='Alternative außerhalb des 75er-Spiels';
 assert.ok(samePrintedCardTerms(media,alternate));
 assert.equal(samePrintedCardTerms(null,media),false);
 assert.ok(samePrintedCardTerms(null,undefined));
});

test('incomplete or ambiguous printed mappings fail closed',()=>{
 assert.throws(()=>printedCardTerms({version:1,entries:[]}));
 const entries=initialMatchingEntries();
 entries[0]={...entries[0],keepNumber:false,sameText:false,text:'1',presentation:{kind:'TEXT',text:'Frage'}};
 assert.throws(()=>samePrintedCardTerms(null,{version:2,name:'Ungültig',publication:'HIDDEN',entries:entries.slice(1)}));
});
