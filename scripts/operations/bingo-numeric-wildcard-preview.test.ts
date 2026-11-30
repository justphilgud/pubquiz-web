import test from 'node:test';
import assert from 'node:assert/strict';
import {numericWildcardPreviewConnection} from './apply-bingo-numeric-wildcard-preview';

test('numeric wildcard migration refuses Production, other branches, hosts and local callers before connecting',()=>{
 const env={GITHUB_ACTIONS:'true',DEPLOYMENT_ENV:'preview',DEPLOYMENT_EVENT:'workflow_dispatch',DEPLOYMENT_BRANCH:'codex/bingo-pdf-numeric-wildcards',DEPLOYMENT_REF:'refs/heads/codex/bingo-pdf-numeric-wildcards',DEPLOYMENT_REPOSITORY:'justphilgud/pubquiz-web',DATABASE_URL:'postgresql://synthetic:unused@ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech/bingo_evening_review?sslmode=require',EXPECTED_DATABASE_HOST:'ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech',EXPECTED_DATABASE_NAME:'bingo_evening_review',EXPECTED_DATABASE_BRANCH:'ep-holy-term-baa881iq'};
 assert.equal(new URL(numericWildcardPreviewConnection(env)).hostname,'ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech');
 for(const change of [{GITHUB_ACTIONS:'false'},{DEPLOYMENT_ENV:'production'},{DEPLOYMENT_EVENT:'push'},{DEPLOYMENT_BRANCH:'main'},{DEPLOYMENT_REF:'refs/heads/main'},{DEPLOYMENT_REPOSITORY:'other/repository'},{EXPECTED_DATABASE_NAME:'neondb'},{DATABASE_URL:env.DATABASE_URL.replace('bingo_evening_review','neondb')},{DATABASE_URL:env.DATABASE_URL.replace('ep-holy-term-baa881iq-pooler','ep-other-pooler')}])assert.throws(()=>numericWildcardPreviewConnection({...env,...change}));
});
