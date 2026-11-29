import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {spawn,execFileSync} from 'node:child_process';
import {existsSync,mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {waitForChromeEndpoint} from './chrome-endpoint';

const fixture=String.raw`
import React from 'react';
import HistoricalCalls from './app/bingo/live/HistoricalCalls';
import LiveTimes from './app/bingo/live/LiveTimes';
import {journalDateTime} from './app/bingo/live/journalTime';
const at=Date.parse('2026-11-28T23:30:00Z');
function Fixture(){return <main><HistoricalCalls state={{calls:[{id:'call',roundId:'round',stage:'BINGO',throughPosition:1}],checks:[]}} round={{id:'round',claims:[]}} cards={[]} events={[{id:'call',actorId:1,at}]}/><details><summary>Gespeicherte Durchläufe</summary><p>{journalDateTime(at)}</p></details><LiveTimes sample={{serverAt:at,elapsedMs:60000,roundElapsedMs:30000}} running={false}/></main>}
`;

test('UTC SSR hydrates Bingo histories in foreign browser timezone without recoverable errors',{timeout:60000},async()=>{
 const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p));assert.ok(chrome);
 const ssr=await build({stdin:{contents:fixture+"import{renderToString}from'react-dom/server';console.log(renderToString(<Fixture/>));",loader:'tsx',resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',define:{'process.env.NODE_ENV':'"production"'}});
 const html=execFileSync(process.execPath,['-'],{input:ssr.outputFiles[0].text,env:{...process.env,TZ:'UTC'},encoding:'utf8'});
 const source=fixture+String.raw`
 import{hydrateRoot}from'react-dom/client';
 const errors=[];hydrateRoot(document.getElementById('app'),<Fixture/>,{onRecoverableError:e=>errors.push(String(e))});
 setTimeout(()=>{const text=document.getElementById('app').textContent;const expected='29.11.2026, 00:30:00';const control=new Date(at).toLocaleString('de-DE');document.getElementById('result').textContent=errors.length?'FAIL '+errors.join(';'):!text.includes(expected)||control===expected?'FAIL timezone/control':'PASS';},300);
 `;
 const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',format:'iife',define:{'process.env.NODE_ENV':'"production"'}});
 const server=createServer((req,res)=>{res.setHeader('Content-Type',req.url==='/bundle.js'?'text/javascript; charset=utf-8':'text/html; charset=utf-8');res.end(req.url==='/bundle.js'?bundle.outputFiles[0].contents:`<div id="app">${html}</div><output id="result">PENDING</output><script src="/bundle.js"></script>`);});
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address();assert.ok(address&&typeof address!=='string');
 const profile=mkdtempSync(join(tmpdir(),'bingo-hydration-')),browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore'});
 let socket:WebSocket|undefined;
 try {
 const endpoint=await waitForChromeEndpoint(join(profile,'DevToolsActivePort'),{exited:()=>browser.exitCode!==null||browser.signalCode!==null});
 socket=new WebSocket(endpoint);await new Promise<void>((r,j)=>{socket!.onopen=()=>r();socket!.onerror=()=>j(Error('Browser connection'));});
 type Reply={targetId?:string;sessionId?:string;result?:{value?:string}};let id=0;const pending=new Map<number,{resolve:(v:Reply)=>void;reject:(e:Error)=>void}>();
 socket.onmessage=e=>{const m=JSON.parse(String(e.data));if(!m.id)return;const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(Error(m.error.message));else p?.resolve(m.result);};
 const call=(method:string,params:Record<string,unknown>,sessionId?:string)=>new Promise<Reply>((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});socket!.send(JSON.stringify({id:n,method,params,sessionId}));});
 const {targetId}=await call('Target.createTarget',{url:'about:blank'}),{sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
 await call('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'},sessionId);
 await call('Page.enable',{},sessionId);
 await call('Page.addScriptToEvaluateOnNewDocument',{source:"window.__documentErrors=[];addEventListener('error',e=>window.__documentErrors.push(e.message));"},sessionId);
 await call('Page.navigate',{url:`http://127.0.0.1:${address.port}`},sessionId);
 let result='PENDING';const deadline=Date.now()+15000;
 while(Date.now()<deadline){const reply=await call('Runtime.evaluate',{expression:"document.getElementById('result')?.textContent||'PENDING'",returnByValue:true},sessionId);result=reply.result?.value??'PENDING';if(result!=='PENDING')break;await new Promise(r=>setTimeout(r,50));}
 assert.equal(result,'PASS');
 const instrumentation=await call('Runtime.evaluate',{expression:"JSON.stringify(window.__documentErrors)",returnByValue:true},sessionId);
 assert.equal(instrumentation.result?.value,'[]','pre-navigation error listener must exist and observe hydration');
 const probe=await call('Runtime.evaluate',{expression:"dispatchEvent(new ErrorEvent('error',{message:'instrumentation probe'}));JSON.stringify(window.__documentErrors)",returnByValue:true},sessionId);
 assert.equal(probe.result?.value,'["instrumentation probe"]');
 } finally {
 socket?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));await new Promise<void>(r=>server.close(()=>r()));
 // Only a freshly generated test-owned profile under tmpdir.
 rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});
 }
});
