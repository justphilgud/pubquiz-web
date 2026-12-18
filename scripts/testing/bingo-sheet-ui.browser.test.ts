import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { waitForChromeEndpoint } from "./chrome-endpoint";

test("sheet planner: exact quantities, paper selection, persistence payload and short numeric checks in Chromium", async () => {
 const chrome=[process.env.CHROME_BIN,"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe","/usr/bin/google-chrome","/usr/bin/chromium"].find(p=>p&&existsSync(p));assert.ok(chrome,"Chrome required");
 const source=String.raw`
 import React from 'react';import{createRoot}from'react-dom/client';import{renderToString}from'react-dom/server';import{flushSync}from'react-dom';import CardSetPanel from './app/bingo/preparation/CardSetPanel';import CardChecksPanel from './app/bingo/live/CardChecksPanel';
 window.qa={writes:[],resolved:[]};const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');const root=createRoot(document.getElementById('app'));
 const data={gameId:id(3),seriesId:10,revision:0,archived:false,config:{version:2,format:'SRA3',defaultSheets:9,rounds:[{id:id(1),selected:true,sheets:null},{id:id(2),selected:true,sheets:null}],wildcardSheets:1},rounds:[{id:id(1),label:'Zahlenrunde',position:1,special:false,stock:0},{id:id(2),label:'Musikrunde',position:2,special:true,stock:0}],wildcardStock:0,numericWildcardStock:0,sets:[]};
 const check=(v,m)=>{if(!v)throw Error(m+' '+document.body.textContent)},wait=async f=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,10));}throw Error('timeout')};
 const set=(selector,v)=>flushSync(()=>{const e=document.querySelector(selector);Object.getOwnPropertyDescriptor(e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype,'value').set.call(e,v);e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));});
 const click=text=>[...document.querySelectorAll('button')].find(b=>b.textContent===text).click();
 async function run(){const initial=new DOMParser().parseFromString(renderToString(<CardSetPanel data={data}/>),'text/html');check(initial.querySelector('fieldset').disabled,'pre-hydration controls must be disabled');flushSync(()=>root.render(<CardSetPanel data={data}/>));set('#card-set-count-'+id(2),'10');set('#card-set-wildcards','2');await wait(()=>/insgesamt 252 Karten . 42 Seiten/.test(document.body.textContent));set('select','A4');await wait(()=>/insgesamt 84 Karten . 42 Seiten/.test(document.body.textContent));flushSync(()=>document.getElementById('card-set-selected-'+id(2)).click());await wait(()=>/insgesamt 44 Karten . 22 Seiten/.test(document.body.textContent));click('Auswahl und Mengen speichern');await wait(()=>window.qa.writes.length===1);check(window.qa.writes[0].config.format==='A4'&&window.qa.writes[0].config.defaultSheets===9,'saved sheet config');check(window.qa.writes[0].operation==='save','planning must not prepare');await wait(()=>document.querySelector('[role=status]'));
 window.qa.plannerPassed=true;
 flushSync(()=>root.render(<CardSetPanel key="numeric" data={{...data,sets:[{id:id(8),at:'2026-11-30T10:00:00Z',format:'SRA3',cards:360,pages:60,fileName:'bingo-runden-1-2-plus-120-wildcards-360-karten-sra3.pdf',contents:[{label:'Runde 1: Gespeicherte Zahlenrunde',cards:120,wildcard:false},{label:'Runde 2: Gespeicherte Musikrunde',cards:120,wildcard:false},{label:'Wildcards · alle Zahlenrunden',cards:120,wildcard:true}]}],config:{version:3,format:'SRA3',defaultSheets:10,rounds:data.config.rounds,wildcards:0}}}/>));
 check(document.querySelector('[aria-label="Enthaltene Runden und Wildcards"]').textContent.includes('Gespeicherte Musikrunde'),'saved set shows frozen round names');
 check(document.querySelector('a[download]').download.includes('plus-120-wildcards'),'download suggests the descriptive filename');
 check(document.body.textContent.includes('Wildcards für alle Zahlenrunden'),'numeric scope heading');
 check(document.body.textContent.includes('Themen-Bingo ist ausgeschlossen'),'theme exclusion visible');
 set('#card-set-wildcards','10');await wait(()=>/insgesamt 360 Karten . 60 Seiten/.test(document.body.textContent));
 check(document.querySelector('label:has(#card-set-wildcards)').textContent.includes('Druckbögen'),'wildcard unit is sheets');
 set('#card-set-wildcards','1.5');check([...document.querySelectorAll('button')].find(b=>b.textContent==='Auswahl und Mengen speichern').disabled,'fractional sheets must not be saved');
 set('#card-set-wildcards','2');await wait(()=>/insgesamt 264 Karten . 44 Seiten/.test(document.body.textContent));
 set('select','A4');await wait(()=>/insgesamt 88 Karten . 44 Seiten/.test(document.body.textContent));
 check(document.querySelector('#card-set-wildcards').value==='2','paper changes preserve wildcard sheet quantity');
 click('Auswahl und Mengen speichern');await wait(()=>window.qa.writes.length===2);
 check(window.qa.writes[1].config.version===3&&window.qa.writes[1].config.wildcards===8,'two A4 wildcard sheets persist eight cards');
 await wait(()=>!document.querySelector('fieldset').disabled);set('select','SRA3');
 [...document.querySelectorAll('summary')].find(e=>e.textContent==='Weitere Wildcards nachbestellen').click();
 set('#card-set-wildcard-extra','3');window.confirm=()=>true;click('Zusatzkarten erzeugen · Wildcards');await wait(()=>window.qa.writes.length===3);
 check(window.qa.writes[2].count===36&&window.qa.writes[2].operation==='extra','three additional SRA3 sheets add exactly thirty-six cards');
 flushSync(()=>root.render(<CardChecksPanel open={true} onClose={()=>{}} operationMessage="" codeContext={{year:2026,month:12,evening:1,round_number:3}} gameId={id(3)} runId={id(4)} checks={[]} cards={[]} draws={[]} claims={[]} disabled={false} onCheck={async()=>false} onDecision={()=>{throw Error('Unexpected decision')}}/>));
 await wait(()=>document.querySelector('input[aria-label=Runde]'));check(document.querySelector('input[aria-label=Runde]').value==='03','prefilled round');set('input[placeholder="001"]','007');document.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await wait(()=>window.qa.resolved[0]==='26-12-1-03-007');await wait(()=>!document.querySelector('input[placeholder="001"]').disabled);click('Wildcard prüfen');await wait(()=>document.querySelector('input[aria-label=Runde]').value==='00');set('input[placeholder="001"]','008');document.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await wait(()=>window.qa.resolved[1]==='26-12-1-00-008');
 document.getElementById('result').textContent='PASS';}run().catch(e=>document.getElementById('result').textContent='FAIL '+e.message);
 `;
 const mocks:Record<string,string>={navigation:'export const useRouter=()=>({refresh(){}})',link:`import React from 'react';export default function Link({children,...props}){return <a {...props}>{children}</a>}`,actions:`export async function saveCardSet(input){window.qa.writes.push(input);return{success:true};}export async function resolveCardCode(gameId,code){window.qa.resolved.push(code);return{success:true,cardId:'00000000-0000-4000-8000-000000000001'};}`};
 const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,platform:'browser',format:'iife',write:false,define:{'process.env.NODE_ENV':'"production"','process.env':'{}'},loader:{'.css':'empty'},plugins:[{name:'adapters',setup(api){api.onResolve({filter:/\.module\.css$/},a=>({path:a.path,namespace:'styles'}));api.onLoad({filter:/.*/,namespace:'styles'},()=>({contents:'export default {}',loader:'js'}));api.onResolve({filter:/^next\/(navigation|link)$|^\.\/(cardSetActions|actions)$/},a=>({path:a.path==='next/navigation'?'navigation':a.path==='next/link'?'link':'actions',namespace:'fixture'}));api.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:mocks[a.path],loader:'tsx',resolveDir:process.cwd()}));}}]});
  const server=createServer((request,response)=>{if(request.url==='/bundle.js'){response.setHeader('Content-Type','application/javascript');response.end(bundle.outputFiles[0].contents);}else{response.setHeader('Content-Type','text/html');response.end('<div id="app"></div><pre id="result">PENDING</pre><script>window.onerror=message=>document.getElementById("result").textContent="FAIL "+message;</script><script src="/bundle.js"></script>');}});
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));const address=server.address();assert.ok(address&&typeof address!=='string');
  const profile = mkdtempSync(join(tmpdir(), "pubquiz-night-media-"));
  const browser = spawn(chrome, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-background-networking", "--no-first-run", "--autoplay-policy=no-user-gesture-required", `--user-data-dir=${profile}`, "--remote-debugging-port=0", "about:blank"], { stdio: "ignore" });
  let socket: WebSocket | undefined;
  try {
    // Use wall-clock waits: virtual time can exhaust media waits before metadata IO.
    const deadline = Date.now() + 30_000;
    const portFile = join(profile, "DevToolsActivePort");
    const endpoint = await waitForChromeEndpoint(portFile, {
      timeoutMs: Math.max(0, deadline - Date.now()),
      exited: () => browser.exitCode !== null || browser.signalCode !== null,
    });
    socket = new WebSocket(endpoint);
    await new Promise<void>((resolve, reject) => { socket!.onopen = () => resolve(); socket!.onerror = () => reject(new Error("Test browser connection failed")); });
    let nextId = 0;
    type ProtocolResult = { targetId?: string; sessionId?: string; result?: { value?: string } };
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
    let result = "PENDING";
    while (Date.now() < deadline) {
      const response = await call("Runtime.evaluate", { expression: "document.getElementById('result')?.textContent || 'PENDING'", returnByValue: true }, sessionId);
      result = response.result?.value ?? "PENDING";
      if (result !== "PENDING") break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.equal(result, "PASS");
  } finally {
    socket?.close();
    browser.kill();
    if (browser.exitCode === null) await new Promise(resolve => browser.once("exit", resolve));
    await new Promise<void>(resolve => server.close(() => resolve()));
    // Fresh, test-owned directory under tmpdir, never a user browser profile.
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});
