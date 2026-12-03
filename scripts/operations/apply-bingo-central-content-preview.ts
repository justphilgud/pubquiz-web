import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Client} from 'pg';
import {validateDeploymentEnvironment} from '../validate-deployment-environment';
import {CENTRAL_CONTENT_SQL,CENTRAL_CONTENT_MIGRATION} from './bingo-central-content-release-plan';
export function centralContentPreviewConnection(env:Record<string,string|undefined>){
 assert.equal(env.GITHUB_ACTIONS,'true');assert.equal(env.DEPLOYMENT_BRANCH,'codex/bingo-central-content');assert.equal(env.DEPLOYMENT_ENV,'preview');
 assert.equal(env.DEPLOYMENT_EVENT,'workflow_dispatch');assert.equal(env.DEPLOYMENT_REF,'refs/heads/codex/bingo-central-content');
 validateDeploymentEnvironment({deploymentEnvironment:env.DEPLOYMENT_ENV,deploymentEvent:env.DEPLOYMENT_EVENT,deploymentRef:env.DEPLOYMENT_REF,deploymentRepository:env.DEPLOYMENT_REPOSITORY,databaseUrl:env.DATABASE_URL,expectedDatabaseHost:env.EXPECTED_DATABASE_HOST,expectedDatabaseName:env.EXPECTED_DATABASE_NAME,expectedDatabaseBranch:env.EXPECTED_DATABASE_BRANCH});
 const direct=new URL(env.DATABASE_URL!);direct.hostname=direct.hostname.replace('-pooler.','.');
 assert.equal(direct.hostname,'ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech');assert.equal(direct.pathname,'/bingo_evening_review');return direct.toString();
}
async function main(){
 const connectionString=centralContentPreviewConnection(process.env);
 assert.equal(readFileSync(`prisma/migrations/${CENTRAL_CONTENT_MIGRATION}/migration.sql`,'utf8').replaceAll('\r\n','\n'),CENTRAL_CONTENT_SQL);
 const db=new Client({connectionString});await db.connect();
 try{
  await db.query("BEGIN;SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s';SELECT pg_advisory_xact_lock(860013,1)");
  assert.equal((await db.query('SELECT current_database() name')).rows[0].name,'bingo_evening_review');
  const before=await db.query("SELECT to_regclass('pubquiz.bingo_content_assignments')::text AS assignments,to_regclass('pubquiz.game_public_events')::text AS public_events");
  if(!before.rows[0].assignments&&!before.rows[0].public_events)await db.query(CENTRAL_CONTENT_SQL.replace(/^BEGIN;\s*/,'').replace(/COMMIT;\s*$/,''));
  else assert.ok(before.rows[0].assignments&&before.rows[0].public_events,'Partial schema: refuse an improvised repair');
  const fields=(await db.query("SELECT table_name,column_name,data_type,is_nullable FROM information_schema.columns WHERE table_schema='pubquiz' AND ((table_name='game_drafts' AND column_name IN ('archived_at','is_content_workspace')) OR (table_name='bingo_round_templates' AND column_name='duplicate_of')) ORDER BY table_name,column_name")).rows;
  assert.deepEqual(fields,[{table_name:'bingo_round_templates',column_name:'duplicate_of',data_type:'uuid',is_nullable:'YES'},{table_name:'game_drafts',column_name:'archived_at',data_type:'timestamp with time zone',is_nullable:'YES'},{table_name:'game_drafts',column_name:'is_content_workspace',data_type:'boolean',is_nullable:'NO'}]);
  const indexes=(await db.query("SELECT indexname FROM pg_indexes WHERE schemaname='pubquiz' AND indexname IN ('bingo_one_content_workspace','bingo_content_one_active_round','bingo_content_one_evening_reference')")).rows;assert.equal(indexes.length,3);
  await db.query('COMMIT');console.info('Exact isolated central-content schema verified. No Production access or data consolidation.');
 }catch(error){await db.query('ROLLBACK').catch(()=>undefined);throw error;}finally{await db.end();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)void main().catch(()=>{console.error('BLOCKED: isolated central-content migration failed; no deployment.');process.exitCode=1;});
