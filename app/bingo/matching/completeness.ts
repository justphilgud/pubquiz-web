import {matchingErrors, type MatchingEntry} from '../preparation/matching';
import {specialEntryError} from '../preparation/specialBingo';

export type CompletenessFilter = 'ALL' | 'OPEN' | 'COMPLETE';

/** Use the same validators as saving/start; never infer readiness from media labels. */
export function matchingCompleteness(entries: MatchingEntry[], special: boolean) {
  const errors = matchingErrors(entries);
  const complete = new Set(entries.filter(entry => entry.number <= 75 &&
    !entry.plannedQuestion && !errors.has(entry.number) && (!special || !specialEntryError(entry))).map(entry => entry.number));
  return {complete, count: complete.size, open: 75 - complete.size};
}

/** Unsaved rows stay visible across filters, including after a failed save. */
export function filterMatchingEntries(entries: MatchingEntry[], saved: MatchingEntry[],
  complete: ReadonlySet<number>, filter: CompletenessFilter) {
  const baseline = new Map(saved.map(entry => [entry.number, JSON.stringify(entry)]));
  return entries.filter(entry => filter === 'ALL' ||
    JSON.stringify(entry) !== baseline.get(entry.number) ||
    (entry.number <= 75 && (filter === 'COMPLETE' ? complete.has(entry.number) : !complete.has(entry.number))));
}
