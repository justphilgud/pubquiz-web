import {initialMatchingEntries,type MatchingEntry,MatchingError} from '../preparation/matching';
import {canonical} from '../preparation/canonical';

export function matchingEntryEmpty(entry:MatchingEntry){return canonical(entry)===canonical(initialMatchingEntries(null)[entry.number-1]);}

/** Fixed number positions; every content field travels together, including inactive alternatives. */
export function moveMatchingEntry(entries:readonly MatchingEntry[],from:number,to:number){
 if(!Number.isInteger(from)||!Number.isInteger(to)||from<1||from>75||to<1||to>75)throw new MatchingError('Bitte eine Zielzahl von 001 bis 075 wählen.');
 const result=structuredClone(entries) as MatchingEntry[];
 if(result.length!==90||new Set(result.map(e=>e.number)).size!==90)throw new MatchingError('Die Tabelle ist unvollständig. Bitte neu laden.');
 const a=result.findIndex(e=>e.number===from),b=result.findIndex(e=>e.number===to);
 if(a<0||b<0)throw new MatchingError('Kugelnummer fehlt.');
 if(from===to)return {entries:result,effect:'unchanged' as const};
 const targetEmpty=matchingEntryEmpty(result[b]);
 const source=result[a],target=result[b];
 result[b]={...source,number:to};
 result[a]=targetEmpty?initialMatchingEntries(null)[from-1]:{...target,number:from};
 return {entries:result.sort((x,y)=>x.number-y.number),effect:targetEmpty?'move' as const:'swap' as const};
}
