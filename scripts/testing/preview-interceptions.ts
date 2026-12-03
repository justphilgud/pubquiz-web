/** Only an independently observed cancellation explains an expired Fetch request. */
export class PreviewInterceptions {
 private canceled=new Set<string>();
 private failures:{session:string;networkId?:string;fetchId?:string;message:string}[]=[];
 canceledRequest(session:string,networkId:string,canceled:boolean){if(canceled)this.canceled.add(JSON.stringify([session,networkId]));}
 failedContinuation(session:string,networkId:string|undefined,message:string,fetchId?:string){this.failures.push({session,networkId,message,fetchId});}
 result(rendererProofs:ReturnType<PreviewRendererCancellations['proofs']>=[]){
  let confirmedCanceled=0;const unexpected:string[]=[];
  for(const failure of this.failures){
   const networkCanceled=failure.networkId&&this.canceled.has(JSON.stringify([failure.session,failure.networkId]));
   const rendererCanceled=!failure.networkId&&failure.fetchId&&rendererProofs.some(p=>p.session===failure.session&&p.fetchId===failure.fetchId);
   if(failure.message==='Invalid InterceptionId.'&&(networkCanceled||rendererCanceled))confirmedCanceled++;
   else unexpected.push(failure.message);
  }
  return {confirmedCanceled,unexpected};
 }
}
import type {PreviewRendererCancellations} from './preview-renderer-cancellations';
