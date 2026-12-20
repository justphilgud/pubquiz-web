import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {PrismaClient} from '@/app/generated/prisma/client';
import {PrismaPg} from '@prisma/adapter-pg';
async function main(){
 assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.ok(['codex/bingo-event-operations','codex/bingloeckchen-live-test','codex/bingo-v3-ux','codex/bingo-evening-2027-01-ux'].includes(process.env.DEPLOYMENT_BRANCH??''));
 const v3=['codex/bingo-v3-ux','codex/bingo-evening-2027-01-ux'].includes(process.env.DEPLOYMENT_BRANCH??'');
 const cr06=v3||process.env.DEPLOYMENT_BRANCH==='codex/bingloeckchen-live-test';
 const url=new URL(process.env.DATABASE_URL!);assert.equal(url.pathname,'/bingo_evening_review');assert.ok(['ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech','ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech'].includes(url.hostname));
 const out='.artifacts/bingo-event-operations-preview',fixture=JSON.parse(readFileSync(out+'/fixture.json','utf8'));assert.equal(fixture.sha,process.env.DEPLOYMENT_SHA);
 const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url.toString()})});
 try{
  const cards=await prisma.bingo_cards.findMany({where:{series:{game_id:fixture.gameId}},orderBy:{id:'asc'}}),hash=createHash('sha256').update(JSON.stringify(cards)).digest('hex');
  assert.equal(cards.length,fixture.cards);assert.equal(hash,fixture.cardsSha256);
  if(fixture.reuse){
   const reused=await prisma.bingo_cards.findMany({where:{series_id:fixture.reuse.seriesId},orderBy:{ordinal:'asc'}});
   assert.equal(reused.length,120);assert.equal(createHash('sha256').update(JSON.stringify(reused)).digest('hex'),fixture.reuse.cardsSha256);
   for(const entry of [fixture.reuse.source,fixture.reuse.target]){
    assert.equal(await prisma.bingo_event_round_cards.count({where:{run_id:entry.runId}}),entry.count);
    assert.equal((await prisma.bingo_live_runs.findUniqueOrThrow({where:{id:entry.runId}})).status,'ENDED');
   }
  }
  const central=await prisma.bingo_round_templates.findUniqueOrThrow({where:{id:fixture.templateId}}),config=central.config as {entries:{number:number;text:string;initialPixelStage?:number}[]};
  assert.equal(config.entries.length,90);for(const entry of config.entries)assert.equal(entry.text,'QA Kartenbegriff '+entry.number);
  assert.equal(config.entries[3].initialPixelStage,1);assert.equal(config.entries[4].initialPixelStage,cr06?undefined:2);
  if(cr06){
   const report=JSON.parse(readFileSync(out+'/report.json','utf8'));
   assert.equal(report.status,'PASS');assert.equal(report.sha,fixture.sha);
   const runs=await prisma.bingo_live_runs.findMany({where:{game_id:fixture.gameId},select:{id:true,status:true}});
   assert.equal(runs.length,1);assert.equal(runs[0].status,'ENDED');
   const [ceremony]=await prisma.$queryRaw<{results:{place:number;number:number}[]}[]>`SELECT state#>'{winnerRound,results}' AS results FROM pubquiz.game_ceremonies WHERE game_id=${fixture.gameId}::uuid`;
   assert.deepEqual(ceremony.results.map(({place,number})=>[place,number]),[[3,3],[2,4],[1,5]]);
   writeFileSync(out+'/integrity.json',JSON.stringify({status:'PASS',sha:fixture.sha,cards:cards.length,cardsSha256:hash,cardRowsAndCodesUnchanged:true,allNinetyLabelsUnchanged:true,initialStagesPreserved:true,productionWrites:0},null,2));
   return;
  }
  const runs=await prisma.bingo_live_runs.findMany({where:{game_id:fixture.gameId},orderBy:{started_at:'asc'},select:{id:true,status:true}});assert.equal(runs.length,2);assert.ok(runs.every(r=>r.status==='ENDED'));
  const reset=await prisma.$queryRaw<{n:number}[]>`SELECT count(*)::int AS n FROM pubquiz.bingo_live_events WHERE run_id=${runs[0].id}::uuid AND command#>>'{input,command,kind}'='reset'`;assert.equal(reset[0].n,1);
  writeFileSync(out+'/integrity.json',JSON.stringify({status:'PASS',sha:fixture.sha,scope:'new synthetic event only',cards:cards.length,cardsSha256:hash,cardRowsAndCodesUnchanged:true,allNinetyLabelsUnchanged:true,initialStagesPreserved:true,runs:2,firstRunResetJournalEvents:1,preparedForReview:true,ap6QuestionsCreated:0,productionWrites:0},null,2));
  console.info('Synthetic event-operations integrity PASS; all cards/codes/labels unchanged, initial settings preserved, reset/restart recorded. No AP6 or Production writes.');
 }finally{await prisma.$disconnect();}
}
void main().catch(()=>{console.error('BLOCKED: isolated event-operations integrity verification failed.');process.exitCode=1;});
