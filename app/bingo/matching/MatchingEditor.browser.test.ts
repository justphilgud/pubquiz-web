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
test("Matching completeness preserves drafts, failures and filter after refresh",async()=>{
 const chrome=[process.env.CHROME_BIN,"/usr/bin/google-chrome","/usr/bin/chromium","C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"].find(p=>p&&existsSync(p));assert.ok(chrome,"Chrome required");
 const source=`
import React from 'react';import {createRoot} from 'react-dom/client';import {flushSync} from 'react-dom';
import Editor from './app/bingo/matching/MatchingEditor';import {initialMatchingEntries} from './app/bingo/preparation/matching';
const entries=initialMatchingEntries(null);for(const e of entries){e.keepNumber=false;e.text='Begriff '+e.number;e.sameText=false;e.presentation={kind:'TEXT',text:'QA Begriff '+e.number};e.answerKey='custom';}
entries[0].presentation={kind:'MEDIA',source:{questionId:1,mediaId:1,revision:'a'.repeat(64),variant:'music_bitcrush_audio',kind:'AUDIO'}};
const data={gameId:'00000000-0000-4000-8000-000000000001',roundId:'00000000-0000-4000-8000-000000000002',title:'Synthetische Prüfung',label:'Film und Musik',revision:1,printed:false,locked:false,sets:[],current:{version:2,name:'Prüfung',publication:'HIDDEN',special:{motto:'Prüfung',delaySeconds:0,imageSeconds:20},entries}};
window.qa={mode:'fail',calls:0};const root=createRoot(document.getElementById('app'));const render=()=>flushSync(()=>root.render(<Editor data={data}/>));window.refreshEditor=()=>{data.revision++;render();};render();
const check=(v,m)=>{if(!v)throw Error(m)};const wait=async(f)=>{for(let i=0;i<200;i++){if(f())return;await new Promise(r=>setTimeout(r,10));}throw Error('Timeout '+f)};
const click=text=>{const e=[...document.querySelectorAll('button')].find(e=>e.textContent===text);check(e,'missing '+text);e.click();};
const change=(selector,value)=>{const e=document.querySelector(selector);check(e,'missing '+selector);Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(e,value);e.dispatchEvent(new Event('input',{bubbles:true}));};
const row=n=>document.querySelector('[data-matching-number="'+n+'"]');
async function run(){
 await wait(()=>document.body.innerText.includes('1 von 75 vollständig'));
 click('Noch offen');await wait(()=>!row(1));check(!!row(2),'open row missing');
 change('[aria-label="Eigener Kartentext Kugel 2"]','Ungespeichert');await wait(()=>document.body.innerText.includes('Ungespeicherte Änderungen'));
 click('Vollständig');await wait(()=>!!row(1));check(!!row(2),'dirty row hidden on filter switch');
 check(document.querySelector('[aria-label="Eigener Kartentext Kugel 2"]').value==='Ungespeichert','draft lost');
 document.querySelector('form').requestSubmit();await wait(()=>document.body.innerText.includes('Synthetischer Speicherfehler'));check(!!row(2),'failed save hid draft');
 window.qa.mode='throw';document.querySelector('form').requestSubmit();await wait(()=>document.body.innerText.includes('Verbindung prüfen'));check(!!row(2),'network failure hid draft');
 click('Noch offen');await wait(()=>!row(1));window.qa.mode='success';document.querySelector('form').requestSubmit();await wait(()=>window.qa.calls===3);await wait(()=>document.body.innerText.includes('Neue Zuordnungsfassung gespeichert'));
 check(document.querySelector('[aria-pressed=true]')?.textContent==='Noch offen','save changed filter');
 click('Vollständig');await wait(()=>!!row(1));check(!row(2),'saved incomplete row remains on complete filter');
 window.refreshEditor();await wait(()=>!!row(1));check(!row(2),'refresh lost selected filter');
 check(document.querySelector('input[max="300"]').getBoundingClientRect().width<220,'image duration too wide');
 check(document.documentElement.scrollWidth<=innerWidth,'horizontal page overflow');
 document.getElementById('result').textContent='PASS';
}
run().catch(e=>document.getElementById('result').textContent='FAIL '+e.message);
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
