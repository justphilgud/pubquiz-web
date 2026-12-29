import test from 'node:test';
import assert from 'node:assert/strict';
import { questionTemplateIds as ids } from '@/app/fragen/editor/templates/questionTemplateRegistry';
import { cleanMatchingText } from '@/app/bingo/preparation/matching';
import { questions, templateFor } from './content';

test('approved Silvester mapping has 75 distinct numbers, terms, and complete draft metadata', () => {
  assert.equal(questions.length, 75);
  assert.deepEqual(questions.map(q => q.number), Array.from({length: 75}, (_, i) => i + 1));
  assert.equal(new Set(questions.map(q => cleanMatchingText(q.answer).toLocaleLowerCase('de-DE'))).size, 75);
  const clubs = new Map<string, number>();
  for (const [index, row] of questions.entries()) {
    assert.equal(row.column, 'BINGO'[Math.floor(index / 15)]);
    assert.ok(row.prompt.includes('?') && row.note && row.source);
    assert.equal(templateFor(row) === ids.music, index < 30);
    clubs.set(row.club, (clubs.get(row.club) ?? 0) + 1);
  }
  assert.equal(clubs.get('VfB'), 35);
  assert.equal(clubs.get('Bayern'), 35);
  assert.equal(clubs.get('Beide'), 5);
  assert.equal(questions[17].answer, 'Steht auf, wenn ihr Schwaben seid');
  assert.equal(questions[62].answer, 'Giovane Élber');
  assert.equal(questions[68].answer, 'Mario Gómez');
});
