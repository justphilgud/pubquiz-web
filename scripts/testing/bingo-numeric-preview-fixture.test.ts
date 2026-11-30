import test from 'node:test';
import assert from 'node:assert/strict';
import type {PrismaClient} from '@/app/generated/prisma/client';
import {numericPreviewApi} from './bingo-numeric-preview-fixture';

test('standalone synthetic Preview harness loads real server repositories without framework module resolution or database IO',async()=>{
 const database=new Proxy({},{get(){throw Error('UNEXPECTED_DATABASE_IO_DURING_BOOTSTRAP');}}) as PrismaClient;
 const api=await numericPreviewApi(database);
 for(const name of ['createBingoEvent','readCardSet','writeCardSet','writeRoundTerms','readPrintDesign','savePrintDesign'] as const)assert.equal(typeof api[name],'function');
});
