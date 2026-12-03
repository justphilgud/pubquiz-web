import {waitForChromeEndpoint} from "../../../scripts/testing/chrome-endpoint";
import {compile} from '@tailwindcss/node';
import {Scanner} from '@tailwindcss/oxide';
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
test("Central native drag, target selection, undo, discard, explicit save and printed guard",async()=>{
 const chrome=[process.env.CHROME_BIN,"/usr/bin/google-chrome","/usr/bin/chromium","C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"].find(p=>p&&existsSync(p));assert.ok(chrome,"Chrome required");
 const source=`
import React from 'react';import {createRoot} from 'react-dom/client';import {flushSync} from 'react-dom';
import Editor from './app/bingo/matching/MatchingEditor';import {initialMatchingEntries} from './app/bingo/preparation/matching';
const entries=initialMatchingEntries(null);for(const e of entries){e.keepNumber=false;e.text='Term '+e.number;e.sameText=false;e.presentation={kind:'TEXT',text:'Question '+e.number};e.answerKey='custom';}entries[74]=initialMatchingEntries(null)[74];
const data={templateId:'00000000-0000-4000-8000-000000000003',gameId:'00000000-0000-4000-8000-000000000001',roundId:'00000000-0000-4000-8000-000000000002',title:'Central synthetic',label:'Central',revision:1,printed:false,locked:false,sets:[],current:{version:2,name:'Test',publication:'HIDDEN',entries}};
window.qa={mode:'success',calls:0};window.confirm=()=>true;const root=createRoot(document.getElementById('app'));const render=()=>flushSync(()=>root.render(<Editor data={data}/>));render();
const check=(v,m)=>{if(!v)throw Error(m)};const wait=async(f)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,10));}throw Error('Timeout '+f)};
const click=part=>{const e=[...document.querySelectorAll('button')].find(e=>e.textContent.startsWith(part));check(e,'missing '+part);e.click();};
const label=n=>document.querySelector('[aria-label="Eigener Kartentext Kugel '+n+'"]')?.value;
const choose=(caption,value)=>{const e=[...document.querySelectorAll('label')].find(e=>e.firstChild?.textContent===caption)?.querySelector('select');check(e,'missing '+caption);Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value').set.call(e,String(value));e.dispatchEvent(new Event('change',{bubbles:true}));};
async function run(){
 await wait(()=>!!document.querySelector('[draggable=true]'));
 const dt=new DataTransfer(),handle=document.querySelector('[aria-label="Zuordnung Kugel 12 verschieben"]'),row=document.querySelector('[data-matching-number="38"]');
 handle.dispatchEvent(new DragEvent('dragstart',{bubbles:true,dataTransfer:dt}));await wait(()=>dt.getData('text/plain')==='12');
 row.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer:dt}));row.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}));
 await wait(()=>label(38)==='Term 12');check(label(12)==='Term 38','partial swap');check(window.qa.calls===0,'automatic write');
 click('Letzte Umordnung');await wait(()=>label(12)==='Term 12');check(label(38)==='Term 38','undo lost target');
 choose('Von Kugel',12);choose('Auf Kugel',75);await wait(()=>document.body.innerText.includes('Verschieben 012'));
 click('Verschieben 012');await wait(()=>label(75)==='Term 12');check(!label(12),'source not cleared');
 click('Tabellenänderungen verwerfen');await wait(()=>label(12)==='Term 12');check(window.qa.calls===0,'discard wrote');
 choose('Von Kugel',12);choose('Auf Kugel',38);await wait(()=>document.body.innerText.includes('Tauschen 012'));
 click('Tauschen 012');await wait(()=>label(38)==='Term 12');document.querySelector('form').requestSubmit();await wait(()=>window.qa.calls===1);await wait(()=>document.body.innerText.includes('Neue Zuordnungsfassung gespeichert'));
 data.revision++;data.printed=true;render();await wait(()=>document.body.innerText.includes('Zum Umordnen zuerst duplizieren'));
 check(!document.querySelector('[draggable=true]'),'printed drag enabled');check(![...document.querySelectorAll('button')].some(b=>b.textContent.includes('Tauschen 012')),'printed keyboard enabled');
 document.getElementById('result').textContent='PASS';
}run().catch(e=>document.getElementById('result').textContent='FAIL '+e.message);
`;
 const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,platform:'browser',format:'iife',write:false,outdir:'out',loader:{'.css':'local-css'},plugins:[{name:'editor-fixture',setup(api){
 api.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'fixture'}));
 api.onResolve({filter:/^next\/link$/},()=>({path:'link',namespace:'fixture'}));
 api.onResolve({filter:/^\.\/actions$/},()=>({path:'actions',namespace:'fixture'}));
 api.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:path==='navigation'?"export const useRouter=()=>({refresh(){}})":path==='link'?"import React from 'react';export default function Link(props){return React.createElement('a',props)}":`export async function saveMatching(input){window.qa.calls++;if(window.qa.mode==='throw')throw Error('network');return window.qa.mode==='success'?{success:true}:{success:false,message:'Synthetischer Speicherfehler'};}export async function getPlannedMatchingSource(){return {success:false}};export async function getMatchingSource(){return {success:false}};export async function getMatchingTemplates(){return {success:true,items:[]}};export async function findMatchingSources(){return {success:true,items:[],more:false}};`,loader:'js',resolveDir:process.cwd()}));
 }}],define:{'process.env.NODE_ENV':'"production"','process.env':'{}'}});
  const compiler=await compile(readFileSync('app/globals.css','utf8'),{base:resolve('app'),onDependency(){}});
  const scanner=new Scanner({sources:[{base:process.cwd(),pattern:'{app,components}/**/*.{ts,tsx}',negated:false}]});
  const styles=compiler.build(scanner.scan())+'\n'+(bundle.outputFiles.find(f=>f.path.endsWith('.css'))?.text??'');
  const server=createServer((request,response)=>{if(request.url==='/style.css'){response.setHeader('Content-Type','text/css');response.end(styles);}else if(request.url==='/bundle.js'){response.setHeader('Content-Type','application/javascript');response.end(bundle.outputFiles.find(f=>f.path.endsWith('.js'))!.contents);}else{response.setHeader('Content-Type','text/html');response.end('<meta charset="utf-8"><link rel="stylesheet" href="/style.css"><div id="app"></div><pre id="result">PENDING</pre><script>window.onerror=message=>document.getElementById("result").textContent="FAIL "+message;</script><script src="/bundle.js"></script>');}});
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
    type ProtocolResult = { targetId?: string; sessionId?: string; result?: { value?: string }; data?:string };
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
    await call("Browser.close", {});
  } finally {
    socket?.close();
    browser.kill();
    if (browser.exitCode === null) await new Promise(resolve => browser.once("exit", resolve));
    await new Promise<void>(resolve => server.close(() => resolve()));
    // Fresh, test-owned directory under tmpdir, never a user browser profile.
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
});
