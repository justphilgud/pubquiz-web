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

test('music layout, live celebration sounds, media isolation and moderation previews',{timeout:150000},async()=>{
 const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p));assert.ok(chrome);
 const source=String.raw`
 import React from 'react';import{createRoot}from'react-dom/client';
 import AudienceClient from './app/bingo/live/AudienceClient';
 import CelebrationSoundControls from './app/bingo/live/CelebrationSoundControls';
 import moderationStyles from './app/bingo/live/EventModerationPanel.module.css';
 import BreakControls from './app/bingo/live/BreakControls';
 import {initialEventRun,applyEventRunEvent} from './app/bingo/live/eventRun';
 import{getPresentationTemplate}from'./app/rendering/templateRegistry';
 import{appendNotice}from './app/bingo/live/liveNotices';
 window.soundStarts=[];const nativeStart=AudioBufferSourceNode.prototype.start;AudioBufferSourceNode.prototype.start=function(...args){window.soundStarts.push({duration:this.buffer.duration,at:Date.now()});return nativeStart.apply(this,args);};
 const template=getPresentationTemplate('phil-gud');
 let data={id:'synthetic-run',celebrationSoundEnabled:false,revision:1,startedAt:Date.now(),serverAt:Date.now(),label:'Film und Musik',roundNumber:6,roundColor:'#C64D3B',target:75,draws:[],claims:[],status:'RUNNING',design:{templateId:template.id,name:'Phil Gud',config:{tokens:template.tokens}},special:{motto:'Film und Musik',count:6,column:'B',delaySeconds:0,imageSeconds:20,audioKind:'FORWARD',media:{kind:'AUDIO',url:'/sample.wav',prompt:'Gesucht: Songtitel'},cue:{id:'cue',drawId:'draw',action:'PLAY',at:Date.now(),sequence:1}}};
 const nativeFetch=window.fetch.bind(window);
 window.fetch=(url,options)=>String(url).startsWith('/api/bingo/presentation/')?Promise.resolve(new Response(JSON.stringify({...data,serverAt:Date.now()}),{headers:{'Content-Type':'application/json'}})):nativeFetch(url,options);
 window.enableSound=(enabled)=>{data={...data,revision:data.revision+1,celebrationSoundEnabled:enabled};};
 window.beginStage=(stage,name)=>{const at=Date.now()+1800;data={...data,revision:data.revision+1,notices:appendNotice([],{id:String(stage)+at,roundId:'round',stage:stage||undefined,name,at})};return data.notices[0];};
 window.measureMusic=()=>{
  const visual=document.querySelector('[data-audio-kind]'),mark=visual.firstElementChild,arrow=mark.firstElementChild,wave=mark.querySelector('.presentation-audio-waveform'),meta=document.querySelector('[aria-label="Sonderbingo-Rätsel"] h2').parentElement,stage=meta.parentElement;
  const a=arrow.getBoundingClientRect(),w=wave.getBoundingClientRect(),m=meta.getBoundingClientRect(),s=stage.getBoundingClientRect();
  return {centered:Math.abs((a.left+a.right-w.left-w.right)/2)<3,wide:w.width>s.width*.50,space:w.top-a.bottom,metaRight:Math.abs(m.right-s.right)<3,metaBelow:m.top>=w.bottom,visible:document.body.innerText,activation:!![...document.querySelectorAll('button')].find(b=>b.textContent.includes('Audio für diese')),fits:m.bottom<=s.bottom+1&&a.top>=s.top-1};
 };
 const root=createRoot(document.getElementById('app'));root.render(<AudienceClient initial={data} audienceKey="synthetic"/>);
 window.previewMode=()=>root.render(<main className={moderationStyles.root} style={{'--bingo-paper':'#faf8f2','--bingo-pink':'#f6c4dc','--bingo-yellow':'#f0fc16','--bingo-ink':'#171717'}}><CelebrationSoundControls enabled={true} canChange={true} onChange={(enabled)=>{window.changed=enabled}}/><div style={{flex:1}}>Abschlussübersicht</div></main>);
 const roundId='00000000-0000-4000-8000-000000000003';
 const initialBreak=()=>applyEventRunEvent(initialEventRun('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',{id:roundId,label:'Runde 6',target:30,issued:null,seriesIds:[]},Date.now()),{id:crypto.randomUUID(),actorId:1,at:Date.now(),command:{kind:'closeRound'}},[]);
 function BreakHarness(){const [state,setState]=React.useState(initialBreak);return <BreakControls roundId={roundId} timer={state.breakTimer} serverAt={Date.now()} disabled={false} onCommand={command=>{const next=applyEventRunEvent(state,{id:crypto.randomUUID(),actorId:1,at:Date.now(),command},[]);window.breakState=next;setState(next);}}/>;}
 window.breakMode=()=>root.render(<BreakHarness/>);
 window.showBreak=()=>{data={...data,revision:data.revision+1,phase:'BETWEEN',nextRound:{number:7,label:'Themenbingo'},breakTimer:window.breakState.breakTimer,celebrationSoundEnabled:false,notices:[]};root.render(<AudienceClient initial={data} audienceKey="synthetic"/>);};
 window.showHint=(value)=>{data={...data,revision:data.revision+1,phase:undefined,notices:[],hint:value};};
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
  else if(path.startsWith('/bingo/sounds/')){const file=resolve('public','.'+path);if(!existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type','audio/mpeg');res.end(readFileSync(file));}
  else if(path.startsWith('/branding/')){const file=resolve('public','.'+path);if(!existsSync(file)){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',path.endsWith('.woff')?'font/woff':'image/png');res.end(readFileSync(file));}
  else {res.setHeader('Content-Type','text/html');res.end('<meta charset="utf-8"><link rel="stylesheet" href="/style.css"><style>*{box-sizing:border-box}html,body{margin:0;width:100%;height:100%}.hidden{display:none}button{font:inherit}</style><div id="app"></div><script src="/bundle.js"></script>');}
 });
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address();assert.ok(address&&typeof address!=='string');
 const profile=mkdtempSync(join(tmpdir(),'bingo-celebration-')),browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore',windowsHide:true});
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
  const clickButton=async(label:string)=>{const rect=await evaluate('(()=>{const b=[...document.querySelectorAll("button")].find(b=>b.textContent.includes('+JSON.stringify(label)+'));if(!b)throw Error("Missing button");const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()') as {x:number;y:number};await call('Input.dispatchMouseEvent',{type:'mousePressed',...rect,button:'left',clickCount:1},sessionId);await call('Input.dispatchMouseEvent',{type:'mouseReleased',...rect,button:'left',clickCount:1},sessionId);};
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
  await clickButton('Audio für diese');
  await until('!!document.querySelector("audio")&&!document.querySelector("audio").paused&&document.querySelector("[data-audio-kind]").dataset.playing==="true"');
  await screenshot('musik-wiedergabe');await evaluate('window.originalAudio=document.querySelector("audio");window.audioInterruptions=[];for(const event of ["pause","seeking"])window.originalAudio.addEventListener(event,()=>window.audioInterruptions.push(event));true');
  await evaluate('window.beginStage("BINGO","Kerstin")');await until('!!document.querySelector("[data-stage=BINGO]")');
  assert.equal(await evaluate('window.originalAudio.paused'),false);assert.equal(await evaluate('window.soundStarts.length'),0);
  await until('!document.querySelector("[data-stage=BINGO]")');assert.deepEqual(await evaluate('window.audioInterruptions'),[]);
  await evaluate('window.enableSound(true)');await until('[...document.querySelectorAll("button")].some(b=>b.textContent==="Soundeffekte aktivieren")');
  await clickButton('Soundeffekte aktivieren');
  await until('document.querySelector("[data-bingo-presentation]").dataset.bingoSoundStatus==="ready"');
  for(const [stage,headline,label,pieces] of [['BINGO','MAKE SOME NOISE!','BINGO',28],['DOUBLE','MAKE SOME MORE NOISE!','DOUBLE BINGO',48],['TRIPLE','MAKE SOME FUCKING NOISE!','TRIPLE BINGO',80]] as const){
   const notice=await evaluate(`window.beginStage('${stage}','Kerstin')`) as {startsAt:number;endsAt:number};
   assert.equal(notice.endsAt-notice.startsAt,5000);
   const startsBefore=await evaluate('window.soundStarts.length') as number;

   await until(`!!document.querySelector('[aria-label="Bingo-Rückmeldung"][data-stage="${stage}"]')`);
   await until('window.originalAudio.paused');await until('window.soundStarts.length==='+String(startsBefore+1));
   const pausedAt=await evaluate('window.originalAudio.currentTime') as number;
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
   assert.equal(await evaluate('window.soundStarts.length'),startsBefore+1,'sound must start once across repeated status polls');
   assert.ok((await evaluate('window.originalAudio.currentTime') as number)<pausedAt+0.5,'music must not advance during the effect');
   assert.equal(await evaluate('window.audioInterruptions.includes("seeking")'),false);
  }
  const invalid=await evaluate('window.beginStage(null,"Private Name")') as {startsAt:number;endsAt:number};
  const invalidSoundCount=await evaluate('window.soundStarts.length') as number;
  await until('!!document.querySelector("[data-stage=NONE]")');await until('window.soundStarts.length==='+String(invalidSoundCount+1));
  assert.equal(await evaluate('document.querySelector("[data-stage=NONE] h2").textContent'),'NOT A BINGO!');
  assert.doesNotMatch(String(await evaluate('document.querySelector("[data-stage=NONE]").textContent')),/Private Name/);
  await sleep(900);await screenshot('invalid');assert.equal(invalid.endsAt-invalid.startsAt,3500);
  await until('!document.querySelector("[data-stage=NONE]")');
  // Optional local evidence: timestamped frames of each actual five-second animation.
  if(artifactDir&&process.env.BINGO_CELEBRATION_RECORD==='1'){
   await size(1280,720);
   for(const stage of ['BINGO','DOUBLE','TRIPLE','NONE']){
    const directory=join(artifactDir,stage.toLowerCase()+'-frames');mkdirSync(directory,{recursive:true});
    const notice=await evaluate(`window.beginStage('${stage === 'NONE' ? '' : stage}','Kerstin')`) as {startsAt:number;endsAt:number};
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

  await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]},sessionId);
  await evaluate('window.previewMode()');await until('!!document.querySelector("details summary")');
  await evaluate('document.querySelector("details summary").click()');
  for(const [width,height] of [[1092,614],[390,844]]){
   await size(width,height);
   const layout=await evaluate('(()=>{const details=document.querySelector("details"),box=details.getBoundingClientRect(),checkbox=details.querySelector("input").getBoundingClientRect(),buttons=[...details.querySelectorAll("button")];return {visible:box.height>0,checkboxWidth:checkbox.width,checkboxHeight:checkbox.height,buttonsVisible:buttons.every(button=>{const r=button.getBoundingClientRect();return r.top>=box.top&&r.bottom<=box.bottom+1&&r.right<=innerWidth&&r.left>=0;}),noScroll:details.scrollHeight<=details.clientHeight+1}})()') as {visible:boolean;checkboxWidth:number;checkboxHeight:number;buttonsVisible:boolean;noScroll:boolean};
   assert.equal(layout.visible,true);assert.ok(layout.checkboxWidth<=24&&layout.checkboxHeight<=24);assert.equal(layout.buttonsVisible,true);assert.equal(layout.noScroll,true);
  }
  await size(1092,614);await screenshot('moderation-controls');
  await evaluate('document.querySelector("input[type=checkbox]").click()');assert.equal(await evaluate('window.changed'),false);
  for(const label of ['Bingo','Double Bingo','Triple Bingo','Ungültiges Bingo']){
   const count=await evaluate('window.soundStarts.length') as number;
   await clickButton(label+' testen');
   await until('!!document.querySelector("[role=dialog]")');await until('window.soundStarts.length==='+String(count+1));
   await sleep(900);
   const typography=await evaluate('(()=>{const dialogue=document.querySelector("[role=dialog]"),h=dialogue.querySelector("h2"),c=getComputedStyle(h);return {family:c.fontFamily,size:parseFloat(c.fontSize),portal:dialogue.parentElement===document.body};})()') as {family:string;size:number;portal:boolean};
   assert.match(typography.family,/Bingo Audience Display/);assert.ok(typography.size>=32,label+' preview title was overridden by moderation CSS');assert.equal(typography.portal,true);
   await screenshot('moderation-'+label.toLowerCase().replaceAll(' ','-'));
   await evaluate('[...document.querySelectorAll("button")].find(b=>b.textContent==="Vorschau schließen").click()');await until('!document.querySelector("[role=dialog]")');
  }

  await evaluate('window.breakMode()');await until('!!document.querySelector("[aria-label=Rundenpause]")');
  await clickButton('Countdown starten / ändern');await until('window.breakState?.breakTimer?.endsAt>0');
  await clickButton('Countdown pausieren');await until('window.breakState.breakTimer.pausedSeconds>0');
  const held=await evaluate('window.breakState.breakTimer.pausedSeconds');await sleep(1100);assert.equal(await evaluate('window.breakState.breakTimer.pausedSeconds'),held);
  await clickButton('Countdown zurücksetzen');await until('window.breakState.breakTimer.pausedSeconds===300');
  await clickButton('Countdown fortsetzen');await until('window.breakState.breakTimer.endsAt>0');assert.equal(await evaluate('window.breakState.run.rounds.length'),1);
  await clickButton('Countdown pausieren');await until('window.breakState.breakTimer.pausedSeconds>0');
  await evaluate('window.showBreak()');await until('!!document.querySelector("[aria-label=\\"Verbleibende Pausenzeit\\"]")');
  await size(1920,1080);await evaluate('document.fonts.ready');await screenshot('pause');
  assert.match(String(await evaluate('document.body.innerText')),/Countdown pausiert/);assert.match(String(await evaluate('document.body.innerText')),/Themenbingo/);
  await evaluate('window.showHint("Synthetischer freigegebener Hinweis")');await until('!!document.querySelector("[aria-label=Hinweis]")');await screenshot('hinweis');
  await evaluate('window.showHint(undefined)');await until('!document.querySelector("[aria-label=Hinweis]")');
 }finally{socket?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
});
