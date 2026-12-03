import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {initialMatchingEntries} from '../preparation/matching';

test('printed editor locks card labels but keeps media selection available until the round starts',async()=>{
 const bundle=await build({stdin:{contents:"import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';import Editor from './app/bingo/matching/MatchingEditor';export function render(data){return renderToStaticMarkup(React.createElement(Editor,{data}));}",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',loader:{'.module.css':'empty'},plugins:[{name:'editor-context',setup(api){
  api.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'fixture'}));
  api.onResolve({filter:/^\.\/actions$/},()=>({path:'actions',namespace:'fixture'}));
  api.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:path==='navigation'?"export const useRouter=()=>({refresh(){}});":"export async function saveMatching(){return {success:true}};export async function getPlannedMatchingSource(){return {success:false}};export async function getMatchingSource(){return {success:false}};export async function getMatchingTemplates(){return {success:true,items:[]}};export async function findMatchingSources(){return {success:true,items:[]}};"}));
 }}]});
 const runtime={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(createRequire(import.meta.url),runtime,runtime.exports);
 const render=(runtime.exports as {render:(data:unknown)=>string}).render;
 const data={gameId:'00000000-0000-4000-8000-000000000001',roundId:'00000000-0000-4000-8000-000000000002',title:'Test',label:'Runde',revision:1,printed:true,locked:false,sets:[],current:{version:2,name:'Weihnachten',publication:'HIDDEN',special:{motto:'Weihnachten',delaySeconds:3,imageSeconds:20},entries:initialMatchingEntries({entries:Array.from({length:75},(_,i)=>({number:i+1,text:`Begriff ${i+1}`}))})}};
 const html=render(data);
 assert.match(html,/Nummern, Kartenbegriffe und Prüfcodes bleiben fest/);
 assert.match(html,/<input[^>]*aria-label="Kugel 1: Zahl beibehalten"[^>]*disabled/);
 assert.match(html,/<input[^>]*aria-label="Kugel 1: Gleicher Text"[^>]*disabled/);
 assert.match(html,/<fieldset disabled=""><select[^>]*aria-label="Kartenantwort Kugel 1"/);
 assert.match(html,/<fieldset><div[^>]*><label[^>]*for="kind-1"/);
 assert.match(html,/Vor dem Rundenstart noch 75 Rätselzuordnungen/);
 assert.doesNotMatch(html,/Vor Kartendruck und Rundenstart/);
 const locked=render({...data,locked:true});
 assert.match(locked,/<fieldset disabled=""><div[^>]*><label[^>]*for="kind-1"/);
});
