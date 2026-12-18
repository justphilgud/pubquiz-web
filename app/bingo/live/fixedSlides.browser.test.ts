import {fixedSlideLayoutCheckSource} from '../../../scripts/testing/fixed-slide-layout';
import {PHIL_GUD} from '@/app/branding/philGud';
import {waitForChromeEndpoint} from "../../../scripts/testing/chrome-endpoint";
import {compile} from '@tailwindcss/node';
import {Scanner} from '@tailwindcss/oxide';
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve, dirname, basename } from "node:path";
import { tmpdir } from "node:os";
test("Quiz and Bingo use the same fixed-slide canvas, booking layout and scannable QR codes",async()=>{
 const chrome=[process.env.CHROME_BIN,"/usr/bin/google-chrome","/usr/bin/chromium","C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"].find(p=>p&&existsSync(p));assert.ok(chrome,"Chrome required");
 const origin=process.env.BINGO_CALENDAR_TEST_ORIGIN??'https://preview.example';assert.match(origin,/^https:\/\/[a-z0-9.-]+$/);const out='.artifacts/bingo-fixed-slides';
 const source=String.raw`import React from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';
import jsQR from 'jsqr';
import Bingo from './app/bingo/live/BingoFixedSlide';
import GrandFinale from './app/bingo/live/GrandFinaleSlide';
import Quiz from './app/rendering/presentation/PresentationSlideRenderer';
import{buildPresentationQualityFixture}from'./app/rendering/presentation/presentationQualityFixtures';
import{defaultCeremony,CEREMONY_SLIDES}from'./app/rendering/ceremony/ceremony';
import{ceremonyFixedSlide}from'./app/rendering/ceremony/fixedSlideConfig';
import{FIXED_SLIDE_FLOW_TYPES}from'./app/quiz/fixedSlidesPolicy';
import{getPresentationTemplate}from'./app/rendering/templateRegistry';
import{resolveQuizTheme}from'./app/rendering/theme/quizTheme';
import{toRuntimePresentationTemplate,toRuntimeAnswerFormTemplate}from'./app/rendering/presentationTemplates/presentationTemplate';
const root=createRoot(document.getElementById('app'));
window.renderGrandFinale=()=>flushSync(()=>root.render(<GrandFinale/>));
window.renderCase=async(id,kind,style,withAudio=false,longPrizes=false,revealCount=3,frozenAssets=false)=>{
 const t=getPresentationTemplate(style),managed={id:t.id,name:t.displayName,config:{version:1,tokens:t.tokens,design:t.design,surfaces:{presentation:t.variant,moderation:'BRANDED',answerForm:'BRANDED'}}};
 const design={version:1,templateId:t.id,name:managed.name,config:managed.config},title='Binglöckchen',state={...defaultCeremony(),slide:id,revealCount};
 if(withAudio)state.config.introMusicUrl='/fixture-intro.wav';
 state.config.prizes=longPrizes?['Goldpreis mit Wochenende und Abendessen für zwei Personen ','Silberpreis mit Gutschein und ausgewählten Spezialitäten ','Bronzepreis mit Weihnachtspaket und Veranstaltungsgutschein '].map(name=>name.repeat(6).slice(0,300)):['Ein Abendessen','Zwei Kinokarten','Eine Überraschung'];
 const config=ceremonyFixedSlide(state.config,id,title),theme=resolveQuizTheme({displayName:title,presentation:{template:toRuntimePresentationTemplate(managed),source:'EVENT_SERIES',requestedId:t.id,usedFallback:false},answerForm:{template:toRuntimeAnswerFormTemplate(managed),source:'EVENT_SERIES',requestedId:t.id,usedFallback:false}});
 const fixture=buildPresentationQualityFixture('booking',style==='phil-gud'?'PHIL_GUD':'EDITORIAL');
 const section=CEREMONY_SLIDES.filter(s=>s.id!=='raffle'&&s.phase===CEREMONY_SLIDES.find(s=>s.id===id).phase);
 fixture.quiz.intro_musik_url=withAudio?'/fixture-intro.wav':'';fixture.quiz.titel=title;fixture.quiz.intro_begruessungstitel=title;fixture.quiz.intro_preise=state.config.prizes.join('\n');fixture.quiz.intro_wartetext=config.body;fixture.quiz.intro_startzeit=config.startTime;fixture.quiz.intro_startsequenz_text=config.body;
 const slide={...fixture.slide,element:{...fixture.slide.element,type:FIXED_SLIDE_FLOW_TYPES[id],label:config.title,config,isStandard:true}};
 const props={...fixture,quiz:fixture.quiz,slide,slides:Array.from({length:section.length},()=>slide),slideIndex:section.findIndex(s=>s.id===id),slideLabel:id==='waiting'?'VOR DEM START':CEREMONY_SLIDES.find(s=>s.id===id).label,theme,displayState:{...fixture.displayState,renderMode:'DESIGN_PREVIEW',templateRevealCount:revealCount,endstandRevealCount:revealCount}};
 flushSync(()=>root.render(<div style={{height:'100vh',width:'100vw'}}>{kind==='bingo'?<Bingo state={state} title={title} design={design} assetBase={frozenAssets?'/fixture-frozen':undefined} preview/>:<Quiz {...props}/>}</div>));
 await new Promise(r=>setTimeout(r,60));await document.fonts.ready;
};
window.measureCase=async()=>{
 const scope=document.querySelector('.presentation-template'),stage=document.querySelector('.presentation-stage');
 const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,bottom:r.bottom,right:r.right};};
 const selectors=['.booking-slide h2','.booking-subheadline','.booking-description','.booking-benefits','.booking-contact','.booking-cta','.booking-url','.booking-qr svg'];
 const boxes=Object.fromEntries(selectors.flatMap(selector=>{const el=document.querySelector(selector);return el?[[selector,rect(el)]]:[]}));
 const clipped=Object.entries(boxes).filter(([,r])=>r.x<0||r.y<0||r.right>innerWidth+1||r.bottom>innerHeight+1).map(([selector])=>selector);
 const qr=[];
 for(const svg of document.querySelectorAll('.booking-qr svg,[data-fixed-editorial-qr] svg')){
  const r=svg.getBoundingClientRect(),image=new Image();image.src=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)],{type:'image/svg+xml;charset=utf-8'}));await image.decode();URL.revokeObjectURL(image.src);
  const canvas=document.createElement('canvas');canvas.width=Math.ceil(r.width)+24;canvas.height=Math.ceil(r.height)+24;const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,12,12,r.width,r.height);const pixels=ctx.getImageData(0,0,canvas.width,canvas.height),decoded=jsQR(pixels.data,canvas.width,canvas.height);qr.push({target:decoded?.data??null,box:rect(svg)});
 }
 const fonts=Object.fromEntries(['h2','.booking-description','.presentation-flow-lead'].flatMap(selector=>{const e=scope.querySelector(selector);return e?[[selector,{family:getComputedStyle(e).fontFamily,size:getComputedStyle(e).fontSize}]]:[]}));
 return {layout:window.checkFixedLayout(),canvas:rect(scope),stage:rect(stage),clipped,boxes,qr,fonts,overflow:document.documentElement.scrollWidth>innerWidth+1,visible:document.body.innerText};
};
`+"\nwindow.checkFixedLayout="+fixedSlideLayoutCheckSource+";";
 const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,platform:'browser',format:'iife',write:false,outdir:'out',loader:{'.css':'local-css'},plugins:[{name:'editor-fixture',setup(api){
 api.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'fixture'}));
 api.onResolve({filter:/^next\/link$/},()=>({path:'link',namespace:'fixture'}));
 api.onResolve({filter:/^\.\/actions$/},()=>({path:'actions',namespace:'fixture'}));
 api.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:path==='navigation'?"export const useRouter=()=>({refresh(){}})":path==='link'?"import React from 'react';export default function Link(props){return React.createElement('a',props)}":`export async function saveMatching(input){window.qa.calls++;if(window.qa.mode==='throw')throw Error('network');return window.qa.mode==='success'?{success:true}:{success:false,message:'Synthetischer Speicherfehler'};}export async function getMatchingSource(){return {success:false}};export async function getMatchingTemplates(){return {success:true,items:[]}};export async function findMatchingSources(){return {success:true,items:[],more:false}};`,loader:'js',resolveDir:process.cwd()}));
 }}],define:{'process.env.NODE_ENV':'"production"','process.env':'{}'}});
  const compiler=await compile(readFileSync('app/globals.css','utf8'),{base:resolve('app'),onDependency(){}});
  const scanner=new Scanner({sources:[{base:process.cwd(),pattern:'{app,components}/**/*.{ts,tsx}',negated:false}]});
  const styles=compiler.build(scanner.scan())+'\n'+readFileSync('app/branding/philGud.css','utf8')+'\n'+readFileSync('app/rendering/presentation/kommOnePresentation.css','utf8')+'\n'+(bundle.outputFiles.find(f=>f.path.endsWith('.css'))?.text??'');
  const server=createServer((request,response)=>{if(request.url==='/fixture-frozen/body'){response.setHeader('Content-Type','font/ttf');response.end(readFileSync('assets/fonts/bingo/geist.ttf'));}else if(request.url==='/fixture-frozen/display'){response.setHeader('Content-Type','font/woff');response.end(readFileSync('public/branding/phil-gud/phil-gud.woff'));}else if(request.url==='/fixture-frozen/logo'){response.setHeader('Content-Type','image/png');response.end(readFileSync('public/medien/synthetic-bingo-operations/original.png'));}else if(request.url==='/fixture-intro.wav'){const rate=8000,data=rate*2*2,wav=Buffer.alloc(44+data);wav.write('RIFF');wav.writeUInt32LE(36+data,4);wav.write('WAVEfmt ',8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(data,40);response.setHeader('Content-Type','audio/wav');response.end(wav);}else if(request.url?.startsWith('/branding/')&&!request.url.includes('..')&&existsSync('public'+request.url)){response.setHeader('Content-Type',request.url.endsWith('.png')?'image/png':request.url.endsWith('.svg')?'image/svg+xml':'font/woff');response.end(readFileSync('public'+request.url));}else if(request.url===PHIL_GUD.displayFontSource){response.setHeader('Content-Type','font/woff');response.end(readFileSync('public'+PHIL_GUD.displayFontSource));}else if(request.url==='/style.css'){response.setHeader('Content-Type','text/css');response.end(styles);}else if(request.url==='/bundle.js'){response.setHeader('Content-Type','application/javascript');response.end(bundle.outputFiles.find(f=>f.path.endsWith('.js'))!.contents);}else{response.setHeader('Content-Type','text/html');response.end('<meta charset="utf-8"><link rel="stylesheet" href="/style.css"><style>html,body,#app{margin:0;width:100%;height:100%}</style><div id="app"></div><script>window.__errors=[];window.onerror=message=>window.__errors.push(message);</script><script src="/bundle.js"></script>');}});
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const address=server.address();assert.ok(address&&typeof address!=='string');
  const profile = mkdtempSync(join(tmpdir(), "pubquiz-night-media-"));
  const browser = spawn(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-background-networking", "--no-first-run", "--autoplay-policy=no-user-gesture-required", `--user-data-dir=${profile}`, "--remote-debugging-port=0", "about:blank"], { stdio: "ignore" });
  let socket: WebSocket | undefined;
  try {
    // Use wall-clock waits: virtual time can exhaust media waits before metadata IO.
    const deadline = Date.now() + 60_000;
    const portFile = join(profile, "DevToolsActivePort");
    while (!existsSync(portFile) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
    assert.ok(existsSync(portFile), "Test browser did not start");
    const endpoint = await waitForChromeEndpoint(portFile);
    socket = new WebSocket(endpoint);
    await new Promise<void>((resolve, reject) => { socket!.onopen = () => resolve(); socket!.onerror = () => reject(new Error("Test browser connection failed")); });
    let nextId = 0;
    type ProtocolResult = { targetId?: string; sessionId?: string; result?: { value?: string }; data?:string;exceptionDetails?:unknown };
    const pending = new Map<number, { resolve: (result: ProtocolResult) => void; reject: (error: Error) => void }>();
    socket.onmessage = event => {
      const message = JSON.parse(String(event.data)) as { id?: number; result?: ProtocolResult; error?: { message: string } };
      if (!message.id) return;
      const request = pending.get(message.id); pending.delete(message.id);
      if (message.error) request?.reject(new Error(message.error.message));
      else request?.resolve(message.result ?? {});
    };
    const call = (method: string, params: Record<string, unknown>, sessionId?: string) => new Promise<ProtocolResult>((resolve, reject) => {
      const id = ++nextId; pending.set(id, { resolve, reject }); socket!.send(JSON.stringify({ id, method, params, sessionId }));
    });
    const { targetId } = await call("Target.createTarget", { url: `http://127.0.0.1:${address.port}` });
    const { sessionId } = await call("Target.attachToTarget", { targetId, flatten: true });
    const evaluate=async(expression:string)=>{const response=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);assert.equal(response.exceptionDetails,undefined,JSON.stringify(response));return response.result?.value;};
    while(await evaluate('typeof window.renderCase')!=='function'&&Date.now()<deadline)await new Promise(r=>setTimeout(r,50));
    assert.equal(await evaluate('typeof window.renderCase'),'function');mkdirSync(out,{recursive:true});
    type Measurement={layout:{roots:number;texts:number;issues:unknown[]};canvas:unknown;stage:unknown;boxes:Record<string,{x:number;y:number;width:number;height:number}>;fonts:unknown;clipped:string[];overflow:boolean;qr:{target:string|null;box:{x:number;y:number;right:number;bottom:number}}[];visible:string};
    const results=[];
    for(const [width,height] of [[1280,720],[1366,768],[1920,1080],[900,1000]]){
     await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);
     for(const style of ['lovd-ungegoogelt','phil-gud'])for(const id of ['waiting','countdown','welcome','rules','prizes','announcements','questionSubmission','calendar','booking']){
      const measurements:Record<string,Measurement>={};
      for(const kind of ['quiz','bingo']){
       await evaluate('window.renderCase('+[id,kind,style].map(v=>JSON.stringify(v)).join(',')+')');
       const raw=await evaluate('window.measureCase().then(value=>JSON.stringify(value))');assert.equal(typeof raw,'string',JSON.stringify(raw));const measured=JSON.parse(String(raw)) as Measurement;measurements[kind]=measured;
       assert.equal(measured.overflow,false,style+' '+id+' '+kind+' horizontal overflow');
       assert.deepEqual(measured.layout.issues,[],style+' '+id+' '+kind+' '+width+' visible, non-overlapping text');
       assert.deepEqual(measured.clipped,[],style+' '+id+' '+kind+' '+width+' clipped booking content');
       for(const qr of measured.qr){assert.ok(qr.target,style+' '+id+' '+kind+' QR decodes at its rendered size');assert.ok(qr.box.x>=0&&qr.box.y>=0&&qr.box.right<=width+1&&qr.box.bottom<=height+1,style+' '+id+' '+kind+' QR entirely visible');}
       if(kind==='bingo'&&width===1280&&(style==='lovd-ungegoogelt'||id==='booking'||id==='calendar')){const shot=await call('Page.captureScreenshot',{format:'png'},sessionId);writeFileSync(out+'/'+style+'-'+id+'-'+width+'.png',Buffer.from(shot.data!,'base64'));}
      }
      if(id!=='calendar'){
       assert.deepEqual(measurements.bingo.fonts,measurements.quiz.fonts,style+' '+id+' exact Quiz typography');
       for(const selector of Object.keys(measurements.quiz.boxes))for(const property of ['x','y','width','height'] as const)assert.ok(Math.abs(measurements.bingo.boxes[selector][property]-measurements.quiz.boxes[selector][property])<1.1,style+' '+id+' '+selector+' identical '+property);
      }
      if(id==='booking')assert.deepEqual(measurements.bingo.qr.map(q=>q.target),['https://philgud.events/']);
      if(id==='calendar'){assert.equal(measurements.bingo.qr.length,2);assert.ok(measurements.bingo.qr[0].target!.endsWith('/calendar/bingo.ics'));assert.ok(measurements.bingo.qr[1].target!.endsWith('/calendar/all.ics'));}
      results.push({width,height,style,id,measurements});
     }
    }
    // Shared prize geometry: all reveal steps with long stored names and the two live themes.
    for(const style of ['lovd-ungegoogelt','phil-gud'])for(const kind of ['quiz','bingo'])for(const [width,height] of [[1366,768],[1920,1080],[1092,614],[1536,864]]){
     await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);
     for(const count of [0,1,2,3]){
      await evaluate(`window.renderCase('prizes','${kind}','${style}',false,true,${count})`);
      const geometry=JSON.parse(String(await evaluate(`JSON.stringify((()=>{const v=document.querySelector('.presentation-content-viewport'),b=v.getBoundingClientRect(),rows=[...document.querySelectorAll('.ceremony-prize')];return {overflow:v.scrollHeight>v.clientHeight+2||v.scrollWidth>v.clientWidth+2,rows:rows.map(r=>{const box=r.getBoundingClientRect();return {visible:box.top>=b.top-1&&box.bottom<=b.bottom+1&&box.left>=b.left-1&&box.right<=b.right+1&&r.scrollHeight<=r.clientHeight+2&&r.scrollWidth<=r.clientWidth+2,revealed:r.dataset.revealed==='true'};})};})())`)));
      if(geometry.overflow){const shot=await call('Page.captureScreenshot',{format:'png'},sessionId);writeFileSync(out+`/v3-prizes-failure-${kind}-${style}-${width}.png`,Buffer.from(shot.data!,'base64'));console.log(JSON.stringify({kind,style,width,height,count,geometry}));}assert.equal(geometry.overflow,false,`${kind} ${style} ${width}x${height} step ${count} scroll`);
      assert.deepEqual(geometry.rows,Array.from({length:3},(_,i)=>({visible:true,revealed:i<count})),`${kind} ${style} ${width}x${height} step ${count}`);
      if(count===3){const shot=await call('Page.captureScreenshot',{format:'png'},sessionId);writeFileSync(out+`/v3-prizes-${kind}-${style}-${width}.png`,Buffer.from(shot.data!,'base64'));}
     }
    }
    // The deployed Bingo audience uses frozen font/logo routes, rather than loaded Quiz assets.
    for(const [width,height] of [[1366,768],[1920,1080],[1092,614],[1536,864]]){
     await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);
     for(const count of [0,1,2,3]){
      await evaluate(`window.renderCase('prizes','bingo','phil-gud',false,true,${count},true)`);
      const geometry=JSON.parse(String(await evaluate(`JSON.stringify((()=>{const v=document.querySelector('.presentation-content-viewport'),b=v.getBoundingClientRect(),elements=[...document.querySelectorAll('.ceremony-prize,.presentation-prizes-slide h2,.presentation-prizes-slide .presentation-legacy-kicker')];return {overflow:v.scrollHeight>v.clientHeight+2||v.scrollWidth>v.clientWidth+2,elements:elements.map(e=>{const box=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);const text=range.getBoundingClientRect();return {className:e.className,within:box.top>=b.top-1&&box.bottom<=b.bottom+1&&box.left>=b.left-1&&box.right<=b.right+1,textWithin:text.top>=b.top-1&&text.bottom<=b.bottom+1&&text.left>=b.left-1&&text.right<=b.right+1,height:e.clientHeight,scrollHeight:e.scrollHeight,width:e.clientWidth,scrollWidth:e.scrollWidth};})};})())`)));
      if(width===1920&&count===0)console.log('Frozen font stage zero geometry '+JSON.stringify(geometry));
      assert.equal(geometry.overflow,false,`frozen font prize viewport ${width}x${height} step ${count}: ${JSON.stringify(geometry)}`);
      assert.ok(geometry.elements.every((item:{within:boolean;textWithin:boolean})=>item.within&&item.textWithin),`frozen text visible ${width}x${height} step ${count}: ${JSON.stringify(geometry)}`);
      if(count===3){const shot=await call('Page.captureScreenshot',{format:'png'},sessionId);writeFileSync(out+`/v3-prizes-frozen-${width}.png`,Buffer.from(shot.data!,'base64'));}
     }
    }
    for(const style of ['ungegoogelt-default','ungegoogelt-dark','corporate-reference','birthday-reference','komm-one-pubquiz'])for(const [width,height]of [[1280,720],[1920,1080]]){
     await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);
     for(const id of ['questionSubmission','calendar']){
      await evaluate('window.renderCase('+[id,'quiz',style].map(v=>JSON.stringify(v)).join(',')+')');
      const checked=JSON.parse(String(await evaluate('window.measureCase().then(value=>JSON.stringify(value))'))) as Measurement;
      assert.deepEqual(checked.layout.issues,[],style+' '+id+' Quiz layout regression');
     }
    }
    await evaluate("window.renderCase('calendar','bingo','phil-gud')");
    await evaluate("(()=>{const style=document.createElement('style');style.id='synthetic-overlap-regression';style.textContent='.presentation-flow-calendar-pair .presentation-flow-qr{position:fixed!important;top:150px!important;left:100px!important;width:500px!important;height:500px!important}';document.head.append(style);})()");
    const negative=JSON.parse(String(await evaluate('JSON.stringify(window.checkFixedLayout())')));
    assert.ok(negative.issues.some((issue:{kind:string})=>issue.kind==='qr-overlap'),'layout guard detects the original QR/text overlap');
    await evaluate("document.getElementById('synthetic-overlap-regression').remove()");
    await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false},sessionId);
    for(const kind of ['quiz','bingo']){
     await evaluate("window.renderCase('countdown',"+JSON.stringify(kind)+",'lovd-ungegoogelt',true)");
     for(let attempt=0;attempt<100;attempt++){if(await evaluate('!!document.querySelector(\'[aria-label="Verbleibende Intro-Musik"]\')'))break;await new Promise(r=>setTimeout(r,30));}
     assert.equal(await evaluate('document.querySelector(\'[aria-label="Verbleibende Intro-Musik"]\')?.textContent'),'00:02',kind+' actual intro music duration');
    }
    await evaluate('window.renderGrandFinale()');
    assert.equal(await evaluate('document.querySelector("h1").textContent'),'Grand Finale');
    assert.equal(await evaluate('document.querySelector("section p").textContent'),'Verlosung der drei Hauptpreise unter allen Bingos der Runden 1–6');
    assert.equal(await evaluate('document.querySelectorAll("[data-podium-friend]").length'),5);
    assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-podium-friend=gudi]")).animationName'),'podium-dance-gudi');
    await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]},sessionId);
    assert.equal(await evaluate('getComputedStyle(document.querySelector("[data-podium-friend=gudi]")).animationName'),'none');
    assert.deepEqual(await evaluate('window.__errors'),[]);
    writeFileSync(out+'/report.json',JSON.stringify({status:'PASS',additionalQuizLayouts:20,layoutGuardNegative:true,results},null,2));

    await call("Browser.close", {});
  } finally {
    socket?.close();
    browser.kill();
    if (browser.exitCode === null) await new Promise(resolve => browser.once("exit", resolve));
    await new Promise<void>(resolve => server.close(() => resolve()));
    // Fresh, test-owned directory under tmpdir, never a user browser profile.
    assert.equal(dirname(resolve(profile)),resolve(tmpdir()));assert.ok(basename(profile).startsWith('pubquiz-night-media-'));
    try{rmSync(profile, { recursive: true, force: true, maxRetries: 20, retryDelay: 100 });}catch(error){if(!["EPERM","EBUSY"].includes((error as NodeJS.ErrnoException).code??""))throw error;process.emitWarning("Temporary Chrome profile remains locked by Windows.");}
  }
});
