import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';

const hosted=process.argv.includes('--hosted');
const origin=hosted?process.env.BINGO_EVENING_PREVIEW_URL:'http://localhost:3068';
const out=hosted?'.artifacts/bingo-evening-hosted':'.artifacts/bingo-review-local';
fs.mkdirSync(out,{recursive:true});
let automationCredential;
if(hosted){
 assert.ok(['codex/bingo-moderation-hydration','codex/sonderbingo'].includes(process.env.DEPLOYMENT_BRANCH));
 assert.equal(process.env.DEPLOYMENT_ENV,'preview');
 assert.match(origin??'',/^https:\/\/pubquiz-[a-z0-9]+-just-phil-gud\.vercel\.app$/);
 assert.match(process.env.DEPLOYMENT_SHA??'',/^[a-f0-9]{40}$/);
 const project=await fetch('https://api.vercel.com/v9/projects/prj_9Nnwer6B43P0nfrOZPIEygFWg666?teamId=team_BE4XNxNRwsaEnSb9N8FFvWEH',{headers:{Authorization:`Bearer ${process.env.VERCEL_TOKEN}`}});
 assert.equal(project.ok,true,'existing Preview project metadata');
 const metadata=await project.json();
 automationCredential=Object.entries(metadata.protectionBypass??{}).find(([,value])=>value.scope==='automation-bypass')?.[0];
 assert.ok(automationCredential,'existing authorized Preview automation credential required');
}
const account=JSON.parse(hosted?process.env.BINGO_EVENING_ACCOUNTS:fs.readFileSync('.env.bingo-evening-accounts.json','utf8'));
delete process.env.VERCEL_TOKEN;
delete process.env.BINGO_EVENING_ACCOUNTS;
assert.equal(account.email,'bingo.evening.admin@example.invalid');
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&fs.existsSync(p));assert.ok(chrome);
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bingo-evening-http-'));
const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore'});
let ws,id=0,game,transportFailure,closing=false;const requests=new Map(),delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f,label,timeout=45000){const end=Date.now()+timeout;while(Date.now()<end){if(transportFailure)throw transportFailure;try{if(await f())return;}catch(error){if(!/Execution context was destroyed|Cannot find context|Inspected target navigated/.test(error.message))throw error;}await delay(100);}throw Error('Timeout: '+label);}
function call(method,params={},sessionId){return new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>{requests.delete(key);reject(Error('CDP '+method));},20000);requests.set(key,{resolve:r=>{clearTimeout(timer);resolve(r);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({id:key,method,params,sessionId}));});}
async function evaluate(s,expression){const result=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},s);if(result.exceptionDetails)throw Error(result.exceptionDetails.exception?.description??result.exceptionDetails.text);return result.result?.value;}
async function tab(url){const target=await call('Target.createTarget',{url:'about:blank'});const session=(await call('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;await call('Page.enable',{},session);await call('Fetch.enable',{patterns:[{urlPattern:origin+'/*',requestStage:'Request'}]},session);await call('Emulation.setDeviceMetricsOverride',{width:1280,height:720,deviceScaleFactor:1,mobile:false},session);await call('Page.navigate',{url},session);return session;}
async function goto(s,route){await call('Page.navigate',{url:origin+route},s);await until(()=>evaluate(s,`location.pathname===${JSON.stringify(route.split('?')[0])}&&document.readyState==='complete'`),'navigate '+route);}
async function set(s,selector,value){await until(()=>evaluate(s,`(()=>{const e=document.querySelector(${JSON.stringify(selector)});return !!e&&!e.disabled&&e.getClientRects().length>0;})()`),'editable '+selector);await evaluate(s,`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing input '+${JSON.stringify(selector)});Object.getOwnPropertyDescriptor(e.tagName==='SELECT'?HTMLSelectElement.prototype:e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`);await delay(100);}
async function state(s){return evaluate(s,`fetch('/api/bingo/live/${game}',{cache:'no-store'}).then(async r=>{if(!r.ok)throw Error('HTTP '+r.status);return r.json()})`);}
const report={surface:'real hosted Next.js and synthetic PostgreSQL',origin,checks:[]};
try{
 let info='';await until(()=>{try{info=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8');return info.trim().split(/\r?\n/).length===2;}catch{return false;}},'Chrome');
 const [port,endpoint]=info.trim().split(/\r?\n/);ws=new WebSocket(`ws://127.0.0.1:${port}${endpoint}`);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});ws.onmessage=e=>{const m=JSON.parse(String(e.data));if(m.method==='Fetch.requestPaused'){const q=m.params;assert.equal(new URL(q.request.url).origin,origin);const headers=Object.entries(q.request.headers).map(([name,value])=>({name,value:String(value)}));if(hosted)headers.push({name:'x-vercel-protection-bypass',value:automationCredential});void call('Fetch.continueRequest',{requestId:q.requestId,headers},m.sessionId).catch(error=>{if(!closing&&!/Invalid InterceptionId/.test(error.message))transportFailure=error;});return;}if(!m.id)return;const p=requests.get(m.id);requests.delete(m.id);if(m.error)p?.reject(Error(m.error.message));else p?.resolve(m.result);};
 const s=await tab(origin+'/login');await until(()=>evaluate(s,`document.readyState==='complete'&&!!document.querySelector('[name=email]')`),'login');await set(s,'[name=email]',account.email);await set(s,'[name=password]',account.password);await evaluate(s,`document.querySelector('button[type=submit]').click()`);await until(()=>evaluate(s,`location.pathname!=='/login'`),'authenticated');report.checks.push('actual credential login');if(hosted){const runtime=await evaluate(s,"fetch('/api/admin/monitoring').then(r=>r.json())");assert.equal(runtime.release,process.env.DEPLOYMENT_SHA);assert.equal(runtime.environment,'preview');assert.equal(runtime.db.ok,true);report.runtime={release:runtime.release,environment:runtime.environment,dbOk:runtime.db.ok};report.checks.push('exact authenticated hosted runtime SHA, Preview and database read');}
 await call('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'},s);
 await call('Page.addScriptToEvaluateOnNewDocument',{source:"window.__bingoHydrationErrors=[];window.addEventListener('error',e=>{if(/#418|hydration/i.test(e.message||''))window.__bingoHydrationErrors.push('hydration');});"},s);
 await goto(s,'/bingo');await until(()=>evaluate(s,"!!document.querySelector('a[href^=\"/bingo/\"]')"),'Bingo list');
 game=await evaluate(s,"(async()=>{const ids=[...new Set([...document.querySelectorAll('a[href]')].filter(a=>a.getClientRects().length).map(a=>a.getAttribute('href').match(/^\\/bingo\\/([a-f0-9-]{36})\\/moderation(?:[?#]|$)/)?.[1]).filter(Boolean))];let legacy=null;for(const id of ids.slice(0,10)){const response=await fetch('/api/bingo/live/'+id,{cache:'no-store'});if(!response.ok)continue;const view=await response.json();if(!view.runs?.length)continue;if(view.protocol===2)return id;legacy??=id;}return legacy;})()");assert.ok(game,'existing synthetic moderation with historical run required');
 await goto(s,`/bingo/${game}/moderation`);await until(()=>evaluate(s,"!!document.querySelector('h1')&&document.body.textContent.includes('Gespeicherte Durchläufe')"),'Bingo moderation SSR and hydration');await delay(2000);
 const errors=await evaluate(s,'window.__bingoHydrationErrors');assert.deepEqual(errors,[],'no React 418 in foreign timezone');
 const view=await state(s);report.gameId=game;report.protocol=view.protocol;report.historicalRuns=view.runs.length;report.checks.push('actual authenticated Bingo moderation in America/Los_Angeles, no React 418');
 if(view.protocol!==2)report.limitations=['Hosted fixture uses legacy protocol; V2 hydration regression is verified by the separate real SSR/Chromium test, not this hosted fixture.'];
 if(view.live)assert.ok(await evaluate(s,"document.body.textContent.includes('Verbindung')"));
 const shot=await call('Page.captureScreenshot',{format:'png'},s);fs.writeFileSync(path.join(out,'moderation-review.png'),Buffer.from(shot.data,'base64'));
 report.checks.push('read-only existing synthetic fixture; no game commands, cards or ratings written');
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify({status:'PASS',checks:report.checks.length,runtime:report.runtime,historicalRuns:report.historicalRuns}));
}catch(error){fs.writeFileSync(path.join(out,'failed.json'),JSON.stringify({status:'FAIL',message:error instanceof Error?error.message:'Hosted test failed'},null,2));throw error;}
finally{closing=true;automationCredential=undefined;ws?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));try{fs.rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});}catch{/* Windows can hold the test-owned profile briefly. */}}

