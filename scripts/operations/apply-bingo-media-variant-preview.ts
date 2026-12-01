import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Client} from 'pg';
import {ensureReviewQuizMode} from './bingo-ui-review-quiz-mode';
import {validateDeploymentEnvironment} from '../validate-deployment-environment';
import {MEDIA_VARIANT_SQL,MEDIA_VARIANT_MIGRATION} from './bingo-media-variant-release-plan';
import {NEW_VARIANT_CHECK,OLD_VARIANT_CHECK,VARIANT_CONSTRAINT} from './bingo-media-variant-release-delta';

export function mediaVariantPreviewConnection(env:Record<string,string|undefined>){
 assert.equal(env.GITHUB_ACTIONS,'true');assert.equal(env.DEPLOYMENT_BRANCH,'codex/bingo-ui-media-import');assert.equal(env.DEPLOYMENT_ENV,'preview');
 assert.equal(env.DEPLOYMENT_EVENT,'workflow_dispatch');assert.equal(env.DEPLOYMENT_REF,'refs/heads/codex/bingo-ui-media-import');
 validateDeploymentEnvironment({deploymentEnvironment:env.DEPLOYMENT_ENV,deploymentEvent:env.DEPLOYMENT_EVENT,deploymentRef:env.DEPLOYMENT_REF,deploymentRepository:env.DEPLOYMENT_REPOSITORY,databaseUrl:env.DATABASE_URL,expectedDatabaseHost:env.EXPECTED_DATABASE_HOST,expectedDatabaseName:env.EXPECTED_DATABASE_NAME,expectedDatabaseBranch:env.EXPECTED_DATABASE_BRANCH});
 const direct=new URL(env.DATABASE_URL!);direct.hostname=direct.hostname.replace('-pooler.','.');
 assert.equal(direct.hostname,'ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech');assert.equal(direct.pathname,'/bingo_evening_review');return direct.toString();
}
async function main(){
 const connectionString=mediaVariantPreviewConnection(process.env);
 assert.equal(readFileSync(`prisma/migrations/${MEDIA_VARIANT_MIGRATION}/migration.sql`,'utf8').replaceAll('\r\n','\n'),MEDIA_VARIANT_SQL);
 const db=new Client({connectionString});await db.connect();
 try{
  await db.query("BEGIN;SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s'");
  assert.equal((await db.query('SELECT current_database() name')).rows[0].name,'bingo_evening_review');
  await ensureReviewQuizMode(db);
  await db.query('LOCK TABLE pubquiz.bingo_matching_assets IN ACCESS EXCLUSIVE MODE');
  const definition=async()=>{const result=await db.query("SELECT pg_get_constraintdef(oid) definition FROM pg_constraint WHERE conrelid='pubquiz.bingo_matching_assets'::regclass AND conname=$1",[VARIANT_CONSTRAINT]);assert.equal(result.rowCount,1);return result.rows[0].definition as string;};
  const before=await definition();assert.ok([OLD_VARIANT_CHECK,NEW_VARIANT_CHECK].includes(before));
  const digest=async()=>(await db.query("SELECT md5(coalesce(jsonb_agg(to_jsonb(a) ORDER BY id)::text,'null')) digest FROM pubquiz.bingo_matching_assets a")).rows[0].digest;
  const original=await digest();
  if(before===OLD_VARIANT_CHECK)await db.query(MEDIA_VARIANT_SQL.replace(/^BEGIN;\s*/,'').replace(/COMMIT;\s*$/,''));
  assert.equal(await definition(),NEW_VARIANT_CHECK);assert.equal(await digest(),original);
  await db.query('COMMIT');console.info('Exact isolated media-variant constraint verified; all existing assets preserved.');
 }catch(error){await db.query('ROLLBACK').catch(()=>undefined);throw error;}finally{await db.end();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)void main().catch(()=>{console.error('BLOCKED: isolated media-variant migration failed; no deployment.');process.exitCode=1;});
