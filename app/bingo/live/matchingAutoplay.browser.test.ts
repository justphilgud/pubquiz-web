import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {createServer} from 'node:http';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {build} from 'esbuild';
import {waitForChromeEndpoint} from '../../../scripts/testing/chrome-endpoint';
import {reversedWav} from './audioDirection';

const source=String.raw`
import React from 'react';
import {createRoot} from 'react-dom/client';
import {flushSync} from 'react-dom';
import Board from './app/bingo/live/BingoBoard';
import Audience from './app/bingo/live/AudienceClient';
import {getPresentationTemplate} from './app/rendering/templateRegistry';
import {initialEventRun,applyEventRunEvent,currentEventRound} from './app/bingo/live/eventRun';

const result=document.querySelector('#result');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function check(condition,label){if(!condition)throw Error(label);}
async function wait(condition,label){
 for(let i=0;i<300;i++){if(condition())return;await delay(15);}
 throw Error(label+' · '+document.querySelector('#app').textContent);
}
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const template=getPresentationTemplate('phil-gud');
const design={templateId:template.id,name:'Phil Gud',config:{tokens:template.tokens}};
const root=createRoot(document.querySelector('#app'));
const round={id:id(1),label:'Kult-Bingo',target:75,issued:null,seriesIds:[id(2)],matching:{id:id(3),hash:'a'.repeat(64),publication:'HIDDEN'}};
let state=initialEventRun(id(4),id(5),round,1000),seq=20,content;
function send(command){state=applyEventRunEvent(state,{id:id(seq++),at:1000+seq*10000,actorId:1,command},[]);}
function view(){
 const draws=currentEventRound(state).draws;
 return {id:state.run.id,revision:seq,startedAt:1000,status:state.run.status,serverAt:999999,
  label:round.label,design,assetBase:null,roundNumber:1,target:75,themed:true,draws:[],claims:[],
  matchingTerms:{count:draws.length,drawId:draws.at(-1)?.id},playback:state.playback,
  content,celebrationSoundEnabled:false};
}
function show(connected=true){flushSync(()=>root.render(<Board data={view()} connected={connected}/>));}
function draw(number,next){content=next;send({kind:'draw',number});show();}
function transport(action){send({kind:'playback',action,drawId:state.playback.drawId});show();}
const task=(kind,url,extra={})=>({kind,url,column:'I',prompt:'Gesucht: passender Begriff auf eurer Karte',...extra});
const media=()=>document.querySelector('audio,video');
const activation=()=>document.querySelector('[data-media-activation-required]');
const records=new Map();
const engine=new AudioContext();
document.addEventListener('click',()=>void engine.resume(),{capture:true,once:true});
const nativePlay=HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play=function(){
 if(!records.has(this)){
  const input=engine.createMediaElementSource(this),meter=engine.createAnalyser();
  meter.fftSize=1024;
  input.connect(meter).connect(engine.destination);
  records.set(this,{meter,starts:[]});
  this.addEventListener('playing',()=>records.get(this).starts.push(this.currentTime));
 }
 return nativePlay.call(this);
};
async function verifySignal(element,label){
 const samples=new Float32Array(1024);
 await wait(()=>records.get(element)?.starts.length,label+' did not start');
 const record=records.get(element);
 check(record.starts[0]<.08,label+' started at '+record.starts[0]);
 let heard=false;
 while(!element.paused&&element.currentTime<.30&&!heard){
  record.meter.getFloatTimeDomainData(samples);
  heard=samples.some(sample=>Math.abs(sample)>.12);
  if(!heard)await delay(10);
 }
 check(heard,label+' skipped the PCM signal at the start');
}
const speechCalls=[];
Object.defineProperty(window,'speechSynthesis',{value:{
 speak(utterance){speechCalls.push(utterance.text);utterance.onstart?.();},
 resume(){},pause(){},cancel(){},getVoices(){return [];}
}});

async function run(){
 show();
 check(!media(),'media was requested before a draw');
 draw(16,task('AUDIO','/fresh.wav',{audioKind:'FORWARD'}));
 const first=media();
 await wait(activation,'browser did not offer local activation');
 check(first.currentTime===0&&first.paused,'policy block moved the audio head');
 result.textContent='ACTIVATE';
 await verifySignal(first,'uncached, delayed audio');
 await wait(()=>first.currentTime>.38,'first segment not advancing');
 transport('PAUSE');
 const pausedAt=first.currentTime;
 await delay(120);
 check(first.paused&&Math.abs(first.currentTime-pausedAt)<.03,'pause moved the playback head');
 transport('PLAY');
 await wait(()=>!first.paused&&first.currentTime>pausedAt,'resume did not advance');
 check(first.currentTime<pausedAt+.18,'resume sought into unheard audio');
 show(false);
 const disconnectedAt=first.currentTime;
 await delay(100);
 check(first.paused,'disconnect did not pause playback');
 show(true);
 await wait(()=>!first.paused&&first.currentTime>disconnectedAt,'reconnect did not resume');
 check(first.currentTime<disconnectedAt+.18,'reconnect restarted or skipped');
 transport('REPLAY');
 check(media()!==first&&first.paused,'replay did not replace the old player');
 await verifySignal(media(),'explicit replay');

 transport('PAUSE');
 draw(17,task('VIDEO','/slow.webm'));
 const video=media();
 await delay(150);
 check(video.currentTime===0,'delayed video advanced before its bytes arrived');
 await verifySignal(video,'uncached, delayed video');
 check(!activation(),'browser requested activation again for video');
 check(document.body.textContent.includes('Spalte I · Gesucht: passender Begriff'),'generic video hint missing');
 draw(18,task('IMAGE','/image.svg'));
 await wait(()=>document.querySelector('img[alt="Bingo-Bild"]')?.naturalWidth,'draw did not display the image');
 check(video.paused&&!media(),'video continued over the image');
 check(!document.querySelector('[data-current-number],[data-number],[data-draw-history]'),'themed round exposed numbers');
 check(document.querySelector('[aria-label="Ziehungsfortschritt"]').textContent.includes('3 von 75'),'draw counter missing');

 draw(19,task('AUDIO','/obsolete.wav',{audioKind:'FORWARD'}));
 const obsolete=media();
 await delay(100);
 draw(20,task('AUDIO','/cached.wav',{audioKind:'EIGHT_BIT'}));
 const cached=media();
 await verifySignal(cached,'8-bit audio');
 await wait(()=>cached.ended,'the short cached source did not finish');
 check(obsolete.paused&&!records.get(obsolete)?.starts.length,'old network response started stale audio');
 show(false);show(true);await delay(110);
 check(records.get(cached).starts.length===1&&cached.ended,'reconnect replayed an ended clip');
 draw(21,task('AUDIO','/cached.wav',{audioKind:'FORWARD'}));
 await verifySignal(media(),'the same URL on a new draw');
 draw(22,task('AUDIO','/reverse.wav',{audioKind:'REVERSE',reverse:true}));
 await wait(()=>media()?.src.startsWith('blob:'),'reversed audio did not decode');
 await verifySignal(media(),'reversed audio');

 content={kind:'SPEECH',column:'I',prompt:'Gesucht: passender Begriff',speech:{text:'Synthetische Vorlesefrage',language:'de-DE',voiceId:'default',speed:1}};
 send({kind:'draw',number:23});show();
 await wait(()=>speechCalls.length===1,'speech did not start on draw');
 show(false);show(true);
 check(speechCalls.length===1,'speech restarted on reconnect');

 draw(24,task('AUDIO','/cached.wav'));
 await verifySignal(media(),'explanation audio');
 await wait(()=>media()?.ended,'explanation audio did not finish');
 sessionStorage.setItem('synthetic-reload-snapshot',JSON.stringify(view()));
 location.reload();
}
async function afterReload(latest){
 flushSync(()=>root.render(<Audience initial={latest} audienceKey="synthetic"/>));
 await wait(()=>media()?.readyState>=2,'reloaded presentation did not display current media');
 await delay(150);
 check(media().paused&&!records.has(media()),'opening a presentation replayed the current draw');
 result.textContent='PASS';
}
const snapshot=sessionStorage.getItem('synthetic-reload-snapshot');
void (snapshot?afterReload(JSON.parse(snapshot)):run()).catch(error=>{result.textContent='FAIL '+error.stack;});
`;

test('themed publication starts real media at zero, survives browser policy and ignores stale loads',{timeout:65_000},async()=>{
 const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(path=>path&&existsSync(path));
 assert.ok(chrome);
 const bundle=await build({stdin:{contents:source,sourcefile:'matching-autoplay.tsx',resolveDir:process.cwd(),loader:'tsx'},bundle:true,jsx:'automatic',format:'iife',outdir:'memory',write:false,define:{'process.env.NODE_ENV':'"production"'}});
 const script=bundle.outputFiles.find(file=>file.path.endsWith('.js'));
 const styles=bundle.outputFiles.find(file=>file.path.endsWith('.css'));
 assert.ok(script&&styles);
 const rate=24000;
 const signal=Float32Array.from({length:rate*1.6},(_,i)=>i<rate*.22 ? .6*Math.sin(2*Math.PI*1200*i/rate) : 0);
 const wav=Buffer.from(reversedWav([signal.slice().reverse()],rate));
 const reverse=Buffer.from(reversedWav([signal],rate));
 const video=readFileSync(new URL('./test-fixtures/autoplay-signal.webm',import.meta.url));
 let cachedRequests=0,cachedBeforeReload:number|undefined,documents=0;
 const server=createServer((request,response)=>{
  const url=request.url;
  if(url==='/bundle.js'){response.setHeader('content-type','text/javascript');response.end(script.contents);return;}
  if(url==='/style.css'){response.setHeader('content-type','text/css');response.end(styles.contents);return;}
  if(url==='/image.svg'){response.setHeader('content-type','image/svg+xml');response.end('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"/>');return;}
  if(url?.startsWith('/api/')){response.writeHead(503).end();return;}
  if(url?.endsWith('.wav')||url?.endsWith('.webm')){
   if(url==='/cached.wav')cachedRequests++;
   const bytes=url==='/reverse.wav'?reverse:url==='/slow.webm'?video:wav;
   const type=url.endsWith('.wav')?'audio/wav':'video/webm';
   const latency=url==='/obsolete.wav'?1200:url==='/fresh.wav'||url==='/slow.webm'?550:0;
   response.setHeader('cache-control',url==='/cached.wav'?'public, max-age=3600':'no-store');
   setTimeout(()=>{if(!response.destroyed)response.writeHead(200,{'content-type':type,'content-length':bytes.length}).end(bytes);},latency);
   return;
  }
  if(url==='/'){
   if(documents===1)cachedBeforeReload=cachedRequests;
   documents++;
  }
  response.setHeader('content-type','text/html');
  response.end('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/style.css"><div id="app" style="width:100vw;height:100vh"></div><pre id="result">PENDING</pre><script>window.process={env:{}};window.onerror=(message,source,line,column,error)=>{document.querySelector("#result").textContent="FAIL "+(error?.stack??message);};</script><script src="/bundle.js"></script>');
 });
 await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
 const address=server.address();
 assert.ok(address&&typeof address!=='string');
 const profile=mkdtempSync(join(tmpdir(),'bingo-matching-autoplay-'));
 const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--autoplay-policy=document-user-activation-required',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore',windowsHide:true});
 let socket:WebSocket|undefined;
 try{
  socket=new WebSocket(await waitForChromeEndpoint(join(profile,'DevToolsActivePort')));
  const cdp=socket;
  await new Promise<void>((resolve,reject)=>{cdp.onopen=()=>resolve();cdp.onerror=reject;});
  type Result={targetId?:string;sessionId?:string;result?:{value?:unknown}};
  let serial=0;
  const pending=new Map<number,(result:Result)=>void>();
  cdp.onmessage=({data})=>{
   const message=JSON.parse(String(data)) as {id:number;result:Result};
   pending.get(message.id)?.(message.result);
   pending.delete(message.id);
  };
  const call=(method:string,params:Record<string,unknown>,sessionId?:string)=>new Promise<Result>(resolve=>{
   const id=++serial;
   pending.set(id,resolve);
   cdp.send(JSON.stringify({id,method,params,sessionId}));
  });
  const {targetId}=await call('Target.createTarget',{url:`http://127.0.0.1:${address.port}`});
  const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  const evaluate=async(expression:string)=>(await call('Runtime.evaluate',{expression,returnByValue:true},sessionId))?.result?.value;
  const deadline=Date.now()+45_000;
  let done:unknown;
  let activated=false;
  while(Date.now()<deadline){
   done=await evaluate("document.querySelector('#result')?.textContent");
   if(done==='ACTIVATE'&&!activated){
    const point=await evaluate("(()=>{const button=document.querySelector('[data-media-activation-required]');button.scrollIntoView({block:'center'});const r=button.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,hits:button.contains(document.elementFromPoint(x,y))};})()") as {x:number;y:number;hits:boolean};
    assert.ok(point?.hits,'the playback activation button is not hit by a real click');
    const {x,y}=point;
    await call('Input.dispatchMouseEvent',{x,y,type:'mousePressed',button:'left',clickCount:1},sessionId);
    await call('Input.dispatchMouseEvent',{x,y,type:'mouseReleased',button:'left',clickCount:1},sessionId);
    activated=true;
   }
   if(done==='PASS'||typeof done==='string'&&done.startsWith('FAIL'))break;
   await new Promise(resolve=>setTimeout(resolve,35));
  }
  assert.equal(done,'PASS');
  assert.equal(activated,true);
  assert.equal(documents,2,'the audience document was reloaded');
  assert.equal(cachedBeforeReload,1,'fresh draws reused the cached response for the same URL');
 }finally{
  socket?.close();
  browser.kill();
  if(browser.exitCode===null&&browser.signalCode===null)await new Promise(resolve=>browser.once('exit',resolve));
  server.closeAllConnections();
  await new Promise<void>(resolve=>server.close(()=>resolve()));
  rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:120});
 }
});
