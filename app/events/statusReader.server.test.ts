import assert from 'node:assert/strict';
import test from 'node:test';
import {createRequire} from 'node:module';
import {build} from 'esbuild';
type Reader=typeof import('./statusReader.server').readBingoStatuses;
test('reset is prepared in both overview readers; latest run wins and completed/paused runs retain their status',async()=>{
 const bundle=await build({entryPoints:['app/events/statusReader.server.ts'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'read-only-boundary',setup(b){b.onResolve({filter:/^(server-only|@\/app\/lib\/prisma)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='server-only'?'':'export const prisma={}'}));}}]});
 const runtime={exports:{} as {readBingoStatuses:Reader}};
 new Function('module','exports','require',bundle.outputFiles[0].text)(runtime,runtime.exports,createRequire(import.meta.url));
 const envelope=(kind:'reset'|'closeRound')=>({command:{version:2,input:{revision:1,command:{kind}},opened:null}});
 const rows=[
  {game_id:'reset',status:'ENDED',events:[envelope('reset')]},
  {game_id:'reset',status:'ENDED',events:[]},
  {game_id:'finished',status:'ENDED',events:[]},
  {game_id:'running',status:'RUNNING',events:[]},
  {game_id:'pause',status:'PAUSED',events:[]},
  {game_id:'between',status:'PAUSED',events:[envelope('closeRound')]},
 ];
 let calls=0;
 const db={bingo_live_runs:{findMany:async(query:unknown)=>{
  calls++;const q=query as {where:{game_id:{in:string[]}};select:{events:{where:{OR:{command:{equals:string}}[]};take:number}}};
  assert.deepEqual(q.where.game_id.in,['reset','finished','running','pause','between']);
  assert.ok(q.select.events.where.OR.some(c=>c.command.equals==='reset'));assert.equal(q.select.events.take,1);
  return rows;
 }}} as unknown as NonNullable<Parameters<Reader>[1]>;
 assert.deepEqual(await runtime.exports.readBingoStatuses([],db),{});assert.equal(calls,0);
 assert.deepEqual(await runtime.exports.readBingoStatuses(['reset','finished','running','pause','between'],db),{reset:'Vorbereitung',finished:'Beendet',running:'Läuft',pause:'Pause',between:'Zwischen den Runden'});assert.equal(calls,1);
});
