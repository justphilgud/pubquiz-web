import { evaluateCard, type BingoCard } from '../core/cards';
import type { Draw } from '../core/round';
import { isConfirmed, type Claim } from '../core/round';

/** Aggregate only. Never expose waiting card identities or triggering numbers. */
export function bingoStatistics(cards: readonly BingoCard[], draws: readonly Draw[], claims: readonly Claim[] = []) {
  const drawn = draws.map(d => d.number), seen = new Set(drawn);
  const remaining = Array.from({ length: 75 }, (_, i) => i + 1).filter(n => !seen.has(n));
  const triggering = new Set<number>();
  let waitingCards = 0, openBingos = 0;
  const confirmed = claims.filter(claim => isConfirmed(claim) && !claim.needsReview);
  for (const card of cards) {
    const evaluation = evaluateCard(card.cells, drawn);
    const completed = new Set(evaluation.lines);
    const stage = evaluation.stages.at(-1);
    if (stage && !confirmed.some(claim => claim.cardId === card.id && evaluation.stages.indexOf(claim.stage) >= evaluation.stages.indexOf(stage))) openBingos++;
    let waiting = false;
    for (const number of remaining) {
      if (evaluateCard(card.cells, [...drawn, number]).lines.some(line => !completed.has(line))) {
        triggering.add(number);
        waiting = true;
      }
    }
    if (waiting) waitingCards++;
  }
  return { drawCount: draws.length, cardCount: cards.length, waitingCards, openBingos, recordedWins: confirmed.length,
    probability: remaining.length ? triggering.size / remaining.length * 100 : 0,
    remaining: remaining.length, basis: 'Alle generierten, dieser Runde zugeordneten Karten' };
}
