/** Only an independently observed cancellation explains an expired Fetch request. */
export class PreviewInterceptions {
 private canceled=new Set<string>();
 private failures:{session:string;networkId?:string;message:string}[]=[];
 canceledRequest(session:string,networkId:string,canceled:boolean){if(canceled)this.canceled.add(JSON.stringify([session,networkId]));}
 failedContinuation(session:string,networkId:string|undefined,message:string){this.failures.push({session,networkId,message});}
 result(){
  let confirmedCanceled=0;const unexpected:string[]=[];
  for(const failure of this.failures){
   if(failure.message==='Invalid InterceptionId.'&&failure.networkId&&this.canceled.has(JSON.stringify([failure.session,failure.networkId])))confirmedCanceled++;
   else unexpected.push(failure.message);
  }
  return {confirmedCanceled,unexpected};
 }
}
