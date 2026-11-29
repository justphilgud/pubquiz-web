import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {PDFDocument} from 'pdf-lib';
import approved from './fixtures/bingloeckchen-approved-card-terms.json';
import {parseBingoPrint} from './bingoPrint';
import {systemPrintTemplates} from './printTemplates';
import {parsePrintSnapshot,sha256} from './printSnapshot';
import {getPresentationTemplate} from '@/app/rendering/templateRegistry';
import {initialMatchingEntries,parseMatchingSet} from './matching';
import {geometry} from './printFormats';
import type {SharedDesign} from '@/app/rendering/sharedDesign/sharedDesign';
import type {StoredCard} from './policy';

test('Oswald freezes its real font and prints all 150 approved Bingo labels at 10pt or larger',async()=>{
 const bundle=await build({stdin:{contents:"export * from './app/bingo/preparation/printAssets.server';export * from './app/bingo/preparation/pdfReference.server';export {regularFace} from './app/bingo/preparation/pdfSquare.server';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'marker',setup(b){b.onResolve({filter:/^server-only$/},()=>({path:'marker',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:''}));}}]});
 const runtime={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(createRequire(import.meta.url),runtime,runtime.exports);
 const api=runtime.exports as typeof import('./printAssets.server')&typeof import('./pdfReference.server')&typeof import('./pdfSquare.server');
 const base=getPresentationTemplate('phil-gud')!;
 const design:SharedDesign={version:1,templateId:base.id,name:'Synthetic print proof',config:{version:1,tokens:base.tokens,design:base.design,surfaces:{presentation:base.variant,moderation:'BRANDED',answerForm:'BRANDED'}}};
 const settings=structuredClone(systemPrintTemplates()[1].config.bingoPrint!);
 settings.layout={version:4,format:'SRA3_TWELVE',cardProfile:'A4_FOUR',textFont:'OSWALD'};
 assert.ok(parseBingoPrint(settings));
 assert.equal(settings.headerFont,'PHIL_GUD');assert.equal(settings.numberFont,'PHIL_GUD');
 const snapshot=await api.capturePrintSnapshot(design,'Synthetic','Round',settings);
 assert.equal(snapshot.version,4);if(snapshot.version!==4)throw Error('V4 required');
 assert.equal(snapshot.text.sha256,sha256(readFileSync('assets/fonts/bingo/oswald.ttf')));
 const face=api.regularFace(Buffer.from(snapshot.text.bytes,'base64')),g=geometry('SRA3_TWELVE','A4_FOUR');
 const cards:StoredCard[]=Array.from({length:12},(_,i)=>({id:`synthetic-${i}`,code:`BG-0123456789AB-${String(i+1).padStart(4,'0')}`,shortCode:`QA-${String(i+1).padStart(3,'0')}`,ordinal:i+1,cells:Array.from({length:5},(_,r)=>Array.from({length:5},(_,c)=>r===2&&c===2?null:c*15+(i+r)%15+1))}));
 let changed=0;
 for(const [theme,labels] of Object.entries(approved)){
  assert.equal(labels.length,75);assert.equal(new Set(labels.map(e=>e.printed.toLocaleLowerCase('de-DE'))).size,75);
  for(const label of labels){const fit=api.fitReferenceTerm(label.printed,face,(g.side-28)/5-4,(g.side-70)/5-4,true);assert.ok(fit.size>=10);assert.equal(fit.lines.join('').replaceAll(' ',''),label.printed.replaceAll(' ',''));if(label.solution!==label.printed)changed++;}
  const terms=parseMatchingSet({version:2,name:theme,publication:'HIDDEN',special:{motto:theme,delaySeconds:3,imageSeconds:20},entries:initialMatchingEntries({entries:labels.map(e=>({number:e.number,text:e.printed}))})});
  const frozen=parsePrintSnapshot({...snapshot,terms});api.validateReferenceTerms(frozen);
  const pdf=await PDFDocument.load(await api.createReferenceCardsPdf(frozen,cards,'duplex'));
  assert.equal(pdf.getPageCount(),2);assert.ok(Math.abs(pdf.getPage(0).getWidth()*25.4/72-320)<.01);
  assert.ok(pdf.context.enumerateIndirectObjects().some(([,v])=>v.toString().includes('/FontFile')));
 }
 assert.equal(changed,10,'only explicitly approved printed aliases differ from full solutions');
});
