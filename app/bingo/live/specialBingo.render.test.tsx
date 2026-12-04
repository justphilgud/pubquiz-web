import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import CardCheckView from './CardCheckView';
import {generateCard,evaluateCard} from '../core/cards';
import {initialMatchingEntries,parseMatchingSet} from '../preparation/matching';
import {build} from 'esbuild';
import {createRequire} from 'node:module';

test('actual special moderation hides current card answers while ordinary matching retains them',async()=>{
 const bundle=await build({stdin:{contents:"export {default} from './app/bingo/live/MatchingModeration';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'unused-preview',setup(b){b.onResolve({filter:/matching\/SourcePicker$/},()=>({path:'preview',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:'export const MatchingPreview=()=>null;'}));}}]});
 const runtime={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(createRequire(import.meta.url),runtime,runtime.exports);
 const Component=(runtime.exports as {default:typeof import('./MatchingModeration').default}).default;
 const entry={...initialMatchingEntries()[0],keepNumber:false,text:'Geheime Kartenlösung',presentation:{kind:'MEDIA' as const,source:{questionId:1,revision:'a'.repeat(64),mediaId:1,variant:'music_original_audio',kind:'AUDIO' as const,assetId:'11111111-1111-4111-8111-111111111111'}}};
 const props={gameId:'game',runId:'run',number:null,entry,drawId:'draw',publication:'HIDDEN',revealed:false,disabled:false,onCommand:()=>{}};
 const special=renderToStaticMarkup(<Component {...props} special={true}/>);
 assert.match(special,/Vorwärts abspielen/);assert.match(special,/Rückwärts abspielen/);assert.match(special,/Stopp/);assert.doesNotMatch(special,/Geheime Kartenlösung|Begriff auflösen|Medium in der Moderation prüfen/);
 assert.match(renderToStaticMarkup(<Component {...props} special={false}/>),/Geheime Kartenlösung/);
});

test('special proof shows full frozen terms, drawn markers, winning rows and unchanged numerical evaluation',()=>{
 const card={...generateCard('card',()=>0),code:'BG-CARD',ordinal:1,terms:parseMatchingSet({version:2,name:'Film',publication:'HIDDEN',entries:initialMatchingEntries().map(e=>({...e,keepNumber:false,sameText:false,text:`Langer Begriff ${e.number}`,presentation:{kind:'TEXT',text:'Nicht auf der Karte'}}))})};
 const draws=card.cells[0].map((number,i)=>({id:`d${i}`,number:number!,position:i+1}));
 const check={id:'check',cardId:card.id,roundId:'round',at:1000,throughPosition:5,draws,original:evaluateCard(card.cells,draws.map(d=>d.number))};
 const html=renderToStaticMarkup(<CardCheckView card={card} check={check} correctedDraws={draws}/>);
 assert.match(html,/Langer Begriff/);assert.match(html,/aria-label="markiert"/);assert.equal((html.match(/data-winning-line="true"/g)??[]).length,5);
 assert.doesNotMatch(html,/Nicht auf der Karte/);assert.equal(check.original.lines.length,1);
});
