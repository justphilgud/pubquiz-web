import assert from 'node:assert/strict';
import test from 'node:test';
import http from 'node:http';
import {gzipSync} from 'node:zlib';
import {spawnSync} from 'node:child_process';
import {createPreviewForwarder} from './preview-header-proxy';
const origin='https://pubquiz-synthetic-just-phil-gud.vercel.app',host=new URL(origin).host;
async function listen(server:http.Server){await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address();assert.ok(address&&typeof address!=='string');return 'http://127.0.0.1:'+address.port;}
async function close(server:http.Server){server.closeAllConnections();await new Promise<void>(r=>server.close(()=>r()));}
async function request(base:string,options:http.RequestOptions={},body=''){
 return new Promise<{status:number;headers:http.IncomingHttpHeaders;body:Buffer}>((resolve,reject)=>{
  const req=http.request(base,{...options,headers:{host,...options.headers}},res=>{const chunks:Buffer[]=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode!,headers:res.headers,body:Buffer.concat(chunks)}));});req.on('error',reject);req.on('connect',(_res,socket)=>{socket.destroy();reject(Error('CONNECT_REFUSED'));});req.setTimeout(3000,()=>req.destroy(Error('TEST_REQUEST_TIMEOUT')));req.end(body);
 });
}
test('native Node loads the exact hosted entry and rejects the wrong environment before browser/network access',()=>{
 const child=spawnSync(process.execPath,['scripts/testing/bingo-central.http.browser.mjs'],{encoding:'utf8',env:{...process.env,DEPLOYMENT_ENV:'not-preview',DATABASE_URL:'',VERCEL_TOKEN:'',VERCEL_AUTOMATION_BYPASS_SECRET:'',BINGO_EVENING_ACCOUNTS:''}});
 assert.equal(child.status,1);assert.match(child.stderr,/AssertionError/);assert.match(child.stderr,/not-preview/);assert.doesNotMatch(child.stderr,/ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX|ERR_MODULE_NOT_FOUND|SyntaxError/);
});
test('fixed-origin proxy preserves action bodies, cookies, redirect and compressed response bytes; never weakens upstream TLS',async()=>{
 const payload=gzipSync('streamed response '.repeat(100));let received='',forwarded:http.IncomingHttpHeaders={};
 const upstream=http.createServer((req,res)=>{forwarded=req.headers;req.on('data',c=>received+=c);req.on('end',()=>{res.writeHead(303,{'content-encoding':'gzip','set-cookie':['one=1; Secure','two=2; Secure'],location:origin+'/next','alt-svc':'h3=":443"'});res.write(payload.subarray(0,8));setTimeout(()=>res.end(payload.subarray(8)),20);});});
 const upstreamURL=await listen(upstream);
 const forward=createPreviewForwarder(origin,'test-only-bypass',(url,options,callback)=>{assert.equal(url.origin,origin);assert.equal(options.rejectUnauthorized,true);assert.equal(options.servername,host);return http.request(upstreamURL+url.pathname+url.search,options,callback);});
 const server=http.createServer(forward.handler),base=await listen(server);
 try{
  const response=await request(base+'/action?value=1',{method:'POST',headers:{cookie:'session=preserved',authorization:'existing-session','x-vercel-protection-bypass':'caller-value','next-action':'same-action','content-type':'text/plain'}},'unchanged action body');
  assert.equal(received,'unchanged action body');assert.equal(forwarded.cookie,'session=preserved');assert.equal(forwarded.authorization,'existing-session');assert.equal(forwarded['next-action'],'same-action');assert.equal(forwarded['x-vercel-protection-bypass'],'test-only-bypass');assert.equal(forwarded.host,host);
  assert.equal(response.status,303);assert.equal(response.headers.location,origin+'/next');assert.deepEqual(response.headers['set-cookie'],['one=1; Secure','two=2; Secure']);assert.equal(response.headers['content-encoding'],'gzip');assert.equal(response.headers['alt-svc'],undefined);assert.deepEqual(response.body,payload);assert.deepEqual(forward.state.errors,[]);
 }finally{await close(server);await close(upstream);}
});
test('foreign host, protocol-relative URL, CONNECT and Production origin never receive the bypass',async()=>{
 for(const candidate of ['https://quiz.philgud.events',origin+'/',origin+':443','http://'+host])assert.throws(()=>createPreviewForwarder(candidate,'test-only'),/PREVIEW_ORIGIN_REQUIRED/);
 let sent=0;const forward=createPreviewForwarder(origin,'test-only',()=>{sent++;throw Error('must not forward');});
 const server=http.createServer(forward.handler),base=await listen(server);
 try{for(const options of [{headers:{host:'foreign.invalid'}},{path:'//foreign.invalid/secret'},{path:'https://foreign.invalid/secret'},{method:'TRACE'}])assert.equal((await request(base,options)).status,403);await assert.rejects(request(base,{method:'CONNECT',path:host+':443'}));assert.equal(sent,0);assert.equal(forward.state.denied,4);assert.deepEqual(forward.state.errors,[]);}finally{await close(server);}
});
test('real upstream failure stays red, while independently observed browser disconnect cancels only that request',async()=>{
 const upstream=http.createServer((req,res)=>{if(req.url==='/fail')req.socket.destroy();else if(req.url==='/server-failure'){res.writeHead(503);res.end('unavailable');}else {res.writeHead(200);res.write('pending');}}),upstreamURL=await listen(upstream);
 const forward=createPreviewForwarder(origin,'test-only',(url,options,callback)=>http.request(upstreamURL+url.pathname,options,callback));
 const server=http.createServer(forward.handler),base=await listen(server);
 try{
  assert.equal((await request(base+'/server-failure')).status,503);assert.ok(forward.state.errors.includes('UPSTREAM_HTTP_5XX'));
  assert.equal((await request(base+'/fail')).status,502);assert.ok(forward.state.errors.includes('UPSTREAM_REQUEST_ERROR'));const before=forward.state.errors.length;
  await new Promise<void>((resolve,reject)=>{const req=http.get(base+'/pending',{headers:{host}},res=>res.once('data',()=>{res.destroy();resolve();}));req.on('error',reject);});
  const end=Date.now()+1000;while(!forward.state.clientCanceled&&Date.now()<end)await new Promise(r=>setTimeout(r,10));
  assert.equal(forward.state.clientCanceled,1);assert.equal(forward.state.errors.length,before);
 }finally{await close(server);await close(upstream);}
});
