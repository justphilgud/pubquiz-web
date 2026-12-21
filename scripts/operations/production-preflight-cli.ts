import {videoTemplateDeltaEvidence,VIDEO_MIGRATION} from './bingo-video-template-release-plan';
import {reusableCardSetsDeltaEvidence,REUSABLE_MIGRATION} from './bingo-reusable-card-sets-release-plan';
import {eventOperationsDeltaEvidence,EVENT_OPERATIONS_MIGRATION} from './bingo-event-operations-release-plan';
import {centralContentDeltaEvidence,CENTRAL_CONTENT_MIGRATION} from './bingo-central-content-release-plan';
import {mediaVariantDeltaEvidence,MEDIA_VARIANT_MIGRATION} from './bingo-media-variant-release-plan';
import {sheetCodeDeltaEvidence,SHEET_CODE_MIGRATION} from './bingo-sheet-code-release-plan';
import {numericWildcardDeltaEvidence,NUMERIC_WILDCARD_MIGRATION} from './bingo-numeric-wildcard-release-plan';
import {cardSetDeltaEvidence,CARD_SET_MIGRATION} from './bingo-card-set-release-plan';
import {colorDeltaEvidence,COLOR_MIGRATION} from './bingo-color-release-plan';
import {featureReleaseProof,completeFeatureHistory} from './feature-release-plan';
import {approvedBingoPlan,assertBingoManifest} from "./production-preflight-bingo-plan";
import { execFileSync } from "node:child_process";
import { appendFileSync, writeFileSync, readFileSync } from "node:fs";
import { initRepositoryEvidence, inventoryFromGit } from "./production-preflight-diagnostics";
import { assertPreflightContext, gate, migrationFiles, readProductionDeployment, readProductionMigrations } from "./production-preflight";
import { approvedPreflightPlan, approvedNoDeltaPreflightPlan, assertNoDeltaManifest, hasCompleteNoDeltaHistory } from "./production-preflight-plan";

async function main() {
  assertPreflightContext(process.env);
  if (!/^[a-f0-9]{40}$/.test(process.env.RELEASE_CANDIDATE_SHA ?? "") || !/^[a-f0-9]{40}$/.test(process.env.EXPECTED_PRODUCTION_SHA ?? "")) throw new Error("INVALID_SHA");
  const feature=await featureReleaseProof(process.env.EXPECTED_PRODUCTION_SHA!,process.env.RELEASE_CANDIDATE_SHA!);
  if (!feature && !approvedBingoPlan(process.env.EXPECTED_PRODUCTION_SHA!,process.env.RELEASE_CANDIDATE_SHA!) && !approvedPreflightPlan(process.env.EXPECTED_PRODUCTION_SHA!, process.env.RELEASE_CANDIDATE_SHA!) &&
      !approvedNoDeltaPreflightPlan(process.env.EXPECTED_PRODUCTION_SHA!, process.env.RELEASE_CANDIDATE_SHA!)) throw new Error("RELEASE_PLAN_UNAPPROVED");
  const mode = process.argv[2];
  let result;
  if (mode === "deployment" && process.env.PREFLIGHT_ENVIRONMENT === "production") {
    result = await readProductionDeployment({ token: process.env.VERCEL_TOKEN ?? "", project: process.env.VERCEL_PROJECT_ID ?? "",
      team: process.env.VERCEL_ORG_ID ?? "", alias: process.env.PRODUCTION_ALIAS ?? "", expectedSha: process.env.EXPECTED_PRODUCTION_SHA ?? "" });
  } else if (mode === "database" && process.env.PREFLIGHT_ENVIRONMENT === "operations-backup") {
    const candidate = process.env.RELEASE_CANDIDATE_SHA ?? "";
    const baseline = process.env.EXPECTED_PRODUCTION_SHA ?? "";
    migrationFiles(candidate); migrationFiles(baseline);
    if(approvedBingoPlan(baseline,candidate)){
      const schema=(revision:string)=>execFileSync("git",["show",`${revision}:prisma/schema.prisma`],{encoding:"utf8"});
      assertBingoManifest(baseline,candidate,migrationFiles(baseline),migrationFiles(candidate),schema(baseline),schema(candidate));
    }
    try { execFileSync("git", ["merge-base", "--is-ancestor", baseline, candidate]); }
    catch { result = { gate: gate("BLOCKED", "RELEASE_ANCESTRY_UNVERIFIED") }; }
    if(!result&&(feature?.kind==='BINGO_VIDEO_TEMPLATE'||feature?.kind==='BINGO_REUSABLE_CARD_SETS'||feature?.kind==='BINGO_EVENT_OPERATIONS'||feature?.kind==='BINGO_CENTRAL_CONTENT'||feature?.kind==='BINGO_MEDIA_VARIANTS'||feature?.kind==='BINGO_NUMERIC_WILDCARDS'||feature?.kind==='BINGO_SHEET_CODES'||feature?.kind==='BINGO_ROUND_COLOR'||feature?.kind==='BINGO_CARD_SET')){
      const cardSet=feature.kind==='BINGO_CARD_SET',validEvidence=feature.kind==='BINGO_VIDEO_TEMPLATE'?videoTemplateDeltaEvidence:feature.kind==='BINGO_REUSABLE_CARD_SETS'?reusableCardSetsDeltaEvidence:feature.kind==='BINGO_EVENT_OPERATIONS'?eventOperationsDeltaEvidence:feature.kind==='BINGO_CENTRAL_CONTENT'?centralContentDeltaEvidence:feature.kind==='BINGO_MEDIA_VARIANTS'?mediaVariantDeltaEvidence:feature.kind==='BINGO_NUMERIC_WILDCARDS'?numericWildcardDeltaEvidence:feature.kind==='BINGO_SHEET_CODES'?sheetCodeDeltaEvidence:cardSet?cardSetDeltaEvidence:colorDeltaEvidence,migration=feature.kind==='BINGO_VIDEO_TEMPLATE'?VIDEO_MIGRATION:feature.kind==='BINGO_REUSABLE_CARD_SETS'?REUSABLE_MIGRATION:feature.kind==='BINGO_EVENT_OPERATIONS'?EVENT_OPERATIONS_MIGRATION:feature.kind==='BINGO_CENTRAL_CONTENT'?CENTRAL_CONTENT_MIGRATION:feature.kind==='BINGO_MEDIA_VARIANTS'?MEDIA_VARIANT_MIGRATION:feature.kind==='BINGO_NUMERIC_WILDCARDS'?NUMERIC_WILDCARD_MIGRATION:feature.kind==='BINGO_SHEET_CODES'?SHEET_CODE_MIGRATION:cardSet?CARD_SET_MIGRATION:COLOR_MIGRATION,beforeCount=feature.migrationCount-1;
      const expected=JSON.parse(readFileSync('expected-schema.json','utf8'));
      if(JSON.stringify(expected.featureProof)!==JSON.stringify(feature)||!validEvidence(expected.deltaTest))throw Error('EXACT_DELTA_ARTIFACT_MISMATCH');
      const history=await readProductionMigrations(process.env.PRODUCTION_BACKUP_DATABASE_URL??'',migrationFiles(candidate),migrationFiles(baseline),{candidate:initRepositoryEvidence(candidate),baseline:initRepositoryEvidence(baseline),inventory:inventoryFromGit(baseline),expectedSchema:expected});
      const h=history as typeof history&{applied?:string[];pending?:string[];expected?:string[];migrationHistoryGate?:{status:string};databaseIdentityGate?:{status:string};privilegesGate?:{status:string};additionalDiagnostics?:{schemaGate?:{status:string}}};
      const schemaGate=h.additionalDiagnostics?.schemaGate??gate('BLOCKED','COLOR_SCHEMA_UNVERIFIED');
      const pending=JSON.stringify(h.pending)===JSON.stringify([migration])&&JSON.stringify(h.expected)===JSON.stringify([migration])&&h.applied?.length===beforeCount&&new Set(h.applied).size===beforeCount&&feature.manifest.slice(0,beforeCount).every(f=>h.applied?.includes(f.name));
      const expectedDeltaGate=gate(pending?'PASS':'BLOCKED','EXACT_FEATURE_DELTA_ONLY'),deltaGate=gate(validEvidence(expected.deltaTest)?'PASS':'BLOCKED','ISOLATED_FEATURE_DELTA_VERIFIED');
      const gates=[h.migrationHistoryGate,h.databaseIdentityGate,h.privilegesGate,schemaGate,expectedDeltaGate,deltaGate];
      result={...history,repositoryEvidence:feature,schemaGate,expectedDeltaGate,deltaGate,newInstallReplay:expected.newInstallReplay,gate:gate(gates.every(g=>g?.status==='PASS')?'PASS':'BLOCKED','EXACT_FEATURE_PLAN_CHECK')};
    }
    if (!result && feature) {
      if(JSON.stringify(JSON.parse(readFileSync('expected-schema.json','utf8')))!==JSON.stringify(feature))throw Error('MANIFEST_ARTIFACT_MISMATCH');
      const history=await readProductionMigrations(process.env.PRODUCTION_BACKUP_DATABASE_URL??'',migrationFiles(candidate),migrationFiles(baseline));
      result={...history,repositoryEvidence:feature,schemaGate:gate('PASS','REPOSITORY_SCHEMA_IDENTICAL_LIVE_DDL_NOT_RECHECKED'),expectedDeltaGate:gate('PASS','REPOSITORY_MIGRATION_DELTA_EMPTY'),deltaGate:gate('PASS','NO_SQL_DELTA_TO_EXECUTE'),newInstallReplay:{status:'NOT_RUN',code:'HISTORICAL_BOOTSTRAP_LIMITATION_UNCHANGED'},gate:gate(completeFeatureHistory(history,feature)?'PASS':'FAIL','COMPLETE_FEATURE_PLAN_HISTORY_CHECK')};
    }
    if (!result && approvedNoDeltaPreflightPlan(baseline,candidate)) {
      const schema=(revision:string)=>execFileSync("git",["show",`${revision}:prisma/schema.prisma`],{encoding:"utf8"});
      const before=migrationFiles(baseline),after=migrationFiles(candidate);
      const proof=assertNoDeltaManifest(baseline,candidate,before,after,schema(baseline),schema(candidate));
      if (JSON.stringify(JSON.parse(readFileSync("expected-schema.json","utf8"))) !== JSON.stringify(proof)) throw new Error("MANIFEST_ARTIFACT_MISMATCH");
      const history=await readProductionMigrations(process.env.PRODUCTION_BACKUP_DATABASE_URL ?? "",after,before);
      result={...history,repositoryEvidence:proof,
        schemaGate:gate("PASS","REPOSITORY_SCHEMA_IDENTICAL_LIVE_DDL_NOT_RECHECKED"),
        expectedDeltaGate:gate("PASS","REPOSITORY_MIGRATION_DELTA_EMPTY"),deltaGate:gate("PASS","NO_SQL_DELTA_TO_EXECUTE"),
        replayGate:undefined,deltaTest:{status:"NOT_APPLICABLE",code:"NO_SQL_DELTA"},
        newInstallReplay:{status:"NOT_RUN",code:"HISTORICAL_BOOTSTRAP_LIMITATION_UNCHANGED"},
        gate:history.gate.status!=="PASS"?history.gate:gate(hasCompleteNoDeltaHistory(history,after,{baselineSha:baseline,candidateSha:candidate})?"PASS":"FAIL","COMPLETE_NO_DELTA_HISTORY_CHECK")};
    }
    result ??= await readProductionMigrations(process.env.PRODUCTION_BACKUP_DATABASE_URL ?? "", migrationFiles(candidate), migrationFiles(baseline), {candidate:initRepositoryEvidence(candidate),baseline:initRepositoryEvidence(baseline),inventory:inventoryFromGit(baseline),expectedSchema:JSON.parse(readFileSync("expected-schema.json","utf8"))});
  } else throw new Error("CONTEXT_INVALID");
  writeFileSync(`preflight-${mode}.json`, JSON.stringify({ candidateSha: process.env.RELEASE_CANDIDATE_SHA, baselineSha: process.env.EXPECTED_PRODUCTION_SHA,
    checkedAt: new Date().toISOString(), ...result }, null, 2), { flag: "wx" });
  for (const name of ['databaseIdentityGate','privilegesGate','migrationHistoryGate','schemaGate','newInstallReplay','expectedDeltaGate','deltaGate']) {
    const item=(result as Record<string,unknown>)[name] as {status?:string;code?:string}|undefined;
    if(item?.status){const line=`${name}: ${item.status} - ${item.code??'EVIDENCE_RECORDED'}`;console.log(line);if(process.env.GITHUB_STEP_SUMMARY)appendFileSync(process.env.GITHUB_STEP_SUMMARY,line+'\n');}
  }
  if ('gates' in result && Array.isArray(result.gates)) for (const item of result.gates) {
    console.log(`${item.status} � ${item.code}`);
    if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${item.status} � ${item.code}\n`);
  }
  console.log(`${result.gate.status} – ${result.gate.code}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${result.gate.status} – ${result.gate.code}\n`);
  if (result.gate.status !== "PASS") process.exitCode = 1;
}
main().catch(() => {
  // Never forward exceptions, network bodies, connection strings or subprocess output.
  writeFileSync("preflight-blocked.json", JSON.stringify({ gate: gate("BLOCKED", "PREFLIGHT_NOT_FULLY_VERIFIABLE") }), { flag: "wx" });
  console.error("BLOCKED – PREFLIGHT_NOT_FULLY_VERIFIABLE"); process.exitCode = 1;
});
