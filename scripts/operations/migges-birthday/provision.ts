import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { prisma } from '@/app/lib/prisma';
import { getActorPermissions } from '@/app/roles/roleAssignments.server';
import { canUseQuestionScope } from '@/app/fragen/editor/questionScopePolicy';
import { questionTemplateIds } from '@/app/fragen/editor/templates/questionTemplateRegistry';
import { classicAnswerContent, findStandardAnswerType, newQuestionContent, questionCategoryConnections } from '@/app/fragen/editor/questionCreationPersistence';
import { validateQuestion } from '@/app/fragen/editor/questionValidation';
import { DEFAULT_PIXEL_TEMPLATE_CONFIG } from '@/app/fragen/editor/pixelTemplateConfig';
import { createBingoEvent } from '@/app/bingo/eventCreation.server';
import { authorizedPlannedSources } from '@/app/bingo/matching/source.server';
import { writeMatching } from '@/app/bingo/matching/repository.server';
import { initialMatchingEntries, printedMatchingText } from '@/app/bingo/preparation/matching';
import { readPreparation, writePreparation } from '@/app/bingo/preparation/repository.server';
import { readPrintDesign, savePrintDesign } from '@/app/bingo/preparation/printDesignRepository.server';
import { readCardSet, stock } from '@/app/bingo/preparation/cardSetRead.server';
import { writeCardSet } from '@/app/bingo/preparation/cardSetRepository.server';
import { createCardSetDownload, readCardSetPrint } from '@/app/bingo/preparation/cardSetPdf.server';
import { resolveEveningCard } from '@/app/bingo/live/eventRepository.server';
import { PHIL_PRINT_LOGO } from '@/app/bingo/preparation/bingoPrint';
import { cardsPerRound, eventDate, eventTitle, labels, questions, templateFor } from './content';

const eventRequest = '0b22f0bb-4a05-4d01-a8e6-58f8ae9564ed';
const setRequest = '981cbcb5-adcc-4281-a14a-2173d375761f';
const scope = { scope: 'GLOBAL' as const, eventSeriesIds: [] };

async function prepareQuestions(userId: number, seriesId: number) {
  return prisma.$transaction(async tx => {
    const actor = await getActorPermissions(userId, tx);
    assert.ok(canUseQuestionScope(actor, scope.scope, scope.eventSeriesIds), 'Globale Fragenrechte fehlen.');
    const category = await tx.fragenkategorie.findFirstOrThrow({
      where: { kategorie: { equals: 'Sport', mode: 'insensitive' }, status: 'ACTIVE' },
    });
    const answerType = await findStandardAnswerType(tx);
    assert.ok(answerType, 'Die Standard-Antwortart fehlt.');
    const result: number[] = [];
    for (const row of questions) {
      const code = templateFor(row);
      const template = await tx.frage_vorlagen.findUnique({ where: { code } });
      assert.ok(template || code === questionTemplateIds.standard, `Fragevorlage fehlt: ${code}`);
      const candidates = await tx.fragen.findMany({
        where: {
          frage: row.prompt, ist_archiviert: false, geltungsbereich: 'GLOBAL',
          vorlage_id: template?.vorlage_id ?? null,
          antworten: { some: { antwort: row.answer, ist_richtig: true } },
        },
        select: { fragen_id: true },
      });
      assert.ok(candidates.length <= 1, `Kugel ${row.number}: Mehrdeutige vorhandene Frage.`);
      if (candidates.length) {
        result.push(candidates[0].fragen_id);
        continue;
      }

      const notes = [
        `Migges Birthday · Kugel ${row.number} · Spalte ${row.column}`,
        `Verein: ${row.club}`,
        `Vorgesehenes Format: ${row.format}`,
        row.note,
        `Quellenhinweis: ${row.source}`,
        ...(row.format === 'Doppelbild' ? ['Zwei Porträts später als ein Bild nebeneinander im bestehenden Bildslot hinterlegen.'] : []),
        'Medienpflege und Freigabe offen.',
      ].join('\n');
      const draft = validateQuestion({
        intent: 'DRAFT', ...scope, sourceTemplateId: null, templateId: code, questionText: row.prompt,
        questionMedia: [],
        answers: [{ clientId: 'answer-1', text: row.answer, isCorrect: true, additionalInfo: '', media: null }],
        templateConfig: { ...DEFAULT_PIXEL_TEMPLATE_CONFIG, ...(code === questionTemplateIds.music ? { musicAnswerScope: 'SINGLE' as const } : {}) },
        categoryIds: [category.fragenkategorie_id], sourceOrRemark: row.source, moderationNotes: notes,
        categoryRequest: '', validUntil: null, reviewFrom: null,
      });
      const question = await tx.fragen.create({
        data: {
          ...newQuestionContent(draft, scope, userId, template?.vorlage_id ?? null),
          review_status: 'DRAFT', freigegeben: false, ist_unfertig: true,
          fragen_kategorien: { create: questionCategoryConnections(draft.categoryIds) },
        },
      });
      await tx.antworten.create({
        data: classicAnswerContent(question.fragen_id, draft.answers[0], answerType.antworttyp_id),
      });
      result.push(question.fragen_id);
    }
    const planned = await authorizedPlannedSources(tx, userId, seriesId, result);
    return questions.map((row, index) => {
      const source = planned.get(result[index])?.view;
      const answer = source?.answers.find(a => a.text === row.answer);
      assert.ok(source && answer, `Kugel ${row.number}: Kartenantwort fehlt in der Quizfrage.`);
      return { answerKey: answer.key, questionId: source.id, revision: source.revision };
    });
  }, { timeout: 60_000 });
}

export async function provisionMiggesBirthday(userId: number, seriesId: number, output: string) {
  const prior = await prisma.$queryRaw<{game_id: string}[]>`SELECT game_id FROM pubquiz.bingo_event_creation_requests WHERE request_id=${eventRequest}::uuid`;
  const conflict = await prisma.game_drafts.findFirst({
    where: { eventart: 'BINGO', titel: { equals: eventTitle, mode: 'insensitive' },
      datum: new Date(`${eventDate}T00:00:00Z`), ...(prior[0] ? { id: { not: prior[0].game_id } } : {}) },
  });
  assert.ok(!conflict, 'Es gibt bereits einen gleichnamigen Bingo-Abend an diesem Datum.');
  const game = await createBingoEvent(userId, {
    seriesId, title: eventTitle, date: eventDate, time: '', roundCount: 2, defaultSheets: 10, requestId: eventRequest,
  });
  assert.equal(game.title, eventTitle);
  assert.equal(game.date, eventDate);
  let prep = await readPreparation(userId, game.id);
  assert.equal(prep.rounds.length, 2);
  for (const [index, round] of prep.rounds.entries()) {
    if (round.label === labels[index]) continue;
    assert.equal(round.label, `Runde ${index + 1}`);
    await writePreparation(userId, {
      gameId: game.id, expectedSeriesId: seriesId, revision: prep.revision, operation: 'saveRound',
      roundId: round.id, label: labels[index], target: 75, strategy: 'NEW', issued: null,
    });
    prep = await readPreparation(userId, game.id);
  }

  const [theme, numeric] = prep.rounds;
  const round = await prisma.bingo_rounds.findUniqueOrThrow({ where: { id: theme.id } });
  if (round.term_snapshot === null) {
    const sources = await prepareQuestions(userId, seriesId);
    const entries = initialMatchingEntries(null);
    for (const row of questions) {
      const { answerKey, ...plannedQuestion } = sources[row.number - 1];
      entries[row.number - 1] = {
        number: row.number, text: row.answer, keepNumber: false, sameText: false,
        presentation: { kind: 'MEDIA', source: null }, answerKey, plannedQuestion,
        ...(row.number <= 30 ? { answerType: 'SONG' as const } : {}),
      };
    }
    await writeMatching(userId, {
      gameId: game.id, roundId: theme.id, revision: prep.revision,
      config: { version: 2, name: labels[0], publication: 'HIDDEN', entries },
    });
  }

  const savedSet = await prisma.bingo_evening_card_sets.findUnique({ where: { id: setRequest } });
  if (savedSet) assert.equal(savedSet.game_id, game.id);
  else {
    const target = { kind: 'BINGO', id: game.id };
    const design = await readPrintDesign(userId, target);
    if (!design.own) await savePrintDesign(userId, {
      target, expectedStateHash: design.stateHash,
      config: {
        ...design.settings,
        frontLogo: PHIL_PRINT_LOGO,
        layout: { version: 4, format: 'SRA3_TWELVE', cardProfile: 'A4_FOUR', textFont: 'OSWALD', compactTerms: true },
      },
    });
    const view = await readCardSet(userId, game.id);
    await writeCardSet(userId, {
      gameId: game.id, expectedSeriesId: seriesId, revision: view.revision, operation: 'prepare', requestId: setRequest,
      config: { version: 3, format: 'A4', defaultSheets: 30, wildcards: 0,
        rounds: view.rounds.map(r => ({ id: r.id, selected: true, sheets: null })) },
    });
  }

  const saved = await readCardSetPrint(userId, game.id, setRequest);
  assert.deepEqual(saved.sections.map(s => s.section.roundId), [theme.id, numeric.id]);
  assert.deepEqual(saved.sections.map(s => s.cards.length), [cardsPerRound, cardsPerRound]);
  const themedSnapshot = saved.sections[0].section.snapshot;
  const numericSnapshot = saved.sections[1].section.snapshot;
  assert.ok(themedSnapshot.version === 4 && themedSnapshot.terms?.version === 2);
  assert.ok(numericSnapshot.version === 4 && numericSnapshot.terms === null);
  const links = themedSnapshot.terms.entries.slice(0, 75).map(entry => ({
    number: entry.number, answer: printedMatchingText(entry), questionId: entry.plannedQuestion?.questionId,
  }));
  assert.deepEqual(links.map(({number, answer}) => ({number, answer})), questions.map(({number, answer}) => ({number, answer})));
  assert.equal(new Set(links.map(link => link.questionId)).size, 75);
  const allCards = saved.sections.flatMap(s => s.cards);
  assert.equal(new Set(allCards.map(c => JSON.stringify(c.cells))).size, cardsPerRound * 2);
  for (const {section, cards} of saved.sections) {
    const active = await prisma.$transaction(tx => stock(tx, game.id, section.roundId, false));
    assert.deepEqual(active.map(c => c.id), cards.map(c => c.id));
    assert.equal(new Set(active.map(c => c.series_id)).size, 1);
    for (const [index, card] of cards.entries()) {
      assert.equal(card.shortCode?.slice(-3), String(index + 1).padStart(3, '0'));
      assert.equal(await resolveEveningCard(userId, game.id, card.shortCode!), card.id);
    }
  }

  const pdf = await createCardSetDownload(userId, game.id, setRequest, true);
  await mkdir(output, { recursive: true });
  await writeFile(join(output, pdf.fileName), pdf.bytes);
  const receipt = {
    gameId: game.id, publicId: game.publicId, date: game.date, setId: setRequest,
    rounds: saved.sections.map(s => ({ id: s.section.roundId, label: s.section.label, codes: s.cards.map(c => c.shortCode) })),
    questions: links, pdf: pdf.fileName,
  };
  await writeFile(join(output, 'migges-birthday-nachweis.json'), JSON.stringify(receipt, null, 2) + '\n');
  return receipt;
}
