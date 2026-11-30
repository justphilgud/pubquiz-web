import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {mkdirSync,writeFileSync} from 'node:fs';
import {PDFDocument,PDFArray,PDFDict,PDFName,PDFRawStream,decodePDFRawStream} from 'pdf-lib';
import {getPresentationTemplate} from '@/app/rendering/templateRegistry';
import type {SharedDesign} from '@/app/rendering/sharedDesign/sharedDesign';
import {newBingoPrint} from './bingoPrint';
import {systemPrintTemplates} from './printTemplates';
import {parsePrintSnapshot} from './printSnapshot';
import type {StoredCard} from './policy';

/** Decode actual invisible text alongside vector glyphs, using the embedded CMaps. */
async function printedText(bytes:Uint8Array){
 const pdf=await PDFDocument.load(bytes),page=pdf.getPage(0),fonts=page.node.Resources()!.lookup(PDFName.of('Font'),PDFDict),maps=new Map<string,Map<string,string>>();
 for(const [name,ref] of fonts.entries()){
  const font=pdf.context.lookup(ref,PDFDict),cmap=pdf.context.lookup(font.get(PDFName.of('ToUnicode')));if(!(cmap instanceof PDFRawStream))continue;
  const source=Buffer.from(decodePDFRawStream(cmap).decode()).toString('utf8'),map=new Map<string,string>();
  for(const block of source.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))for(const m of block[1].matchAll(/<([A-Fa-f0-9]+)>\s*<([A-Fa-f0-9]+)>/g))map.set(m[1].toUpperCase(),String.fromCodePoint(parseInt(m[2],16)));
  maps.set(name.toString().slice(1),map);
 }
 const contents=page.node.Contents();assert.ok(contents instanceof PDFArray);
 const operations=Array.from({length:contents.size()},(_,i)=>{const stream=pdf.context.lookup(contents.get(i));assert.ok(stream instanceof PDFRawStream);return Buffer.from(decodePDFRawStream(stream).decode()).toString('utf8');}).join('\n');
 let font='',text='';for(const m of operations.matchAll(/\/([^\s/]+)\s+[\d.]+\s+Tf|<([A-Fa-f0-9]+)>\s*Tj/g)){if(m[1])font=m[1];else{text+=[...m[2].toUpperCase().matchAll(/.{4}/g)].map(c=>maps.get(font)?.get(c[0])??'?').join('')+'\n';}}
 return text;
}
test('new V3/V4 prints say Wildcard with C while frozen legacy prints and card identities remain unchanged',{timeout:60000},async()=>{
 const bundle=await build({stdin:{contents:"export * from './app/bingo/preparation/printAssets.server';export * from './app/bingo/preparation/pdfModern.server';export * from './app/bingo/preparation/pdfReference.server';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'server-marker',setup(b){b.onResolve({filter:/^server-only$/},()=>({path:'marker',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:''}));}}]});
 const runtime={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(createRequire(import.meta.url),runtime,runtime.exports);
 const api=runtime.exports as typeof import('./printAssets.server')&typeof import('./pdfModern.server')&typeof import('./pdfReference.server');
 const template=getPresentationTemplate('phil-gud')!,design:SharedDesign={version:1,templateId:template.id,name:'Synthetic caption proof',config:{version:1,tokens:template.tokens,design:template.design,surfaces:{presentation:template.variant,moderation:'BRANDED',answerForm:'BRANDED'}}};
 const card:StoredCard={id:'synthetic-card',code:'BG-0123456789AB-0001',ordinal:1,shortCode:'26-12-1-00-001',cells:[[1,16,31,46,61],[2,17,32,47,62],[3,18,null,48,63],[4,19,34,49,64],[5,20,35,50,65]]};
 for(const version of [3,4]){
  const settings=version===3?newBingoPrint(design):structuredClone(systemPrintTemplates()[1].config.bingoPrint!);
  settings.layout={version:version as 3|4,format:'SRA3_TWELVE',cardProfile:'A4_FOUR',textFont:'ARIMO'};
  const captured=await api.captureNewPrintSnapshot(design,'Synthetic','Wildcard',settings,undefined,6,'#062C3D'),legacy=parsePrintSnapshot(captured);
  const printedCard={...card,shortCode:version===3?'WC-H-001':card.shortCode},before=JSON.stringify({legacy,printedCard}),corrected=parsePrintSnapshot({...legacy,wildcardHeading:'Wildcard'});
  assert.equal('wildcardHeading'in corrected?corrected.wildcardHeading:undefined,'Wildcard');
  assert.throws(()=>parsePrintSnapshot({...legacy,wildcardHeading:'arbitrary heading'}));
  const render=version===3?api.createModernCardsPdf:api.createReferenceCardsPdf;
  assert.match(await printedText(await render(legacy,[printedCard],'back',true)),/\bWildkart\b/);
  const bytes=await render(corrected,[printedCard],'back',true);assert.match(await printedText(bytes),/\bWildcard\b/);assert.doesNotMatch(await printedText(bytes),/\bWildkart\b/);
  assert.match(await printedText(await render(corrected,[{...printedCard,shortCode:version===3?'G-001':'26-12-1-06-001'}],'back',true)),/Runde 6/);
  assert.equal(JSON.stringify({legacy,printedCard}),before);
  mkdirSync('.artifacts/bingo-print-clarity',{recursive:true});writeFileSync(`.artifacts/bingo-print-clarity/wildcard-v${version}.pdf`,bytes);
 }
});
