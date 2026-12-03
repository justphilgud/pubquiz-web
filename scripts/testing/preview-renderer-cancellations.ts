import {createHash} from 'node:crypto';

type Context={session:string;id:number;frame:string;generation:number;disposedAt?:number;replacedAt?:number};
type RequestRecord={session:string;id:string;context:Context;key:string;documentKey:string;at:number;aborted?:boolean;outcome?:'response'|'error'|'abort';settledAt?:number};
type Paused={session:string;fetchId:string;frame:string;key:string;referrerKey?:string;at:number;failedAt?:number};

/** Evidence only. Never changes, retries, fulfills or cancels an application request. */
export class PreviewRendererCancellations {
 private contexts=new Map<string,Context>();
 private records=new Map<string,RequestRecord>();
 private paused=new Map<string,Paused>();
 private generation=0;
 private origin:string;
 private now:()=>number;
 constructor(origin:string,now:()=>number=Date.now){this.origin=origin;this.now=now;}
 private id(session:string,id:string|number){return JSON.stringify([session,id]);}
 private requestKey(url:string,method:string){
  const parsed=new URL(url,this.origin);
  if(parsed.origin!==this.origin||parsed.username||parsed.password||method!=='GET')return null;
  parsed.hash='';
  return createHash('sha256').update(method+'\0'+parsed.href).digest('hex');
 }
 contextCreated(session:string,id:number,frame:string){
  for(const record of this.records.values())if(record.session===session&&record.context.frame===frame&&record.context.disposedAt!==undefined&&record.context.replacedAt===undefined)record.context.replacedAt=this.now();
  this.contexts.set(this.id(session,id),{session,id,frame,generation:++this.generation});
 }
 contextDestroyed(session:string,id:number){const context=this.contexts.get(this.id(session,id));if(context&&context.disposedAt===undefined)context.disposedAt=this.now();}
 contextsCleared(session:string){for(const context of this.contexts.values())if(context.session===session&&context.disposedAt===undefined)context.disposedAt=this.now();}
 binding(session:string,executionId:number,payload:string){
  let event:Record<string,unknown>;
  try{if(payload.length>16384)return false;event=JSON.parse(payload);}catch{return false;}
  if(!event||typeof event.id!=='string'||!/^[a-zA-Z0-9:-]{1,100}$/.test(event.id))return false;
  const id=this.id(session,event.id);
  if(event.kind==='start'){
   const context=this.contexts.get(this.id(session,executionId));
   if(!context||context.disposedAt!==undefined||this.records.has(id)||typeof event.url!=='string'||typeof event.documentURL!=='string'||event.method!=='GET'||event.keepalive!==false)return false;
   let key,documentKey;try{key=this.requestKey(event.url,event.method);documentKey=this.requestKey(event.documentURL,'GET');}catch{return false;}if(!key||!documentKey)return false;
   this.records.set(id,{session,id:event.id,context,key,documentKey,at:this.now()});return true;
  }
  const record=this.records.get(id);
  if(!record||record.context.id!==executionId)return false;
  if(event.kind==='aborted'){record.aborted=true;return true;}
  if(record.outcome!==undefined)return false;
  if(event.kind==='response'||event.kind==='error'||event.kind==='abort'){
   record.outcome=event.kind;record.settledAt=this.now();return true;
  }
  return false;
 }
 requestPaused(session:string,fetchId:string,networkId:string|undefined,frame:string,url:string,method:string,type:string,referrer?:string){
  if(networkId||type!=='XHR'||!frame)return;
  let key;try{key=this.requestKey(url,method);}catch{return;}if(!key)return;
  let referrerKey;try{referrerKey=referrer?this.requestKey(referrer,'GET')??undefined:undefined;}catch{return;}
  this.paused.set(this.id(session,fetchId),{session,fetchId,frame,key,referrerKey,at:this.now()});
 }
 failedContinuation(session:string,fetchId:string){const request=this.paused.get(this.id(session,fetchId));if(request)request.failedAt=this.now();}
 proofs(){
  const proofs:{session:string;fetchId:string;frame:string;requestHash:string;kind:'SIGNAL_ABORT'|'DOCUMENT_REPLACED';contextGeneration:number}[]=[];
  for(const paused of this.paused.values()){
   if(paused.failedAt===undefined)continue;
   const candidates=[...this.records.values()].filter(r=>r.session===paused.session&&r.context.frame===paused.frame&&r.key===paused.key&&(!paused.referrerKey||r.documentKey===paused.referrerKey)&&r.at<=paused.at+250&&paused.at-r.at<=30000&&(r.context.disposedAt===undefined||r.context.disposedAt>=paused.at-2000));
   // Exact URL (including query), method and frame must identify one renderer call.
   if(candidates.length!==1)continue;
   const record=candidates[0];let kind:'SIGNAL_ABORT'|'DOCUMENT_REPLACED'|null=null;
   if(record.aborted&&record.outcome==='abort'&&Math.abs(record.settledAt!-paused.failedAt)<=2000)kind='SIGNAL_ABORT';
   if(record.outcome===undefined&&record.context.disposedAt!==undefined&&record.context.replacedAt!==undefined&&Math.abs(record.context.disposedAt-paused.failedAt)<=2000&&Math.abs(record.context.replacedAt-paused.failedAt)<=2000)kind='DOCUMENT_REPLACED';
   if(kind)proofs.push({session:paused.session,fetchId:paused.fetchId,frame:paused.frame,requestHash:paused.key,kind,contextGeneration:record.context.generation});
  }
  return proofs;
 }
 diagnostics(){
  return {observedFetches:this.records.size,proofs:this.proofs(),unidentifiedRequests:[...this.paused.values()].filter(p=>p.failedAt!==undefined).map(p=>({session:p.session,fetchId:p.fetchId,frame:p.frame,requestHash:p.key,referrerHash:p.referrerKey,pausedAt:p.at,failedAt:p.failedAt,candidates:[...this.records.values()].filter(r=>r.session===p.session&&r.context.frame===p.frame&&r.key===p.key).map(r=>({contextGeneration:r.context.generation,startedAt:r.at,disposedAt:r.context.disposedAt,replacedAt:r.context.replacedAt,outcome:r.outcome,aborted:r.aborted,matchesReferrer:!p.referrerKey||r.documentKey===p.referrerKey}))}))};
 }
}

/** Main-world instrumentation, installed only in the isolated acceptance browser. */
export function rendererFetchObserverScript(origin:string,binding:string){
 return `(()=>{
  if(location.origin!==${JSON.stringify(origin)})return;
  const original=window.fetch,send=value=>{try{window[${JSON.stringify(binding)}](JSON.stringify(value))}catch{}};
  window.fetch=function(...args){
   let url,method,signal,keepalive;
   try{const input=args[0],init=args[1];url=new URL(input instanceof Request?input.url:String(input),location.href);method=String(init?.method??(input instanceof Request?input.method:'GET')).toUpperCase();signal=init?.signal??(input instanceof Request?input.signal:undefined);keepalive=init?.keepalive??(input instanceof Request?input.keepalive:false)}catch{return Reflect.apply(original,this,args)}
   if(url.origin!==location.origin||method!=='GET'||keepalive)return Reflect.apply(original,this,args);
   const id=crypto.randomUUID();send({kind:'start',id,url:url.href,documentURL:location.href,method,keepalive:false});
   const aborted=()=>send({kind:'aborted',id});
   if(signal?.aborted)aborted();else signal?.addEventListener('abort',aborted,{once:true});
   const finish=kind=>{signal?.removeEventListener('abort',aborted);send({kind,id})};
   let promise;try{promise=Reflect.apply(original,this,args)}catch(error){finish('error');throw error}
   return promise.then(response=>{finish('response');return response},error=>{finish(signal?.aborted&&(error?.name==='AbortError'||error===signal.reason)?'abort':'error');throw error});
  };
 })()`;
}
