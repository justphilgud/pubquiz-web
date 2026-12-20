import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {Client} from 'pg';
import {validateDeploymentEnvironment} from '../validate-deployment-environment';
import {REUSABLE_MIGRATION,REUSABLE_SQL,verifyReusableCardSetsPlan} from './bingo-reusable-card-sets-release-plan';
import {migrationFiles} from './production-preflight';

async function main(){
 const env=process.env,branch='codex/bingo-evening-2027-01-ux';
 assert.equal(env.GITHUB_ACTIONS,'true');
 assert.equal(env.DEPLOYMENT_BRANCH,branch);
 assert.equal(env.DEPLOYMENT_REF,'refs/heads/'+branch);
 assert.equal(env.DEPLOYMENT_ENV,'preview');
 assert.equal(env.DEPLOYMENT_EVENT,'workflow_dispatch');
 validateDeploymentEnvironment({deploymentEnvironment:env.DEPLOYMENT_ENV,deploymentEvent:env.DEPLOYMENT_EVENT,deploymentRef:env.DEPLOYMENT_REF,deploymentRepository:env.DEPLOYMENT_REPOSITORY,databaseUrl:env.DATABASE_URL,expectedDatabaseHost:env.EXPECTED_DATABASE_HOST,expectedDatabaseName:env.EXPECTED_DATABASE_NAME,expectedDatabaseBranch:env.EXPECTED_DATABASE_BRANCH});
 const url=new URL(env.DATABASE_URL!);
 url.hostname=url.hostname.replace('-pooler.','.');
 assert.equal(url.hostname,'ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech');assert.equal(url.pathname,'/bingo_evening_review');
 const candidate=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();assert.equal(candidate,env.DEPLOYMENT_SHA);
 const plan=JSON.parse(readFileSync('release/plan.json','utf8')),baseline=plan.baselineSha;
 const read=(revision:string,path:string)=>execFileSync('git',['show',revision+':'+path],{encoding:'utf8'});
 verifyReusableCardSetsPlan(plan,baseline,candidate,migrationFiles(baseline),migrationFiles(candidate),read(baseline,'prisma/schema.prisma'),read(candidate,'prisma/schema.prisma'));
 assert.equal(read(candidate,'prisma/migrations/'+REUSABLE_MIGRATION+'/migration.sql'),REUSABLE_SQL);
 const db=new Client({connectionString:url.toString()});await db.connect();
 try{
  await db.query("BEGIN;SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s';SELECT pg_advisory_xact_lock(860013,1)");
  assert.equal((await db.query('SELECT current_database() name')).rows[0].name,'bingo_evening_review');
  const digest=async()=>(await db.query("SELECT md5(coalesce(string_agg(to_jsonb(c)::text,'' ORDER BY id),'')) AS cards FROM pubquiz.bingo_cards c")).rows[0].cards;
  const before=await digest();
  const shape=async()=>(await db.query("SELECT count(*)::int n FROM information_schema.columns WHERE table_schema='pubquiz' AND table_name='bingo_round_series' AND column_name IN ('active_from','active_to')")).rows[0].n;
  const columns=await shape();
  if(columns===0)await db.query(REUSABLE_SQL.replace(/^BEGIN;\s*/,'').replace(/COMMIT;\s*$/,''));
  else assert.equal(columns,2,'Partial schema: refuse repair');
  assert.equal(await shape(),2);
  assert.equal((await db.query("SELECT count(*)::int n FROM pg_constraint WHERE conname IN ('bingo_reuse_range','bingo_round_series_series_id_fkey','bingo_event_round_cards_series_id_fkey') AND convalidated")).rows[0].n,3);
  assert.equal((await db.query("SELECT count(*)::int n FROM pg_trigger WHERE tgname IN ('bingo_frozen_reusable_card','bingo_reuse_game_scope') AND tgenabled='O'")).rows[0].n,2);
  assert.equal(await digest(),before);
  await db.query('COMMIT');
 }catch(error){await db.query('ROLLBACK').catch(()=>undefined);throw error;}finally{await db.end();}
 console.info('Exact reusable card schema verified in synthetic Review database.');
}
void main().catch(()=>{console.error('BLOCKED: isolated reusable card migration failed');process.exitCode=1;});
