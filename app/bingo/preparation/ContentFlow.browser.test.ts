import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {existsSync,mkdtempSync,rmSync} from 'node:fs';
import {join,dirname,resolve,basename} from 'node:path';
import {tmpdir} from 'node:os';
import {waitForChromeEndpoint} from '../../../scripts/testing/chrome-endpoint';

test('wrapped content grip drops on the pointed round, returns below Outro and ignores outside drops', {timeout:60000}, async()=>{
 const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p));assert.ok(chrome);
 const source=String.raw`
 import React,{useState} from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';
 import ContentFlow from './app/bingo/preparation/ContentFlow';import{SortableRound}from'./app/bingo/preparation/SortableRounds';
 window.operations=[];window.reorders=[];
 function Fixture(){const[placed,setPlaced]=useState(false),[position,setPosition]=useState(1);
 const rounds=[{id:'one',label:'First'},{id:'two',label:'Second'}];if(placed)rounds.splice(position-1,0,{id:'theme-round',label:'Theme',contentTemplateId:'theme'});
 const place=(id,position)=>{window.operations.push({id,position});setPlaced(position!==null);if(position!==null)setPosition(position)};
 return <ContentFlow data={{rounds,roundCount:rounds.length,contentReferences:placed?[]:[{id:'theme',name:'Long themed content with a wrapped position selector'}]}} disabled={false} onPlace={place} onChange={ids=>window.reorders.push(ids)} outro={<section aria-label="Outro" style={{height:140}}>Outro remains fixed</section>}>{rounds.map(r=><SortableRound key={r.id} id={r.id} disabled={false}>{handle=><div data-round-id={r.id} style={{height:80,display:'flex',alignItems:'center',border:'1px solid',boxSizing:'border-box'}}>{handle}{r.label}</div>}</SortableRound>)}</ContentFlow>}
 flushSync(()=>createRoot(document.getElementById('app')).render(<Fixture/>));
 `;
 const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,platform:'browser',format:'iife',write:false,define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'fixture-link',setup(b){b.onResolve({filter:/^next\/link$/},()=>({path:'link',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:"import React from 'react';export default function Link({children,...props}){return <a {...props}>{children}</a>}",loader:'jsx',resolveDir:process.cwd()}));}}]});
 const css='body{margin:0;padding:40px;font-family:Arial}#app{width:390px}button{min-height:44px;min-width:44px}select{height:44px;width:210px}a{width:260px}.flex{display:flex}.flex-wrap{flex-wrap:wrap}.items-center{align-items:center}.gap-3{gap:12px}.p-3{padding:12px}.p-4{padding:16px}.ml-auto{margin-left:auto}';
 const server=createServer((req,res)=>{if(req.url==='/bundle.js'){res.setHeader('Content-Type','text/javascript');res.end(bundle.outputFiles[0].contents);}else{res.setHeader('Content-Type','text/html');res.end('<style>'+css+'</style><div id="app"></div><script src="/bundle.js"></script>');}});
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address();assert.ok(address&&typeof address!=='string');
 const profile=mkdtempSync(join(tmpdir(),'bingo-flow-'));
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore',windowsHide:true});
 let socket:WebSocket|undefined;
 try{
  socket=new WebSocket(await waitForChromeEndpoint(join(profile,'DevToolsActivePort'),{exited:()=>browser.exitCode!==null||browser.signalCode!==null}));
  await new Promise<void>((r,j)=>{socket!.onopen=()=>r();socket!.onerror=()=>j(Error('Chrome connection failed'));});
  type Result={targetId?:string;sessionId?:string;result?:{value?:unknown};exceptionDetails?:unknown};
  let seq=0;const requests=new Map<number,{resolve:(r:Result)=>void;reject:(e:Error)=>void}>();
  socket.onmessage=e=>{const m=JSON.parse(String(e.data));if(!m.id)return;const p=requests.get(m.id);requests.delete(m.id);if(m.error)p?.reject(Error(m.error.message));else p?.resolve(m.result);};
  const call=(method:string,params:Record<string,unknown>={},sessionId?:string)=>new Promise<Result>((resolve,reject)=>{const id=++seq;requests.set(id,{resolve,reject});socket!.send(JSON.stringify({id,method,params,sessionId}));});
  const target=await call('Target.createTarget',{url:`http://127.0.0.1:${address.port}`});const s=(await call('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;
  const evaluate=async(expression:string)=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},s);assert.equal(r.exceptionDetails,undefined);return r.result?.value;};
  const until=async(expression:string)=>{for(let i=0;i<100;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,25));}throw Error('Timeout '+expression);};
  await call('Emulation.setDeviceMetricsOverride',{width:900,height:2000,deviceScaleFactor:1,mobile:false},s);
  await until('!!document.querySelector("select")&&!!document.getElementById(document.querySelector("select").closest("div").querySelector("button").getAttribute("aria-describedby"))');
  const pending=`document.querySelector('select').closest('div').querySelector('button')`;
  const drag=async(from:string,to:string)=>{
   await evaluate("document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))).then(()=>Promise.all(document.getAnimations().filter(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished.catch(()=>{}))))");
   const points=await evaluate(`(()=>{const a=${from},b=${to};const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();return {x:p.x+p.width/2,y:p.y+p.height/2,tx:q.x+q.width/2,ty:q.y+q.height/2}})()`) as {x:number;y:number;tx:number;ty:number};
   await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:points.x,y:points.y},s);await call('Input.dispatchMouseEvent',{type:'mousePressed',x:points.x,y:points.y,button:'left',clickCount:1},s);
   for(let i=1;i<=8;i++){await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:points.x+(points.tx-points.x)*i/8,y:points.y+(points.ty-points.y)*i/8,button:'left',buttons:1},s);await new Promise(r=>setTimeout(r,15));}
   await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:points.tx,y:points.ty,button:'left',clickCount:1},s);
  };
  await drag(pending,`document.querySelector('[data-round-id="one"]')`);await until('window.operations.length===1');
  assert.deepEqual(await evaluate('window.operations'),[{id:'theme',position:1}]);
  await until(`document.querySelector('[data-round-id]').dataset.roundId==='theme-round'`);
  await drag(`document.querySelector('[data-round-id="theme-round"] button')`,`document.querySelector('[aria-label="Vorgemerkter Themen-Content"]')`);await until('window.operations.length===2');
  assert.deepEqual(await evaluate('window.operations[1]'),{id:'theme',position:null});
  await until('!!document.querySelector("select")');
  assert.equal(await evaluate(`!!(document.querySelector('[aria-label="Outro"]').compareDocumentPosition(document.querySelector('[aria-label="Vorgemerkter Themen-Content"]'))&Node.DOCUMENT_POSITION_FOLLOWING)`),true);
  // The chosen row must remain meaningful, rather than always selecting row one.
  await drag(pending,`document.querySelector('[data-round-id="two"]')`);await until('window.operations.length===3');assert.deepEqual(await evaluate('window.operations[2]'),{id:'theme',position:2});
  await until('!!document.querySelector("[data-round-id=theme-round]")');
  // Pointer outside every explicit drop zone must not change placement.
  await drag(`document.querySelector('[data-round-id="theme-round"] button')`,`({getBoundingClientRect:()=>({x:0,y:0,width:20,height:20})})`);
  await new Promise(r=>setTimeout(r,100));assert.equal(await evaluate('window.operations.length'),3);assert.deepEqual(await evaluate('window.reorders'),[]);
  // Keyboard uses sortable geometry, without requiring pointer coordinates.
  await evaluate(`document.querySelector('[data-round-id="theme-round"] button').focus()`);
  const key=async(code:string,key:string,keyCode:number)=>{await call('Input.dispatchKeyEvent',{type:'keyDown',code,key,windowsVirtualKeyCode:keyCode},s);await call('Input.dispatchKeyEvent',{type:'keyUp',code,key,windowsVirtualKeyCode:keyCode},s);await new Promise(r=>setTimeout(r,50));};
  await key('Space',' ',32);await key('ArrowUp','ArrowUp',38);await key('Space',' ',32);
  await until('window.reorders.length===1');assert.deepEqual(await evaluate('window.reorders[0]'),['theme-round','one','two']);
 }finally{socket?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));await new Promise<void>(r=>server.close(()=>r()));assert.equal(dirname(resolve(profile)),resolve(tmpdir()));assert.ok(basename(profile).startsWith('bingo-flow-'));rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
});
