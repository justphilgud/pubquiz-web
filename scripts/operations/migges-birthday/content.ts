import data from './questions.json';
import { questionTemplateIds as ids } from '@/app/fragen/editor/templates/questionTemplateRegistry';

export const eventTitle = 'Migges Birthday';
export const eventDate = '2026-12-31';
export const cardsPerRound = 120;
export const labels = ['VfB Stuttgart vs. FC Bayern München – Kult-Bingo', 'Klassisches Zahlen-Bingo (75 Kugeln)'] as const;
export const questions = data;

export function templateFor(row: typeof questions[number]) {
  if (row.number <= 30) return ids.music;
  if (row.format === 'Pixelbild') return ids.pixelImage;
  if (row.format.includes('Kommentar') || row.format.startsWith('Video')) return ids.video;
  return ids.standard;
}
