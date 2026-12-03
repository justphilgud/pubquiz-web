import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {waitForChromeEndpoint} from './chrome-endpoint.ts';
import {startPreviewHeaderProxy} from './preview-header-proxy.ts';

assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.ok(['codex/bingo-central-content','codex/bingloeckchen-preparation'].includes(process.env.DEPLOYMENT_BRANCH));
const origin=process.env.BINGO_EVENING_PREVIEW_URL;
assert.match(origin??'',/^https:\/\/pubquiz-[a-z0-9]+-just-phil-gud\.vercel\.app$/);
const out='.artifacts/bingo-central-preview',fixture=JSON.parse(fs.readFileSync(`${out}/fixture.json`,'utf8')),account=JSON.parse(process.env.BINGO_EVENING_ACCOUNTS);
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
let ws,id=0,phase='LOGIN',moderatorSession;const pending=new Map(),errors=[],delay=ms=>new Promise(r=>setTimeout(r,ms));
const call=(method,params={},sessionId,timeoutMs=150000)=>new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>{pending.delete(key);reject(Error(`CDP timeout ${method}`));},timeoutMs);pending.set(key,{resolve:r=>{clearTimeout(timer);resolve(r);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({id:key,method,params,sessionId}));});
const evaluate=async(s,expression)=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result?.value;};
async function until(check,label){const end=Date.now()+60000;while(Date.now()<end){try{if(await check())return;}catch(error){if(!/Execution context was destroyed|Cannot find context|Inspected target navigated/.test(error.message))throw error;}await delay(150);}throw Error(`Timeout ${label}`);}
const acceptanceMotto='Vorlesen QA '+randomUUID().slice(0,8);
const report={origin,sha:fixture.sha,gameId:fixture.gameId,checks:[],downloads:[]};
try{
 const endpoint=await waitForChromeEndpoint(path.join(profile,'DevToolsActivePort'),{exited:()=>browser.exitCode!==null||browser.signalCode!==null});
 ws=new WebSocket(endpoint);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=e=>{const m=JSON.parse(String(e.data));
 if(m.method==='Page.javascriptDialogOpening'){void call('Page.handleJavaScriptDialog',{accept:true},m.sessionId);return;}if(m.method==='Runtime.exceptionThrown'){const e=m.params.exceptionDetails;errors.push({phase,text:e.text,description:e.exception?.description??null,url:e.url??null,stack:e.stackTrace?.callFrames.slice(0,8).map(f=>({url:f.url,functionName:f.functionName,lineNumber:f.lineNumber}))??[]});}if(!m.id)return;const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(Error(m.error.message));else p?.resolve(m.result??{});};
 const target=await call('Target.createTarget',{url:'about:blank'}),s=(await call('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;moderatorSession=s;
 await call('Page.enable',{},s);await call('Runtime.enable',{},s);await call('Network.enable',{},s);await call('Emulation.setTimezoneOverride',{timezoneId:process.env.DEPLOYMENT_BRANCH==='codex/bingo-matching-hydration'?'Europe/Berlin':'UTC'},s);
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:1000,deviceScaleFactor:1,mobile:false},s);
 const speechTitle=fixture.records.find(record=>record.number===31).title;assert.equal(typeof speechTitle,'string');
 const matchingPath=`/bingo/content/${fixture.templateId}`;
 await call('Page.navigate',{url:origin+'/login?callbackUrl='+encodeURIComponent(matchingPath)},s);await until(()=>evaluate(s,'!!document.querySelector("[name=email]")&&document.readyState==="complete"'),'login');
 assert.equal(await evaluate(s,'location.origin'),origin);
 await evaluate(s,`(()=>{const set=(name,value)=>{const e=document.querySelector('[name='+name+']');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));};set('email',${JSON.stringify(account.email)});set('password',${JSON.stringify(account.password)});document.querySelector('button[type=submit]').click();})()`);
 await until(()=>evaluate(s,'document.body?.innerText.includes("75 von 75 vollständig")'),'authenticated matching');
 phase='SPEECH_MATCHING';
 report.browserCapabilities=await evaluate(s,`({timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone,speechSupported:typeof window.speechSynthesis?.speak==='function'&&typeof SpeechSynthesisUtterance==='function',voiceLanguages:[...new Set((window.speechSynthesis?.getVoices()??[]).map(v=>v.lang))]})`);
 const runtime=await evaluate(s,"fetch('/api/admin/monitoring',{cache:'no-store'}).then(r=>r.json())");assert.equal(runtime.release,fixture.sha);assert.equal(runtime.environment,'preview');assert.equal(runtime.db.ok,true);
 const click=async text=>{
  // Every Quiz card keeps its own closed dialog in the DOM. Only a visible
  // button can be the user's intended target; hidden copies may be disabled.
  const find=`[...document.querySelectorAll('button')].find(e=>e.textContent.trim()===${JSON.stringify(text)}&&e.getClientRects().length>0)`;
  await until(()=>evaluate(s,`document.readyState==='complete'&&!!(${find})&&!(${find}).disabled`),'interactive '+text);
  const point=await evaluate(s,`(()=>{const b=${find};b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1},s);await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1},s);
 };
 const rows=()=>evaluate(s,'document.querySelectorAll("table tbody tr").length');
 async function reloadMatching(){
  // Page.reload acknowledges scheduling, not the next document's readiness.
  const marker=randomUUID();await evaluate(s,`window.__matchingReload=${JSON.stringify(marker)}`);
  await call('Page.reload',{},s);
  await until(()=>evaluate(s,`window.__matchingReload!==${JSON.stringify(marker)}&&document.readyState==='complete'&&document.querySelectorAll('table tbody tr').length===75&&[...document.querySelectorAll('summary')].filter(e=>e.textContent==='Vorlesen prüfen').length===30`),'new complete matching document');
 }

 assert.equal(await rows(),75);assert.equal(await evaluate(s,'document.querySelectorAll("table summary").length'),75);
 phase='BINGO_NUMBERS_AND_AUDIBLE_MEDIA';
 const bingoNumbers=()=>evaluate(s,`[...document.querySelectorAll('tr[data-matching-number]')].map(e=>e.querySelector('strong').textContent)`);
 assert.deepEqual(await bingoNumbers(),Array.from({length:75},(_,i)=>String(i+1)));
 await click('1–90');await until(async()=>(await bingoNumbers()).length===90,'90 visible Bingo numbers');
 assert.deepEqual(await bingoNumbers(),Array.from({length:90},(_,i)=>String(i+1)));
 await click('1–75');await until(async()=>(await bingoNumbers()).length===75,'75 visible Bingo numbers');
 assert.equal(fixture.audioFixture.kind,'synthetic-test-tones');
 report.audioPlayback=[];
 for(let number=1;number<=30;number++){
  const selector=`[data-matching-number="${number}"] audio`;
  await evaluate(s,`document.querySelector('[data-matching-number="${number}"] summary').click()`);
  const played=await call('Runtime.evaluate',{expression:`document.querySelector(${JSON.stringify(selector)}).play().then(()=>true)`,awaitPromise:true,returnByValue:true,userGesture:true},s);
  assert.equal(played.exceptionDetails,undefined,'native audio playback must succeed');
  await until(()=>evaluate(s,`(()=>{const a=document.querySelector(${JSON.stringify(selector)});return a.readyState>=3&&a.currentTime>.1&&!a.error})()`),'audible media '+number);
  const evidence=await evaluate(s,`(async()=>{
   const a=document.querySelector(${JSON.stringify(selector)}),response=await fetch(a.currentSrc,{cache:'no-store'});
   if(!response.ok)throw Error('AUDIO_HTTP_'+response.status);
   const context=new OfflineAudioContext(1,1,16000),decoded=await context.decodeAudioData(await response.arrayBuffer()),samples=decoded.getChannelData(0);
   let energy=0,peak=0;for(const value of samples){energy+=value*value;peak=Math.max(peak,Math.abs(value));}
   const result={number:${number},httpStatus:response.status,contentType:response.headers.get('content-type'),duration:a.duration,currentTime:a.currentTime,error:a.error?.code??null,rms:Math.sqrt(energy/samples.length),peak,decodedDuration:decoded.duration};
   a.pause();a.closest('details').querySelector('summary').click();return result;
  })()`);
  assert.equal(evidence.error,null);assert.ok(Math.abs(evidence.duration-3)<.01);assert.ok(Math.abs(evidence.decodedDuration-3)<.01);assert.ok(evidence.rms>.1&&evidence.peak>.2&&evidence.peak<.5);
  report.audioPlayback.push(evidence);
 }
 assert.equal(report.audioPlayback.length,30);
 report.checks.push('Unpadded Bingo numbers 1–75 and 1–90; all 30 synthetic test-tone files load, decode to non-silent PCM and play with advancing time; original, reverse and 8-bit variants. No real-song identification claimed.');
 phase='SPEECH_MATCHING';
 const before=await evaluate(s,'[...document.querySelectorAll(`input[aria-label^="Eigener Kartentext Kugel"]`)].map(e=>e.value)');
 await click('Noch offen');await until(async()=>await rows()===0,'no open riddles');await click('Vollständig');await until(async()=>await rows()===75,'75 ready riddles');await click('Alle');
 await evaluate(s,`document.querySelector('[aria-label="Kugel 31: Aus Quizbestand auswählen"]').click()`);
 await until(()=>evaluate(s,'!!document.querySelector("[role=dialog]")'),'speech picker');
 await evaluate(s,`(()=>{const e=[...document.querySelectorAll('[role=dialog] input')].find(e=>e.maxLength===120);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(speechTitle)});e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
 await until(()=>evaluate(s,`[...document.querySelectorAll('[role=dialog] button')].some(b=>b.textContent.includes(${JSON.stringify(speechTitle)}))`),'speech source');
 await evaluate(s,`[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.includes(${JSON.stringify(speechTitle)})).click()`);
 await until(()=>evaluate(s,`document.body?.innerText.includes('Vorlesen übernehmen')`),'speech option');
 assert.equal(await evaluate(s,'document.querySelectorAll("[role=dialog] audio").length'),0);
 await evaluate(s,`(()=>{const labels=[...document.querySelectorAll('[role=dialog] label')];const e=labels.find(e=>e.textContent.startsWith('Bingokarte')).querySelector('select');e.value='custom';e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},s);fs.writeFileSync(`${out}/speech-picker.png`,Buffer.from(shot.data,'base64'));
 await click('Vorlesen übernehmen');await until(()=>evaluate(s,'!document.querySelector("[role=dialog]")'),'speech applied');
 const after=await evaluate(s,'[...document.querySelectorAll(`input[aria-label^="Eigener Kartentext Kugel"]`)].map(e=>e.value)');assert.deepEqual(after,before);
 await evaluate(s,`(()=>{const e=[...document.querySelectorAll('label')].find(e=>e.textContent.startsWith('Motto')).querySelector('input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(acceptanceMotto)});e.dispatchEvent(new Event('input',{bubbles:true}))})()`);
 await click('Zuordnungssatz speichern');await until(()=>evaluate(s,'document.body?.innerText.includes("Keine ungespeicherten Änderungen")'),'save');
 await reloadMatching();
 assert.equal(await evaluate(s,`[...document.querySelectorAll('label')].find(e=>e.textContent.startsWith('Motto')).querySelector('input').value`),acceptanceMotto);
 assert.equal(await evaluate(s,'[...document.querySelectorAll("summary")].filter(e=>e.textContent==="Vorlesen prüfen").length'),30);
 for(const [width,height] of [[1366,1000],[390,844]]){await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500},s);await delay(150);assert.equal(await evaluate(s,'document.documentElement.scrollWidth<=innerWidth'),true);const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},s);fs.writeFileSync(`${out}/matching-${width}.png`,Buffer.from(shot.data,'base64'));}
 if(process.env.DEPLOYMENT_BRANCH==='codex/bingo-matching-hydration'){
  report.hydrationZones=[];
  for(const timeZone of ['Europe/Berlin','America/Los_Angeles','Asia/Tokyo']){
   await call('Emulation.setTimezoneOverride',{timezoneId:timeZone},s);await reloadMatching();await delay(600);
   assert.equal(await evaluate(s,'Intl.DateTimeFormat().resolvedOptions().timeZone'),timeZone);
   const labels=await evaluate(s,`[...document.querySelectorAll('select option')].filter(e=>e.textContent.includes('Film und Musik QA')).map(e=>e.textContent)`);
   assert.ok(labels.length>0);if(report.hydrationZones.length)assert.deepEqual(labels,report.hydrationZones[0].labels);
   report.hydrationZones.push({timeZone,labels});
  }
 }
 phase='CENTRAL_COPY_AND_ASSIGNMENT';
 const choose=async(caption,value)=>evaluate(s,`(()=>{const e=[...document.querySelectorAll('label')].find(e=>e.firstChild?.textContent===${JSON.stringify(caption)})?.querySelector('select');if(!e)throw Error('Missing select');Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:1000,deviceScaleFactor:1,mobile:false},s);
 await call('Page.navigate',{url:origin+'/bingo/content/'+fixture.copyId},s);await until(()=>evaluate(s,'document.readyState==="complete"&&document.querySelectorAll("table tbody tr").length===75&&document.body?.innerText.includes("Zahlenzuordnung ändern")&&!!document.querySelector("[draggable=true]")'),'independent duplicate editor');
 await until(async()=>{await choose('Von Kugel','12');return evaluate(s,'document.readyState==="complete"&&[...document.querySelectorAll("button")].some(b=>b.textContent.startsWith("Tauschen 12"))');},'hydrated source selection');await choose('Auf Kugel','38');
 await until(()=>evaluate(s,'[...document.querySelectorAll("button")].some(b=>b.textContent.startsWith("Tauschen 12"))'),'target swap');
 await evaluate(s,'[...document.querySelectorAll("button")].find(b=>b.textContent.startsWith("Tauschen 12")).click()');
 await until(()=>evaluate(s,'document.body?.innerText.includes("noch nicht gespeichert")'),'unsaved swap');
 const moved=await evaluate(s,'[...document.querySelectorAll(`input[aria-label^="Eigener Kartentext Kugel"]`)].map(e=>e.value)');
 assert.equal(moved[11],before[37]);assert.equal(moved[37],before[11]);
 await click('Letzte Umordnung rückgängig');await until(()=>evaluate(s,'document.querySelector(`[aria-label="Eigener Kartentext Kugel 12"]`).value==='+JSON.stringify(before[11])),'hosted undo');
 await evaluate(s,'[...document.querySelectorAll("button")].find(b=>b.textContent.startsWith("Tauschen 12")).click()');await click('Zuordnungssatz speichern');await until(()=>evaluate(s,'document.body?.innerText.includes("Keine ungespeicherten Änderungen")'),'copy saved');
 await reloadMatching();assert.equal(await evaluate(s,'document.querySelector(`[aria-label="Eigener Kartentext Kugel 12"]`).value'),before[37]);
 // The same checkbox component is used in the overview and matching detail.
 await evaluate(s,`(()=>{const section=document.querySelector('[aria-label="Bingo-Zuordnungen"]');section.querySelector('summary').click();const label=[...section.querySelectorAll('label')].find(l=>l.textContent.includes(${JSON.stringify(fixture.secondGameTitle)}));if(!label)throw Error('Missing evening');label.querySelector('input').click();})()`);
 await until(()=>evaluate(s,'document.body?.innerText.includes("Nicht im Ablauf“ vorgemerkt")'),'checkbox membership saved');
 await call('Page.navigate',{url:origin+'/bingo/'+fixture.secondGameId+'/vorbereitung'},s);
 await until(()=>evaluate(s,`!!document.querySelector('[aria-label="${'Film und Musik · umordnen QA'} einordnen"]')`),'assigned content under outro');
 assert.ok(await evaluate(s,`(()=>{const waiting=document.querySelector('[aria-label="Vorgemerkter Themen-Content"]');return waiting&&waiting.textContent.includes('Nicht im Ablauf')})()`));
 if(process.env.DEPLOYMENT_BRANCH==='codex/bingloeckchen-preparation'){const {exerciseContentFlowDrag}=await import('./bingloeckchen.http.browser.mjs');await exerciseContentFlowDrag({call,evaluate,until,s,report});}
 await evaluate(s,`(()=>{const e=document.querySelector('[aria-label="Film und Musik · umordnen QA einordnen"]');e.value='2';e.dispatchEvent(new Event('change',{bubbles:true}));})()`);
 await until(()=>evaluate(s,'![...document.querySelectorAll("select")].some(e=>e.getAttribute("aria-label")==="Film und Musik · umordnen QA einordnen")'),'explicit placement saved');
 await call('Page.reload',{},s);await until(()=>evaluate(s,'document.readyState==="complete"&&document.body?.innerText.includes("Film und Musik · umordnen QA")'),'placed reload');
 const copyShot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},s);fs.writeFileSync(`${out}/central-copy-assignment.png`,Buffer.from(copyShot.data,'base64'));
 await call('Page.navigate',{url:origin+'/bingo/content/'+fixture.templateId},s);await until(()=>evaluate(s,'document.readyState==="complete"&&document.querySelectorAll("table tbody tr").length===75&&document.body?.innerText.includes("75 von 75 vollständig")&&document.body?.innerText.includes("Zum Umordnen zuerst duplizieren")'),'protected original');
 assert.deepEqual(await evaluate(s,'[...document.querySelectorAll(`input[aria-label^="Eigener Kartentext Kugel"]`)].map(e=>e.value)'),before);
 if(process.env.DEPLOYMENT_BRANCH==='codex/bingloeckchen-preparation'){phase='BINGLOECKCHEN_AP_ACCEPTANCE';const {exerciseBingloeckchenBrowser}=await import('./bingloeckchen.http.browser.mjs');await exerciseBingloeckchenBrowser({call,evaluate,until,click,s,origin,fixture,out,report});}
 phase='PUBLIC_CALENDAR_ENDPOINTS';
 const feeds=await evaluate(s,`Promise.all(['/calendar/public.ics','/calendar/bingo.ics','/calendar/all.ics'].map(async path=>{const r=await fetch(path,{cache:'no-store'});return {path,status:r.status,type:r.headers.get('Content-Type'),valid:(await r.text()).includes('BEGIN:VCALENDAR')}}))`);for(const feed of feeds){assert.equal(feed.status,200);assert.equal(feed.valid,true);}report.feeds=feeds;
 const publicJson=await evaluate(s,"fetch('/api/public/events?format=ALL',{cache:'no-store'}).then(async r=>({status:r.status,data:await r.json()}))");assert.equal(publicJson.status,200);assert.ok(Array.isArray(publicJson.data.events));assert.ok(!JSON.stringify(publicJson.data).includes('Synthetischer Text'));assert.ok(!JSON.stringify(publicJson.data).includes('PRIVATE_'));assert.ok(publicJson.data.events.some(e=>e.id===fixture.publicGameId&&e.format==='BINGO'));assert.ok(publicJson.data.events.some(e=>e.seriesId===fixture.publicSeriesId&&e.format==='QUIZ'));const calendarEntries=publicJson.data.events.filter(e=>e.seriesId===fixture.publicSeriesId);assert.equal(new Set(calendarEntries.map(e=>e.uid)).size,calendarEntries.length);
 phase='PUBLICATION_AND_ARCHIVE';
 const publicEntries=()=>evaluate(s,`fetch('/api/public/events?format=BINGO&series=${fixture.publicSeriesId}',{cache:'no-store'}).then(r=>r.json()).then(d=>d.events)`);
 const publicUid=(await publicEntries())[0].uid;
 await call('Page.navigate',{url:origin+'/bingo/'+fixture.publicGameId+'?section=settings'},s);await until(()=>evaluate(s,'document.body?.innerText.includes("Öffentlicher Veranstaltungskalender")'),'public settings');
 const checkbox=async caption=>{
  const find=`[...document.querySelectorAll('label')].find(e=>e.textContent.includes(${JSON.stringify(caption)}))?.querySelector('input[type=checkbox]')`;
  await until(()=>evaluate(s,`document.readyState==='complete'&&!!(${find})&&!(${find}).matches(':disabled')`),'interactive public checkbox');
  const point=await evaluate(s,`(()=>{const e=${find};e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
  await call('Input.dispatchMouseEvent',{type:'mousePressed',...point,button:'left',clickCount:1},s);await call('Input.dispatchMouseEvent',{type:'mouseReleased',...point,button:'left',clickCount:1},s);
  await until(()=>evaluate(s,'[...document.querySelectorAll("button")].some(b=>b.textContent==="Kalenderangaben speichern"&&!b.disabled)'),'public draft became interactive');
 };
 await checkbox('Termin als abgesagt');await click('Kalenderangaben speichern');await until(async()=>!!(await publicEntries())[0]?.cancelled,'cancellation feed');assert.equal((await publicEntries())[0].uid,publicUid);
 await checkbox('Diesen Bingo-Termin öffentlich');await click('Kalenderangaben speichern');await until(async()=>(await publicEntries()).length===0,'private feed');
 await checkbox('Diesen Bingo-Termin öffentlich');await click('Kalenderangaben speichern');await until(async()=>(await publicEntries()).length===1,'republished feed');
 await call('Page.navigate',{url:origin+'/bingo?series='+fixture.publicSeriesId},s);await until(()=>evaluate(s,'document.body?.innerText.includes("PRIVATE_GAME_TITLE")'),'public fixture overview');await click('Archivieren');await until(async()=>(await publicEntries()).length===0,'archived feed omitted');
 await call('Page.navigate',{url:origin+'/bingo?series='+fixture.publicSeriesId+'&archived=1'},s);await until(()=>evaluate(s,'[...document.querySelectorAll("button")].some(b=>b.textContent==="Wiederherstellen")'),'archive view');await click('Wiederherstellen');await until(async()=>(await publicEntries()).length===1,'restored feed');assert.equal((await publicEntries())[0].uid,publicUid);assert.equal((await publicEntries())[0].cancelled,true);
 await call('Page.navigate',{url:origin+'/veranstaltungen?format=BINGO'},s);await until(()=>evaluate(s,'document.body?.innerText.includes("Kalender dauerhaft abonnieren")'),'public bingo page');const publicShot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},s);fs.writeFileSync(`${out}/public-calendar.png`,Buffer.from(publicShot.data,'base64'));
 report.checks.push('Hosted central multiple assignments, approved 038 consolidation, protected printed original, complete independent copy swap/undo/save/reload, explicit placement, public legacy/Bingo/all ICS and JSON privacy');
 report.checks.push('exact Preview runtime; 75 complete including 30 speech sources; open/complete filters; actual authorized speech picker/apply/save/reload; frozen printed labels; synthetic fixture verifies cards and print snapshot unchanged; responsive 1366/390');
 assert.deepEqual(transport.state.errors,[]);assert.equal(transport.state.denied,0);assert.deepEqual(errors,[]);report.status='PASS';
}catch(error){
 report.status='FAIL';report.error=error.message;report.phase=phase;
 if(moderatorSession){try{report.visibleText=await evaluate(moderatorSession,'document.body?.innerText.slice(0,6000)');report.controls=await evaluate(moderatorSession,'({selects:[...document.querySelectorAll("select")].map(e=>({label:e.closest("label")?.firstChild?.textContent,value:e.value})),buttons:[...document.querySelectorAll("button")].slice(0,35).map(e=>({text:e.textContent,disabled:e.disabled}))})');const failure=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:false},moderatorSession,15000);fs.writeFileSync(`${out}/failure.png`,Buffer.from(failure.data,'base64'));}catch{report.diagnosticsUnavailable=true;}}
 throw error;
}
finally{
 ws?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));await transport.close();
 report.transportEvidence={mode:'fixed-origin-loopback-header-proxy',...transport.state};report.browserErrors=errors;
 if(report.status==='PASS'&&(transport.state.errors.length||transport.state.denied)){report.status='FAIL';report.error='PREVIEW_TRANSPORT_FAILURE';process.exitCode=1;}
 fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));
 assert.equal(path.dirname(profile),path.resolve(os.tmpdir()));assert.ok(path.basename(profile).startsWith('bingo-live-'));fs.rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});
}
