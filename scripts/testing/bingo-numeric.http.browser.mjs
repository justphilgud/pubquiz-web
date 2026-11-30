import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {PDFDocument} from 'pdf-lib';
import {waitForChromeEndpoint} from './chrome-endpoint.ts';

assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.ok(['codex/bingo-pdf-numeric-wildcards','codex/bingo-print-clarity'].includes(process.env.DEPLOYMENT_BRANCH??''));
const origin=process.env.BINGO_EVENING_PREVIEW_URL;
assert.match(origin??'',/^https:\/\/pubquiz-[a-z0-9]+-just-phil-gud\.vercel\.app$/);
const out='.artifacts/bingo-numeric-hosted',fixture=JSON.parse(fs.readFileSync(`${out}/fixture.json`,'utf8')),account=JSON.parse(process.env.BINGO_EVENING_ACCOUNTS);
assert.equal(fixture.sha,process.env.DEPLOYMENT_SHA);assert.ok(account.email.endsWith('@example.invalid'));
const project=await fetch('https://api.vercel.com/v9/projects/prj_9Nnwer6B43P0nfrOZPIEygFWg666?teamId=team_BE4XNxNRwsaEnSb9N8FFvWEH',{headers:{Authorization:`Bearer ${process.env.VERCEL_TOKEN}`},redirect:'error'});
assert.equal(project.ok,true);const metadata=await project.json();
const bypass=Object.entries(metadata.protectionBypass??{}).find(([,v])=>v.scope==='automation-bypass')?.[0];assert.ok(bypass);
const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&fs.existsSync(p));assert.ok(chrome);
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bingo-pr205-'));
const browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore',env:{...process.env,VERCEL_TOKEN:'',DATABASE_URL:'',BINGO_EVENING_ACCOUNTS:''}});
let ws,id=0,closing=false,phase='LOGIN';const pending=new Map(),errors=[],delay=ms=>new Promise(r=>setTimeout(r,ms));
const call=(method,params={},sessionId)=>new Promise((resolve,reject)=>{const key=++id,timer=setTimeout(()=>{pending.delete(key);reject(Error(`CDP timeout ${method}`));},150000);pending.set(key,{resolve:r=>{clearTimeout(timer);resolve(r);},reject:e=>{clearTimeout(timer);reject(e);}});ws.send(JSON.stringify({id:key,method,params,sessionId}));});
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
 const target=await call('Target.createTarget',{url:'about:blank'}),s=(await call('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;
 await call('Page.enable',{},s);await call('Runtime.enable',{},s);await call('Fetch.enable',{patterns:[{urlPattern:origin+'/*',requestStage:'Request'}]},s);
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:1000,deviceScaleFactor:1,mobile:false},s);
 // Let the real login action finish its RSC redirect to the intended destination.
 // A second CDP Page.navigate after pathname changes can abort that response.
 const plannerPath=`/bingo/${fixture.gameId}/karten`;
 await call('Page.navigate',{url:origin+'/login?callbackUrl='+encodeURIComponent(plannerPath)},s);await until(()=>evaluate(s,'!!document.querySelector("[name=email]")&&document.readyState==="complete"'),'login form');
 assert.equal(await evaluate(s,'location.origin'),origin,'never enter synthetic credentials on a redirected origin');
 await evaluate(s,`(()=>{const set=(name,value)=>{const e=document.querySelector('[name='+name+']');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));};set('email',${JSON.stringify(account.email)});set('password',${JSON.stringify(account.password)});document.querySelector('button[type=submit]').click();})()`);
 await until(()=>evaluate(s,`location.pathname===${JSON.stringify(plannerPath)}&&!!document.querySelector("#card-set-wildcards")&&!document.querySelector("#card-set-wildcards").matches(":disabled")`),'login redirect and interactive planner');
 assert.equal(await evaluate(s,'location.origin'),origin);
 const runtime=await evaluate(s,"fetch('/api/admin/monitoring',{cache:'no-store'}).then(r=>r.json())");assert.equal(runtime.release,fixture.sha);assert.equal(runtime.environment,'preview');assert.equal(runtime.db.ok,true);report.checks.push('exact authenticated Preview runtime and database');
 phase='PLANNER';
 await until(()=>evaluate(s,'!!document.querySelector("#card-set-wildcards")&&!document.querySelector("#card-set-wildcards").matches(":disabled")'),'interactive planner');
 assert.equal(await evaluate(s,'document.querySelector("#card-set-wildcards").value'),'10');
 assert.ok(await evaluate(s,"document.body.textContent.includes('Themen-Bingo ist ausgeschlossen')"));
 assert.equal(await evaluate(s,'document.documentElement.scrollWidth<=innerWidth'),true);
 await evaluate(s,'document.querySelector("#card-set-wildcards").scrollIntoView({block:"center"})');
 assert.equal(await evaluate(s,"document.querySelectorAll('[aria-label=\"Enthaltene Runden und Wildcards\"]').length"),2);
 assert.ok(await evaluate(s,"document.querySelector('a[download]').getAttribute('download').includes('-wildcards-840-karten-sra3-')"));
 fs.writeFileSync(`${out}/wildcard-planner.png`,Buffer.from((await call('Page.captureScreenshot',{format:'png'},s)).data,'base64'));report.checks.push('120 numeric wildcards persisted, theme exclusion visible, no horizontal overflow');
 for(const [cards,setId,pages] of [[720,fixture.set720,120],[840,fixture.set840,140]]){
  phase=`DOWNLOAD_${cards}`;
  const result=await evaluate(s,`(async()=>{const start=performance.now(),r=await fetch(${JSON.stringify(`/bingo/${fixture.gameId}/karten/kartensatz-pdf?set=${setId}`)},{cache:'no-store'}),bytes=new Uint8Array(await r.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));return {status:r.status,type:r.headers.get('content-type'),disposition:r.headers.get('content-disposition'),cache:r.headers.get('cache-control'),durationMs:Math.round(performance.now()-start),base64:btoa(binary)};})()`);
  assert.equal(result.status,200);assert.equal(result.type,'application/pdf');assert.equal(result.cache,'private, no-store');
  assert.match(result.disposition,cards===840?/runden-1-2-3-4-5-6-plus-120-wildcards-840-karten-sra3/:/runden-1-2-3-4-5-6-720-karten-sra3/);
  const bytes=Buffer.from(result.base64,'base64');assert.ok(bytes.length<20*1024*1024);assert.equal((await PDFDocument.load(bytes)).getPageCount(),pages);
  fs.writeFileSync(`${out}/${cards}.pdf`,bytes);report.downloads.push({cards,pages,fileName:result.disposition,bytes:bytes.length,durationMs:result.durationMs,sha256:createHash('sha256').update(bytes).digest('hex')});console.info(`Hosted ${cards}-card download PASS: ${result.durationMs} ms, ${bytes.length} bytes, ${pages} pages`);
 }
 assert.deepEqual(errors,[]);report.status='PASS';report.checks.push('two complete authenticated downloads without timeout or buffered response failure');
}catch(error){report.status='FAIL';report.error=error.message;throw error;}
finally{
 closing=true;report.browserErrors=errors;fs.writeFileSync(`${out}/report.json`,JSON.stringify(report,null,2));ws?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));
 assert.equal(path.dirname(profile),path.resolve(os.tmpdir()));assert.ok(path.basename(profile).startsWith('bingo-pr205-'));fs.rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});
}
