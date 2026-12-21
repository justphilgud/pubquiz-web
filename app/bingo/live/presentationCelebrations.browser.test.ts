import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {existsSync,mkdtempSync,mkdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {waitForChromeEndpoint} from '../../../scripts/testing/chrome-endpoint';

const sleep=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));

test('music layout and all five-second winner celebrations preserve the live audio element',{timeout:90000},async()=>{
 const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p));assert.ok(chrome);
 const source=String.raw`
 import React from 'react';import{createRoot}from'react-dom/client';
 import AudienceClient from './app/bingo/live/AudienceClient';
 import{getPresentationTemplate}from'./app/rendering/templateRegistry';
 import{appendNotice}from './app/bingo/live/liveNotices';
 const template=getPresentationTemplate('phil-gud');
 let data={id:'synthetic-run',revision:1,startedAt:Date.now(),serverAt:Date.now(),label:'Film und Musik',roundNumber:6,roundColor:'#C64D3B',target:75,draws:[],claims:[],status:'RUNNING',design:{templateId:template.id,name:'Phil Gud',config:{tokens:template.tokens}},special:{motto:'Film und Musik',count:6,column:'B',delaySeconds:0,imageSeconds:20,audioKind:'FORWARD',media:{kind:'AUDIO',url:'/sample.wav',prompt:'Gesucht: Songtitel'},cue:{id:'cue',drawId:'draw',action:'PLAY',at:Date.now(),sequence:1}}};
 const nativeFetch=window.fetch.bind(window);
 window.fetch=(url,options)=>String(url).startsWith('/api/bingo/presentation/')?Promise.resolve(new Response(JSON.stringify({...data,serverAt:Date.now()}),{headers:{'Content-Type':'application/json'}})):nativeFetch(url,options);
 window.beginStage=(stage,name)=>{const at=Date.now()+1800;data={...data,revision:data.revision+1,notices:appendNotice([],{id:stage+at,roundId:'round',stage,name,at})};return data.notices[0];};
 window.measureMusic=()=>{
  const visual=document.querySelector('[data-audio-kind]'),mark=visual.firstElementChild,arrow=mark.firstElementChild,wave=mark.querySelector('.presentation-audio-waveform'),meta=document.querySelector('[aria-label="Sonderbingo-Rätsel"] h2').parentElement,stage=meta.parentElement;
  const a=arrow.getBoundingClientRect(),w=wave.getBoundingClientRect(),m=meta.getBoundingClientRect(),s=stage.getBoundingClientRect();
  return {centered:Math.abs((a.left+a.right-w.left-w.right)/2)<3,wide:w.width>s.width*.50,space:w.top-a.bottom,metaRight:Math.abs(m.right-s.right)<3,metaBelow:m.top>=w.bottom,visible:document.body.innerText,activation:!![...document.querySelectorAll('button')].find(b=>b.textContent.includes('Audio für diese')),fits:m.bottom<=s.bottom+1&&a.top>=s.top-1};
 };
 createRoot(document.getElementById('app')).render(<AudienceClient initial={data} audienceKey="synthetic"/>);
 `;
 const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,platform:'browser',format:'iife',write:false,outdir:'out',loader:{'.css':'local-css'},define:{'process.env.NODE_ENV':'"production"','process.env':'{}'}});
 const js=bundle.outputFiles.find(f=>f.path.endsWith('.js'))!,css=bundle.outputFiles.find(f=>f.path.endsWith('.css'))!;
 // Long synthetic silence lets the test observe the actual playback clock through all overlays.
 const wav=Buffer.alloc(44+16000*60);wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40);
 const server=createServer((req,res)=>{
  const path=req.url??'/';
  if(path==='/bundle.js'){res.setHeader('Content-Type','text/javascript');res.end(js.contents);}
  else if(path==='/style.css'){res.setHeader('Content-Type','text/css');res.end(css.contents);}
  else if(path==='/sample.wav'){res.setHeader('Content-Type','audio/wav');res.end(wav);}
  else if(path.startsWith('/branding/')){const file=resolve('public','.'+path);if(!existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',path.endsWith('.woff')?'font/woff':'image/png');res.end(readFileSync(file));}
  else {res.setHeader('Content-Type','text/html');res.end('<meta charset="utf-8"><link rel="stylesheet" href="/style.css"><style>*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%}.hidden{display:none}button{font:inherit}</style><div id="app"></div><script src="/bundle.js"></script>');}
 });
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address();assert.ok(address&&typeof address!=='string');
 const profile=mkdtempSync(join(tmpdir(),'bingo-celebration-')),browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--autoplay-policy=no-user-gesture-required',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore',windowsHide:true});
 let socket:WebSocket|undefined;
 try{
  const endpoint=await waitForChromeEndpoint(join(profile,'DevToolsActivePort'),{timeoutMs:30000,exited:()=>browser.exitCode!==null||browser.signalCode!==null});socket=new WebSocket(endpoint);
  await new Promise<void>((resolve,reject)=>{socket!.onopen=()=>resolve();socket!.onerror=()=>reject(Error('CDP unavailable'));});
  type Reply={targetId?:string;sessionId?:string;result?:{value?:unknown};exceptionDetails?:unknown;data?:string};
  let id=0;const pending=new Map<number,{resolve:(r:Reply)=>void;reject:(e:Error)=>void}>();
  socket.onmessage=e=>{const m=JSON.parse(String(e.data));const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(Error(m.error.message));else p?.resolve(m.result);};
  const call=(method:string,params:Record<string,unknown>,sessionId?:string)=>new Promise<Reply>((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});socket!.send(JSON.stringify({id:n,method,params,sessionId}));});
  const {targetId}=await call('Target.createTarget',{url:`http://127.0.0.1:${address.port}`}),{sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  const evaluate=async(expression:string)=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);assert.equal(r.exceptionDetails,undefined,JSON.stringify(r.exceptionDetails));return r.result?.value;};
  const until=async(expression:string)=>{const deadline=Date.now()+8000;while(Date.now()<deadline){if(await evaluate(expression))return;await sleep(35);}assert.fail('Timeout: '+expression);};
  const size=async(width:number,height:number)=>{await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);await sleep(100);};
  const artifactDir=process.env.BINGO_CELEBRATION_ARTIFACT_DIR;if(artifactDir)mkdirSync(artifactDir,{recursive:true});
  const screenshot=async(name:string)=>{if(!artifactDir)return;const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},sessionId);writeFileSync(join(artifactDir,name+'.png'),Buffer.from(shot.data!,'base64'));};
  await until('typeof window.measureMusic==="function"&&!!document.querySelector("[data-audio-kind]")');await evaluate('document.fonts.ready');
  for(const [width,height] of [[1092,614],[1366,768],[1920,1080]]){
   await size(width,height);
   const music=await evaluate('window.measureMusic()') as {centered:boolean;wide:boolean;space:number;metaRight:boolean;metaBelow:boolean;visible:string;activation:boolean;fits:boolean};
   assert.equal(music.centered,true);assert.equal(music.wide,true);assert.ok(music.space>=20);assert.equal(music.metaRight,true);assert.equal(music.metaBelow,true);assert.equal(music.fits,true);assert.equal(music.activation,true);
   assert.doesNotMatch(music.visible,/Musik vorwärts|Wiedergabe bereit|Wiedergabe angehalten|Bereit für das nächste Rätsel|Ausschnitt beendet/i);
   assert.match(music.visible,/Spalte B/i);assert.match(music.visible,/Gesucht: Songtitel/i);
  }
  await screenshot('musik-aktivierung');
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Audio für diese")).click()');
  await until('!!document.querySelector("audio")&&!document.querySelector("audio").paused&&document.querySelector("[data-audio-kind]").dataset.playing==="true"');
  await screenshot('musik-wiedergabe');await evaluate('window.originalAudio=document.querySelector("audio");window.audioInterruptions=[];for(const event of ["pause","seeking"])window.originalAudio.addEventListener(event,()=>window.audioInterruptions.push(event));true');
  for(const [stage,headline,label,pieces] of [['BINGO','MAKE SOME NOISE!','BINGO',28],['DOUBLE','MAKE SOME MORE NOISE!','DOUBLE BINGO',48],['TRIPLE','MAKE SOME FUCKING NOISE!','TRIPLE BINGO',80]] as const){
   const notice=await evaluate(`window.beginStage('${stage}','Kerstin')`) as {startsAt:number;endsAt:number};
   assert.equal(notice.endsAt-notice.startsAt,5000);
   const audioBefore=await evaluate('window.originalAudio.currentTime') as number;
   await until(`!!document.querySelector('[aria-label="Bingo-Rückmeldung"][data-stage="${stage}"]')`);
   assert.equal(await evaluate('document.querySelector("[aria-label=\\"Bingo-Rückmeldung\\"] section p").textContent'),headline);
   assert.equal(await evaluate('document.querySelector("[aria-label=\\"Bingo-Rückmeldung\\"] h2").textContent'),`KERSTIN HAT EIN ${label}!`);
   assert.equal(await evaluate('document.querySelectorAll("[aria-label=\\"Bingo-Rückmeldung\\"] div[aria-hidden=true] span").length'),pieces);
   await sleep(900);await screenshot(stage.toLowerCase());
   for(const [width,height] of [[1092,614],[1366,768],[1920,1080]]){
    await size(width,height);
    assert.equal(await evaluate(`(()=>{const card=document.querySelector('[aria-label="Bingo-Rückmeldung"] section'),bounds=card.getBoundingClientRect();return bounds.top>=0&&bounds.left>=0&&bounds.right<=innerWidth&&bounds.bottom<=innerHeight&&card.scrollHeight<=card.clientHeight+1&&card.scrollWidth<=card.clientWidth+1;})()`),true,`${stage} fits ${width}x${height}`);
   }
   if(artifactDir){await size(1366,768);await screenshot(stage.toLowerCase()+'-laptop');await size(1920,1080);}
   await sleep(Math.max(0,notice.endsAt-Date.now()-450));
   assert.equal(await evaluate('!!document.querySelector("[aria-label=\\"Bingo-Rückmeldung\\"]")'),true,'still visible near five seconds');
   await until('!document.querySelector("[aria-label=\\"Bingo-Rückmeldung\\"]")');
   assert.ok(Date.now()>=notice.endsAt-150&&Date.now()<notice.endsAt+800,'overlay expired based on the journal clock');
   assert.equal(await evaluate('document.querySelector("audio")===window.originalAudio&&!window.originalAudio.paused'),true);
   assert.deepEqual(await evaluate('window.audioInterruptions'),[]);
   assert.ok((await evaluate('window.originalAudio.currentTime') as number)>audioBefore+3,'playback advances through the winner notice');
  }
  // Optional local evidence: timestamped frames of each actual five-second animation.
  if(artifactDir&&process.env.BINGO_CELEBRATION_RECORD==='1'){
   await size(1280,720);
   for(const stage of ['BINGO','DOUBLE','TRIPLE']){
    const directory=join(artifactDir,stage.toLowerCase()+'-frames');mkdirSync(directory,{recursive:true});
    const notice=await evaluate(`window.beginStage('${stage}','Kerstin')`) as {startsAt:number;endsAt:number};
    await sleep(Math.max(0,notice.startsAt-Date.now()-350));
    const frames:{name:string;at:number}[]=[];
    while(Date.now()<notice.endsAt+350){
     const at=Date.now(),shot=await call('Page.captureScreenshot',{format:'jpeg',quality:85,captureBeyondViewport:false},sessionId),name='frame-'+frames.length.toString().padStart(3,'0')+'.jpg';
     writeFileSync(join(directory,name),Buffer.from(shot.data!,'base64'));frames.push({name,at});await sleep(65);
    }
    const manifest=frames.map((frame,index)=>"file '"+frame.name+"'\nduration "+((frames[index+1]?.at??(frame.at+100))-frame.at)/1000).join('\n')+"\nfile '"+frames.at(-1)!.name+"'\n";
    writeFileSync(join(directory,'frames.txt'),manifest);
   }
  }
  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]},sessionId);await size(1092,614);
  await evaluate('window.beginStage("TRIPLE","Alexandra von einem sehr langen synthetischen Familiennamen")');
  await until('!!document.querySelector("[aria-label=\\"Bingo-Rückmeldung\\"]")');
  assert.equal(await evaluate('getComputedStyle(document.querySelector("[aria-label=\\"Bingo-Rückmeldung\\"] section")).animationName'), 'none');
  assert.equal(await evaluate('getComputedStyle(document.querySelector("[aria-label=\\"Bingo-Rückmeldung\\"] div[aria-hidden=true]:last-of-type")).display'), 'none');
  assert.equal(await evaluate('(()=>{const c=document.querySelector("[aria-label=\\"Bingo-Rückmeldung\\"] section");return c.getBoundingClientRect().bottom<=innerHeight&&c.scrollHeight<=c.clientHeight+1;})()'),true);
 }finally{socket?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
});
