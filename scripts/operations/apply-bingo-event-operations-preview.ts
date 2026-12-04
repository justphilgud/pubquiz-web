import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Client} from 'pg';
import {validateDeploymentEnvironment} from '../validate-deployment-environment';
import {EVENT_OPERATIONS_SQL,EVENT_OPERATIONS_MIGRATION} from './bingo-event-operations-release-plan';
export function eventOperationsPreviewConnection(env:Record<string,string|undefined>){
 assert.equal(env.GITHUB_ACTIONS,'true');assert.equal(env.DEPLOYMENT_BRANCH,'codex/bingo-event-operations');assert.equal(env.DEPLOYMENT_ENV,'preview');
 assert.equal(env.DEPLOYMENT_EVENT,'workflow_dispatch');assert.equal(env.DEPLOYMENT_REF,'refs/heads/codex/bingo-event-operations');
 validateDeploymentEnvironment({deploymentEnvironment:env.DEPLOYMENT_ENV,deploymentEvent:env.DEPLOYMENT_EVENT,deploymentRef:env.DEPLOYMENT_REF,deploymentRepository:env.DEPLOYMENT_REPOSITORY,databaseUrl:env.DATABASE_URL,expectedDatabaseHost:env.EXPECTED_DATABASE_HOST,expectedDatabaseName:env.EXPECTED_DATABASE_NAME,expectedDatabaseBranch:env.EXPECTED_DATABASE_BRANCH});
 const direct=new URL(env.DATABASE_URL!);direct.hostname=direct.hostname.replace('-pooler.','.');
 assert.equal(direct.hostname,'ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech');assert.equal(direct.pathname,'/bingo_evening_review');return direct.toString();
}
async function main(){
 const connectionString=eventOperationsPreviewConnection(process.env);
 assert.equal(readFileSync(`prisma/migrations/${EVENT_OPERATIONS_MIGRATION}/migration.sql`,'utf8').replaceAll('\r\n','\n'),EVENT_OPERATIONS_SQL);
 const db=new Client({connectionString});await db.connect();
 try{
  await db.query("BEGIN;SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s';SELECT pg_advisory_xact_lock(860013,1)");
  assert.equal((await db.query('SELECT current_database() name')).rows[0].name,'bingo_evening_review');
  const cards=async()=>(await db.query("SELECT count(*)::int AS count,encode(sha256(convert_to(coalesce(string_agg(to_jsonb(c)::text,'' ORDER BY id),''),'UTF8')),'hex') AS hash FROM pubquiz.bingo_cards c")).rows[0];
  const beforeCards=await cards();
  const columns=async()=>(await db.query("SELECT table_name,column_name,data_type,is_nullable FROM information_schema.columns WHERE table_schema='pubquiz' AND ((table_name='game_drafts' AND column_name='public_id') OR (table_name='eventreihen' AND column_name='veranstaltungsort') OR (table_name='game_public_events' AND column_name='image_url')) ORDER BY table_name,column_name")).rows;
  const before=await columns();
  if(before.length===0)await db.query(EVENT_OPERATIONS_SQL.replace(/^BEGIN;\s*/,'').replace(/COMMIT;\s*$/,''));
  else assert.equal(before.length,3,'Partial schema: refuse an improvised repair');
  assert.deepEqual(await columns(),[{table_name:'eventreihen',column_name:'veranstaltungsort',data_type:'character varying',is_nullable:'YES'},{table_name:'game_drafts',column_name:'public_id',data_type:'integer',is_nullable:'NO'},{table_name:'game_public_events',column_name:'image_url',data_type:'character varying',is_nullable:'YES'}]);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM pg_indexes WHERE schemaname='pubquiz' AND indexname='game_drafts_public_id_key'")).rows[0].n,1);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM pg_constraint WHERE conrelid='pubquiz.game_drafts'::regclass AND conname='game_drafts_public_id_positive' AND convalidated")).rows[0].n,1);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM pubquiz.game_drafts WHERE public_id IS NULL OR public_id<1")).rows[0].n,0);
  assert.deepEqual(await cards(),beforeCards,'Existing synthetic cards remain unchanged');
  await db.query('COMMIT');console.info('Exact isolated event-operations schema verified. No Production access or data consolidation.');
 }catch(error){await db.query('ROLLBACK').catch(()=>undefined);throw error;}finally{await db.end();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)void main().catch(()=>{console.error('BLOCKED: isolated event-operations migration failed; no deployment.');process.exitCode=1;});
