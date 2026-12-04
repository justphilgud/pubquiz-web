import assert from 'node:assert/strict';
import test from 'node:test';
import {bingoRouteId,shortBingoHref} from './routeId';
test('public aliases are canonical positive PostgreSQL integers',()=>{
 for(const [text,value] of [['1',1],['2147483647',2147483647],['0',null],['01',null],['1e2',null],['-1',null],['2147483648',null],['1.5',null],['',null]] as const)assert.equal(bingoRouteId(text),value);
});
test('new navigation uses a short alias while UUID and external/API links remain distinct',()=>{
 const id='00000000-0000-4000-8000-000000000001';
 for(const suffix of ['', '/moderation?run=abc','/praesentation','/matching?round=xyz','/karten#pdf'])assert.equal(shortBingoHref(`/bingo/${id}${suffix}`,id,12),`/bingo/12${suffix}`);
 for(const href of [`/bingo/${id}0/moderation`,`/api/bingo/matching/${id}`,`https://example.com/bingo/${id}`,'/quiz/12','/bingo/content/abc'])assert.equal(shortBingoHref(href,id,12),href);
});
