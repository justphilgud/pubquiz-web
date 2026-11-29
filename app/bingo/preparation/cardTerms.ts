import {parseTermSet,termFor} from './termSet';

/** Printed identity is the numeric card plus these 75 labels, never a media revision. */
export function printedCardTerms(value:unknown):string[]|null {
 if(value===null||value===undefined)return null;
 const set=parseTermSet(value);
 return Array.from({length:75},(_,index)=>termFor(set,index+1));
}
export function samePrintedCardTerms(left:unknown,right:unknown):boolean {
 return JSON.stringify(printedCardTerms(left))===JSON.stringify(printedCardTerms(right));
}
