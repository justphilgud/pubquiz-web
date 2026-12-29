import 'server-only';
import {PDFDocument,rgb} from 'pdf-lib';
import {prisma} from '@/app/lib/prisma';
import {preparationContext} from './access.server';
import {parseManifest,type CardSetManifest} from './cardSetManifest';
import {storedCard} from './readExport.server';
import {shortCardCode} from './bingoPrint';
import {BingoPreparationError,denied,type StoredCard} from './policy';
import {assertUuid} from '../live/live';
import {createModernCardsPdf} from './pdfModern.server';
import {createReferenceCardsPdf} from './pdfReference.server';
import {sheetGeometry,sheetCapacity,type CardSetFormat,cardSetSlot,cardSetCutMarks,mmToPt as pt} from './cardSetGeometry';
import {canonical} from './printSnapshot';
import {roundTheme} from '../roundColors';
import {imposeThemedNumericDuplex} from './cardSetDuplex.server';
import {cardSetFilename} from './cardSetPresentation';

const ink=(color:string)=>rgb(...[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255) as [number,number,number]);
export type CardSetPrintSection={section:CardSetManifest['sections'][number];cards:StoredCard[]};
/** One frozen read transaction. It cannot create cards, update plans or fetch mutable source assets. */
export async function readCardSetPrint(userId:number,gameId:string,setId:string){
 assertUuid(setId);
 return prisma.$transaction(async tx=>{
  await tx.$executeRaw`SET TRANSACTION READ ONLY`;
  await preparationContext(tx,userId,gameId);
  const saved=await tx.bingo_evening_card_sets.findFirst({where:{id:setId,game_id:gameId}});if(!saved)throw denied();
  const manifest=parseManifest(saved.manifest),sections:CardSetPrintSection[]=[];
  for(const section of manifest.sections){
   // Print assets already come from the one frozen manifest. Never repeat the full
   // multi-megabyte series snapshot for every one of the 720 card rows.
   const rows=await tx.bingo_cards.findMany({where:{id:{in:section.cardIds},series:{game_id:gameId}},include:{series:{select:{short_label:true,wildcard:true}}}});
   if(rows.length!==section.cardIds.length)throw new BingoPreparationError('Gespeicherter Kartensatz ist unvollständig.');
   const byId=new Map(rows.map(c=>[c.id,c]));
   const cards=section.cardIds.map(id=>{const c=byId.get(id)!;if(!c.series.short_label||Boolean(c.series.wildcard)!==section.wildcard||section.wildcard&&(c.series.wildcard?.round_id!==section.roundId||c.series.wildcard.scope!==(manifest.version===3?'NUMERIC':'FINAL')))throw denied();return {...storedCard(c),shortCode:shortCardCode(c.series.short_label.prefix,c.ordinal,section.wildcard,c.public_code)};});
   sections.push({section,cards});
  }
  return {manifest,sections};
 },{isolationLevel:'RepeatableRead'});
}
/** Shared inner cuts; outer block bleed is supplied by the full-sheet background. */
export async function imposeCardSet(sections:CardSetPrintSection[],title:string,format:CardSetFormat='SRA3'){
 const g=sheetGeometry(format),capacity=sheetCapacity(format);
 const out=await PDFDocument.create();out.setTitle(`${title} · Abendkartensatz`);
 out.setSubject(`${format} ${g.width} x ${g.height} mm; Endformat 92,5 mm; gemeinsame Innenkanten; Aussenanschnitt 3 mm; 100 %; Duplex lange Kante`);
 const geometry={unit:'mm',sheet:[g.width,g.height],trim:[g.side,g.side],bleed:g.bleed,bleedScope:'outer-block-only',sharedInnerCuts:true,gap:g.gap,duplex:'long-edge',front:Array.from({length:capacity},(_,i)=>cardSetSlot(i,false,format)),back:Array.from({length:capacity},(_,i)=>cardSetSlot(i,true,format)),cutMarks:cardSetCutMarks(format)};
 await out.attach(Buffer.from(canonical(geometry)), 'ausschiessung.json',{mimeType:'application/json',description:'Endformat und Anschnitt jeder Karte; alle Seitenboxen beziehen sich auf den ganzen Bogen.'});
 for(const {section,cards} of sections){
  const snap=section.snapshot;if(snap.version!==3&&snap.version!==4)throw denied();
  // 192 is a multiple of 12 and stays within the established renderer limit of 200.
  for(let offset=0;offset<cards.length;offset+=192){
   const batch=cards.slice(offset,offset+192);
   const bytes=await (snap.version===4?createReferenceCardsPdf:createModernCardsPdf)(snap,batch,'duplex',true);
   const source=await PDFDocument.load(bytes),embedded=await out.embedPages(source.getPages());
   for(let start=0;start<batch.length;start+=capacity)for(const back of [false,true]){
    const page=out.addPage([pt(g.width),pt(g.height)]);
    const background=back?snap.settings.colors.back:snap.settings.colors.background;
    page.drawRectangle({x:0,y:0,width:pt(g.width),height:pt(g.height),color:ink(background)});
    const marks=ink(roundTheme(background).foreground);
    // A sheet can have only one set of page boxes, not twelve independent TrimBoxes.
    page.setCropBox(0,0,pt(g.width),pt(g.height));page.setTrimBox(0,0,pt(g.width),pt(g.height));page.setBleedBox(0,0,pt(g.width),pt(g.height));
    for(let slot=0;slot<capacity&&start+slot<batch.length;slot++){
     const {trim:[x,y,w,h]}=cardSetSlot(slot,back,format);
     const card=embedded[(start+slot)*2+(back?1:0)];
     if(Math.abs(card.width-pt(w))>.01||Math.abs(card.height-pt(h))>.01)throw new BingoPreparationError('Karten-Endformat stimmt nicht mit 92,5 mm überein. Keine Skalierung vorgenommen.');
     page.drawPage(card,{x:pt(x),y:pt(y)});
    }
    for(const mark of cardSetCutMarks(format))page.drawLine({start:{x:pt(mark.start[0]),y:pt(mark.start[1])},end:{x:pt(mark.end[0]),y:pt(mark.end[1])},thickness:.3,color:marks,dashArray:[pt(1),pt(.75)]});
   }
  }
 }
 const bytes=await out.save();if(bytes.length>20*1024*1024)throw new BingoPreparationError('Der Kartensatz überschreitet 20 MB. Bitte weniger Karten auswählen. Keine unvollständige Datei ausgeliefert.');return bytes;
}
export async function createCardSetPdf(userId:number,gameId:string,setId:string){const data=await readCardSetPrint(userId,gameId,setId);return imposeCardSet(data.sections,data.manifest.title,data.manifest.version!==1?data.manifest.format:'SRA3');}
export async function createCardSetDownload(userId:number,gameId:string,setId:string,duplex=false){
 const {sections,manifest}=await readCardSetPrint(userId,gameId,setId);
 const fileName=cardSetFilename(manifest,setId);
 if(duplex)return {bytes:await imposeThemedNumericDuplex(sections,manifest.title),fileName:fileName.replace(/-\d+-karten-(sra3|a4)-[a-f0-9]{8}\.pdf$/,`-${sections[0].cards.length}-karten-a4-duplex-${setId.slice(0,8).toLowerCase()}.pdf`)};
 return {bytes:await imposeCardSet(sections,manifest.title,manifest.version!==1?manifest.format:'SRA3'),fileName};
}
