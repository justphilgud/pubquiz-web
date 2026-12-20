import {fixedSlideLayoutCheckSource} from './fixed-slide-layout.ts';
import jsQR from 'jsqr';
import sharp from 'sharp';
/* eslint no-use-before-define: ["error", {"functions": false, "classes": true, "variables": true}] */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {waitForChromeEndpoint} from './chrome-endpoint.ts';
import {exerciseCr06} from './bingo-cr06-preview.browser.mjs';
import {startPreviewHeaderProxy} from './preview-header-proxy.ts';

assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.ok(['codex/bingo-event-operations','codex/bingloeckchen-live-test','codex/bingo-v3-ux','codex/bingo-evening-2027-01-ux'].includes(process.env.DEPLOYMENT_BRANCH??''));
const origin=process.env.BINGO_EVENING_PREVIEW_URL;
assert.match(origin??'',/^https:\/\/pubquiz-[a-z0-9]+-just-phil-gud\.vercel\.app$/);
const out='.artifacts/bingo-event-operations-preview',fixture=JSON.parse(fs.readFileSync(`${out}/fixture.json`,'utf8')),account=JSON.parse(process.env.BINGO_EVENING_ACCOUNTS);
assert.equal(fixture.sha,process.env.DEPLOYMENT_SHA);assert.ok(account.email.endsWith('@example.invalid'));
let bypass=process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
if(!bypass){
 const project=await fetch('https://api.vercel.com/v9/projects/prj_9Nnwer6B43P0nfrOZPIEygFWg666?teamId=team_BE4XNxNRwsaEnSb9N8FFvWEH',{headers:{Authorization:`Bearer ${process.env.VERCEL_TOKEN}`},redirect:'error'});
 assert.equal(project.ok,true);const metadata=await project.json();
 bypass=Object.entries(metadata.protectionBypass??{}).find(([,v])=>v.scope==='automation-bypass')?.[0];
}
assert.ok(bypass);
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&fs.existsSync(p));assert.ok(chrome);
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bingo-live-'));
const transport=await startPreviewHeaderProxy(origin,bypass,profile).catch(()=>{
 assert.equal(path.dirname(profile),path.resolve(os.tmpdir()));assert.ok(path.basename(profile).startsWith('bingo-live-'));
 fs.rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});throw Error('PREVIEW_HEADER_PROXY_SETUP_FAILED');
});
const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding',...transport.browserArgs,`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore',windowsHide:true,env:{...process.env,VERCEL_TOKEN:'',VERCEL_AUTOMATION_BYPASS_SECRET:'',DATABASE_URL:'',BINGO_EVENING_ACCOUNTS:''}});
let ws,id=0,phase='LOGIN',moderatorSession,audienceSession;const pending=new Map(),errors=[],delay=ms=>new Promise(r=>setTimeout(r,ms));
const call=(method,params={},sessionId,timeoutMs=150000)=>new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>{pending.delete(key);reject(Error(`CDP timeout ${method}`));},timeoutMs);pending.set(key,{resolve:r=>{clearTimeout(timer);resolve(r);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({id:key,method,params,sessionId}));});
const evaluate=async(s,expression)=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result?.value;};
async function until(check,label){const end=Date.now()+60000;while(Date.now()<end){try{if(await check())return;}catch(error){if(!/Execution context was destroyed|Cannot find context|Inspected target navigated/.test(error.message))throw error;}await delay(150);}throw Error(`Timeout ${label}`);}
const report={origin,sha:fixture.sha,gameId:fixture.gameId,checks:[],downloads:[],softFailures:[]};
try{
 const endpoint=await waitForChromeEndpoint(path.join(profile,'DevToolsActivePort'),{exited:()=>browser.exitCode!==null||browser.signalCode!==null});
 ws=new WebSocket(endpoint);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=e=>{const m=JSON.parse(String(e.data));
 if(m.method==='Page.javascriptDialogOpening'){void call('Page.handleJavaScriptDialog',{accept:true},m.sessionId);return;}if(m.method==='Runtime.exceptionThrown'){const e=m.params.exceptionDetails;errors.push({phase,text:e.text,description:e.exception?.description??null,url:e.url??null,stack:e.stackTrace?.callFrames.slice(0,8).map(f=>({url:f.url,functionName:f.functionName,lineNumber:f.lineNumber}))??[]});}if(!m.id)return;const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(Error(m.error.message));else p?.resolve(m.result??{});};
 const target=await call('Target.createTarget',{url:'about:blank',newWindow:true}),s=(await call('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;moderatorSession=s;
 await call('Page.enable',{},s);await call('Runtime.enable',{},s);await call('Network.enable',{},s);await call('Emulation.setTimezoneOverride',{timezoneId:process.env.DEPLOYMENT_BRANCH==='codex/bingo-matching-hydration'?'Europe/Berlin':'UTC'},s);
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:1000,deviceScaleFactor:1,mobile:false},s);
 const matchingPath=`/bingo/${fixture.publicId}`;
 await call('Page.navigate',{url:origin+'/login?callbackUrl='+encodeURIComponent(matchingPath)},s);await until(()=>evaluate(s,'!!document.querySelector("[name=email]")&&document.readyState==="complete"'),'login');
 assert.equal(await evaluate(s,'location.origin'),origin);
 await evaluate(s,`(()=>{const set=(name,value)=>{const e=document.querySelector('[name='+name+']');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));};set('email',${JSON.stringify(account.email)});set('password',${JSON.stringify(account.password)});document.querySelector('button[type=submit]').click();})()`);
 await until(()=>evaluate(s,`document.body?.innerText.includes(${JSON.stringify(fixture.title)})`),'authenticated event');
 phase='EVENT_OPERATIONS';
 report.browserCapabilities=await evaluate(s,`({timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,speechSupported:typeof window.speechSynthesis?.speak==='function'&&typeof SpeechSynthesisUtterance==='function',voiceLanguages:[...new Set((window.speechSynthesis?.getVoices()??[]).map(v=>v.lang))]})`);
 const runtime=await evaluate(s,"fetch('/api/admin/monitoring',{cache:'no-store'}).then(r=>r.json())");assert.equal(runtime.release,fixture.sha);assert.equal(runtime.environment,'preview');assert.equal(runtime.db.ok,true);
 const click=async(text,targetSession=s)=>{
  await call('Page.bringToFront',{},targetSession);
  // Every Quiz card keeps its own closed dialog in the DOM. Only a visible
  // button can be the user's intended target; hidden copies may be disabled.
  const find=`[...document.querySelectorAll('button')].find(e=>e.textContent.trim()===${JSON.stringify(text)}&&e.getClientRects().length>0)`;
  await until(()=>evaluate(targetSession,`document.readyState==='complete'&&!!(${find})&&!(${find}).disabled`),'interactive '+text);
  const point=await evaluate(targetSession,`(()=>{const b=${find};b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1},targetSession);await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1},targetSession);
 };
 const startBingo=async()=>{await click('Bingo starten');await until(()=>evaluate(s,'document.querySelector("[role=dialog]")?.innerText.includes("Bingoabend starten?")'),'explicit start confirmation');await click('Bestätigen');await until(async()=>{if(await evaluate(s,'document.body.innerText.includes("Nicht gespeichert.")'))throw Error('START_REJECTED_BY_APPLICATION');return evaluate(s,'document.body.innerText.includes("Intro läuft")');},'intro');};
 assert.ok(Number.isInteger(fixture.publicId));assert.ok(fixture.title.includes('synthetische'));
 const navigate=async(path,targetSession=s)=>{
  // Full reloads deliberately discard any late RSC navigation from the preceding save.
  await call('Page.navigate',{url:'about:blank'},targetSession);await until(()=>evaluate(targetSession,"location.href==='about:blank'&&document.readyState==='complete'"),'neutral document');
  const marker=randomUUID();await evaluate(targetSession,`window.__operationsNavigation=${JSON.stringify(marker)}`);await call('Page.navigate',{url:origin+path},targetSession);await until(()=>evaluate(targetSession,`window.__operationsNavigation!==${JSON.stringify(marker)}&&document.readyState==='complete'`),'new document '+path);
 };
 const setInput=async(selector,value)=>{
  await until(()=>evaluate(s,`(()=>{const e=document.querySelector(${JSON.stringify(selector)});return document.readyState==='complete'&&!!e&&e.getClientRects().length>0&&!e.disabled})()`),'editable input '+selector);
  await evaluate(s,`(()=>{const e=document.querySelector(${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 };
 const shot=async(name,targetSession=s)=>{await call('Page.bringToFront',{},targetSession);await evaluate(targetSession,'new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))');const image=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},targetSession);fs.writeFileSync(`${out}/${name}.png`,Buffer.from(image.data,'base64'));};
 if(['codex/bingloeckchen-live-test','codex/bingo-v3-ux','codex/bingo-evening-2027-01-ux'].includes(process.env.DEPLOYMENT_BRANCH)){
  phase='CR06';
  await exerciseCr06({assert,call,evaluate,until,click,navigate,setInput,shot,startBingo,fixture,report,s,origin,registerAudience:session=>{audienceSession=session;}});
 }else{
 phase='NAVIGATION_AND_TEAMS';
 assert.equal(await evaluate(s,'!!document.querySelector("#game-teams")'),false);
 assert.equal(await evaluate(s,'document.body.innerText.includes("Kalenderangaben speichern")'),false);
 const ownLinks=await evaluate(s,`[...document.querySelectorAll('a[href]')].map(e=>e.getAttribute('href')).filter(h=>h?.startsWith('/bingo/'+${JSON.stringify(fixture.gameId)}))`);assert.deepEqual(ownLinks,[]);
 await navigate(`/bingo/${fixture.gameId}`);assert.ok(await evaluate(s,`document.body.innerText.includes(${JSON.stringify(fixture.title)})`));
 await navigate(`/bingo?series=${fixture.seriesId}&edit=${fixture.publicId}#bingo-settings`);
 await until(()=>evaluate(s,'!!document.querySelector("#bingo-event-title")'),'combined settings');
 assert.equal(await evaluate(s,`document.querySelector('#bingo-settings').compareDocumentPosition(document.querySelector('article'))&Node.DOCUMENT_POSITION_FOLLOWING`),4);
 assert.equal(await evaluate(s,'document.querySelectorAll("#bingo-settings form").length'),1);
 assert.equal(await evaluate(s,'document.querySelectorAll("[aria-label*=Teamzuordnung]").length'),0);
 phase='PROFILE_MENU';
 try{
 await evaluate(s,`document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))`);
 await evaluate(s,`document.querySelector('.profile-menu-trigger').scrollIntoView({block:'center',behavior:'instant'})`);
 const profileStyle=await evaluate(s,`(()=>{const e=document.querySelector('[aria-label="Benutzermenü öffnen"]'),r=e.getBoundingClientRect();return {background:getComputedStyle(e).backgroundColor,arrow:getComputedStyle(e.querySelector('svg')).color,x:r.x+r.width/2,y:r.y+r.height/2,hoverCapable:matchMedia('(hover:hover)').matches,pointHitsTrigger:e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),avatar:[...e.querySelectorAll('*')].map(n=>getComputedStyle(n).backgroundColor)}})()`);
 report.profileEvidence=profileStyle;assert.equal(profileStyle.pointHitsTrigger,true);
 assert.ok(['rgba(0, 0, 0, 0)','rgb(0, 0, 0)'].includes(profileStyle.background));assert.equal(profileStyle.arrow,'rgb(255, 255, 255)');assert.ok(profileStyle.avatar.includes('rgb(246, 196, 220)'));
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:profileStyle.x,y:profileStyle.y},s);
 if(profileStyle.hoverCapable)await until(()=>evaluate(s,`getComputedStyle(document.querySelector('[aria-label="Benutzermenü öffnen"]')).backgroundColor==='rgb(240, 252, 22)'`),'yellow profile hover');
 else report.checks.push('Hosted browser has no CSS hover capability; physical yellow-hover contract covered by the separate actual-component/built-CSS Chrome check, not claimed as hosted hover proof.');
 report.profileEvidence.afterMove=await evaluate(s,`(()=>{const e=document.querySelector('.profile-menu-trigger');return {hovered:e.matches(':hover'),background:getComputedStyle(e).backgroundColor}})()`);
 await evaluate(s,`document.querySelector('[aria-label="Benutzermenü öffnen"]').click()`);await until(()=>evaluate(s,'document.querySelector(".profile-menu-trigger").getAttribute("aria-expanded")==="true"&&document.querySelector(".profile-menu-trigger").parentElement.innerText.includes("Abmelden")'),'profile dropdown visible');await evaluate(s,`document.querySelector('[aria-label="Benutzermenü öffnen"]').click()`);
 await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1},s);
 }catch(error){report.softFailures.push({phase,error:error.message});report.profileFailureState=await evaluate(s,`(()=>{const e=document.querySelector('.profile-menu-trigger');return {hovered:e.matches(':hover'),hoverCapable:matchMedia('(hover:hover)').matches,background:getComputedStyle(e).backgroundColor}})()`);await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape'},s);}
 phase='ATOMIC_PUBLIC_SETTINGS';
 await setInput('#bingo-public-title','Öffentliche Bingo-Betrieb QA');
 await setInput('#bingo-public-image',origin+'/medien/synthetic-bingo-operations/original.png');
 await evaluate(s,`(()=>{const e=document.querySelector('#bingo-settings input[type=checkbox]');if(!e.checked)e.click()})()`);
 await click('Veranstaltung speichern');
 await until(()=>evaluate(s,'!document.querySelector("#bingo-settings")'),'combined save returns to list');
 const published=async()=>(await evaluate(s,`fetch('/api/public/events?format=BINGO',{cache:'no-store'}).then(r=>r.json()).then(v=>v.events.find(e=>e.id===${JSON.stringify(fixture.gameId)}))`));
 await until(async()=>!!await published(),'public event without start');const firstPublic=await published();
 assert.equal(firstPublic.location,'Synthetischer Reihenort');assert.equal(firstPublic.description,'Öffentliche synthetische Reihenbeschreibung');assert.equal(firstPublic.imageUrl,origin+'/medien/synthetic-bingo-operations/original.png');assert.equal(firstPublic.reservationUrl,'https://example.invalid/reservieren');
 await navigate(`/bingo?series=${fixture.seriesId}&edit=${fixture.publicId}#bingo-settings`);await until(()=>evaluate(s,'!!document.querySelector("#bingo-event-date")'),'settings reopen');
 const nextDate=fixture.date.slice(0,8)+'02';await setInput('#bingo-event-date',nextDate);await setInput('#bingo-public-venue','Eigener synthetischer Ort');await click('Veranstaltung speichern');
 await until(()=>evaluate(s,'!document.querySelector("#bingo-settings")'),'date save returns to list');
 await until(async()=>(await published())?.date===nextDate,'published date change');const nextPublic=await published();assert.equal(nextPublic.uid,firstPublic.uid);assert.equal(nextPublic.location,'Eigener synthetischer Ort');assert.ok(nextPublic.sequence>firstPublic.sequence);
 await navigate(`/bingo?series=${fixture.seriesId}&edit=${fixture.publicId}#bingo-settings`);await until(()=>evaluate(s,'!!document.querySelector("#bingo-event-title")'),'settings reloaded');await shot('settings-and-profile');
 report.checks.push('One settings form above the list; no Bingo team UI; atomic public save/date update with stable calendar UID and inherited metadata without starting; UUID and numeric paths work. Profile evidence and independent failures recorded separately.');
 phase='FIXED_SLIDES_EDITOR';
 await navigate(`/bingo/${fixture.publicId}/slides/outro?slide=booking`);
 await until(()=>evaluate(s,'!!document.querySelector("[name=booking_headline]")'),'shared Quiz booking fields');
 const originalBooking=await evaluate(s,'Object.fromEntries([...document.querySelectorAll("[name^=booking_]")].map(e=>[e.name,e.value]))');
 assert.equal(Object.keys(originalBooking).length,9);
 await setInput('[name=booking_headline]','Synthetische Buchung');await setInput('[name=booking_qrUrl]','https://example.invalid/bingo-test');await shot('shared-booking-editor');await click('Slide speichern');
 await until(()=>evaluate(s,'document.body.innerText.includes("Slide gespeichert.")'),'independent slide save');
 assert.equal(await evaluate(s,'document.querySelector("[name=booking_headline]").value'),'Synthetische Buchung');
 await navigate(`/bingo/${fixture.publicId}/slides/outro?slide=booking`);assert.equal(await evaluate(s,'document.querySelector("[name=booking_qrUrl]").value'),'https://example.invalid/bingo-test');
 const beforePreview=await evaluate(s,`fetch('/api/bingo/presentation-game/${fixture.gameId}',{cache:'no-store'}).then(r=>r.json()).then(v=>v.ceremony)`);
 await navigate(`/bingo/${fixture.publicId}/slides/outro/preview?slide=booking`);await until(()=>evaluate(s,'!!document.querySelector(".booking-qr svg")'),'saved read-only booking preview');
 assert.ok(await evaluate(s,'document.body.innerText.includes("Synthetische Buchung")'));await shot('shared-booking-saved-preview');
 const afterPreview=await evaluate(s,`fetch('/api/bingo/presentation-game/${fixture.gameId}',{cache:'no-store'}).then(r=>r.json()).then(v=>v.ceremony)`);assert.deepEqual(afterPreview,beforePreview);
 await navigate(`/bingo/${fixture.publicId}/slides/outro?slide=booking`);
 for(const [name,value]of Object.entries(originalBooking))await evaluate(s,`(()=>{const e=document.querySelector('[name=${name}]'),prototype=e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await click('Slide speichern');await until(()=>evaluate(s,'document.body.innerText.includes("Slide gespeichert.")'),'restore synthetic booking defaults');
 report.checks.push('Actual shared Quiz editor, all nine BookingFields, per-slide save and reload, custom QR destination persisted, saved preview read-only with identical live ceremony revision/config; synthetic defaults restored through the application.');
 phase='INITIAL_PIXEL_STAGE';
 await navigate(`/bingo/content/${fixture.templateId}`);await until(()=>evaluate(s,'document.querySelectorAll("tr[data-matching-number]").length===75'),'central matching');
 await click('Verfügbare Pixelstufen ergänzen');await until(()=>evaluate(s,'document.body.innerText.includes("Verfügbare Pixelstufen übernommen")'),'fresh authorized pixel variants');
 const selectStage=async(number,stage)=>evaluate(s,`(()=>{const e=document.querySelector('[aria-label="Initiale Pixelstufe Kugel ${number}"]');if(!e)throw Error('Stage field missing');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${JSON.stringify(String(stage))});e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 assert.equal(await evaluate(s,'document.querySelector("[aria-label=\\\"Initiale Pixelstufe Kugel 4\\\"]").value'),'1');assert.equal(await evaluate(s,'document.querySelector("[aria-label=\\\"Initiale Pixelstufe Kugel 5\\\"]").value'),'2');
 await selectStage(5,3);await click('Zuordnungssatz speichern');await until(()=>evaluate(s,'document.body.innerText.includes("Keine ungespeicherten Änderungen")'),'pixel save');
 await navigate(`/bingo/content/${fixture.templateId}`);await until(()=>evaluate(s,'!!document.querySelector("[aria-label=\\\"Initiale Pixelstufe Kugel 5\\\"]")'),'pixel reload');assert.equal(await evaluate(s,'document.querySelector("[aria-label=\\\"Initiale Pixelstufe Kugel 5\\\"]").value'),'3');
 await selectStage(5,2);await click('Zuordnungssatz speichern');await until(()=>evaluate(s,'document.body.innerText.includes("Keine ungespeicherten Änderungen")'),'default restored');await evaluate(s,'document.querySelector("tr[data-matching-number=\\\"4\\\"]").scrollIntoView({block:"start"})');await shot('initial-pixel-stage');
 phase='TWO_WINDOWS_START';
 await navigate(`/bingo/${fixture.publicId}/moderation`);await until(()=>evaluate(s,'[...document.querySelectorAll("button")].some(b=>b.textContent==="Bingo starten")'),'start header');
 const publicTarget=await call('Target.createTarget',{url:origin+`/bingo/${fixture.publicId}/praesentation`,newWindow:true}),audience=(await call('Target.attachToTarget',{targetId:publicTarget.targetId,flatten:true})).sessionId;
 audienceSession=audience;
 await call('Page.enable',{},audience);await call('Runtime.enable',{},audience);await call('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false},audience);
 await startBingo();await click('Runde 1 anzeigen');await click('Runde starten');
 // The reset control reflects all in-flight commands, whereas the number input
 // intentionally remains editable while a media command is being saved.
 const idleModeration=()=>until(()=>evaluate(s,`[...document.querySelectorAll('button')].some(e=>e.textContent==='Bingo zurücksetzen'&&!e.disabled)`),'all prior commands acknowledged');
 const draw=async number=>{await idleModeration();await setInput('[aria-label="Neue Zahl"]',String(number));await until(()=>evaluate(s,'!document.querySelector("[aria-label=\\\"Zahl veröffentlichen\\\"]").disabled'),'publish enabled');await evaluate(s,'document.querySelector("[aria-label=\\\"Zahl veröffentlichen\\\"]").click()');await until(()=>evaluate(s,`(()=>{const e=document.querySelector('[aria-label="Neue Zahl"]'),current=[...document.querySelectorAll('span')].find(e=>e.textContent==='Aktuelle Zahl')?.parentElement.querySelector('strong')?.textContent;return !!e&&e.value===''&&!e.disabled&&current===${JSON.stringify('BINGO'[Math.floor((number-1)/15)]+' '+number)}})()`),'draw committed and controls ready');await idleModeration();};
 await draw(7);await click('Nächste Runde →');
 await until(()=>evaluate(s,'!!document.querySelector("[role=dialog]")||document.body.innerText.includes("Runde starten")'),'round transition');
 if(await evaluate(s,'!!document.querySelector("[role=dialog]")'))await click('Wechsel fortsetzen');await click('Runde starten');
 await until(()=>evaluate(audience,'!!document.querySelector("[aria-label=\\\"Sonderbingo-Rätsel\\\"]")'),'themed audience');
 await click('Audio für diese Präsentation aktivieren',audience);
 phase='DIRECTION_AND_STOP';
 await draw(1);await until(()=>evaluate(audience,'!!document.querySelector("audio")'),'automatic original audio');
 if(await evaluate(audience,'[...document.querySelectorAll("button")].some(b=>b.textContent.includes("Medienwiedergabe einmalig aktivieren"))'))await evaluate(audience,'[...document.querySelectorAll("button")].find(b=>b.textContent.includes("Medienwiedergabe einmalig aktivieren")).click()');
 await click('Vorwärts abspielen');await until(()=>evaluate(audience,'!!document.querySelector("audio")&&!document.querySelector("audio").paused&&document.querySelector("audio").currentTime>0'),'forward plays');
 await until(()=>evaluate(s,'document.body.innerText.includes("Wiedergabe läuft")'),'confirmed audio status');
 await evaluate(audience,'void(window.__priorAudio=document.querySelector("audio"))');await click('Rückwärts abspielen');
 await until(()=>evaluate(audience,'!!document.querySelector("audio")&&document.querySelector("audio")!==window.__priorAudio&&document.querySelector("audio").currentSrc.startsWith("blob:")&&!document.querySelector("audio").paused&&document.querySelector("audio").currentTime>0'),'reversed actual clip');assert.equal(await evaluate(audience,'window.__priorAudio.paused'),true);await evaluate(audience,'void(window.__reverseAudio=document.querySelector("audio"))');
 const reverseEvidence=await evaluate(audience,`(async()=>{const a=document.querySelector('audio'),c=new OfflineAudioContext(1,1,16000),d=await c.decodeAudioData(await (await fetch(a.currentSrc)).arrayBuffer());return {seconds:d.duration,frames:d.length,channels:d.numberOfChannels,playing:!a.paused,audioElements:document.querySelectorAll('audio').length}})()`);assert.equal(reverseEvidence.audioElements,1);assert.ok(Math.abs(reverseEvidence.seconds-12)<.01);assert.equal(reverseEvidence.playing,true);report.reverseEvidence=reverseEvidence;
 await click('Stopp');await until(()=>evaluate(audience,'!document.querySelector("audio")'),'stopped audio removed');assert.equal(await evaluate(audience,'window.__reverseAudio.paused'),true);await until(()=>evaluate(s,'document.body.innerText.includes("Gestoppt")'),'confirmed stop');
 await draw(2);await until(()=>evaluate(audience,'!!document.querySelector("audio")'),'configured reverse first play');await click('Vorwärts abspielen');await until(()=>evaluate(audience,'document.querySelector("audio")?.currentSrc.startsWith("blob:")'),'reverse source played forward');
 await draw(3);await until(()=>evaluate(s,'document.body.innerText.includes("Rätsel erneut zeigen/abspielen")'),'8bit replay remains');await click('Rätsel erneut zeigen/abspielen');
 report.checks.push('Automatic configured audio; explicit forward/reverse/repeat/stop in presentation only; decoded reversed WAV and old element paused, one audio node; actual same-browser playback and stop confirmation; existing 8-bit replay retained. Synthetic tones only, no real-song claim.');
 phase='PIXEL_SWITCHES';
 await draw(4);const imageAsset=()=>evaluate(audience,`(()=>{const img=document.querySelector('[alt="Rätselbild"]');if(!img)return null;const r=img.getBoundingClientRect();return img.complete&&img.naturalWidth>0&&!img.hidden&&r.width>=80&&r.height>=80?img.getAttribute('src'):null})()`);
 await until(async()=>(await imageAsset())?.endsWith(fixture.pixelAssets.pixel_stage_1_image),'configured initial stage one');
 await delay(6200);assert.ok((await imageAsset())?.endsWith(fixture.pixelAssets.pixel_stage_1_image),'Pixel must remain visible beyond its configured five-second image duration');await shot('pixel-persistent-initial',audience);
 await navigate(`/bingo/${fixture.publicId}/praesentation`,audience);await until(async()=>(await imageAsset())?.endsWith(fixture.pixelAssets.pixel_stage_1_image),'same old Pixel survives full presentation reload');
 for(const [button,variant]of [['Stufe 3','pixel_stage_3_image'],['Stufe 1','pixel_stage_1_image'],['Originalbild anzeigen','pixel_original_image'],['Stufe 2','pixel_stage_2_image']]){
  await click(button);await idleModeration();await until(async()=>(await imageAsset())?.endsWith(fixture.pixelAssets[variant]),'pixel '+variant);
  await until(()=>evaluate(s,`[...document.querySelectorAll('[aria-label="Pixelsteuerung"] button')].find(b=>b.textContent===${JSON.stringify(button)})?.getAttribute('aria-pressed')==='true'`),'confirmed selected pixel control '+button);
  assert.equal(await evaluate(s,`getComputedStyle([...document.querySelectorAll('[aria-label="Pixelsteuerung"] button')].find(b=>b.textContent===${JSON.stringify(button)})).backgroundColor`),'rgb(246, 196, 220)');
  assert.equal(await evaluate(audience,'document.body.innerText.includes("QA Kartenbegriff")'),false);
  const imageProof=await evaluate(audience,`(()=>{const img=document.querySelector('[alt="Rätselbild"]'),r=img.getBoundingClientRect();return {complete:img.complete,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,width:r.width,height:r.height}})()`);(report.pixelImages??=[]).push({variant,...imageProof});
  if(variant==='pixel_original_image')await shot('pixel-original-no-answer',audience);
 }
 await evaluate(audience,'void(window.__priorImage=document.querySelector("[alt=\\\"Rätselbild\\\"]"))');await draw(5);await until(async()=>(await imageAsset())?.endsWith(fixture.pixelAssets.pixel_stage_2_image)&&await evaluate(audience,'document.querySelector("[alt=\\\"Rätselbild\\\"]")!==window.__priorImage'),'new draw uses default stage two');await shot('media-controls');
 report.checks.push('Per-entry initial pixel stage saves/reloads; default two; configured one used on draw and still decoded/visible beyond the stored five-second image duration; arbitrary 3 → 1 → original → 2, selected-state feedback, original without solution text, no new draw.');
 phase='OUTRO_AND_TYPOGRAPHY';
 await click('Runde abschließen');await click('Bestätigen');await until(()=>evaluate(s,'document.body.innerText.includes("Das Outro ist noch nicht bereit")'),'explicit pending earlier round');
 assert.equal(await evaluate(s,'document.querySelector("[aria-label=\\\"Ablaufsteuerung\\\"] h2")?.textContent'),'Outro');await shot('outro-open-rounds');
 await click('Abend abschließen und Outro anzeigen');await until(()=>evaluate(s,'document.querySelector("[role=dialog]")?.innerText.includes("Dieser Durchlauf wird endgültig beendet")'),'explicit finalization confirmation');await click('Bestätigen');
 await until(()=>evaluate(s,'document.body.innerText.includes("Bingo beendet")'),'confirmed finalization');
 await until(()=>evaluate(audience,'document.querySelector("[data-ceremony-slide=announcements]")&&document.body.innerText.includes("Danke fürs Mitspielen!")'),'actual outro, not intro');
 const audienceFrame=async(label)=>{
  await evaluate(audience,'document.fonts.ready');
  const frame=await evaluate(audience,`(()=>{const root=document.querySelector('[data-bingo-fixed-slide]'),logo=root?.querySelector('header img'),fonts=root?[...root.querySelectorAll('h2,p,li,footer')].filter(e=>e.getClientRects().length&&e.textContent.trim()).map(e=>({text:e.textContent.slice(0,55),font:getComputedStyle(e).fontFamily})):[];return {shared:!!root?.querySelector('.presentation-stage'),design:root?.dataset.designStyle,fonts,logoLoaded:!logo||logo.complete&&logo.naturalWidth>0,overflow:document.documentElement.scrollWidth>innerWidth+1}})()`);
  frame.layout=await evaluate(audience,'('+fixedSlideLayoutCheckSource+')()');assert.ok(frame.layout.roots>0,label+' measured slide content');assert.deepEqual(frame.layout.issues,[],label+' no clipped or overlapping copy');
  assert.ok(frame.shared,label+' actual shared Quiz canvas');assert.ok(frame.logoLoaded,label+' retained design logo');assert.equal(frame.overflow,false,label+' horizontal overflow');assert.ok(frame.fonts.length,label+' visible content');
  const rectangles=await evaluate(audience,`[...document.querySelectorAll('.booking-qr,[data-fixed-editorial-qr] .presentation-flow-qr')].map(e=>{const r=e.getBoundingClientRect();return {x:Math.floor(r.x),y:Math.floor(r.y),width:Math.ceil(r.width),height:Math.ceil(r.height),right:r.right,bottom:r.bottom}})`);
  const decoded=[];
  for(const rect of rectangles){assert.ok(rect.x>=0&&rect.y>=0&&rect.right<=1367&&rect.bottom<=769,label+' complete QR visible');const screenshot=await call('Page.captureScreenshot',{format:'png',clip:{x:rect.x,y:rect.y,width:rect.width,height:rect.height,scale:1}},audience);const pixels=await sharp(Buffer.from(screenshot.data,'base64')).ensureAlpha().raw().toBuffer({resolveWithObject:true});const qr=jsQR(new Uint8ClampedArray(pixels.data),pixels.info.width,pixels.info.height);assert.ok(qr,label+' QR decodes from actual browser screenshot');decoded.push(qr.data);}
  if(label==='calendar'){assert.equal(decoded.length,2);assert.ok(decoded[0].endsWith('/calendar/bingo.ics'));assert.ok(decoded[1].endsWith('/calendar/all.ics'));}
  if(label==='booking')assert.deepEqual(decoded,['https://philgud.events/']);
  if(label==='question submission')assert.deepEqual(decoded,[origin+'/frage-einreichen']);
  (report.fixedSlides??=[]).push({label,...frame,decoded,rectangles});
 };
 await audienceFrame('Outro announcements');await shot('outro-announcements',audience);
 for(const [slide,label]of [['questionSubmission','question submission'],['calendar','calendar'],['booking','booking']]){await click('Nächste Slide →');await until(()=>evaluate(audience,`!!document.querySelector('[data-ceremony-slide="${slide}"]')`),'outro '+slide);await audienceFrame(label);await shot('shared-outro-'+slide,audience);}
 report.checks.push('Actual Outro uses the shared Quiz frame, headings/body typography and frozen logo. Question submission, both public calendar targets and booking QR decode from the rendered screenshot, remain wholly visible and use the exact expected destinations.');
 phase='RESET_AND_RESTART';
 await click('Bingo zurücksetzen');await until(()=>evaluate(s,'!!document.querySelector("[role=dialog]")'),'reset confirmation');assert.ok(await evaluate(s,'document.querySelector("[role=dialog]").innerText.includes("Karten, Prüfcodes, Inhalte, Medien und Einstellungen bleiben erhalten")'));await click('Bestätigen');
 await until(()=>evaluate(s,'document.body.innerText.includes("Bereit zum Start")'),'moderation reset');await until(()=>evaluate(audience,'!document.querySelector("audio")&&!document.querySelector("[alt=\\\"Rätselbild\\\"]")'),'presentation reset');
 await startBingo();await click('Runde 1 anzeigen');await click('Runde starten');await draw(7);
 await until(()=>evaluate(audience,'document.querySelector("[data-number=\\\"7\\\"]")?.getAttribute("data-state")==="current"'),'already open presentation follows fresh run');
 await shot('fresh-run-same-cards');await shot('fresh-presentation',audience);
 report.checks.push('Explicit reset confirmation; both windows clear media/state; fresh restart follows in already open presentation and reuses the same cards. Database postcheck verifies all card rows and codes byte-identical.');
 await click('Bingo zurücksetzen');await click('Bestätigen');await until(()=>evaluate(s,'document.body.innerText.includes("Bereit zum Start")'),'prepared handoff after fresh-run proof');
 await navigate(`/bingo?series=${fixture.seriesId}`);
 await until(()=>evaluate(s,`[...document.querySelectorAll('article')].some(e=>e.innerText.includes(${JSON.stringify(fixture.title)})&&e.innerText.includes('Vorbereitung')&&!e.innerText.includes('Beendet'))`),'reset overview is prepared');await shot('reset-overview-prepared');
 await navigate(`/bingo/${fixture.publicId}/karten`);await until(()=>evaluate(s,'document.body.innerText.includes("Karten und PDF")'),'numeric cards path');report.lightProfileEvidence=await evaluate(s,`(()=>{const b=document.querySelector('.profile-menu-trigger');return {background:getComputedStyle(b).backgroundColor,arrow:getComputedStyle(b.querySelector('svg')).color}})()`);assert.deepEqual(report.lightProfileEvidence,{background:'rgb(0, 0, 0)',arrow:'rgb(255, 255, 255)'});await shot('numeric-card-navigation');
 }
 assert.deepEqual(transport.state.errors,[]);assert.equal(transport.state.denied,0);assert.deepEqual(errors,[]);assert.deepEqual(report.softFailures,[]);report.status='PASS';
}catch(error){
 report.status='FAIL';report.error=error.message;report.phase=phase;
 if(audienceSession)try{report.audienceFailureState=await evaluate(audienceSession,`(()=>{const img=document.querySelector('[alt="Rätselbild"]'),r=img?.getBoundingClientRect();return {text:document.body.innerText.slice(0,2500),image:img?{complete:img.complete,naturalWidth:img.naturalWidth,naturalHeight:img.naturalHeight,width:r.width,height:r.height,hidden:img.hidden}:null}})()`);}catch{report.audienceDiagnosticsUnavailable=true;}
 if(moderatorSession){try{report.visibleText=await evaluate(moderatorSession,'document.body?.innerText.slice(0,6000)');report.controls=await evaluate(moderatorSession,'({selects:[...document.querySelectorAll("select")].map(e=>({label:e.closest("label")?.firstChild?.textContent,value:e.value})),buttons:[...document.querySelectorAll("button")].slice(0,35).map(e=>({text:e.textContent,disabled:e.disabled}))})');await call('Page.bringToFront',{},moderatorSession);const failure=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},moderatorSession,15000);fs.writeFileSync(`${out}/failure.png`,Buffer.from(failure.data,'base64'));}catch{report.diagnosticsUnavailable=true;}}
 throw error;
}
finally{
 ws?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));await transport.close();
 report.transportEvidence={mode:'fixed-origin-loopback-header-proxy',...transport.state};report.browserErrors=errors;
 if(report.status==='PASS'&&(transport.state.errors.length||transport.state.denied)){report.status='FAIL';report.error='PREVIEW_TRANSPORT_FAILURE';process.exitCode=1;}
 fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));
 assert.equal(path.dirname(profile),path.resolve(os.tmpdir()));assert.ok(path.basename(profile).startsWith('bingo-live-'));fs.rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});
}
