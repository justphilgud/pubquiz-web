import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Prisma,PrismaClient} from '@/app/generated/prisma/client';
import {PrismaPg} from '@prisma/adapter-pg';
import {systemPrintTemplates} from '@/app/bingo/preparation/printTemplates';
import {initialMatchingEntries,parseMatchingSet} from '@/app/bingo/preparation/matching';
import approved from '@/app/bingo/preparation/fixtures/bingloeckchen-approved-card-terms.json';
type Api=typeof import('@/app/bingo/eventCreation.server')&typeof import('@/app/bingo/preparation/cardSetRead.server')&typeof import('@/app/bingo/preparation/cardSetRepository.server')&typeof import('@/app/bingo/preparation/termRepository.server')&typeof import('@/app/bingo/preparation/printDesignRepository.server');
let prisma:PrismaClient|undefined;
let phase='CONTEXT';

export async function numericPreviewApi(database:PrismaClient):Promise<Api>{
 // Same CLI harness as the existing PostgreSQL acceptance suite: only the
 // framework marker is empty. Real repositories and fresh authorization execute.
 const bundle=await build({stdin:{contents:"export * from './app/bingo/eventCreation.server';export * from './app/bingo/preparation/cardSetRead.server';export * from './app/bingo/preparation/cardSetRepository.server';export * from './app/bingo/preparation/termRepository.server';export * from './app/bingo/preparation/printDesignRepository.server';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'synthetic-review-runtime',setup(b){b.onResolve({filter:/^(server-only|@\/app\/lib\/prisma|@\/app\/generated\/prisma\/client)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='server-only'?'':a.path.includes('generated')?'export const Prisma=globalThis.prismaRuntime;':'export const prisma=globalThis.fixture;'}));}}]});
 const runtime={exports:{}};new Function('module','exports','require','globalThis',bundle.outputFiles[0].text)(runtime,runtime.exports,createRequire(import.meta.url),Object.assign(Object.create(globalThis),{fixture:database,prismaRuntime:Prisma}));
 return runtime.exports as Api;
}
async function main(){
 assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.ok(['codex/bingo-pdf-numeric-wildcards','codex/bingo-print-clarity'].includes(process.env.DEPLOYMENT_BRANCH??''));
 const url=new URL(process.env.DATABASE_URL!);assert.equal(url.pathname,'/bingo_evening_review');assert.ok(['ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech','ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech'].includes(url.hostname));
 phase='BUNDLE';prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url.toString()}),transactionOptions:{timeout:60000}});
 const {createBingoEvent,readCardSet,writeCardSet,writeRoundTerms,readPrintDesign,savePrintDesign}=await numericPreviewApi(prisma);
 const account=JSON.parse(process.env.BINGO_EVENING_ACCOUNTS!);assert.ok(account.email.endsWith('@example.invalid'));
 phase='EXISTING_SYNTHETIC_ACCOUNT';
 const user=await prisma.users.findUniqueOrThrow({where:{email:account.email}});
 const series=await prisma.eventreihen.findFirstOrThrow({where:{ist_archiviert:false,eventarten:{some:{eventart:'BINGO',ist_freigeschaltet:true}}},orderBy:{eventreihe_id:'asc'},select:{eventreihe_id:true}});
 const seriesId=series.eventreihe_id;
 phase='CREATE_SYNTHETIC_EVENING';
 const created=await createBingoEvent(user.id,{seriesId,title:`Bingo-Druckabnahme · 720 Karten und Zahlen-Wildcards · ${randomUUID().slice(0,8)}`,date:'2031-12-01',time:'19:00',roundCount:6,defaultSheets:10,requestId:randomUUID()});
 let view=await readCardSet(user.id,created.id);
 const settings=structuredClone(systemPrintTemplates().find(t=>t.id==='bingo-print-lovd-phil-gud')!.config.bingoPrint!);
 settings.layout={version:4,format:'SRA3_TWELVE',cardProfile:'A4_FOUR',textFont:'OSWALD'};
 const target={kind:'BINGO',id:created.id},design=await readPrintDesign(user.id,target);
 phase='PRINT_DESIGN';
 await savePrintDesign(user.id,{target,expectedStateHash:design.stateHash,config:settings});
 const themes=Object.values(approved);
 phase='THEMES';
 for(const [i,index] of [2,5].entries()){
  view=await readCardSet(user.id,created.id);
  const terms=parseMatchingSet({version:2,name:i===0?'Weihnachtsbingo':'Film und Musik',publication:'HIDDEN',special:{motto:i===0?'Weihnachten':'Film und Musik',delaySeconds:3,imageSeconds:20},entries:initialMatchingEntries({entries:themes[i].map(e=>({number:e.number,text:e.printed}))})});
  await writeRoundTerms(user.id,{gameId:created.id,roundId:view.rounds[index].id,revision:view.revision,config:terms});
 }
 view=await readCardSet(user.id,created.id);
 const plan={version:3,format:'SRA3',defaultSheets:10,rounds:view.rounds.map(r=>({id:r.id,selected:true,sheets:null})),wildcards:0};
 phase='PREPARE_720';
 const first=await writeCardSet(user.id,{gameId:created.id,expectedSeriesId:seriesId,revision:view.revision,config:plan,requestId:randomUUID(),operation:'prepare'});
 view=await readCardSet(user.id,created.id);
 phase='PREPARE_840';
 const second=await writeCardSet(user.id,{gameId:created.id,expectedSeriesId:seriesId,revision:view.revision,config:{...plan,wildcards:120},requestId:randomUUID(),operation:'prepare'});
 const final=await readCardSet(user.id,created.id);assert.ok(final.rounds.every(r=>r.stock===120));assert.equal(final.numericWildcardStock,120);
 mkdirSync('.artifacts/bingo-numeric-hosted',{recursive:true});
 writeFileSync('.artifacts/bingo-numeric-hosted/fixture.json',JSON.stringify({gameId:created.id,set720:first.setId,set840:second.setId,sha:process.env.DEPLOYMENT_SHA,rounds:final.rounds.map(r=>({id:r.id,special:r.special,stock:r.stock}))},null,2));
 console.info('Only synthetic PR205 fixture prepared: six times 120 cards, two themes, 120 numeric wildcards.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)void main().catch((error:unknown)=>{const code=error&&typeof error==='object'&&'code'in error&&typeof error.code==='string'&&/^[A-Z0-9_]+$/.test(error.code)?error.code:'UNVERIFIED';console.error(`BLOCKED: synthetic numeric wildcard fixture; phase=${phase}; code=${code}`);process.exitCode=1;}).finally(()=>prisma?.$disconnect());
