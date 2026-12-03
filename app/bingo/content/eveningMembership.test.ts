import assert from 'node:assert/strict';
import test from 'node:test';
import {membershipRevision} from './eveningMembership';
test('membership CAS is order-independent and detects placement and revision changes',()=>{
 const a={id:'a',revision:2,roundId:null},b={id:'b',revision:0,roundId:'round'};
 assert.equal(membershipRevision([a,b]),membershipRevision([b,a]));
 assert.notEqual(membershipRevision([a,b]),membershipRevision([{...a,revision:3},b]));
 assert.notEqual(membershipRevision([a,b]),membershipRevision([a,{...b,roundId:null}]));
 assert.notEqual(membershipRevision([a,b]),membershipRevision([a]));
 assert.equal(membershipRevision([]),'');
});
