export type Membership = {id:string;revision:number;roundId:string|null};
export function membershipRevision(links:readonly Membership[]) {
  return links.map(l=>`${l.id}:${l.revision}:${l.roundId??''}`).sort().join('|');
}
