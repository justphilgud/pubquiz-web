import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {spawn,execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {waitForChromeEndpoint} from '../../../scripts/testing/chrome-endpoint';

const fixture=String.raw`
import React from 'react';
import Editor from './app/bingo/matching/MatchingEditor';
import {initialMatchingEntries} from './app/bingo/preparation/matching';
const entries=initialMatchingEntries(null);
const stamps=['2026-11-28T23:30:00Z','2026-07-01T22:30:00Z','2026-10-25T01:30:00Z'];
const config={version:2,name:'Synthetische Fassung',publication:'HIDDEN',entries};
const data={gameId:'00000000-0000-4000-8000-000000000001',roundId:'00000000-0000-4000-8000-000000000002',title:'Hydration QA',label:'Film und Musik',revision:1,printed:true,locked:false,current:config,sets:stamps.map((createdAt,i)=>({id:String(i),createdAt,config}))};
function Fixture(){return <Editor data={data}/>}
`;
const plugins:import('esbuild').Plugin[]=[{name:'hydration-fixture',setup(api){
 api.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'fixture'}));
 api.onResolve({filter:/^next\/link$/},()=>({path:'link',namespace:'fixture'}));
 api.onResolve({filter:/^\.\/actions$/},()=>({path:'actions',namespace:'fixture'}));
 api.onResolve({filter:/\.css$/},()=>({path:'style',namespace:'fixture'}));
 api.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:path==='navigation'?"export const useRouter=()=>({refresh(){}})":path==='link'?"import React from 'react';export default function Link(props){return React.createElement('a',props)}":path==='style'?"export default {}":`export async function saveMatching(){throw Error('No writes in hydration fixture')}export async function getPlannedMatchingSource(){return {success:false}};export async function getMatchingSource(){return {success:false}}export async function getMatchingTemplates(){return {success:true,items:[]}}export async function findMatchingSources(){return {success:true,items:[],more:false}}`,loader:'js',resolveDir:process.cwd()}));
}}];

test('UTC SSR hydrates the actual MatchingEditor saved versions in foreign timezone without recoverable errors',{timeout:60000},async()=>{
 const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p));assert.ok(chrome);
 const ssr=await build({stdin:{contents:fixture+"import{renderToString}from'react-dom/server';console.log(renderToString(<Fixture/>));",loader:'tsx',resolveDir:process.cwd()},plugins,bundle:true,write:false,platform:'node',format:'cjs',define:{'process.env.NODE_ENV':'"production"','process.env':'{}'}});
 const html=execFileSync(process.execPath,['-'],{input:ssr.outputFiles[0].text,env:{...process.env,TZ:'UTC'},encoding:'utf8'});
 const source=fixture+String.raw`
 import{hydrateRoot}from'react-dom/client';
 const errors=[];hydrateRoot(document.getElementById('app'),<Fixture/>,{onRecoverableError:e=>errors.push(String(e))});
 setTimeout(()=>{const text=document.getElementById('app').textContent;const expected='29.11.2026, 00:30:00';const control=new Date(stamps[0]).toLocaleString('de-DE');document.getElementById('result').textContent=errors.length?'FAIL '+errors.join(';'):!text.includes(expected)||!text.includes('2.7.2026, 00:30:00')||!text.includes('25.10.2026, 02:30:00')||control===expected?'FAIL timezone/control':'PASS '+Intl.DateTimeFormat().resolvedOptions().timeZone;},300);
 `;
 const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},plugins,bundle:true,write:false,platform:'browser',format:'iife',define:{'process.env.NODE_ENV':'"production"','process.env':'{}'}});
 const server=createServer((req,res)=>{res.setHeader('Content-Type',req.url==='/bundle.js'?'text/javascript; charset=utf-8':'text/html; charset=utf-8');res.end(req.url==='/bundle.js'?bundle.outputFiles[0].contents:`<div id="app">${html}</div><output id="result">PENDING</output><script src="/bundle.js"></script>`);});
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address();assert.ok(address&&typeof address!=='string');
 const profile=mkdtempSync(join(tmpdir(),'bingo-hydration-')),browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore',windowsHide:true});
 let socket:WebSocket|undefined;
 try {
 const endpoint=await waitForChromeEndpoint(join(profile,'DevToolsActivePort'),{exited:()=>browser.exitCode!==null||browser.signalCode!==null});
 socket=new WebSocket(endpoint);await new Promise<void>((r,j)=>{socket!.onopen=()=>r();socket!.onerror=()=>j(Error('Browser connection'));});
 type Reply={targetId?:string;sessionId?:string;result?:{value?:string}};let id=0;const pending=new Map<number,{resolve:(v:Reply)=>void;reject:(e:Error)=>void}>();
 socket.onmessage=e=>{const m=JSON.parse(String(e.data));if(!m.id)return;const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(Error(m.error.message));else p?.resolve(m.result);};
 const call=(method:string,params:Record<string,unknown>,sessionId?:string)=>new Promise<Reply>((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});socket!.send(JSON.stringify({id:n,method,params,sessionId}));});
 const {targetId}=await call('Target.createTarget',{url:'about:blank'}),{sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
 for(const timezoneId of ['America/Los_Angeles','Asia/Tokyo']){
 await call('Emulation.setTimezoneOverride',{timezoneId},sessionId);
 await call('Page.enable',{},sessionId);
 await call('Page.addScriptToEvaluateOnNewDocument',{source:"if(!window.__documentErrors){window.__documentErrors=[];addEventListener('error',e=>window.__documentErrors.push(e.message));}"},sessionId);
 await call('Page.navigate',{url:`http://127.0.0.1:${address.port}`},sessionId);
 let result='PENDING';const deadline=Date.now()+15000;
 while(Date.now()<deadline){const reply=await call('Runtime.evaluate',{expression:"document.getElementById('result')?.textContent||'PENDING'",returnByValue:true},sessionId);result=reply.result?.value??'PENDING';if(result.startsWith('FAIL')||result==='PASS '+timezoneId)break;await new Promise(r=>setTimeout(r,50));}
 const failure=await call('Runtime.evaluate',{expression:'JSON.stringify(window.__documentErrors)',returnByValue:true},sessionId);
 assert.equal(result,'PASS '+timezoneId,failure.result?.value);
 const instrumentation=await call('Runtime.evaluate',{expression:"JSON.stringify(window.__documentErrors)",returnByValue:true},sessionId);
 assert.equal(instrumentation.result?.value,'[]','pre-navigation error listener must exist and observe hydration');
 const probe=await call('Runtime.evaluate',{expression:"dispatchEvent(new ErrorEvent('error',{message:'instrumentation probe'}));JSON.stringify(window.__documentErrors)",returnByValue:true},sessionId);
 assert.equal(probe.result?.value,'["instrumentation probe"]');
 }
 } finally {
 if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify({id:999999,method:'Browser.close'}));
 if(browser.exitCode===null)await new Promise<void>(r=>{const timer=setTimeout(()=>{browser.kill();r();},3000);browser.once('exit',()=>{clearTimeout(timer);r();});});
 socket?.close();await new Promise<void>(r=>server.close(()=>r()));
 // Only a freshly generated test-owned profile under tmpdir.
 rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});
 }
});
