import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {Prisma,PrismaClient} from '@/app/generated/prisma/client';
import {PrismaPg} from '@prisma/adapter-pg';
import {evaluateCard} from '@/app/bingo/core/cards';
let phase='CONTEXT';
async function main(){
const branch='codex/bingo-winner-round';
assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.equal(process.env.DEPLOYMENT_BRANCH,branch);
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.pathname,'/bingo_evening_review');assert.ok(['ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech','ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech'].includes(url.hostname));
const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url.toString()})});
try{
 const bundle=await build({stdin:{contents:"export * from './app/bingo/eventCreation.server';export * from './app/bingo/preparation/repository.server';export * as cardSets from './app/bingo/preparation/cardSetRepository.server';export * as ceremony from './app/bingo/ceremonyRepository.server';export * as terms from './app/bingo/preparation/termRepository.server';export * as events from './app/bingo/live/eventRepository.server';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'review-only',setup(b){b.onResolve({filter:/^(server-only|@\/app\/lib\/prisma|@\/app\/generated\/prisma\/client)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='server-only'?'':a.path.includes('generated')?'export const Prisma=globalThis.prismaRuntime;':'export const prisma=globalThis.fixture;'}));}}]});
 const runtime={exports:{}};new Function('module','exports','require','globalThis',bundle.outputFiles[0].text)(runtime,runtime.exports,createRequire(import.meta.url),Object.assign(Object.create(globalThis),{fixture:prisma,prismaRuntime:Prisma}));
 const api=runtime.exports as typeof import('@/app/bingo/eventCreation.server')&typeof import('@/app/bingo/preparation/repository.server')&{cardSets:typeof import('@/app/bingo/preparation/cardSetRepository.server');ceremony:typeof import('@/app/bingo/ceremonyRepository.server');terms:typeof import('@/app/bingo/preparation/termRepository.server');events:typeof import('@/app/bingo/live/eventRepository.server')};
 phase='ACCOUNT';
 const account=JSON.parse(process.env.BINGO_EVENING_ACCOUNTS!);assert.ok(account.email.endsWith('@example.invalid'));const user=await prisma.users.findUniqueOrThrow({where:{email:account.email}});
 const series=await prisma.eventreihen.findFirstOrThrow({where:{ist_archiviert:false,eventarten:{some:{eventart:'BINGO',ist_freigeschaltet:true}}},orderBy:{eventreihe_id:'asc'},select:{eventreihe_id:true}}),seriesId=series.eventreihe_id;
 phase='CREATE_EVENT';
 const game=await api.createBingoEvent(user.id,{seriesId,title:'Live-Moderation Abnahme '+randomUUID().slice(0,8),date:'2032-12-01',time:'',roundCount:6,requestId:randomUUID()});
 let prep=await api.readPreparation(user.id,game.id);
 phase='PREPARE_CARDS';
 for(const [index,round] of prep.rounds.entries()){
  if(index===2||index===5){await api.terms.writeRoundTerms(user.id,{gameId:game.id,roundId:round.id,revision:prep.revision,config:{version:1,name:index===2?'Weihnachtsbingo':'Film und Musik',publication:'DIRECT',entries:Array.from({length:75},(_,n)=>({number:n+1,text:'QA Begriff '+(n+1)}))}});prep=await api.readPreparation(user.id,game.id);}
  await api.writePreparation(user.id,{gameId:game.id,expectedSeriesId:seriesId,revision:prep.revision,operation:'saveRound',roundId:round.id,label:index===2?'Weihnachtsbingo':index===5?'Film und Musik':'Runde '+(index+1),target:25,strategy:'NEW',issued:null});prep=await api.readPreparation(user.id,game.id);
  await api.writePreparation(user.id,{gameId:game.id,expectedSeriesId:seriesId,revision:prep.revision,operation:'generate',roundId:round.id,count:index===0?100:12,requestId:randomUUID()});prep=await api.readPreparation(user.id,game.id);
  if(index===0){await api.writePreparation(user.id,{gameId:game.id,expectedSeriesId:seriesId,revision:prep.revision,operation:'generate',roundId:round.id,count:20,requestId:randomUUID()});prep=await api.readPreparation(user.id,game.id);}
 }

 await api.cardSets.writeCardSet(user.id,{gameId:game.id,expectedSeriesId:seriesId,revision:prep.revision,requestId:randomUUID(),operation:'extra',roundId:prep.rounds[0].id,wildcard:true,count:12,config:{version:3,format:'SRA3',defaultSheets:1,rounds:prep.rounds.map(r=>({id:r.id,selected:false,sheets:null})),wildcards:12}});
 prep=await api.readPreparation(user.id,game.id);
 const [wildcard]=await prisma.$queryRaw<{id:string;cardCode:string;cells:number[][]}[]>`SELECT c.id,c.public_code AS "cardCode",c.cells FROM pubquiz.bingo_cards c JOIN pubquiz.bingo_wildcard_series w ON w.series_id=c.series_id WHERE w.game_id=${game.id}::uuid ORDER BY c.ordinal LIMIT 1`;
 assert.ok(wildcard?.cardCode);
 const ceremony=await prisma.$transaction(tx=>api.ceremony.readCeremony(tx,game.id));await api.ceremony.writeCeremony(user.id,game.id,ceremony.revision,{kind:'configure',config:{...ceremony.config,prizes:['Reisegutschein','Abendessen','Überraschung']}});
 phase='START';
 const run=await api.events.startEventRun(user.id,{gameId:game.id,expectedSeriesId:seriesId,preparationRevision:prep.revision,requestId:randomUUID()},{automaticPresentation:true});
 const live=(await api.events.readEventModeration(user.id,game.id,run.runId)).live!,card=live.cards[0],diag=card.cells.map((row,n)=>row[n]).filter((n):n is number=>n!==null),numbers=diag.slice(0,-1);
 for(let n=1;n<=75&&numbers.length<8;n++)if(!numbers.includes(n)&&!diag.includes(n)&&evaluateCard(card.cells,[...numbers,n]).lines.length===0)numbers.push(n);
 assert.equal(numbers.length,8);numbers.push(diag.at(-1)!);assert.ok(evaluateCard(card.cells,numbers).lines.includes('DIAGONAL_DOWN'));
 mkdirSync('.artifacts/bingo-live-hosted',{recursive:true});writeFileSync('.artifacts/bingo-live-hosted/fixture.json',JSON.stringify({gameId:game.id,runId:run.runId,sha:process.env.DEPLOYMENT_SHA,wildcard,cardCode:card.shortCode??card.code,cardId:card.id,numbers,rounds:prep.rounds.map(r=>({id:r.id,label:r.label}))},null,2));
 console.info('Only new synthetic six-round Bingo live-moderation fixture prepared; real repositories and permissions used.');
}finally{await prisma.$disconnect();}

}
void main().catch((error:unknown)=>{const code=error&&typeof error==='object'&&'code'in error&&typeof error.code==='string'&&/^[A-Z0-9_]+$/.test(error.code)?error.code:'UNVERIFIED';console.error(`BINGO_LIVE_PREVIEW_FIXTURE_FAILED; phase=${phase}; code=${code}`);process.exitCode=1;});
