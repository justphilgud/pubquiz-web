import {previewFixtureError} from './preview-fixture-error';
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {initialMatchingEntries} from '@/app/bingo/preparation/matching';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {Prisma,PrismaClient} from '@/app/generated/prisma/client';
import {PrismaPg} from '@prisma/adapter-pg';
let phase='CONTEXT';
async function main(){
const branch='codex/bingo-ui-media-import';
assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.equal(process.env.DEPLOYMENT_BRANCH,branch);
const url=new URL(process.env.DATABASE_URL!);assert.equal(url.pathname,'/bingo_evening_review');assert.ok(['ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech','ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech'].includes(url.hostname));
// Match the existing numeric Preview fixture budget for cross-region setup reads.
const prisma=new PrismaClient({adapter:new PrismaPg({connectionString:url.toString()}),transactionOptions:{timeout:60000}});
try{
 const bundle=await build({stdin:{contents:"export * from './app/bingo/eventCreation.server';export * from './app/games/gameDraftRepository.server';export * from './app/bingo/preparation/repository.server';export * as terms from './app/bingo/preparation/termRepository.server';export * as matching from './app/bingo/matching/repository.server';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'review-only',setup(b){b.onResolve({filter:/^(server-only|@\/app\/lib\/prisma|@\/app\/generated\/prisma\/client)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:a.path==='server-only'?'':a.path.includes('generated')?'export const Prisma=globalThis.prismaRuntime;':'export const prisma=globalThis.fixture;'}));}}]});
 const runtime={exports:{}};new Function('module','exports','require','globalThis',bundle.outputFiles[0].text)(runtime,runtime.exports,createRequire(import.meta.url),Object.assign(Object.create(globalThis),{fixture:prisma,prismaRuntime:Prisma}));
 const api=runtime.exports as typeof import('@/app/bingo/eventCreation.server')&typeof import('@/app/games/gameDraftRepository.server')&typeof import('@/app/bingo/preparation/repository.server')&{terms:typeof import('@/app/bingo/preparation/termRepository.server');matching:typeof import('@/app/bingo/matching/repository.server')};
 phase='ACCOUNT';
 const account=JSON.parse(process.env.BINGO_EVENING_ACCOUNTS!);assert.ok(account.email.endsWith('@example.invalid'));const user=await prisma.users.findUniqueOrThrow({where:{email:account.email}});
 const choices=await prisma.$transaction(tx=>api.gameSeriesForActor(tx,user.id,'BINGO'));
 const series=choices.find(choice=>choice.canCreate);assert.ok(series,'SYNTHETIC_ACCOUNT_HAS_NO_CREATABLE_SERIES');const seriesId=series.id;
 phase='READ_ONLY_SCHEMA_AND_LOCK_PRIVILEGES';
 const privileges=await prisma.$queryRaw`SELECT to_regclass('pubquiz.bingo_event_creation_requests') IS NOT NULL AS creation_table, has_table_privilege(current_user,'pubquiz.users','UPDATE') AS users_lock, has_table_privilege(current_user,'pubquiz.benutzer_reihenrollen','UPDATE') AS series_roles_lock, has_table_privilege(current_user,'pubquiz.benutzer_rollenzuweisungen','UPDATE') AS global_roles_lock, has_table_privilege(current_user,'pubquiz.eventreihen','UPDATE') AS series_lock`;
 console.info('BINGO_UI_REVIEW_CAPABILITIES '+JSON.stringify(privileges));
 phase='CREATE_EVENT';
 const game=await api.createBingoEvent(user.id,{seriesId,title:'Bingo UI · synthetische Abnahme '+randomUUID().slice(0,8),date:'2032-12-01',time:'',roundCount:1,requestId:randomUUID()});
 phase='READ_PREPARATION';
 const prep=await api.readPreparation(user.id,game.id),round=prep.rounds[0],assetId=randomUUID(),revision='a'.repeat(64);
 const bytes=await sharp({create:{width:48,height:48,channels:3,background:'#F6C4DC'}}).png().toBuffer(),hash=createHash('sha256').update(bytes).digest('hex');
 phase='ATTACH_SYNTHETIC_ASSET';
 await prisma.$executeRaw`INSERT INTO pubquiz.bingo_matching_assets(id,game_id,source_question_id,source_media_id,source_revision,kind,variant,content_type,sha256,answers,content) VALUES(${assetId}::uuid,${game.id}::uuid,1,1,${revision},'IMAGE','pixel_stage_2_image','image/png',${hash},'[]'::jsonb,${bytes})`;
 const entries:import('@/app/bingo/preparation/matching').MatchingEntry[]=initialMatchingEntries(null).map(e=>({...e,text:'QA Begriff '+e.number,keepNumber:false,sameText:false,presentation:{kind:'TEXT' as const,text:'QA Begriff '+e.number},answerType:'PERSON' as const}));
 entries[0]={...entries[0],presentation:{kind:'MEDIA',source:{questionId:1,mediaId:1,revision,assetId,kind:'IMAGE',variant:'pixel_stage_2_image'}}} as typeof entries[number];
 phase='WRITE_SYNTHETIC_MATCHING';
 await api.matching.writeMatching(user.id,{gameId:game.id,roundId:round.id,revision:prep.revision,config:{version:2,name:'Film und Musik · QA',publication:'HIDDEN',special:{motto:'Nur synthetisch',delaySeconds:0,imageSeconds:20},entries}});
 mkdirSync('.artifacts/bingo-ui-preview',{recursive:true});writeFileSync('.artifacts/bingo-ui-preview/fixture.json',JSON.stringify({gameId:game.id,roundId:round.id,sha:process.env.DEPLOYMENT_SHA,expectedComplete:1,expectedOpen:74},null,2));
 console.info('Created only a new synthetic UI fixture in the exact isolated review database.');
}finally{await prisma.$disconnect();}
}
void main().catch((error:unknown)=>{console.error('BINGO_UI_FIXTURE_FAILED; phase='+phase+'; '+JSON.stringify(previewFixtureError(error)));process.exitCode=1;});
