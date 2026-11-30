import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCardSetConfig,cardSetSummary,sheetProposal,sheetQuantity,editablePlan} from './cardSet';
import {numericCardCode,parseNumericCardCode} from './numericCardCode';
import {isWildcardCode,cardBackHeading} from './bingoPrint';
import {cardSetSlot,cardSetCutMarks,sheetGeometry,sheetCapacity} from './cardSetGeometry';
const id='00000000-0000-4000-8000-000000000001';

test('numeric wildcard plans preserve an exact arbitrary quantity and legacy plans retain their scope',()=>{
 const plan=parseCardSetConfig({version:3,format:'SRA3',defaultSheets:10,rounds:[{id,selected:true,sheets:null}],wildcards:13});
 assert.deepEqual(cardSetSummary(plan),{sections:[{id,count:120}],cards:133,pages:24});
 assert.deepEqual(editablePlan(plan),plan);
 const legacy={version:2 as const,format:'SRA3' as const,defaultSheets:10,rounds:[{id,selected:true,sheets:null}],wildcardSheets:1};
 assert.equal(editablePlan(legacy).version,2);assert.equal(editablePlan({...legacy,wildcardSheets:0}).version,3);
 for(const n of [-1,1.5,NaN,1000])assert.throws(()=>parseCardSetConfig({...plan,wildcards:n}));
 assert.throws(()=>parseCardSetConfig({...plan,wildcardSheets:1}));
});
test('sheet quantities determine exact cards and duplex pages, independently per round and wildcard',()=>{
 const config=parseCardSetConfig({version:2,format:'SRA3',defaultSheets:9,rounds:[{id,selected:true,sheets:10}],wildcardSheets:2});
 assert.deepEqual(cardSetSummary(config),{sections:[{id,count:120}],cards:144,pages:24});
 assert.equal(config.version,2);if(config.version!==2)return;
 assert.deepEqual(cardSetSummary({...config,format:'A4'}),{sections:[{id,count:40}],cards:48,pages:24});
 assert.equal(cardSetSummary({...config,rounds:[{id,selected:false,sheets:10}]}).cards,24);
 for(const n of [0,-1,1.5,84,NaN])assert.throws(()=>sheetQuantity(n,'SRA3'));
 assert.throws(()=>parseCardSetConfig({...config,format:'A6'}));
 assert.equal(sheetQuantity(0,'A4',true),0);
});
test('old arbitrary-card plan stays unchanged; full-sheet proposal is explicit and side-effect free',()=>{
 const old={version:1 as const,defaultCount:100,rounds:[{id,selected:true,count:null}],wildcards:13},before=JSON.stringify(old);
 assert.equal(sheetProposal(old).defaultSheets,9);assert.equal(cardSetSummary(sheetProposal(old)).cards,132);
 assert.equal(JSON.stringify(old),before);assert.equal(cardSetSummary(old).cards,113);
});
test('both supported formats preserve physical card size, mirrored registration and outside marks',()=>{
 for(const format of ['SRA3','A4'] as const){const g=sheetGeometry(format),capacity=sheetCapacity(format);
  for(let i=0;i<capacity;i++){const a=cardSetSlot(i,false,format),b=cardSetSlot(i,true,format);assert.equal(a.trim[2],92.5);assert.equal(a.trim[3],92.5);assert.equal(b.trim[0],g.width-a.trim[0]-92.5);assert.equal(b.trim[1],a.trim[1]);assert.ok(a.bleed[0]>g.markInset+g.markLength);assert.ok(a.bleed[1]>g.markInset+g.markLength);}
  assert.equal(cardSetCutMarks(format).length,2*(g.columns+g.rows+2));
 }
});
test('numeric identities validate every component and reserve round 00 for wildcards',()=>{
 assert.equal(numericCardCode(2026,12,1,1,1),'26-12-1-01-001');
 assert.deepEqual(parseNumericCardCode('26-12-1-00-999'),{year:'26',month:'12',evening:'1',round:'00',number:'999'});
 assert.equal(isWildcardCode('26-12-1-00-001'),true);assert.equal(cardBackHeading(7,'26-12-1-00-001'),'Wildkart');
 for(const code of ['26-00-1-01-001','26-13-1-01-001','26-12-0-01-001','26-12-1-01-000','26-12-1-01-1000','26-12-1-1-001'])assert.equal(parseNumericCardCode(code),null);
 for(const args of [[1999,12,1,1,1],[2026,12,10,1,1],[2026,12,1,100,1],[2026,12,1,1,1000]])assert.throws(()=>numericCardCode(...args as [number,number,number,number,number]));
});
