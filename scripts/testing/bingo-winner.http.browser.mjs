import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawn} from 'node:child_process';
import {waitForChromeEndpoint} from './chrome-endpoint.ts';

assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.equal(process.env.DEPLOYMENT_BRANCH,'codex/bingo-winner-round');
const origin=process.env.BINGO_EVENING_PREVIEW_URL;
assert.match(origin??'',/^https:\/\/pubquiz-[a-z0-9]+-just-phil-gud\.vercel\.app$/);
const out='.artifacts/bingo-live-hosted',fixture=JSON.parse(fs.readFileSync(`${out}/fixture.json`,'utf8')),account=JSON.parse(process.env.BINGO_EVENING_ACCOUNTS);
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
 const moderationPath=`/bingo/${fixture.gameId}/moderation?run=${fixture.runId}`;
 await call('Page.navigate',{url:origin+'/login?callbackUrl='+encodeURIComponent(moderationPath)},s);await until(()=>evaluate(s,'!!document.querySelector("[name=email]")&&document.readyState==="complete"'),'login');
 assert.equal(await evaluate(s,'location.origin'),origin);
 await evaluate(s,`(()=>{const set=(name,value)=>{const e=document.querySelector('[name='+name+']');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));};set('email',${JSON.stringify(account.email)});set('password',${JSON.stringify(account.password)});document.querySelector('button[type=submit]').click();})()`);
 await until(()=>evaluate(s,`location.pathname.endsWith('/moderation')&&document.body.textContent.includes('Intro läuft')`),'authenticated moderation');
 const runtime=await evaluate(s,"fetch('/api/admin/monitoring',{cache:'no-store'}).then(r=>r.json())");assert.equal(runtime.release,fixture.sha);assert.equal(runtime.environment,'preview');assert.equal(runtime.db.ok,true);report.checks.push('exact authenticated Preview runtime and synthetic database');
 const view=()=>evaluate(s,`fetch('/api/bingo/live/${fixture.gameId}?run=${fixture.runId}',{cache:'no-store'}).then(r=>r.json())`);
 const click=async(name)=>{await until(()=>evaluate(s,`[...document.querySelectorAll('button')].some(b=>b.textContent.trim()===${JSON.stringify(name)}&&!b.disabled)`),'button '+name);await evaluate(s,`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(name)}&&!b.disabled).click()`);};
 const confirm=async()=>{await until(()=>evaluate(s,'!!document.querySelector("[role=dialog]")'),'confirmation');await evaluate(s,`[...document.querySelector('[role=dialog]').querySelectorAll('button')].find(b=>b.textContent==='Bestätigen'||b.textContent==='Wechsel fortsetzen').click()`);};
 const shot=async(name,session=s)=>{
  // Chromium may stop producing a background target's surface after a reload.
  // This is a visual test only: foreground the target, keep capture viewport-bounded,
  // and use the native view as a bounded fallback instead of hanging the entire run.
  for(let attempt=0;attempt<2;attempt++){
   await call('Page.bringToFront',{},session);
   await evaluate(session,'Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,1000))])');await delay(100);
   try{const screenshot=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false,fromSurface:attempt===0},session,15000);fs.writeFileSync(`${out}/${name}.png`,Buffer.from(screenshot.data,'base64'));return;}
   catch(error){if(attempt===1)throw error;report.screenshotRetries=(report.screenshotRetries??0)+1;}
  }
 };
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false},s);
 const audienceTarget=await call('Target.createTarget',{url:'about:blank'}),a=(await call('Target.attachToTarget',{targetId:audienceTarget.targetId,flatten:true})).sessionId;await call('Page.enable',{},a);await call('Runtime.enable',{},a);await call('Fetch.enable',{patterns:[{urlPattern:origin+'/*',requestStage:'Request'}]},a);await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false},a);await call('Page.navigate',{url:origin+`/bingo/${fixture.gameId}/praesentation`},a);
 await until(()=>evaluate(a,'document.readyState==="complete"&&!!document.querySelector("h1,h2")'),'audience intro');await shot('intro',a);
 await click('Runde 1 anzeigen');await until(async()=>(await view()).live.state.presentation==='ROUND_TITLE','first title');await until(()=>evaluate(a,'!!document.querySelector("[aria-label=Rundentitel]")'),'audience title');await shot('round-title',a);
 await click('Runde starten');await until(async()=>(await view()).live.state.presentation==='PLAY','first start');await until(()=>evaluate(s,'!!document.querySelector("input[aria-label^=Neue]")&&!document.querySelector("input[aria-label^=Neue]").disabled'),'drawing desk');
 const draw=async(number,count)=>{
 await until(()=>evaluate(s,`!!document.querySelector('[aria-label="Neue Zahl"]')&&!document.querySelector('[aria-label="Neue Zahl"]').disabled&&!!document.querySelector('#card-checks form input:not([readonly])')&&!document.querySelector('#card-checks form input:not([readonly])').disabled`),'drawing UI idle after prior mutation');
 await evaluate(s,`(()=>{const e=document.querySelector('[aria-label="Neue Zahl"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(String(number))});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await delay(100);await evaluate(s,`document.querySelector('[aria-label="Neue Zahl"]').form.requestSubmit()`);await until(async()=>{const v=await view();return v.live.state.run.rounds.find(r=>r.id===v.live.round.id).draws.length===count;},'draw '+count);await until(()=>evaluate(s,'!document.querySelector("input[aria-label^=Neue]").disabled'),'draw idle');};
 const check=async(code)=>{const before=(await view()).live.state.checks?.length??0;await until(()=>evaluate(s,'!!document.querySelector("#card-checks form input:not([readonly])")&&!document.querySelector("#card-checks form input:not([readonly])").disabled'),'card input');await evaluate(s,`(()=>{const switcher=[...document.querySelectorAll('#card-checks button')].find(b=>b.textContent.includes('Alte / vollständige'));if(switcher)switcher.click();})()`);await delay(100);await evaluate(s,`(()=>{const e=document.querySelector('#card-checks form input:not([readonly])');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(code??(await view()).live.cards[0].shortCode)});e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await delay(100);await evaluate(s,`document.querySelector('#card-checks form').requestSubmit()`);
 await until(async()=>((await view()).live.state.checks?.length??0)===before+1,'persisted check');
 await until(()=>evaluate(s,`!!document.querySelector('#card-checks form input:not([readonly])')&&!document.querySelector('#card-checks form input:not([readonly])').disabled`),'check UI completed');
 };
 for(const [index,number] of fixture.numbers.slice(0,5).entries())await draw(number,index+1);
 await check();await until(async()=>(await view()).live.state.checks?.length===1,'invalid first check');assert.equal((await view()).live.state.run.rounds[0].claims.length,0);
 for(const [index,number] of fixture.numbers.slice(5).entries())await draw(number,index+6);

 const selectedRound=v=>v.live.state.run.rounds.find(r=>r.id===v.live.round.id);

 const statValues=()=>evaluate(s,`[...document.querySelectorAll('[aria-label="Live-Bingo-Wahrscheinlichkeit"] strong')].map(e=>Number(e.textContent))`);
 await until(async()=>(await statValues())[0]>=1,'open Bingo displayed');const openBefore=(await statValues())[0];
 await check();await until(async()=>selectedRound(await view()).claims.filter(c=>c.decisions.at(-1)?.action==='CONFIRM').length===1,'automatic gain');await until(()=>evaluate(s,'document.querySelector("#card-checks").textContent.includes("Gewinn erfasst")'),'gain UI');await until(async()=>{const values=await statValues();return values[0]===openBefore-1&&values[2]===1;},'open-to-recorded statistics');

 await evaluate(s,`(()=>{const e=document.querySelector('[aria-label="Gewinnername"] input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'Agatha');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await delay(100);await click('Name speichern');
 await until(async()=>Object.values((await view()).ceremony.nicknames??{}).includes('Agatha'),'nickname persisted');await shot('nickname');
 await check();await until(async()=>(await view()).live.state.checks.length===3,'repeat');assert.equal(selectedRound(await view()).claims.filter(c=>c.decisions.at(-1)?.action==='CONFIRM').length,1);report.checks.push('valid check records atomically, repeated check keeps one gain');
 await evaluate(s,`document.querySelector('#card-checks button[aria-label$="Gewinn rückgängig machen"]').click()`);await until(async()=>selectedRound(await view()).claims.every(c=>c.decisions.at(-1)?.action!=='CONFIRM'),'undo');await until(async()=>{const values=await statValues();return values[0]===openBefore&&values[2]===0;},'undo statistics');report.checks.push('direct reasonless undo updates persisted gain and counts');
 await shot('moderation-1366');assert.equal(await evaluate(s,'document.documentElement.scrollWidth<=innerWidth'),true);assert.equal(await evaluate(s,'!!document.querySelector("[aria-label^=Intro]")'),false);
 for(let index=0;index<6;index++){phase='ROUND '+(index+1);
  const current=(await view()).live,chosen=index===1?{...fixture.wildcard,shortCode:fixture.wildcard.cardCode}:current.cards[0];
  for(const row of chosen.cells.slice(0,3)){
   for(const n of row)if(n!==null){const round=selectedRound(await view());if(!round.draws.some(d=>d.number===n))await draw(n,round.draws.length+1);}
   await check(chosen.shortCode);await delay(400);
  }
  assert.ok((await view()).live.raffle.entries.some(t=>t.valid&&t.roundId===current.round.id));

  await click('Runde abschließen');await confirm();await until(async()=>selectedRound(await view()).status==='CLOSED','closed '+index);
  if(index<5){await click('Nächste Runde anzeigen');await until(async()=>(await view()).live.round.id===fixture.rounds[index+1].id,'next round');await until(()=>evaluate(a,'!!document.querySelector("[aria-label=Rundentitel]")'),'title');
   if(index===1){await until(()=>evaluate(a,'document.body.textContent.includes("Weihnachtsbingo")'),'configured theme title');await shot('theme-title',a);}
   await click('Runde starten');await until(async()=>(await view()).live.state.presentation==='PLAY','play');}
 }
 await until(async()=>(await view()).ceremony.placement==='outro','automatic outro');await evaluate(s,`document.querySelector('details summary[aria-label="Weitere Aktionen"]').click()`);await click('Event abschließen');await confirm();await until(async()=>(await view()).live.state.run.status==='ENDED','event ended');await delay(1800);await shot('outro',a);report.checks.push('six rounds: intro, titles, configured theme, explicit start, automatic final outro');
 const enterWinner=async(number)=>{
 const place=(await view()).ceremony.winnerRound.place;
 await until(()=>evaluate(s,`!!document.querySelector('[aria-label="Gewinnerrunde"] input')&&[...document.querySelectorAll('[aria-label="Gewinnerrunde"] button')].some(b=>b.textContent==='Platz ${place} auslosen'&&!b.disabled)`),'winner UI completed');
 await evaluate(s,`(()=>{const e=document.querySelector('[aria-label="Gewinnerrunde"] input');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,'${number}');e.dispatchEvent(new Event('input',{bubbles:true}));})()`);await delay(100);};
 for(const place of [3,2,1]){
  await click('Platz '+place+' auslosen');await until(async()=>(await view()).ceremony.winnerRound?.place===place,'place '+place);
  await until(()=>evaluate(a,`!!document.querySelector('[aria-label="Gewinnerrunde Platz ${place}"]')`),'audience winner');
  for(const [width,height] of [[1280,720],[1920,1080]]){await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},a);await shot(`winner-${place}-before-${width}`,a);assert.equal(await evaluate(a,'document.body.textContent.includes("A-001")'),false);}
  const v=await view(),used=v.ceremony.winnerRound.results.map(r=>r.number),ticket=v.live.raffle.entries.find(t=>t.valid&&!used.includes(t.number));assert.ok(ticket);
  await enterWinner(place===3?90:used[0]);await click('Gewinner veröffentlichen');
  await until(()=>evaluate(s,`!!document.querySelector('[aria-label="Gewinnerrunde"] [role="alert"]')`),'invalid number rejected');
  assert.equal((await view()).ceremony.winnerRound.results.some(r=>r.place===place),false);
  await enterWinner(ticket.number);await click('Gewinner veröffentlichen');await until(async()=>(await view()).ceremony.winnerRound.results.some(r=>r.place===place),'published');await delay(3000);
  await shot(`winner-${place}-moderation`);
  for(const [width,height] of [[1280,720],[1920,1080]]){await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},a);await shot(`winner-${place}-after-${width}`,a);}
  const publicView=await evaluate(a,`fetch('/api/bingo/presentation-game/${fixture.gameId}',{cache:'no-store'}).then(r=>r.json())`);
  assert.equal(publicView.ceremony.nicknames,undefined);assert.equal(publicView.ceremony.winnerRound,undefined);assert.equal(publicView.ceremony.raffleNumber,null);assert.equal(publicView.winnerRound.result.number,undefined);
  await call('Page.reload',{},a);await until(()=>evaluate(a,'!!document.querySelector(".podium-ceremony")'),'reloaded winner');await shot(`winner-${place}-reload-1920`,a);
 }
 await click('Platz 3 auslosen');await until(async()=>(await view()).ceremony.winnerRound.place===3,'correction place');await click('Gezogene Losnummer korrigieren');
 const correctionView=await view(),replacement=correctionView.live.raffle.entries.find(t=>t.valid&&!correctionView.ceremony.winnerRound.results.some(r=>r.number===t.number));assert.ok(replacement);
 await enterWinner(replacement.number);await click('Gewinner veröffentlichen');await until(async()=>(await view()).ceremony.winnerRound.results.find(r=>r.place===3).number===replacement.number,'explicit correction');
 assert.equal((await view()).ceremony.winnerRound.history.length,4);await shot('winner-correction');
 await evaluate(s,`document.querySelector('[aria-label="Gewinnerrunde"] details summary').click()`);
 await click('Los '+replacement.number+' zurückziehen');await click('Los '+replacement.number+' endgültig zurückziehen');
 await until(async()=>(await view()).ceremony.ticketWithdrawals?.some(w=>w.number===replacement.number),'explicit ticket withdrawal');
 const afterWithdrawal=await view();assert.equal(afterWithdrawal.ceremony.winnerRound.results.find(r=>r.place===3).number,replacement.number);
 assert.equal(afterWithdrawal.live.raffle.entries.find(t=>t.number===replacement.number).valid,false);await shot('withdrawn-winner-review');
 await click('Gezogene Losnummer korrigieren');
 const validReplacement=afterWithdrawal.live.raffle.entries.find(t=>t.valid&&!afterWithdrawal.ceremony.winnerRound.results.some(r=>r.number===t.number));assert.ok(validReplacement);
 await enterWinner(validReplacement.number);await click('Gewinner veröffentlichen');await until(async()=>(await view()).ceremony.winnerRound.results.find(r=>r.place===3).number===validReplacement.number,'correct withdrawn winner');
 assert.equal((await view()).ceremony.winnerRound.history.length,5);
 const publicAfter=await evaluate(a,`fetch('/api/bingo/presentation-game/${fixture.gameId}',{cache:'no-store'}).then(r=>r.json())`);assert.equal(publicAfter.ceremony.ticketWithdrawals,undefined);
 report.checks.push('explicit withdrawal after draw preserves published snapshot, voids ticket without recycling and requires manual winner correction');

 report.checks.push('six rounds with persistent gains, ordered physical winner draw, HD/Full-HD audience and reload, no public ticket number or private ledger');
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
