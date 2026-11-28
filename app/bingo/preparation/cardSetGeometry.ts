/** New collective print only. Existing saved layouts retain their own geometry. */
export const CARD_SET_SHEET={width:320,height:450,side:92.5,bleed:3,gap:0,markInset:1,markLength:4,columns:3,rows:4} as const;
export const CARD_SET_FORMATS={SRA3:{label:'SRA3 · 320 × 450 mm · 12 Karten',width:320,height:450,columns:3,rows:4},A4:{label:'DIN A4 · 210 × 297 mm · 4 Karten',width:210,height:297,columns:2,rows:2}} as const;
export type CardSetFormat=keyof typeof CARD_SET_FORMATS;
export const sheetGeometry=(format:CardSetFormat='SRA3')=>({...CARD_SET_SHEET,...CARD_SET_FORMATS[format]});
export const sheetCapacity=(format:CardSetFormat)=>CARD_SET_FORMATS[format].columns*CARD_SET_FORMATS[format].rows;
export const mmToPt=(mm:number)=>mm*72/25.4;
export function cardSetSlot(slot:number,back=false,format:CardSetFormat='SRA3'){
 const g=sheetGeometry(format);
 if(!Number.isInteger(slot)||slot<0||slot>=g.columns*g.rows)throw Error('INVALID_CARD_SET_SLOT');
 const col=back?g.columns-1-slot%g.columns:slot%g.columns,row=Math.floor(slot/g.columns);
 const x=(g.width-(g.columns*g.side+(g.columns-1)*g.gap))/2+col*(g.side+g.gap);
 const y=(g.height-(g.rows*g.side+(g.rows-1)*g.gap))/2+(g.rows-1-row)*(g.side+g.gap);
 // Shared inner cuts have no separate bleed strip. Only the outer block edges extend by 3 mm.
 const left=col===0?g.bleed:0,right=col===g.columns-1?g.bleed:0,bottom=row===g.rows-1?g.bleed:0,top=row===0?g.bleed:0;
 return {trim:[x,y,g.side,g.side] as const,bleed:[x-left,y-bottom,g.side+left+right,g.side+bottom+top] as const};
}
/** Guillotine alignment marks: perpendicular to the paper edges, never inside a card's bleed. */
export function cardSetCutMarks(format:CardSetFormat='SRA3'){
 const g=sheetGeometry(format),xs=new Set<number>(),ys=new Set<number>();
 for(let i=0;i<g.columns*g.rows;i++){const {trim:[x,y,w,h]}=cardSetSlot(i,false,format);xs.add(x);xs.add(x+w);ys.add(y);ys.add(y+h);}
 return [
  ...[...xs].sort((a,b)=>a-b).flatMap(x=>[
   {start:[x,g.markInset],end:[x,g.markInset+g.markLength]},
   {start:[x,g.height-g.markInset-g.markLength],end:[x,g.height-g.markInset]},
  ]),
  ...[...ys].sort((a,b)=>a-b).flatMap(y=>[
   {start:[g.markInset,y],end:[g.markInset+g.markLength,y]},
   {start:[g.width-g.markInset-g.markLength,y],end:[g.width-g.markInset,y]},
  ]),
 ] as {start:[number,number];end:[number,number]}[];
}
