import https from 'node:https';
import type {RequestOptions} from 'node:https';
import type {ClientRequest,IncomingMessage,ServerResponse} from 'node:http';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import path from 'node:path';
import {createHash,X509Certificate} from 'node:crypto';

type Sender=(url:URL,options:RequestOptions,listener:(response:IncomingMessage)=>void)=>ClientRequest;
const hop=new Set(['connection','keep-alive','proxy-authenticate','proxy-authorization','te','trailer','transfer-encoding','upgrade','alt-svc']);
function previewURL(origin:string){
 if(!/^https:\/\/pubquiz-[a-z0-9]+-just-phil-gud\.vercel\.app$/.test(origin))throw Error('PREVIEW_ORIGIN_REQUIRED');
 return new URL(origin);
}
/** Fixed-origin forwarder. The injectable sender is for local transport tests only. */
export function createPreviewForwarder(origin:string,bypass:string,send:Sender=https.request){
 const target=previewURL(origin);
 if(!bypass||/[\r\n]/.test(bypass))throw Error('PREVIEW_BYPASS_REQUIRED');
 const state={requests:0,clientCanceled:0,denied:0,errors:[] as string[]};
 const handler=(req:IncomingMessage,res:ServerResponse)=>{
  if(![target.host,target.host+':443'].includes(req.headers.host??'')||!req.url?.startsWith('/')||req.url.startsWith('//')||req.method==='CONNECT'||req.method==='TRACE'){
   state.denied++;res.writeHead(403);res.end('Preview origin required');return;
  }
  const url=new URL(req.url,origin);
  if(url.origin!==origin){state.denied++;res.writeHead(403);res.end();return;}
  const headers={...req.headers};for(const name of Object.keys(headers))if(hop.has(name)||name==='x-vercel-protection-bypass')delete headers[name];
  headers.host=target.host;headers['x-vercel-protection-bypass']=bypass;
  state.requests++;let canceled=false,upstream:ClientRequest;
  const fail=(code:string)=>{if(canceled)return;state.errors.push(code);if(!res.headersSent)res.writeHead(502);res.end('Preview transport failed');};
  try{
   upstream=send(url,{method:req.method,headers,rejectUnauthorized:true,servername:target.hostname},response=>{
    if((response.statusCode??502)>=500)state.errors.push('UPSTREAM_HTTP_5XX');
    const output={...response.headers};for(const name of Object.keys(output))if(hop.has(name))delete output[name];
    res.writeHead(response.statusCode??502,output);
    response.on('error',()=>fail('UPSTREAM_RESPONSE_ERROR'));
    response.on('aborted',()=>fail('UPSTREAM_RESPONSE_ABORTED'));
    response.pipe(res);
   });
   upstream.on('error',()=>fail('UPSTREAM_REQUEST_ERROR'));
   upstream.setTimeout(150000,()=>{fail('UPSTREAM_TIMEOUT');upstream.destroy();});
   const cancel=()=>{if(!canceled&&!res.writableFinished){canceled=true;state.clientCanceled++;upstream.destroy();}};
   req.on('aborted',cancel);res.on('close',cancel);req.on('error',()=>{if(!canceled)fail('BROWSER_REQUEST_ERROR');});
   req.pipe(upstream);
  }catch{fail('UPSTREAM_SETUP_ERROR');}
 };
 return {handler,state};
}

/** Header-only bypass for one approved Preview; never changes provider TLS or global browser trust. */
export async function startPreviewHeaderProxy(origin:string,bypass:string,profile:string){
 const target=previewURL(origin),openssl=['C:/Program Files/Git/mingw64/bin/openssl.exe','C:/Program Files/Git/usr/bin/openssl.exe'].find(existsSync)??'openssl';
 const keyFile=path.join(profile,'preview-key.pem'),certFile=path.join(profile,'preview-cert.pem');
 execFileSync(openssl,['req','-x509','-newkey','rsa:2048','-sha256','-nodes','-days','1','-subj','/CN='+target.hostname,'-addext','subjectAltName=DNS:'+target.hostname,'-keyout',keyFile,'-out',certFile],{stdio:'ignore',windowsHide:true,timeout:15000});
 const cert=readFileSync(certFile),key=readFileSync(keyFile),spki=createHash('sha256').update(new X509Certificate(cert).publicKey.export({type:'spki',format:'der'})).digest('base64');
 const forward=createPreviewForwarder(origin,bypass);
 const server=https.createServer({key,cert},(req,res)=>{
  if((req.socket as import('node:tls').TLSSocket).servername!==target.hostname){forward.state.denied++;res.writeHead(403);res.end();return;}
  forward.handler(req,res);
 });
 server.on('upgrade',(_req,socket)=>{forward.state.errors.push('UNSUPPORTED_UPGRADE');socket.destroy();});
 await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',()=>{server.off('error',reject);resolve();});});
 const address=server.address();if(!address||typeof address==='string')throw Error('PREVIEW_PROXY_BIND_FAILED');
 return {state:forward.state,browserArgs:[`--host-resolver-rules=MAP ${target.hostname} 127.0.0.1:${address.port}`,`--ignore-certificate-errors-spki-list=${spki}`],
  close:async()=>{server.closeAllConnections();await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}};
}
