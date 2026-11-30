import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {Client} from 'pg';
import {validateDeploymentEnvironment} from '../validate-deployment-environment';
import {NUMERIC_WILDCARD_SQL,NUMERIC_WILDCARD_MIGRATION} from './bingo-numeric-wildcard-release-plan';
import legacy from './schema-reference/bingo-card-set-routines.json';
import current from './schema-reference/bingo-numeric-wildcard-routines.json';

export function numericWildcardPreviewConnection(env:Record<string,string|undefined>){
 assert.equal(env.GITHUB_ACTIONS,'true');assert.equal(env.DEPLOYMENT_BRANCH,'codex/bingo-pdf-numeric-wildcards');assert.equal(env.DEPLOYMENT_ENV,'preview');
 assert.equal(env.DEPLOYMENT_EVENT,'workflow_dispatch');
 assert.equal(env.DEPLOYMENT_REF,'refs/heads/codex/bingo-pdf-numeric-wildcards');
 validateDeploymentEnvironment({deploymentEnvironment:'preview',deploymentEvent:env.DEPLOYMENT_EVENT,deploymentRef:env.DEPLOYMENT_REF,deploymentRepository:env.DEPLOYMENT_REPOSITORY,databaseUrl:env.DATABASE_URL,expectedDatabaseHost:env.EXPECTED_DATABASE_HOST,expectedDatabaseName:env.EXPECTED_DATABASE_NAME,expectedDatabaseBranch:env.EXPECTED_DATABASE_BRANCH});
 const direct=new URL(env.DATABASE_URL!);direct.hostname=direct.hostname.replace('-pooler.','.');
 assert.equal(direct.hostname,'ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech');return direct.toString();
}
async function main(){
 const connectionString=numericWildcardPreviewConnection(process.env);
 assert.equal(readFileSync(`prisma/migrations/${NUMERIC_WILDCARD_MIGRATION}/migration.sql`,'utf8').replaceAll('\r\n','\n'),NUMERIC_WILDCARD_SQL);
 const db=new Client({connectionString});await db.connect();
 const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
 try{
  await db.query('BEGIN');await db.query("SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='30s'");
  assert.equal((await db.query('SELECT current_database() AS name')).rows[0].name,'bingo_evening_review');
  await db.query('LOCK TABLE pubquiz.bingo_wildcard_series IN ACCESS EXCLUSIVE MODE');
  const hasScope=(await db.query("SELECT count(*)::int n FROM information_schema.columns WHERE table_schema='pubquiz' AND table_name='bingo_wildcard_series' AND column_name='scope'")).rows[0].n===1;
  const routines=async()=>{const rows=(await db.query("SELECT p.proname AS name,p.prosrc AS source,p.prosecdef AS definer FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='pubquiz' AND p.proname IN ('bingo_wildcard_target','bingo_wildcard_final_round')")).rows;assert.equal(rows.length,2);return rows;};
  const verify=async(expected:typeof current)=>{for(const row of await routines()){assert.equal(row.definer,false);assert.equal(hash(row.source.replaceAll('\r\n','\n')),expected.routines.find(r=>r.name===row.name)?.sourceSha256);}};
  await verify(hasScope?current:legacy);
  const digest=async()=>(await db.query("SELECT md5(coalesce(jsonb_agg(to_jsonb(w)-'scope' ORDER BY series_id)::text,'null')) AS digest FROM pubquiz.bingo_wildcard_series w")).rows[0].digest;
  const before=await digest();
  if(!hasScope)await db.query(NUMERIC_WILDCARD_SQL.replace(/^BEGIN;\s*/,'').replace(/COMMIT;\s*$/,''));
  await verify(current);assert.equal(await digest(),before);
  if(!hasScope)assert.equal((await db.query("SELECT count(*)::int n FROM pubquiz.bingo_wildcard_series WHERE scope<>'FINAL'")).rows[0].n,0);
  await db.query('COMMIT');console.info('Exact synthetic Numeric-Wildcard migration verified; existing card data preserved.');
 }catch(error){await db.query('ROLLBACK').catch(()=>undefined);throw error;}finally{await db.end();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)void main().catch(()=>{console.error('BLOCKED: isolated numeric wildcard Preview migration failed; no deployment.');process.exitCode=1;});
