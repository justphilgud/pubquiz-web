import {test} from 'node:test';
import assert from 'node:assert/strict';
import {initialEventRun,applyEventRunEvent,currentEventRound,callContextData,parseEventCommand,type EventCommand} from './eventRun';
import {parseRoundSnapshot} from './roundSnapshot';
const id=(n:number)=>`00000000-0000-4000-8000-${String(n).padStart(12,'0')}`;
test('matching reference and media journal preserve numeric rules and call boundaries',()=>{
 const frozen=parseRoundSnapshot({id:id(1),label:'Musik',target:30,issued:null,seriesIds:[id(2)],matching:{id:id(3),hash:'a'.repeat(64),publication:'HIDDEN'}});
 let state=initialEventRun(id(4),id(5),frozen,1000),n=10;
 const send=(command:EventCommand)=>{const event={id:id(n++),at:2000+n,actorId:1,command};state=applyEventRunEvent(state,event,[]);};
 send({kind:'draw',number:1});const draw=currentEventRound(state).draws[0],context=callContextData(state);
 const first=state.playback!;
 assert.deepEqual({id:first.id,drawId:first.drawId,action:first.action,autoplay:first.autoplay,position:first.position},{id:draw.id,drawId:draw.id,action:'PLAY',autoplay:true,position:0});
 assert.equal(first.sequence,1);
 send({kind:'playback',drawId:draw.id,action:'PAUSE'});assert.equal(state.playback?.sequence,2);assert.equal(state.playback?.restartId,first.restartId);assert.equal(state.playback?.position,0);
 send({kind:'playback',drawId:draw.id,action:'PLAY'});assert.deepEqual(callContextData(state),context);assert.equal(state.playback?.restartId,first.restartId);
 send({kind:'playback',drawId:draw.id,action:'REPLAY'});assert.equal(state.playback?.sequence,4);assert.equal(state.playback?.restartId,state.playback?.id);
 send({kind:'reveal',drawId:draw.id});assert.equal(state.revealed?.includes(draw.id),true);assert.deepEqual(callContextData(state),context);
 send({kind:'pause'});assert.throws(()=>send({kind:'playback',drawId:draw.id,action:'PLAY'}),/RUN_NOT_RUNNING/);send({kind:'resume'});
 send({kind:'draw',number:2});assert.equal(state.playback?.id,currentEventRound(state).draws.at(-1)?.id);assert.equal(state.playback?.action,'PLAY');assert.equal(state.playback?.position,0);
 assert.throws(()=>send({kind:'playback',drawId:draw.id,action:'PLAY'}),/MEDIA_CONTEXT_CHANGED/);
 send({kind:'correct',drawId:draw.id,number:3,reason:'Korrektur'});assert.equal(state.revealed?.includes(draw.id),false);assert.deepEqual(currentEventRound(state).draws.map(d=>d.number),[3,2]);
 send({kind:'closeRound'});assert.throws(()=>send({kind:'playback',drawId:draw.id,action:'PLAY'}),/ROUND_NOT_OPEN/);
 assert.throws(()=>parseEventCommand({kind:'playback',drawId:draw.id,action:'PLAY',url:'https://example.com/answer.mp3'}));
 assert.throws(()=>parseRoundSnapshot({...frozen,matching:{...frozen.matching,entries:[]}}));
});

test('a standard numeric draw has no media cue',()=>{
 const frozen=parseRoundSnapshot({id:id(1),label:'Zahlenbingo',target:30,issued:null,seriesIds:[id(2)]});
 const state=initialEventRun(id(4),id(5),frozen,1000);
 const next=applyEventRunEvent(state,{id:id(6),at:2000,actorId:1,command:{kind:'draw',number:31}},[]);
 assert.equal(next.playback,undefined);
 assert.equal(currentEventRound(next).draws[0].number,31);
});
