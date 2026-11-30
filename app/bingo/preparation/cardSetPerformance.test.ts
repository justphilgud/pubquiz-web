import test from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {PDFDocument} from 'pdf-lib';
import approved from './fixtures/bingloeckchen-approved-card-terms.json';
import {getPresentationTemplate} from '@/app/rendering/templateRegistry';
import type {SharedDesign} from '@/app/rendering/sharedDesign/sharedDesign';
import {systemPrintTemplates} from './printTemplates';
import {initialMatchingEntries,parseMatchingSet} from './matching';
import {parsePrintSnapshot} from './printSnapshot';
import type {StoredCard} from './policy';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';

test('720 cards including both complete Oswald themes export within the 60-second route budget',{timeout:120000},async()=>{
 const bundle=await build({stdin:{contents:"export * from './app/bingo/preparation/printAssets.server';export * from './app/bingo/preparation/cardSetPdf.server';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'no-db',setup(b){b.onResolve({filter:/^(server-only|@\/app\/lib\/prisma)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='server-only'?'':"export const prisma=new Proxy({},{get(){throw Error('UNEXPECTED_DATABASE_ACCESS')}});"}));}}]});
 const runtime={exports:{}};new Function('require','module','exports',bundle.outputFiles[0].text)(createRequire(import.meta.url),runtime,runtime.exports);
 const api=runtime.exports as typeof import('./printAssets.server')&typeof import('./cardSetPdf.server');
 const base=getPresentationTemplate('phil-gud')!;
 const design:SharedDesign={version:1,templateId:base.id,name:'Performance fixture',config:{version:1,tokens:base.tokens,design:base.design,surfaces:{presentation:base.variant,moderation:'BRANDED',answerForm:'BRANDED'}}};
 const settings=structuredClone(systemPrintTemplates()[1].config.bingoPrint!);
 settings.layout={version:4,format:'SRA3_TWELVE',cardProfile:'A4_FOUR',textFont:'OSWALD'};
 const snapshot=await api.capturePrintSnapshot(design,'Synthetic','Round',settings);
 const labels=Object.values(approved);
 const sections:import('./cardSetPdf.server').CardSetPrintSection[]=Array.from({length:6},(_,round)=>{
  const theme=round===2?labels[0]:round===5?labels[1]:null;
  const terms=theme?parseMatchingSet({version:2,name:`Theme ${round}`,publication:'HIDDEN',special:{motto:`Theme ${round}`,delaySeconds:3,imageSeconds:20},entries:initialMatchingEntries({entries:theme.map(e=>({number:e.number,text:e.printed}))})}):undefined;
  const snap=parsePrintSnapshot({...snapshot,...(terms?{terms}:{}),roundNumber:round+1});
  const cards:StoredCard[]=Array.from({length:120},(_,i)=>({id:`${round}-${i}`,ordinal:i+1,code:`BG-${round}-${i}`,shortCode:`26-12-1-${String(round+1).padStart(2,'0')}-${String(i+1).padStart(3,'0')}`,cells:Array.from({length:5},(_,r)=>Array.from({length:5},(_,c)=>r===2&&c===2?null:c*15+(i+r)%15+1))}));
  return {section:{roundId:String(round),label:`Round ${round+1}`,wildcard:false,cardIds:cards.map(c=>c.id),snapshot:snap},cards};
 });
 const before=JSON.stringify(sections),start=performance.now();
 const bytes=await api.imposeCardSet(sections,'720 card performance proof');
 const elapsed=performance.now()-start;
 console.info(`720-card export: ${Math.round(elapsed)} ms, ${bytes.length} bytes`);
 assert.ok(elapsed<55000,'leaves time for authorized database read and HTTP response');
 assert.ok(bytes.length<20*1024*1024);
 const pdf=await PDFDocument.load(bytes);assert.equal(pdf.getPageCount(),120);
 for(const page of pdf.getPages()){assert.ok(Math.abs(page.getWidth()*25.4/72-320)<.001);assert.ok(Math.abs(page.getHeight()*25.4/72-450)<.001);}
 assert.equal(JSON.stringify(sections),before,'download cannot change cards, codes or frozen print assets');
 const wildcardCards=sections[0].cards.map((c,i)=>({...c,id:`wildcard-${i}`,shortCode:`26-12-1-00-${String(i+1).padStart(3,'0')}`}));
 const wildcardStart=performance.now();
 const withWildcards=await api.imposeCardSet([...sections,{section:{...sections[0].section,label:'Wildcards',wildcard:true,cardIds:wildcardCards.map(c=>c.id)},cards:wildcardCards}],'840 cards including numeric wildcards');
 const wildcardElapsed=performance.now()-wildcardStart;
 console.info(`840-card export: ${Math.round(wildcardElapsed)} ms, ${withWildcards.length} bytes`);
 assert.ok(wildcardElapsed<55000);
 assert.equal((await PDFDocument.load(withWildcards)).getPageCount(),140);
 if(process.env.BINGO_PDF_PROOF_DIRECTORY){mkdirSync(process.env.BINGO_PDF_PROOF_DIRECTORY,{recursive:true});writeFileSync(join(process.env.BINGO_PDF_PROOF_DIRECTORY,'720.pdf'),bytes);writeFileSync(join(process.env.BINGO_PDF_PROOF_DIRECTORY,'840.pdf'),withWildcards);}
});
