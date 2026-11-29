import {termFor,type TermSet} from '../preparation/termSet';

/** Ordinary term Bingo retains its hints; special puzzles never expose card answers here. */
export default function ModerationTermHints({terms,special,number,last,revealed,disabled,onReveal}:{terms?:TermSet|null;special:boolean;number:number|null;last?:{id:string;number:number};revealed:boolean;disabled:boolean;onReveal:(id:string)=>void}){
 if(!terms||special)return null;
 return <>
  {number!==null&&<p>Zuordnung: <strong>{termFor(terms,number)}</strong>{terms.publication==='HIDDEN'?' · bis zur Auflösung verborgen':''}</p>}
  {last&&<p>Aktueller Begriff: <strong>{termFor(terms,last.number)}</strong>{terms.publication==='HIDDEN'&&!revealed&&<button disabled={disabled} onClick={()=>onReveal(last.id)}>Begriff auflösen</button>}</p>}
 </>;
}
