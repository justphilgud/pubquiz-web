import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {PreviewInterceptions} from './preview-interceptions.ts';
import {waitForChromeEndpoint} from './chrome-endpoint.ts';
import {PreviewRendererCancellations,rendererFetchObserverScript} from './preview-renderer-cancellations.ts';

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
const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore',windowsHide:true,env:{...process.env,VERCEL_TOKEN:'',VERCEL_AUTOMATION_BYPASS_SECRET:'',DATABASE_URL:'',BINGO_EVENING_ACCOUNTS:''}});
let ws,id=0,closing=false,phase='LOGIN',moderatorSession;const pending=new Map(),errors=[],delay=ms=>new Promise(r=>setTimeout(r,ms));
const call=(method,params={},sessionId,timeoutMs=150000)=>new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>{pending.delete(key);reject(Error(`CDP timeout ${method}`));},timeoutMs);pending.set(key,{resolve:r=>{clearTimeout(timer);resolve(r);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({id:key,method,params,sessionId}));});
const evaluate=async(s,expression)=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result?.value;};
async function until(check,label){const end=Date.now()+60000;while(Date.now()<end){try{if(await check())return;}catch(error){if(!/Execution context was destroyed|Cannot find context|Inspected target navigated/.test(error.message))throw error;}await delay(150);}throw Error(`Timeout ${label}`);}
const interceptions=new PreviewInterceptions(),interceptionCommands=new Set(),acceptanceMotto='Vorlesen QA '+randomUUID().slice(0,8);
const rendererCancellations=new PreviewRendererCancellations(origin),rendererBinding='__bingoPreviewFetchObservation';
const networkStarts=new Map(),networkFailures=[],continuationFailures=[],frameNavigations=[];
const report={origin,sha:fixture.sha,gameId:fixture.gameId,checks:[],downloads:[]};
try{
 const endpoint=await waitForChromeEndpoint(path.join(profile,'DevToolsActivePort'),{exited:()=>browser.exitCode!==null||browser.signalCode!==null});
 ws=new WebSocket(endpoint);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=e=>{const m=JSON.parse(String(e.data)),session=m.sessionId??'';
 if(m.method==='Runtime.executionContextCreated'){const c=m.params.context;if(c.auxData?.isDefault&&c.auxData.frameId)rendererCancellations.contextCreated(session,c.id,c.auxData.frameId);return;}
 if(m.method==='Runtime.executionContextDestroyed'){rendererCancellations.contextDestroyed(session,m.params.executionContextId);return;}
 if(m.method==='Runtime.executionContextsCleared'){rendererCancellations.contextsCleared(session);return;}
 if(m.method==='Runtime.bindingCalled'&&m.params.name===rendererBinding){if(!rendererCancellations.binding(session,m.params.executionContextId,m.params.payload))errors.push('Invalid renderer transport observation');return;}
 if(m.method==='Network.requestWillBeSent'){const p=m.params;networkStarts.set(JSON.stringify([session,p.requestId]),{loaderId:p.loaderId,frameId:p.frameId,path:new URL(p.request.url).pathname,type:p.type});return;}
 if(m.method==='Page.frameNavigated'){const p=m.params.frame;frameNavigations.push({session,frameId:p.id,loaderId:p.loaderId,path:new URL(p.url).pathname});return;}
 if(m.method==='Network.loadingFailed'){const p=m.params;networkFailures.push({session,networkId:p.requestId,canceled:p.canceled===true,error:p.errorText});interceptions.canceledRequest(session,p.requestId,p.canceled===true);return;}if(m.method==='Fetch.requestPaused'){
  const q=m.params;const headers=Object.entries(q.request.headers).map(([name,value])=>({name,value:String(value)}));headers.push({name:'x-vercel-protection-bypass',value:bypass});
  rendererCancellations.requestPaused(session,q.requestId,q.networkId,q.frameId,q.request.url,q.request.method,q.resourceType,headers.find(h=>h.name.toLowerCase()==='referer')?.value);
  const started=networkStarts.get(JSON.stringify([session,q.networkId]));
  const command=call('Fetch.continueRequest',{requestId:q.requestId,headers},m.sessionId).catch(error=>{if(!closing){rendererCancellations.failedContinuation(session,q.requestId);interceptions.failedContinuation(session,q.networkId,error.message,q.requestId);continuationFailures.push({session,networkId:q.networkId,fetchId:q.requestId,frameId:q.frameId,type:q.resourceType,path:new URL(q.request.url).pathname,started,message:error.message});}}).finally(()=>interceptionCommands.delete(command));interceptionCommands.add(command);return;
 }if(m.method==='Page.javascriptDialogOpening'){void call('Page.handleJavaScriptDialog',{accept:true},m.sessionId);return;}if(m.method==='Runtime.exceptionThrown'){const e=m.params.exceptionDetails;errors.push({phase,text:e.text,description:e.exception?.description??null,url:e.url??null,stack:e.stackTrace?.callFrames.slice(0,8).map(f=>({url:f.url,functionName:f.functionName,lineNumber:f.lineNumber}))??[]});}if(!m.id)return;const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(Error(m.error.message));else p?.resolve(m.result??{});};
 const target=await call('Target.createTarget',{url:'about:blank'}),s=(await call('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;moderatorSession=s;
 await call('Page.enable',{},s);await call('Runtime.enable',{},s);await call('Network.enable',{},s);await call('Emulation.setTimezoneOverride',{timezoneId:process.env.DEPLOYMENT_BRANCH==='codex/bingo-matching-hydration'?'Europe/Berlin':'UTC'},s);await call('Fetch.enable',{patterns:[{urlPattern:origin+'/*',requestStage:'Request'}]},s);
 await call('Runtime.addBinding',{name:rendererBinding},s);await call('Page.addScriptToEvaluateOnNewDocument',{source:rendererFetchObserverScript(origin,rendererBinding)},s);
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
 await until(async()=>{await choose('Von Kugel','12');return evaluate(s,'document.readyState==="complete"&&[...document.querySelectorAll("button")].some(b=>b.textContent.startsWith("Tauschen 012"))');},'hydrated source selection');await choose('Auf Kugel','38');
 await until(()=>evaluate(s,'[...document.querySelectorAll("button")].some(b=>b.textContent.startsWith("Tauschen 012"))'),'target swap');
 await evaluate(s,'[...document.querySelectorAll("button")].find(b=>b.textContent.startsWith("Tauschen 012")).click()');
 await until(()=>evaluate(s,'document.body?.innerText.includes("noch nicht gespeichert")'),'unsaved swap');
 const moved=await evaluate(s,'[...document.querySelectorAll(`input[aria-label^="Eigener Kartentext Kugel"]`)].map(e=>e.value)');
 assert.equal(moved[11],before[37]);assert.equal(moved[37],before[11]);
 await click('Letzte Umordnung rückgängig');await until(()=>evaluate(s,'document.querySelector(`[aria-label="Eigener Kartentext Kugel 12"]`).value==='+JSON.stringify(before[11])),'hosted undo');
 await evaluate(s,'[...document.querySelectorAll("button")].find(b=>b.textContent.startsWith("Tauschen 012")).click()');await click('Zuordnungssatz speichern');await until(()=>evaluate(s,'document.body?.innerText.includes("Keine ungespeicherten Änderungen")'),'copy saved');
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
 // Network cancellation can be delivered after the failed Fetch continuation.
 // Require independent Network or exact renderer-lifecycle evidence; unpaired expiry fails.
 const observationDeadline=Date.now()+2000;
 do{await Promise.all([...interceptionCommands]);await delay(100);report.interceptionDiagnostics=interceptions.result(rendererCancellations.proofs());}while(report.interceptionDiagnostics.unexpected.length&&Date.now()<observationDeadline);
 report.transportEvidence={continuationFailures,networkFailures:networkFailures.filter(n=>continuationFailures.some(f=>f.session===n.session&&f.networkId===n.networkId)),frameNavigations,renderer:rendererCancellations.diagnostics()};
 errors.push(...report.interceptionDiagnostics.unexpected);assert.deepEqual(errors,[]);report.status='PASS';
}catch(error){
 report.status='FAIL';report.error=error.message;report.phase=phase;
 if(moderatorSession){try{report.visibleText=await evaluate(moderatorSession,'document.body?.innerText.slice(0,6000)');report.controls=await evaluate(moderatorSession,'({selects:[...document.querySelectorAll("select")].map(e=>({label:e.closest("label")?.firstChild?.textContent,value:e.value})),buttons:[...document.querySelectorAll("button")].slice(0,35).map(e=>({text:e.textContent,disabled:e.disabled}))})');const failure=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:false},moderatorSession,15000);fs.writeFileSync(`${out}/failure.png`,Buffer.from(failure.data,'base64'));}catch{report.diagnosticsUnavailable=true;}}
 throw error;
}
finally{
 closing=true;report.interceptionDiagnostics??=interceptions.result(rendererCancellations.proofs());report.transportEvidence??={continuationFailures,networkFailures:networkFailures.filter(n=>continuationFailures.some(f=>f.session===n.session&&f.networkId===n.networkId)),frameNavigations,renderer:rendererCancellations.diagnostics()};report.browserErrors=errors;fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));ws?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));
 assert.equal(path.dirname(profile),path.resolve(os.tmpdir()));assert.ok(path.basename(profile).startsWith('bingo-live-'));fs.rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});
}
