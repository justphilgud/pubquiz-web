import { build } from 'esbuild';
import { createRequire } from 'node:module';
import { Client } from 'pg';
import assert from 'node:assert/strict';
import { parseArgs } from 'node:util';
import { Prisma, PrismaClient } from '@/app/generated/prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

async function main() {
  const { values } = parseArgs({
    options: {
      actor: { type: 'string' },
      series: { type: 'string' },
      output: { type: 'string' },
      'confirm-target': { type: 'string' },
    },
  });
  const url = new URL(process.env.DATABASE_URL ?? '');
  assert.ok(['postgres:', 'postgresql:'].includes(url.protocol));
  const target = `${url.host}${url.pathname}`;
  const local = ['127.0.0.1', 'localhost'].includes(url.hostname) && url.pathname === '/migges_birthday_local';
  assert.ok(local || values['confirm-target'] === target, 'Zieldatenbank muss für die Datenanlage ausdrücklich bestätigt werden.');
  const userId = Number(values.actor);
  const seriesId = Number(values.series);
  assert.ok(Number.isSafeInteger(userId) && userId > 0 && Number.isSafeInteger(seriesId) && seriesId > 0);
  assert.ok(values.output, 'Bitte ein Nachweisverzeichnis mit --output wählen.');

  const connectionString = url.toString();
  const lock = new Client({ connectionString });
  await lock.connect();
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const acquired = await lock.query<{ok: boolean}>('SELECT pg_try_advisory_lock($1, $2) AS ok', [860013, 261231]);
    assert.ok(acquired.rows[0]?.ok, 'Die Anlage läuft bereits.');
    const moduleOverrides: Record<string, string> = {
      'server-only': '',
      '@/app/lib/prisma': 'export const prisma = globalThis.seedPrisma;',
      '@/app/generated/prisma/client': 'export const Prisma = globalThis.seedPrismaRuntime;',
    };
    const bundle = await build({
      entryPoints: ['scripts/operations/migges-birthday/provision.ts'],
      bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
      plugins: [{
        name: 'seed-server-boundary',
        setup(builder) {
          builder.onResolve({ filter: /^(server-only|@\/app\/lib\/prisma|@\/app\/generated\/prisma\/client)$/ },
            ({ path }) => ({ path, namespace: 'seed' }));
          builder.onLoad({ filter: /.*/, namespace: 'seed' }, ({ path }) => ({ contents: moduleOverrides[path] }));
        },
      }],
    });
    const runtime: { exports: unknown } = { exports: {} };
    const bindings = Object.assign(Object.create(globalThis), { seedPrisma: prisma, seedPrismaRuntime: Prisma });
    new Function('module', 'exports', 'require', 'globalThis', bundle.outputFiles[0].text)(
      runtime, runtime.exports, createRequire(import.meta.url), bindings,
    );
    const api = runtime.exports as typeof import('./provision');
    const receipt = await api.provisionMiggesBirthday(userId, seriesId, values.output);
    console.info(`Bingo-Abend ${receipt.gameId}, Kartensatz ${receipt.setId}, ${receipt.questions.length} Fragen, ${receipt.pdf}`);
  } finally {
    await Promise.all([prisma.$disconnect(), lock.end()]);
  }
}

void main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
