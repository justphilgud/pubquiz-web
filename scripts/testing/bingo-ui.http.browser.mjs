import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {waitForChromeEndpoint} from './chrome-endpoint.ts';

assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.equal(process.env.DEPLOYMENT_BRANCH,'codex/bingo-ui-media-import');
const origin=process.env.BINGO_EVENING_PREVIEW_URL;
assert.match(origin??'',/^https:\/\/pubquiz-[a-z0-9]+-just-phil-gud\.vercel\.app$/);
const out='.artifacts/bingo-ui-preview',fixture=JSON.parse(fs.readFileSync(`${out}/fixture.json`,'utf8')),account=JSON.parse(process.env.BINGO_EVENING_ACCOUNTS);
assert.equal(fixture.sha,process.env.DEPLOYMENT_SHA);assert.ok(account.email.endsWith('@example.invalid'));
const project=await fetch('https://api.vercel.com/v9/projects/prj_9Nnwer6B43P0nfrOZPIEygFWg666?teamId=team_BE4XNxNRwsaEnSb9N8FFvWEH',{headers:{Authorization:`Bearer ${process.env.VERCEL_TOKEN}`},redirect:'error'});
assert.equal(project.ok,true);const metadata=await project.json();
const bypass=Object.entries(metadata.protectionBypass??{}).find(([,v])=>v.scope==='automation-bypass')?.[0];assert.ok(bypass);
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&fs.existsSync(p));assert.ok(chrome);
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bingo-live-'));
const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore',env:{...process.env,VERCEL_TOKEN:'',DATABASE_URL:'',BINGO_EVENING_ACCOUNTS:''}});
let ws,id=0,closing=false,phase='LOGIN',moderatorSession;const pending=new Map(),errors=[],delay=ms=>new Promise(r=>setTimeout(r,ms));
const call=(method,params={},sessionId,timeoutMs=150000)=>new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>{pending.delete(key);reject(Error(`CDP timeout ${method}`));},timeoutMs);pending.set(key,{resolve:r=>{clearTimeout(timer);resolve(r);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({id:key,method,params,sessionId}));});
const evaluate=async(s,expression)=>{const r=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},s);if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);return r.result?.value;};
async function until(check,label){const end=Date.now()+60000;while(Date.now()<end){try{if(await check())return;}catch(error){if(!/Execution context was destroyed|Cannot find context|Inspected target navigated/.test(error.message))throw error;}await delay(150);}throw Error(`Timeout ${label}`);}
const report={origin,sha:fixture.sha,gameId:fixture.gameId,checks:[],downloads:[]};
try{
 const endpoint=await waitForChromeEndpoint(path.join(profile,'DevToolsActivePort'),{exited:()=>browser.exitCode!==null||browser.signalCode!==null});
 ws=new WebSocket(endpoint);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
 ws.onmessage=e=>{const m=JSON.parse(String(e.data));if(m.method==='Fetch.requestPaused'){
  const q=m.params;const headers=Object.entries(q.request.headers).map(([name,value])=>({name,value:String(value)}));headers.push({name:'x-vercel-protection-bypass',value:bypass});
  void call('Fetch.continueRequest',{requestId:q.requestId,headers},m.sessionId).catch(error=>{if(!closing)errors.push(error.message);});return;
 }if(m.method==='Runtime.exceptionThrown'){const e=m.params.exceptionDetails;errors.push({phase,text:e.text,description:e.exception?.description??null,url:e.url??null,stack:e.stackTrace?.callFrames.slice(0,8).map(f=>({url:f.url,functionName:f.functionName,lineNumber:f.lineNumber}))??[]});}if(!m.id)return;const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(Error(m.error.message));else p?.resolve(m.result??{});};
 const target=await call('Target.createTarget',{url:'about:blank'}),s=(await call('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;moderatorSession=s;
 await call('Page.enable',{},s);await call('Runtime.enable',{},s);await call('Fetch.enable',{patterns:[{urlPattern:origin+'/*',requestStage:'Request'}]},s);
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:1000,deviceScaleFactor:1,mobile:false},s);
 const matchingPath=`/bingo/${fixture.gameId}/matching?round=${fixture.roundId}`;
 await call('Page.navigate',{url:origin+'/login?callbackUrl='+encodeURIComponent(matchingPath)},s);await until(()=>evaluate(s,'!!document.querySelector("[name=email]")&&document.readyState==="complete"'),'login');
 assert.equal(await evaluate(s,'location.origin'),origin);
 await evaluate(s,`(()=>{const set=(name,value)=>{const e=document.querySelector('[name='+name+']');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));};set('email',${JSON.stringify(account.email)});set('password',${JSON.stringify(account.password)});document.querySelector('button[type=submit]').click();})()`);
 await until(()=>evaluate(s,'document.body.innerText.includes("1 von 75 vollständig")'),'authenticated matching');
 phase='MATCHING_FILTERS';
 const runtime=await evaluate(s,"fetch('/api/admin/monitoring',{cache:'no-store'}).then(r=>r.json())");assert.equal(runtime.release,fixture.sha);assert.equal(runtime.environment,'preview');assert.equal(runtime.db.ok,true);
 const click=async(name)=>{await until(()=>evaluate(s,`[...document.querySelectorAll('button')].some(b=>b.textContent.trim()===${JSON.stringify(name)}&&!b.disabled)`),'button '+name);await evaluate(s,`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(name)}&&!b.disabled).click()`);};
 const rows=()=>evaluate(s,'document.querySelectorAll("tr[data-matching-number]").length');
 assert.equal(await rows(),75);await click('Noch offen');await until(async()=>await rows()===74,'open filter');
 await click('Vollständig');await until(async()=>await rows()===1,'complete filter');
 await evaluate(s,`(()=>{const e=document.querySelector('[aria-label="Eigener Kartentext Kugel 1"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'QA Begriff bearbeitet');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);
 await until(()=>evaluate(s,'document.body.innerText.includes("Ungespeicherte Änderungen")'),'dirty row');
 await click('Noch offen');await until(async()=>await rows()===75,'dirty completed row remains visible');
 phase='MATCHING_SAVE';
 await click('Zuordnungssatz speichern');await until(async()=>await rows()===74,'successful save hides complete row');
 assert.equal(await evaluate(s,'[...document.querySelectorAll("button")].find(b=>b.textContent==="Noch offen").getAttribute("aria-pressed")'),'true');
 await click('Vollständig');await until(async()=>await rows()===1,'saved complete filter');assert.equal(await evaluate(s,`document.querySelector('[aria-label="Eigener Kartentext Kugel 1"]').value`),'QA Begriff bearbeitet');
 await call('Page.reload',{},s);await until(()=>evaluate(s,'document.body.innerText.includes("1 von 75 vollständig")'),'reload');assert.equal(await evaluate(s,`document.querySelector('[aria-label="Eigener Kartentext Kugel 1"]').value`),'QA Begriff bearbeitet');
 phase='RESPONSIVE_LAYOUT';
 const avatar=await evaluate(s,`(()=>{const e=document.querySelector('[aria-label="Benutzermenü öffnen"] > div');return {background:getComputedStyle(e).backgroundColor,color:getComputedStyle(e).color}})()`);assert.equal(avatar.background,'rgb(246, 196, 220)');assert.equal(avatar.color,'rgb(23, 23, 23)');
 for(const [width,height] of [[1280,720],[1920,1080],[390,844]]){
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500},s);await call('Page.bringToFront',{},s);await delay(150);
  assert.equal(await evaluate(s,'document.documentElement.scrollWidth<=innerWidth'),true,'overflow '+width);
  assert.equal(await evaluate(s,`document.querySelector('input[max="300"]').getBoundingClientRect().width<220`),true,'compact image duration');
  const shot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},s,15000);fs.writeFileSync(`${out}/matching-${width}.png`,Buffer.from(shot.data,'base64'));
 }
 report.checks.push('exact runtime; 75 rows, 1 complete, 74 open; dirty rows retained; real save/reload; filter persists; pink avatar; 1280/1920/390 no overflow; compact image duration');
 phase='CONTENT';
 await call('Page.navigate',{url:origin+'/bingo/content'},s);await until(()=>evaluate(s,'document.body.innerText.includes("Bingo · Content")'),'content');assert.equal(await evaluate(s,'!!document.querySelector("[data-admin-ui=phil-gud]")'),true);
 await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false},s);await delay(150);const contentShot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},s);fs.writeFileSync(`${out}/content-1280.png`,Buffer.from(contentShot.data,'base64'));
 report.checks.push('Bingo Content shared admin shell');
 phase='QUIZ';
 await call('Page.navigate',{url:origin+'/quiz'},s);await until(()=>evaluate(s,`document.readyState==="complete"&&!!document.querySelector('[aria-label="Benutzermenü öffnen"]')`),'quiz');const quizShot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},s);fs.writeFileSync(`${out}/quiz-1280.png`,Buffer.from(quizShot.data,'base64'));
 report.checks.push('exact authenticated Preview runtime; 75 rows, 1 complete, 74 open; dirty row retained across filters; real save and reload; filter survives server refresh; avatar pink/ink; desktop/mobile no overflow; compact duration; Content and Quiz shared admin shell');
 assert.deepEqual(errors,[]);report.status='PASS';
}catch(error){
 report.status='FAIL';report.error=error.message;report.phase=phase;
 if(moderatorSession){try{report.visibleText=await evaluate(moderatorSession,'document.body.innerText.slice(0,6000)');const failure=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:false},moderatorSession,15000);fs.writeFileSync(`${out}/failure.png`,Buffer.from(failure.data,'base64'));}catch{report.diagnosticsUnavailable=true;}}
 throw error;
}
finally{
 closing=true;report.browserErrors=errors;fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));ws?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));
 assert.equal(path.dirname(profile),path.resolve(os.tmpdir()));assert.ok(path.basename(profile).startsWith('bingo-live-'));fs.rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});
}
