import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {PrismaClient} from '@/app/generated/prisma/client';
import {PrismaPg} from '@prisma/adapter-pg';
import {canonical,sha256} from '@/app/bingo/preparation/printSnapshot';

async function main(){
 assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.equal(process.env.DEPLOYMENT_BRANCH,'codex/bingloeckchen-preparation');
 const url=new URL(process.env.DATABASE_URL!);assert.equal(url.pathname,'/bingo_evening_review');assert.match(url.hostname,/^ep-holy-term-baa881iq(-pooler)?\.c-8\.eu-central-1\.aws\.neon\.tech$/);
 const fixture=JSON.parse(readFileSync('.artifacts/bingo-central-preview/fixture.json','utf8'));assert.equal(fixture.sha,process.env.DEPLOYMENT_SHA);
 const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url.toString()})});
 try{
  const result=await prisma.$transaction(async tx=>{
   await tx.$executeRaw`SET TRANSACTION READ ONLY`;
   const cards=await tx.bingo_cards.findMany({where:{series:{game_id:fixture.gameId}},orderBy:{id:'asc'}});assert.equal(sha256(canonical(cards)),fixture.cardHash);assert.equal(cards.length,12);
   const decisions=await tx.$queryRaw<{n:number}[]>`SELECT count(*)::int AS n FROM pubquiz.bingo_live_events WHERE run_id=${fixture.manualRunId}::uuid AND command->'input'->'command'->>'manualStage'='BINGO'`;
   assert.equal(decisions[0].n,1);
   const chosen=fixture.christmasQuestions as {ball:number;workingNumber:number;questionId:number;previousQuestionId:number;template:string}[];
   assert.equal(chosen.length,75);assert.equal(new Set(chosen.map(q=>q.ball)).size,75);
   const changed=chosen.filter(q=>q.questionId!==q.previousQuestionId);assert.equal(changed.length,18);assert.equal(changed.filter(q=>q.template==='musik').length,17);assert.equal(changed.find(q=>q.template==='musik_rueckwaerts')?.workingNumber,33);
   assert.equal(await tx.medien.count({where:{fragen_id:{in:chosen.map(q=>q.questionId)}}}),0);
   const rows=await tx.fragen.findMany({where:{fragen_id:{in:chosen.map(q=>q.questionId)}},select:{freigegeben:true,review_status:true}});assert.equal(rows.length,75);assert.ok(rows.every(q=>!q.freigegeben&&q.review_status==='DRAFT'));
   return {cardsUnchanged:true,cardCount:cards.length,manualDecisions:1,christmasDrafts:75,independentChanges:18,forward:17,reverse:1,christmasMedia:0,productionWrites:0};
  },{timeout:30000});
  writeFileSync('.artifacts/bingo-central-preview/final-readback.json',JSON.stringify(result,null,2));console.info('Isolated read-only final verification PASS: unchanged cards, one manual decision and 75 planned Christmas drafts.');
 }finally{await prisma.$disconnect();}
}
void main().catch(()=>{console.error('ISOLATED_FINAL_READBACK_FAILED; no data changed.');process.exitCode=1;});
