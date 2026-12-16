export type CardCodeParts={year:string;month:string;evening:string;round:string;number:string};
export function parseNumericCardCode(code:string):CardCodeParts|null{
 const m=/^(\d{2})-(0[1-9]|1[0-2])-([1-9])-(\d{2})-(00[1-9]|0[1-9]\d|[1-9]\d{2})$/.exec(code);
 return m?{year:m[1],month:m[2],evening:m[3],round:m[4],number:m[5]}:null;
}
export function numericCardCode(year:number,month:number,evening:number,round:number,number:number){
 if(!Number.isInteger(year)||year<2000||year>2099||![month,evening,round,number].every(Number.isInteger)||round<0||round>99)throw Error('INVALID_CARD_CODE');
 const code=[String(year-2000).padStart(2,'0'),String(month).padStart(2,'0'),evening,String(round).padStart(2,'0'),String(number).padStart(3,'0')].join('-');
 if(!parseNumericCardCode(code))throw Error('INVALID_CARD_CODE');return code;
}
export const displayCardCode=(publicCode:string|null|undefined,legacy:string)=>publicCode??legacy;

/** Infer only an unambiguous prefix from the active frozen deck. */
export function frozenCodeContext(round_id:string,cards:readonly {shortCode?:string|null}[]){
 let prefix:string|undefined;
 for(const card of cards){
  const code=card.shortCode??'';
  const parsed=parseNumericCardCode(code);
  if(!parsed)return null;
  if(parsed.round==='00')continue;
  if(prefix && prefix!==code.slice(0,-3))return null;
  prefix=code.slice(0,-3);
 }
 if(!prefix)return null;
 const [year,month,evening,round_number]=prefix.split('-').map(Number);
 return {year:2000+year,month,evening,round_id,round_number};
}
