export function bingoRouteId(value:string):number|null {
 if(!/^[1-9]\d{0,9}$/.test(value))return null;
 const id=Number(value);return Number.isSafeInteger(id)&&id<=2147483647?id:null;
}
/** Only this evening's prefix is replaced; external URLs and other games stay intact. */
export function shortBingoHref(href:string,gameId:string,publicId:number):string {
 const prefix=`/bingo/${gameId}`;
 return href===prefix||href.startsWith(prefix+'/')||href.startsWith(prefix+'?')||href.startsWith(prefix+'#')?`/bingo/${publicId}${href.slice(prefix.length)}`:href;
}
