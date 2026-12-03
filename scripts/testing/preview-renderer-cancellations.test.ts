import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import {webcrypto} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {PreviewRendererCancellations,rendererFetchObserverScript} from './preview-renderer-cancellations';
import {PreviewInterceptions} from './preview-interceptions';

test('hosted acceptance starts with native Node as in the workflow and rejects the wrong environment before browser access',()=>{
 const child=spawnSync(process.execPath,['scripts/testing/bingo-central.http.browser.mjs'],{encoding:'utf8',env:{...process.env,DEPLOYMENT_ENV:'not-preview',DATABASE_URL:'',VERCEL_TOKEN:'',VERCEL_AUTOMATION_BYPASS_SECRET:'',BINGO_EVENING_ACCOUNTS:''}});
 assert.equal(child.status,1);assert.match(child.stderr,/AssertionError/);assert.match(child.stderr,/not-preview/);
 assert.doesNotMatch(child.stderr,/ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX|ERR_MODULE_NOT_FOUND|SyntaxError/);
});

const origin='https://preview.example.invalid',url=origin+'/route?_rsc=private-query';
function fixture(){
 let time=0;const evidence=new PreviewRendererCancellations(origin,()=>time);
 evidence.contextCreated('s',1,'frame');
 const send=(kind:string,id='request',extra:Record<string,unknown>={})=>evidence.binding('s',1,JSON.stringify({kind,id,...(kind==='start'?{url,documentURL:origin+'/page',method:'GET',keepalive:false}:{}),...extra}));
 const pause=(extra:{networkId?:string;frame?:string;url?:string;method?:string;type?:string;referrer?:string}={})=>{time=10;evidence.requestPaused('s','fetch',extra.networkId,extra.frame??'frame',extra.url??url,extra.method??'GET',extra.type??'XHR',extra.referrer??origin+'/page');time=20;evidence.failedContinuation('s','fetch');};
 return {evidence,send,pause,at:(value:number)=>{time=value;}};
}
test('missing network ID stays red unless one exact pending GET belonged to the disposed document',()=>{
 const f=fixture();f.send('start');f.pause();assert.deepEqual(f.evidence.proofs(),[]);
 f.at(25);f.evidence.contextDestroyed('s',1);assert.deepEqual(f.evidence.proofs(),[]);f.evidence.contextCreated('s',2,'frame');const proofs=f.evidence.proofs();assert.equal(proofs[0]?.kind,'DOCUMENT_REPLACED');
 assert.doesNotMatch(JSON.stringify(proofs),/private-query|https:/);
 const transport=new PreviewInterceptions();transport.failedContinuation('s',undefined,'Invalid InterceptionId.','fetch');
 assert.deepEqual(transport.result(),{confirmedCanceled:0,unexpected:['Invalid InterceptionId.']});
 assert.deepEqual(transport.result(proofs),{confirmedCanceled:1,unexpected:[]});
 transport.failedContinuation('other',undefined,'Invalid InterceptionId.','fetch');
 transport.failedContinuation('s','present-network','Invalid InterceptionId.','fetch');
 transport.failedContinuation('s',undefined,'Permission denied','fetch');
 assert.deepEqual(transport.result(proofs),{confirmedCanceled:1,unexpected:['Invalid InterceptionId.','Invalid InterceptionId.','Permission denied']});
});
test('wrong query/frame/session/method/type, ambiguous calls and stale disposal never explain expiry',()=>{
 for(const change of [{url:origin+'/route?_rsc=other'},{frame:'other'},{referrer:origin+'/other-page'},{method:'POST'},{type:'Document'},{networkId:'network'}]){
  const f=fixture();f.send('start');f.pause(change);f.at(25);f.evidence.contextDestroyed('s',1);f.evidence.contextCreated('s',2,'frame');assert.deepEqual(f.evidence.proofs(),[]);
 }
 const ambiguous=fixture();ambiguous.send('start');ambiguous.send('start','second');ambiguous.pause();ambiguous.at(25);ambiguous.evidence.contextDestroyed('s',1);ambiguous.evidence.contextCreated('s',2,'frame');assert.deepEqual(ambiguous.evidence.proofs(),[]);
 const stale=fixture();stale.send('start');stale.pause();stale.at(5000);stale.evidence.contextDestroyed('s',1);stale.evidence.contextCreated('s',2,'frame');assert.deepEqual(stale.evidence.proofs(),[]);
 const session=fixture();session.send('start');session.pause();session.evidence.contextDestroyed('other',1);assert.deepEqual(session.evidence.proofs(),[]);
 const keepalive=fixture();assert.equal(keepalive.send('start','keep',{keepalive:true}),false);keepalive.pause();keepalive.evidence.contextDestroyed('s',1);assert.deepEqual(keepalive.evidence.proofs(),[]);
});
test('observed abort and actual abort rejection confirm cancellation, but settled responses and real errors do not',()=>{
 const f=fixture();f.send('start');f.pause();f.at(25);f.send('aborted');assert.deepEqual(f.evidence.proofs(),[]);f.send('abort');assert.equal(f.evidence.proofs()[0]?.kind,'SIGNAL_ABORT');
 for(const outcome of ['response','error','abort']){const settled=fixture();settled.send('start');settled.pause();settled.send(outcome);settled.evidence.contextsCleared('s');settled.evidence.contextCreated('s',2,'frame');assert.deepEqual(settled.evidence.proofs(),[]);}
 const staleAbort=fixture();staleAbort.send('start');staleAbort.pause();staleAbort.at(3000);staleAbort.send('aborted');staleAbort.send('abort');assert.deepEqual(staleAbort.evidence.proofs(),[]);
 // Late settled evidence invalidates an earlier disposal explanation.
 const late=fixture();late.send('start');late.pause();late.evidence.contextsCleared('s');late.evidence.contextCreated('s',2,'frame');assert.equal(late.evidence.proofs().length,1);late.send('response');assert.deepEqual(late.evidence.proofs(),[]);
});
test('observer preserves GET arguments, response and rejection; does not instrument POST, keepalive or other origins',async()=>{
 const events:Record<string,unknown>[]=[],calls:unknown[][]=[];let implementation:(...args:unknown[])=>Promise<unknown>=async()=>({ok:true});
 const native=function(...args:unknown[]){calls.push(args);return implementation(...args);};
 const window:{fetch:typeof native;record:(payload:string)=>void}={fetch:native,record:payload=>events.push(JSON.parse(payload))};
 const context=vm.createContext({window,location:{origin,href:origin+'/'},URL,Request,crypto:webcrypto,Reflect});
 vm.runInContext(rendererFetchObserverScript(origin,'record'),context);
 const options={cache:'no-store'},response={ok:true};implementation=async()=>response;
 assert.equal(await window.fetch(url,options),response);assert.equal(calls[0][0],url);assert.equal(calls[0][1],options);assert.equal(events[0].kind,'start');assert.equal(events[1].kind,'response');
 events.length=0;await window.fetch(url,{method:'POST'});await window.fetch(url,{keepalive:true});await window.fetch('https://other.invalid/');assert.equal(events.length,0);
 const controller=new AbortController(),reason=new DOMException('Aborted','AbortError');
 implementation=()=>new Promise((_r,reject)=>controller.signal.addEventListener('abort',()=>reject(reason),{once:true}));
 const pending=window.fetch(url,{signal:controller.signal});controller.abort(reason);await assert.rejects(pending,error=>error===reason);
 assert.deepEqual(events.map(e=>e.kind),['start','aborted','abort']);
 events.length=0;const failure=new Error('real failure');implementation=async()=>{throw failure;};await assert.rejects(window.fetch(url),error=>error===failure);assert.deepEqual(events.map(e=>e.kind),['start','error']);
});
