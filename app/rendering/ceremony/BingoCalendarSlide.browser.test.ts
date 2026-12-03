import {PHIL_GUD} from '@/app/branding/philGud';
import {waitForChromeEndpoint} from "../../../scripts/testing/chrome-endpoint";
import {compile} from '@tailwindcss/node';
import {Scanner} from '@tailwindcss/oxide';
import assert from "node:assert/strict";
import test from "node:test";
import { build } from "esbuild";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
test("Bingo calendar renders two decodable persistent subscriptions",async()=>{
 const chrome=[process.env.CHROME_BIN,"/usr/bin/google-chrome","/usr/bin/chromium","C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"].find(p=>p&&existsSync(p));assert.ok(chrome,"Chrome required");
 const origin=process.env.BINGO_CALENDAR_TEST_ORIGIN??'https://preview.example';assert.match(origin,/^https:\/\/[a-z0-9.-]+$/);const out=process.env.BINGO_CALENDAR_TEST_ORIGIN?'.artifacts/bingo-central-preview':'.artifacts/bingo-central-content';
 const source=`
import React from 'react';import {createRoot} from 'react-dom/client';import {flushSync} from 'react-dom';
import jsQR from 'jsqr';
import Calendar from './app/rendering/ceremony/BingoCalendarSlide';
flushSync(()=>createRoot(document.getElementById('app')).render(<div style={{width:1280,height:720}}><Calendar origin={${JSON.stringify(origin)}}/></div>));
async function run(){
 await new Promise(r=>requestAnimationFrame(r));await document.fonts.ready;
 const decoded=[];
 for(const svg of document.querySelectorAll('[data-calendar-format] svg')){
  const image=new Image();image.src='data:image/svg+xml;base64,'+btoa(new XMLSerializer().serializeToString(svg));await image.decode();
  const canvas=document.createElement('canvas');canvas.width=400;canvas.height=400;const context=canvas.getContext('2d');context.fillStyle='#fff';context.fillRect(0,0,400,400);context.drawImage(image,40,40,320,320);
  const pixels=context.getImageData(0,0,400,400),result=jsQR(pixels.data,400,400);if(!result)throw Error('QR not decodable');decoded.push(result.data);
 }
 if(JSON.stringify(decoded)!==JSON.stringify(${JSON.stringify([origin.replace('https:','webcal:')+'/calendar/bingo.ics',origin.replace('https:','webcal:')+'/calendar/all.ics'])}))throw Error('Wrong QR targets');
 window.__qrDecoded=decoded;document.getElementById('result').textContent='PASS';
}run().catch(e=>document.getElementById('result').textContent='FAIL '+e.message);
`;
 const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,platform:'browser',format:'iife',write:false,outdir:'out',loader:{'.css':'local-css'},plugins:[{name:'editor-fixture',setup(api){
 api.onResolve({filter:/^next\/navigation$/},()=>({path:'navigation',namespace:'fixture'}));
 api.onResolve({filter:/^next\/link$/},()=>({path:'link',namespace:'fixture'}));
 api.onResolve({filter:/^\.\/actions$/},()=>({path:'actions',namespace:'fixture'}));
 api.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:path==='navigation'?"export const useRouter=()=>({refresh(){}})":path==='link'?"import React from 'react';export default function Link(props){return React.createElement('a',props)}":`export async function saveMatching(input){window.qa.calls++;if(window.qa.mode==='throw')throw Error('network');return window.qa.mode==='success'?{success:true}:{success:false,message:'Synthetischer Speicherfehler'};}export async function getMatchingSource(){return {success:false}};export async function getMatchingTemplates(){return {success:true,items:[]}};export async function findMatchingSources(){return {success:true,items:[],more:false}};`,loader:'js',resolveDir:process.cwd()}));
 }}],define:{'process.env.NODE_ENV':'"production"','process.env':'{}'}});
  const compiler=await compile(readFileSync('app/globals.css','utf8'),{base:resolve('app'),onDependency(){}});
  const scanner=new Scanner({sources:[{base:process.cwd(),pattern:'{app,components}/**/*.{ts,tsx}',negated:false}]});
  const styles=compiler.build(scanner.scan())+'\n'+(bundle.outputFiles.find(f=>f.path.endsWith('.css'))?.text??'');
  const server=createServer((request,response)=>{if(request.url===PHIL_GUD.displayFontSource){response.setHeader('Content-Type','font/woff');response.end(readFileSync('public'+PHIL_GUD.displayFontSource));}else if(request.url==='/style.css'){response.setHeader('Content-Type','text/css');response.end(styles);}else if(request.url==='/bundle.js'){response.setHeader('Content-Type','application/javascript');response.end(bundle.outputFiles.find(f=>f.path.endsWith('.js'))!.contents);}else{response.setHeader('Content-Type','text/html');response.end('<meta charset="utf-8"><link rel="stylesheet" href="/style.css"><div id="app"></div><pre id="result">PENDING</pre><script>window.onerror=message=>document.getElementById("result").textContent="FAIL "+message;</script><script src="/bundle.js"></script>');}});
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
    await call('Emulation.setDeviceMetricsOverride',{width:1366,height:850,deviceScaleFactor:1,mobile:false},sessionId);
    let result = "PENDING";
    while (Date.now() < deadline) {
      const response = await call("Runtime.evaluate", { expression: "document.getElementById('result')?.textContent || 'PENDING'", returnByValue: true }, sessionId);
      result = response.result?.value ?? "PENDING";
      if (result !== "PENDING") break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert.equal(result, "PASS");
    const shot=await call('Page.captureScreenshot',{format:'png'},sessionId);mkdirSync(out,{recursive:true});writeFileSync(out+'/calendar-qr.png',Buffer.from(shot.data!,'base64'));const decoded=await call('Runtime.evaluate',{expression:'JSON.stringify(window.__qrDecoded)',returnByValue:true},sessionId);writeFileSync(out+'/calendar-qr.json',JSON.stringify({origin,decoded:JSON.parse(decoded.result!.value!),status:'PASS'}));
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
