import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {journalDateTime,journalTime} from './journalTime';

test('Bingo journal timestamps keep Berlin time across host zones, midnight and DST',()=>{
  const before=process.env.TZ;
  try {
    for(const zone of ['UTC','Europe/Berlin','America/Los_Angeles','Asia/Tokyo']) {
      process.env.TZ=zone;
      assert.equal(journalDateTime(Date.parse('2026-11-28T23:30:00Z')),'29.11.2026, 00:30:00');
      assert.equal(journalTime(Date.parse('2026-07-01T10:30:00Z')),'12:30:00');
      assert.equal(journalTime(Date.parse('2026-10-25T00:30:00Z')),'02:30:00');
      assert.equal(journalTime(Date.parse('2026-10-25T01:30:00Z')),'02:30:00');
    }
  } finally { if(before===undefined)delete process.env.TZ;else process.env.TZ=before; }
});

test('all Bingo moderation journal surfaces use the deterministic formatter',()=>{
  for(const name of ['EventModerationPanel','HistoricalCalls','CardChecksPanel','CardCheckView']) {
    const source=readFileSync(`app/bingo/live/${name}.tsx`,'utf8');
    assert.match(source,/journalDateTime/);
    assert.doesNotMatch(source,/\.toLocale(?:Time)?String\(['"]de-DE['"]\)/);
    assert.doesNotMatch(source,/suppressHydrationWarning/);
  }
});
