import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {existsSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {waitForChromeEndpoint} from '../../../scripts/testing/chrome-endpoint';
import postcss from 'postcss';
import tailwindcss from '@tailwindcss/postcss';
import {writeBingoWorkbook,parseBingoWorkbook} from './workbook';
const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));

test('actual video Quiz and Special Bingo renderers and Excel import UI',{timeout:90000},async()=>{
 const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p));assert.ok(chrome);
 const workbook=writeBingoWorkbook(true),files=Array.from({length:75},(_,i)=>({id:String(i),name:String(i+1).padStart(3,'0')+(i<45?'.mp3':i<60?'.png':'.mp4'),size:8,type:i<45?'audio/mpeg':i<60?'image/png':'video/mp4',sha256:'a'.repeat(64)}));
 const preview=parseBingoWorkbook(workbook,files);assert.deepEqual(preview.errors,[]);
 const grants=preview.rows.flatMap(row=>row.media.map(m=>({id:m.file.id,slot:m.slot,kind:m.kind,pathname:'synthetic/'+m.file.name,token:'synthetic'})));
 const source=String.raw`
 import React from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';
 import Renderer from './app/rendering/presentation/PresentationSlideRenderer';
 import{buildPresentationQualityFixture}from './app/rendering/presentation/presentationQualityFixtures';
 import Board from './app/bingo/live/BingoBoard';
 import{getPresentationTemplate}from './app/rendering/templateRegistry';
 import RoundImport from './app/bingo/import/RoundImport';
 const root=createRoot(document.getElementById('app'));
 const fixture=buildPresentationQualityFixture('artwork','PHIL_GUD');
 const video={...fixture.slide.frage,templateId:'video',frage:'Was ist in diesem Video zu sehen?',medien:[{medien_id:42,datei:'video.mp4',medientyp:'Video',slotKey:'question_video',sortierung:1,bemerkung:null}],antwortfelder:[],effektiver_antwortmodus:'OPEN'};
 const {slide}=fixture;
 window.showQuiz=(command,id,next=false)=>{const current={...slide,frage:next?{...video,templateId:null,quiz_fragen_id:video.quiz_fragen_id+1,medien:[],frage:'Nächste Frage'}:video};flushSync(()=>root.render(<Renderer {...fixture} slide={current} slides={[current]} quiz={{...fixture.quiz,fragen:[current.frage]}} displayState={{...fixture.displayState,renderMode:'PRESENTATION',playbackCommand:command,playbackCommandId:id}}/>));};
 const theme=getPresentationTemplate('phil-gud');const design={templateId:theme.id,name:'Phil Gud',config:{tokens:theme.tokens}};
 let bingo={id:'video-synthetic',revision:1,startedAt:Date.now(),serverAt:Date.now(),label:'Film und Musik',roundNumber:6,target:75,draws:[],claims:[],status:'RUNNING',design,special:{motto:'Film und Musik',count:1,column:'O',delaySeconds:0,imageSeconds:20,media:{kind:'VIDEO',url:'/medien/video.mp4',prompt:'Gesucht: Filmtitel'},cue:{id:'cue',drawId:'draw',action:'PLAY',at:Date.now(),sequence:1}}};
 window.showBingo=(action='PLAY',sequence=1,restartId=null,next=false)=>{bingo={...bingo,revision:sequence,special:{...bingo.special,media:next?{kind:'IMAGE',url:'/branding/phil-gud/phil-gud.png',prompt:'Gesucht: Person oder Figur'}:bingo.special.media,cue:{...bingo.special.cue,id:'cue'+sequence,action,sequence,restartId,drawId:next?'next':'draw'}}};flushSync(()=>root.render(<Board data={bingo}/>));};
 window.showRegularBingo=(action='PLAY',sequence=1,restartId=null,next=false)=>{const drawId=next?'standard-next':'standard-draw';const data={...bingo,id:'standard-video-synthetic',special:undefined,draws:[{id:drawId,number:61,position:1}],content:next?{kind:'IMAGE',url:'/branding/phil-gud/phil-gud.png'}:{kind:'VIDEO',url:'/medien/video.mp4',column:'O',prompt:'Gesucht: Filmtitel'},playback:{id:'standard-cue'+sequence,drawId,sequence,action,restartId,at:Date.now()}};flushSync(()=>root.render(<Board data={data}/>));};
 window.showImport=()=>{flushSync(()=>root.render(<RoundImport gameId="synthetic" roundId="synthetic"/>));};
 window.fillImport=(bookArray,fileNames)=>{const inputs=document.querySelectorAll('input[type=file]');const workbook=new DataTransfer();workbook.items.add(new File([Uint8Array.from(bookArray)],'bingo.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));inputs[0].files=workbook.files;inputs[0].dispatchEvent(new Event('change',{bubbles:true}));const folder=new DataTransfer();for(const f of fileNames)folder.items.add(new File(['fixture0'],f.name,{type:f.type}));inputs[1].files=folder.files;inputs[1].dispatchEvent(new Event('change',{bubbles:true}));};
 window.showQuiz('play',1);
 `;
 const actionFixture=`export async function previewRoundImport(){return ${JSON.stringify({...preview,token:'synthetic',grants})};}export async function confirmRoundImport(){return ${JSON.stringify({ok:true,questions:preview.rows.map(row=>({id:1000+row.number,number:row.number,term:row.term}))})};}`;
 const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,platform:'browser',format:'iife',write:false,outdir:'out',loader:{'.css':'local-css'},define:{'process.env.NODE_ENV':'"production"','process.env':'{}'},plugins:[{name:'synthetic-import-boundaries',setup(b){b.onResolve({filter:/^\.\/actions$/},a=>a.importer.endsWith('RoundImport.tsx')?{path:'actions',namespace:'fixture'}:undefined);b.onResolve({filter:/^@vercel\/blob\/client$/},()=>({path:'blob',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:path==='actions'?actionFixture:'export async function uploadPresigned(path,file,options){options.onUploadProgress?.({percentage:100});return {url:"https://synthetic.invalid/"+path};}'}));}}]});
 const js=bundle.outputFiles.find(f=>f.path.endsWith('.js'))!,css=bundle.outputFiles.find(f=>f.path.endsWith('.css'))!;
 const globalsPath=resolve('app/globals.css');
 const globals=readFileSync(globalsPath,'utf8').replace('@import "./rendering/presentation/presentationReadability.css";',readFileSync('app/rendering/presentation/presentationReadability.css','utf8')).replace('@import "./rendering/presentation/bookingSlide.css";',readFileSync('app/rendering/presentation/bookingSlide.css','utf8'));
 const baseCss=(await postcss([tailwindcss()]).process(globals,{from:globalsPath})).css;
 const video=readFileSync('scripts/testing/fixtures/bingo-video-fixture.mp4');
 const server=createServer((req,res)=>{
  const path=req.url??'/';
  if(path==='/bundle.js'){res.setHeader('Content-Type','text/javascript');res.end(js.contents);}
  else if(path==='/style.css'){res.setHeader('Content-Type','text/css');res.end(baseCss+'\n'+css.text);}
  else if(path==='/medien/video.mp4'){res.setHeader('Content-Type','video/mp4');const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);if(range){const from=Number(range[1]),to=Math.min(video.length-1,range[2]?Number(range[2]):video.length-1);res.writeHead(206,{'Content-Range':`bytes ${from}-${to}/${video.length}`,'Accept-Ranges':'bytes','Content-Length':String(to-from+1)});res.end(video.subarray(from,to+1));}else res.end(video);}
  else if(path.startsWith('/branding/')){const file=resolve('public','.'+path);if(!existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',path.endsWith('.woff')?'font/woff':'image/png');res.end(readFileSync(file));}
  else {res.setHeader('Content-Type','text/html');res.end('<meta charset="utf-8"><link rel="stylesheet" href="/style.css"><style>html,body,#app{margin:0;width:100%;height:100%}.hidden{display:none}</style><div id="app"></div><script src="/bundle.js"></script>');}
 });
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address();assert.ok(address&&typeof address!=='string');
 const profile=mkdtempSync(join(tmpdir(),'bingo-video-import-')),browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-background-networking','--no-first-run','--autoplay-policy=no-user-gesture-required',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore',windowsHide:true});
 let socket:WebSocket|undefined;
 try{
  const endpoint=await waitForChromeEndpoint(join(profile,'DevToolsActivePort'),{timeoutMs:30000,exited:()=>browser.exitCode!==null||browser.signalCode!==null});socket=new WebSocket(endpoint);
  await new Promise<void>((res,rej)=>{socket!.onopen=()=>res();socket!.onerror=()=>rej(Error('CDP unavailable'));});
  type Reply={targetId?:string;sessionId?:string;result?:{value?:unknown};exceptionDetails?:unknown;data?:string};let id=0;const pending=new Map<number,{resolve:(r:Reply)=>void;reject:(e:Error)=>void}>();
  socket.onmessage=e=>{const m=JSON.parse(String(e.data));const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(Error(m.error.message));else p?.resolve(m.result);};
  const call=(method:string,params:Record<string,unknown>,sessionId?:string)=>new Promise<Reply>((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});socket!.send(JSON.stringify({id:n,method,params,sessionId}));});
  const {targetId}=await call('Target.createTarget',{url:`http://127.0.0.1:${address.port}`}),{sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  await call('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false},sessionId);
  const evaluate=async(expression:string)=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);assert.equal(r.exceptionDetails,undefined,JSON.stringify(r.exceptionDetails));return r.result?.value;};
  const until=async(expression:string)=>{const end=Date.now()+10000;while(Date.now()<end){if(await evaluate(expression))return;await wait(50);}assert.fail('Timeout '+expression);};
  const artifacts=process.env.BINGO_IMPORT_ARTIFACT_DIR;
  const shot=async(name:string)=>{if(!artifacts)return;mkdirSync(artifacts,{recursive:true});const result=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},sessionId);writeFileSync(join(artifacts,name+'.png'),Buffer.from(result.data!,'base64'));};
  await until('!!document.querySelector("video")&&!document.querySelector("video").paused&&document.querySelector("video").currentTime>.2');
  assert.equal(await evaluate('document.querySelector("video").muted'),false);
  assert.equal(await evaluate('getComputedStyle(document.querySelector("video")).objectFit'),'contain');
  assert.ok(Math.abs(Number(await evaluate('document.querySelector("video").duration'))-4)<.2);
  await until('document.querySelector("video").webkitAudioDecodedByteCount>0');
  await shot('video-quiz');
  await evaluate('window.showQuiz("pause",2)');await until('document.querySelector("video").paused');
  await evaluate('window.showQuiz("replay",3)');await until('!document.querySelector("video").paused&&document.querySelector("video").currentTime<.5');
  await evaluate('window.oldVideo=document.querySelector("video");window.showQuiz("stop",4,true)');
  await until('!document.querySelector("video")&&window.oldVideo.paused');
  await evaluate('window.showBingo()');
  await until('!!document.querySelector("[aria-label=\\"Video für diese Präsentation aktivieren\\"]")');
  assert.equal(await evaluate('document.querySelector("header strong").textContent'),'Film und Musik');
  await shot('video-bingo-aktivierung');
  await evaluate('document.querySelector("[aria-label=\\"Video für diese Präsentation aktivieren\\"]").click()');
  await until('!!document.querySelector("video")&&!document.querySelector("video").paused&&document.querySelector("video").currentTime>.15');
  assert.equal(await evaluate('document.querySelector("video").muted'),false);
  await shot('video-bingo');
  await evaluate('window.showBingo("PAUSE",2)');await until('document.querySelector("video").paused');
  await evaluate('window.showBingo("REPLAY",3,"replay")');await until('!document.querySelector("video").paused&&document.querySelector("video").currentTime<.5');
  await evaluate('window.oldVideo=document.querySelector("video");window.showBingo("PLAY",4,null,true)');await until('!document.querySelector("video")&&window.oldVideo.paused');
  await evaluate('window.showRegularBingo()');
  await until('!!document.querySelector("[data-video-task=true] button")');
  await evaluate('document.querySelector("[data-video-task=true] button").click()');
  await evaluate('window.showRegularBingo("PLAY",2)');
  await until('!!document.querySelector("video")&&!document.querySelector("video").paused');
  await until('document.querySelector("video").ended');
  await evaluate('window.showRegularBingo("REPLAY",3,"again")');
  await until('!document.querySelector("video").paused&&document.querySelector("video").currentTime<.5');
  await evaluate('window.oldVideo=document.querySelector("video");window.showRegularBingo("PLAY",4,null,true)');
  await until('!document.querySelector("video")&&window.oldVideo.paused');
  await evaluate('window.showImport()');await shot('import-auswahl');
  await evaluate(`window.fillImport(${JSON.stringify(Array.from(workbook))},${JSON.stringify(files)})`);
  await until('[...document.querySelectorAll("button")].some(b=>b.textContent.includes("Importvorschau prüfen")&&!b.disabled)');
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Importvorschau prüfen")).click()');
  await until('document.body.innerText.includes("75/75 Fragen")&&document.querySelectorAll("tbody tr").length===75');
  await shot('import-vorschau');
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Import bestätigen")).click()');
  await until('document.body.innerText.includes("75 Fragen importiert und zugeordnet")');
  await shot('import-ergebnis');
 }finally{socket?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
});
