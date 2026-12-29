import {cardBackHeading} from './bingoPrint';
import 'server-only';
import {randomBytes} from 'node:crypto';
import {PDFDocument,rgb,type PDFFont} from 'pdf-lib';
import {parsePrintSnapshot,type EmbeddedAsset,type PrintSnapshot} from './printSnapshot';
import {regularFace,glyphGeometry,type PrintMode} from './pdfSquare.server';
import {draw,logo} from './pdfDrawing.server';
import {drawPartnerBack} from './pdfPartner.server';
import {geometry,position,cardProfile} from './printFormats';
import {BingoPreparationError,decodeCard,MAX_EXPORT,type StoredCard} from './policy';
import {termFor,usesCardText} from './termSet';
import {fitTerm} from './pdfModern.server';
type Face=ReturnType<typeof regularFace>;
const ink=(hex:string)=>rgb(...[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255) as [number,number,number]);
/** Standard V4 cards preserve whole words and use up to three lines at 10 pt or larger. */
export function fitReferenceTerm(value:string,face:Face,width:number,height:number,extended=false,minimum=10){
 if(extended){
  const fit=fitTerm(value,face,width,height,14,minimum,true);
  const ascent=Math.max(0,...fit.lines.flatMap(l=>face.layout(l).glyphs.map(g=>g.bbox.maxY)))*fit.size/face.unitsPerEm;
  const descent=Math.min(0,...fit.lines.flatMap(l=>face.layout(l).glyphs.map(g=>g.bbox.minY)))*fit.size/face.unitsPerEm;
  return {...fit,ascent,descent};
 }
 if([...value].some(c=>!face.hasGlyphForCodePoint(c.codePointAt(0)!)))throw new BingoPreparationError(`Die Textschrift unterstützt nicht alle Zeichen in „${value}“.`);
 for(let size=11;size>=10;size-=.25){
  const lines:string[]=[];let line='';let fits=true;
  for(const paragraph of value.split('\n')){
   for(const word of paragraph.trim().split(/\s+/)){
    if(!word)continue;if(glyphGeometry(face,word,size).width>width){fits=false;break;}
    const next=line?`${line} ${word}`:word;
    if(glyphGeometry(face,next,size).width<=width)line=next;else{lines.push(line);line=word;}
   }
   if(line)lines.push(line);line='';if(!fits)break;
  }
  const ascent=Math.max(0,...lines.flatMap(l=>face.layout(l).glyphs.map(g=>g.bbox.maxY)))*size/face.unitsPerEm;
  const descent=Math.min(0,...lines.flatMap(l=>face.layout(l).glyphs.map(g=>g.bbox.minY)))*size/face.unitsPerEm;
  const lineHeight=size*1.12,inkHeight=ascent-descent;
  if(fits&&lines.length>0&&lines.length<=3&&inkHeight+(lines.length-1)*lineHeight<=height)return {lines,size,lineHeight,inkHeight,ascent,descent};
 }
 throw new BingoPreparationError(`„${value}“ passt bei mindestens 10 pt und höchstens drei Wortzeilen nicht in das gewählte Kartenformat. Bitte Begriff, Schrift oder Format ändern. Es wurde nichts gekürzt.`);
}
function referenceTermOptions(snapshot:Extract<PrintSnapshot,{version:4}>):[boolean, number]{
 const compact=snapshot.settings.layout?.compactTerms===true;
 return [compact||Boolean(snapshot.terms?.version===2&&snapshot.terms.special),compact?8.5:10];
}
function referenceGrid(width:number,height:number,compact:boolean){
 const margin=compact?10:14, gap=8, headerHeight=compact?26:34;
 return {margin,gap,headerHeight,w:(width-2*margin)/5,h:(height-2*margin-gap-headerHeight)/5};
}
export function validateReferenceTerms(input:PrintSnapshot){
 const snap=parsePrintSnapshot(input);if(snap.version!==4||!snap.terms)return;
 const g=geometry(snap.settings.layout!.format,snap.settings.layout!.cardProfile),face=regularFace(Buffer.from(snap.text.bytes,'base64'));
 const {w,h}=referenceGrid(g.side,g.side,!!snap.settings.layout?.compactTerms);
 for(const entry of snap.terms.entries.filter(e=>e.number<=75))try{if(usesCardText(snap.terms,entry.number))fitReferenceTerm(termFor(snap.terms,entry.number),face,w-4,h-4,...referenceTermOptions(snap));}catch(e){throw new BingoPreparationError(`Kugel ${entry.number}: ${e instanceof Error?e.message:'Begriff passt nicht.'}`);}
}
/** Separate versioned renderer. V1/V2/V3 exports never enter this implementation. */
export async function createReferenceCardsPdf(input:PrintSnapshot,cards:readonly StoredCard[],mode:PrintMode='front',singleCard=false,singleCardWidth?:number){
 const snap=parsePrintSnapshot(input);if(snap.version!==4||!snap.settings.layout)throw new BingoPreparationError('Ungültiger V4-Druckstand.');
 if(!cards.length||cards.length>MAX_EXPORT||new Set(cards.map(c=>c.id)).size!==cards.length)throw new BingoPreparationError('Ungültige Kartenmenge für den PDF-Export.');
 for(const card of cards){decodeCard(card.cells);if(!card.shortCode)throw new BingoPreparationError('Die dauerhafte Kartenkennung fehlt.');}
 const g=geometry(snap.settings.layout.format,snap.settings.layout.cardProfile),capacity=singleCard?1:g.capacity,pdf=await PDFDocument.create();
 pdf.setTitle('Bingo-Druckkarten');pdf.setSubject(`${snap.settings.layout.format} · V4 · tatsächliche Größe 100 % · Duplex an langer Kante`);
 async function font(asset:EmbeddedAsset):Promise<{face:Face;font:PDFFont}>{const bytes=Buffer.from(asset.bytes,'base64'),face=regularFace(bytes);pdf.registerFontkit({create:()=>face});return {face,font:await pdf.embedFont(bytes,{subset:true,customName:`${randomBytes(6).toString('hex')}Bingo`})};}
 const heading=await font(snap.display),numbers=await font(snap.body),words=await font(snap.text),code=await font(snap.codeFont),front=await pdf.embedPng(Buffer.from(snap.logo.bytes,'base64')),backs=await Promise.all(snap.backLogos.map(a=>pdf.embedPng(Buffer.from(a.bytes,'base64')))),c=snap.settings.colors;
 const fits=new Map<number,ReturnType<typeof fitReferenceTerm>>();
 const compact=!!snap.settings.layout.compactTerms;
 const faceWidth=singleCard&&mode==='front'?singleCardWidth??g.side:g.side;
 const {margin,gap,headerHeight,w,h}=referenceGrid(faceWidth,g.side,compact);
 // Validate every printed term once, including terms absent from the selected cards.
 if(snap.terms)for(const entry of snap.terms.entries.filter(e=>e.number<=75))if(usesCardText(snap.terms,entry.number)){
  try{fits.set(entry.number,fitReferenceTerm(termFor(snap.terms,entry.number),words.face,w-4,h-4,...referenceTermOptions(snap)));}
  catch(e){throw new BingoPreparationError(`Kugel ${entry.number}: ${e instanceof Error?e.message:'Begriff passt nicht.'}`);}
 }
 for(let offset=0;offset<cards.length;offset+=capacity)for(const back of mode==='duplex'?[false,true]:[mode==='back']){
  const page=pdf.addPage(singleCard?[faceWidth,g.side]:[g.width,g.height]);
  for(let slot=0;slot<capacity&&offset+slot<cards.length;slot++){
   const card=cards[offset+slot],{x,y,side}=singleCard?{x:0,y:0,side:g.side}:position(snap.settings.layout.format,slot,back,snap.settings.layout.cardProfile);
   page.drawRectangle({x,y,width:singleCard?faceWidth:side,height:side,color:ink(back?c.back:c.background)});
   if(back){
    drawPartnerBack(page,{x,y,side},backs,code,card.shortCode!,c.back,snap.settings.partnerBack===1);
   }else{
    const gx=x+margin,gy=y+margin,hy=gy+5*h+gap;
    page.drawRectangle({x:gx,y:hy,width:5*w,height:headerHeight,color:ink(c.header)});
    page.drawLine({start:{x:gx,y:hy-2},end:{x:gx+5*w,y:hy-2},thickness:1,color:ink('#F6C4DC')});
    for(let col=0;col<5;col++)draw(page,'BINGO'[col],heading,compact?21:26,gx+col*w+2,hy+(compact?6:8),w-4,ink(c.heading));
    for(let row=0;row<5;row++)for(let col=0;col<5;col++){
     const cx=gx+col*w,cy=gy+(4-row)*h,free=row===2&&col===2;
     page.drawRectangle({x:cx,y:cy,width:w,height:h,color:ink(free?c.header:c.background),borderColor:ink(c.grid),borderWidth:.4});
     if(free)logo(page,front,cx+w/2,cy+h/2,snap.settings.partnerBack?w*.64:w-5,snap.settings.partnerBack?h*.64:h-4);
     else if(snap.terms&&usesCardText(snap.terms,card.cells[row][col]!)){const fit=fits.get(card.cells[row][col]!)!,baseline=cy+(h+fit.inkHeight+(fit.lines.length-1)*fit.lineHeight)/2-fit.ascent;fit.lines.forEach((line,i)=>draw(page,line,words,fit.size,cx+2,baseline-i*fit.lineHeight,w-4,ink(c.numbers)));}
     else{let size=cardProfile(snap.settings.layout.format,snap.settings.layout.cardProfile)==='A4_SIX'?24:26;while(glyphGeometry(numbers.face,String(card.cells[row][col]),size).width>w-4&&size>10)size-=.25;const run=numbers.face.layout(String(card.cells[row][col])),ascent=Math.max(...run.glyphs.map(g=>g.bbox.maxY))*size/numbers.face.unitsPerEm,descent=Math.min(...run.glyphs.map(g=>g.bbox.minY))*size/numbers.face.unitsPerEm;draw(page,String(card.cells[row][col]),numbers,size,cx+2,cy+(h-ascent-descent)/2,w-4,ink(c.numbers));}
    }
   }
      if(back&&snap.roundNumber){const label=cardBackHeading(snap.roundNumber,card.shortCode!,snap.wildcardHeading);const labelFont=code;draw(page,label,labelFont,8,x+14,y+side-19,side-28,ink(snap.roundInk??'#FFFFFF'));}
   if(!singleCard)for(const dx of [0,side])for(const dy of [0,side]){const sx=dx?1:-1,sy=dy?1:-1;page.drawLine({start:{x:x+dx+sx*2,y:y+dy},end:{x:x+dx+sx*5,y:y+dy},thickness:.3,color:rgb(.5,.5,.5)});page.drawLine({start:{x:x+dx,y:y+dy+sy*2},end:{x:x+dx,y:y+dy+sy*5},thickness:.3,color:rgb(.5,.5,.5)});}
  }
 }
 const bytes=await pdf.save();if(bytes.length>20*1024*1024)throw new BingoPreparationError('Das PDF überschreitet 20 MB. Bitte einen kleineren Bereich wählen.');return bytes;
}
