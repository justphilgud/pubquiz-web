import assert from 'node:assert/strict';
import test from 'node:test';
import {parseCommand} from './policy';
const id='00000000-0000-4000-8000-000000000001';
const base={gameId:id,expectedSeriesId:1,revision:0,operation:'placeContent',templateId:id};
test('content placement accepts explicit position or return, never accidental coercion',()=>{
 for(const position of [null,1,10])assert.deepEqual(parseCommand({...base,position}),{...base,position});
 for(const position of [undefined,0,11,1.5,'1',NaN])assert.throws(()=>parseCommand({...base,position}));
 assert.throws(()=>parseCommand({...base,position:1,roundId:id}));
 assert.throws(()=>parseCommand({...base,position:1,templateId:'foreign'}));
});
