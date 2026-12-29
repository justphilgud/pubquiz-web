import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {PDFDocument,PDFArray,PDFRawStream,decodePDFRawStream} from 'pdf-lib';
import {getPresentationTemplate} from '@/app/rendering/templateRegistry';
import type {SharedDesign} from '@/app/rendering/sharedDesign/sharedDesign';
import {systemPrintTemplates} from './printTemplates';
import {WILDCARD_COLOR} from './cardSet';
import {cardSetCutMarks,mmToPt} from './cardSetGeometry';
import type {StoredCard} from './policy';

test('new SRA3 imposition accepts real V3 and V4 single-card vectors without scaling or database access',{timeout:60000},async()=>{
 const bundle=await build({stdin:{contents:"export * from './app/bingo/preparation/printAssets.server';export * from './app/bingo/preparation/cardSetPdf.server';export * from './app/bingo/preparation/cardSetDuplex.server';export * from './app/bingo/preparation/pdfModern.server';export * from './app/bingo/preparation/pdfReference.server';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'readonly-fixture',setup(b){b.onResolve({filter:/^(server-only|@\/app\/lib\/prisma)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='server-only'?'':"export const prisma=new Proxy({},{get(){throw Error('UNEXPECTED_DATABASE_ACCESS')}});"}));}}]});
 const runtime={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(createRequire(import.meta.url),runtime,runtime.exports);
 const api=runtime.exports as typeof import('./printAssets.server')&typeof import('./cardSetPdf.server')&typeof import('./cardSetDuplex.server')&typeof import('./pdfModern.server')&typeof import('./pdfReference.server');
 const base=getPresentationTemplate('phil-gud')!;
 const design:SharedDesign={version:1,templateId:base.id,name:'Synthetic card set',config:{version:1,tokens:base.tokens,design:base.design,surfaces:{presentation:base.variant,moderation:'BRANDED',answerForm:'BRANDED'}}};
 const card:StoredCard={id:'fixture',ordinal:1,code:'BG-SAMPLE-0001',shortCode:'WC-WC-001',cells:[[1,16,31,46,61],[2,17,32,47,62],[3,18,null,48,63],[4,19,34,49,64],[5,20,35,50,65]]};
 for(const version of [3,4] as const)for(const format of ['SRA3','A4'] as const){
  const settings=structuredClone(systemPrintTemplates().find(t=>t.id==='bingo-print-lovd-phil-gud')!.config.bingoPrint!);settings.layout={version,format:'SRA3_TWELVE',cardProfile:'A4_FOUR',textFont:version===3?'ARIMO':'PHIL_GUD'};
  const snapshot=await api.captureNewPrintSnapshot(design,'Synthetic card set','Last round',settings,undefined,3,WILDCARD_COLOR);
  const source=await PDFDocument.load(await (version===3?api.createModernCardsPdf:api.createReferenceCardsPdf)(snapshot,[card],'duplex',true));
  const streams=source.getPage(1).node.Contents();assert.ok(streams instanceof PDFArray);const operators=Array.from({length:streams.size()},(_,i)=>{const stream=source.context.lookup(streams.get(i));assert.ok(stream instanceof PDFRawStream);return Buffer.from(decodePDFRawStream(stream).decode()).toString('utf8');}).join('\n');
  assert.equal((operators.match(/\/Image[^\s]+ Do\n/g)??[]).length,2,'wildcard back draws both brand logos');
  const before=JSON.stringify({snapshot,card}),pdf=await PDFDocument.load(await api.imposeCardSet([{section:{roundId:'fixture',label:'Wildcards',wildcard:true,cardIds:[card.id],snapshot},cards:[card]}],'Synthetic card set',format));
  assert.equal(pdf.getPageCount(),2);for(const page of pdf.getPages()){assert.ok(Math.abs(page.getWidth()*25.4/72-(format==='SRA3'?320:210))<.001);assert.ok(Math.abs(page.getHeight()*25.4/72-(format==='SRA3'?450:297))<.001);}
  for(const index of [0,1]){
  const back=pdf.getPage(index),backStreams=back.node.Contents();assert.ok(backStreams instanceof PDFArray);
  const backOperators=Array.from({length:backStreams.size()},(_,i)=>{const stream=pdf.context.lookup(backStreams.get(i));assert.ok(stream instanceof PDFRawStream);return Buffer.from(decodePDFRawStream(stream).decode()).toString('utf8');}).join('\n');
  const firstFill=[...backOperators.matchAll(/^([\d.]+) ([\d.]+) ([\d.]+) rg$/gm)][0];assert.ok(firstFill);
  firstFill.slice(1,4).map(Number).forEach((value,i)=>assert.ok(Math.abs(value-parseInt((index===1?WILDCARD_COLOR:settings.colors.background).slice(1+2*i,3+2*i),16)/255)<1e-6,'first fill is the frozen background colour for this side'));
  const corners=[...backOperators.matchAll(/^(-?[\d.]+) (-?[\d.]+) [ml]$/gm)].slice(0,4).map(m=>[Number(m[1]),Number(m[2])]);
  assert.equal(corners.length,4);assert.equal(Math.min(...corners.map(p=>p[0])),0);assert.equal(Math.min(...corners.map(p=>p[1])),0);
  assert.ok(Math.abs(Math.max(...corners.map(p=>p[0]))-back.getWidth())<1e-5,'full sheet width, including empty slots and margins');
  assert.ok(Math.abs(Math.max(...corners.map(p=>p[1]))-back.getHeight())<1e-5,'full sheet height, including empty slots and margins');
  if(index===1)assert.match(backOperators,/1 1 1 RG/,'dark sheet retains visible light crop marks');
  const lines=[...backOperators.matchAll(/^(-?[\d.]+) (-?[\d.]+) m\n(-?[\d.]+) (-?[\d.]+) l\nS$/gm)];
  assert.equal(lines.length,format==='SRA3'?18:12,'both actual PDF sides include the same complete outer-edge cut raster, even for a single card');
  cardSetCutMarks(format).forEach((m,i)=>[...m.start,...m.end].forEach((value,j)=>assert.ok(Math.abs(Number(lines[i][j+1])-mmToPt(value))<1e-5,'actual vector line points to the trim coordinate from the outer paper edge')));
  const dashes=[...backOperators.matchAll(/^\[([\d.]+) ([\d.]+)\] 0 d$/gm)];
  assert.equal(dashes.length,format==='SRA3'?18:12,'machine alignment marks are dashed');
  dashes.forEach(m=>{assert.ok(Math.abs(Number(m[1])-mmToPt(1))<1e-5);assert.ok(Math.abs(Number(m[2])-mmToPt(.75))<1e-5);});
  }
  assert.equal(JSON.stringify({snapshot,card}),before,'renderer retains frozen inputs');
  if(version===4&&format==='A4'){
   const terms={version:1 as const,name:'Themenrunde',publication:'HIDDEN' as const,
    entries:Array.from({length:75},(_,n)=>({number:n+1,text:`A${n+1}`}))};
   const both=[{section:{roundId:'numeric',label:'Zahlenrunde',wildcard:false,cardIds:['n1','n2'],snapshot},
    cards:[1,2].map(n=>({...card,id:`n${n}`,shortCode:`26-12-1-02-00${n}`}))},
   {section:{roundId:'themed',label:'Themenrunde',wildcard:false,cardIds:['t1','t2'],snapshot:{...snapshot,terms}},
    cards:[1,2].map(n=>({...card,id:`t${n}`,shortCode:`26-12-1-01-00${n}`}))}];
   const duplex=await PDFDocument.load(await api.imposeThemedNumericDuplex(both,'Duplex'));
   assert.equal(duplex.getPageCount(),2);
   assert.equal(duplex.catalog.getOrCreateViewerPreferences().getDuplex(),'DuplexFlipLongEdge');
   assert.equal(duplex.catalog.getOrCreateViewerPreferences().getPrintScaling(),'None');
   for(const [index,page] of duplex.getPages().entries()){
    assert.ok(Math.abs(page.getWidth()-mmToPt(210))<.001);
    assert.ok(Math.abs(page.getHeight()-mmToPt(297))<.001);
    const contents=page.node.Contents();
    assert.ok(contents instanceof PDFArray);
    const commands=Array.from({length:contents.size()},(_,i)=>{
     const stream=page.doc.context.lookup(contents.get(i));
     assert.ok(stream instanceof PDFRawStream);
     return Buffer.from(decodePDFRawStream(stream).decode()).toString('utf8');
    }).join('\n');
    const codes=[...commands.matchAll(/<([0-9A-F]+)> Tj/g)].map(([,hex])=>Buffer.from(hex,'hex').toString('ascii'));
    const round=index===0?'01':'02';
    assert.deepEqual(codes,[`26-12-1-${round}-001`,`26-12-1-${round}-002`]);
    const line=commands.match(/^([\d.]+) ([\d.]+) m\n([\d.]+) ([\d.]+) l\nS$/m);
    assert.ok(line);
    [5,148.5,205,148.5].forEach((value,i)=>assert.ok(Math.abs(Number(line[i+1])-mmToPt(value))<1e-5));
    assert.match(commands,/^\[[\d.]+ [\d.]+\] 0 d$/m);
   }
   await assert.rejects(api.imposeThemedNumericDuplex(both.slice(0,1),'Duplex'));
  }

 }
});
