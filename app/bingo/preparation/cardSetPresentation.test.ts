import test from 'node:test';
import assert from 'node:assert/strict';
import {wholeSheetPlan,changeCardSetFormat,cardSetFilename,cardSetContents,wildcardSheets} from './cardSetPresentation';
import type {CardSetManifest} from './cardSetManifest';
import {cardSetSummary} from './cardSet';

const id='00000000-0000-4000-8000-000000000001';
test('whole-sheet UI proposes full wildcards without rewriting saved partial quantities and preserves sheets across paper changes',()=>{
 const old={version:3 as const,format:'SRA3' as const,defaultSheets:10,rounds:[{id,selected:true,sheets:null}],wildcards:13};
 const before=JSON.stringify(old),proposal=wholeSheetPlan(old);
 assert.equal(proposal.version===3?proposal.wildcards:0,24);assert.equal(wildcardSheets(proposal),2);
 assert.equal(JSON.stringify(old),before);assert.equal(cardSetSummary(old).cards,133);
 const a4=changeCardSetFormat(proposal,'A4');assert.equal(wildcardSheets(a4),2);assert.equal(cardSetSummary(a4).cards,48);
 assert.equal(wildcardSheets(changeCardSetFormat(a4,'SRA3')),2);
 const legacy={version:2 as const,format:'SRA3' as const,defaultSheets:10,rounds:old.rounds,wildcardSheets:1};
 assert.equal(wholeSheetPlan(legacy).version,2,'old final-round wildcard scope is not converted');
});
test('saved summaries and safe filenames describe frozen round selection and actual wildcard quantities',()=>{
 const manifest={version:3,format:'SRA3',title:'Binglöckchen, bingelbingeling!',sections:[
  {label:'Runde 3: Weihnachtsbingo',wildcard:false,cardIds:Array(120).fill(id)},
  {label:'Runde 6: Film und Musik',wildcard:false,cardIds:Array(120).fill(id)},
  {label:'Wildcards · alle Zahlenrunden',wildcard:true,cardIds:Array(120).fill(id)},
 ]} as CardSetManifest;
 const before=JSON.stringify(manifest);
 assert.deepEqual(cardSetContents(manifest).map(s=>[s.label,s.cards]),[['Runde 3: Weihnachtsbingo',120],['Runde 6: Film und Musik',120],['Wildcards · alle Zahlenrunden',120]]);
 const name=cardSetFilename(manifest,id);assert.match(name,/runden-3-6-plus-120-wildcards-360-karten-sra3/);assert.match(name,/^[a-z0-9-]+\.pdf$/);
 assert.equal(JSON.stringify(manifest),before);
 const dangerous={...manifest,title:'Titel"\r\nSet-Cookie: x / \\ ?'.repeat(20)};
 assert.match(cardSetFilename(dangerous,id),/^[a-z0-9-]{1,190}\.pdf$/);
 const ordinary={...manifest,sections:manifest.sections.slice(0,1)};assert.doesNotMatch(cardSetFilename(ordinary,id),/wildcards/);
});
