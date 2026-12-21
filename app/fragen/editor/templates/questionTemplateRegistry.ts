export const questionTemplateIds = {
  factsPerson: "fakten_person",
  pairs: "paare_bilden",
  factsYear: "fakten_jahr",
  factsCountry: "fakten_land",
  factsText: "fakten_frei",
  standard: "standard",
  multipleChoice: "multiple_choice",
  faceMorph: "face_morph",
  musicReverse: "musik_rueckwaerts",
  music: "musik",
  video: "video",
  artwork: "kunstwerk",
  musicEightBit: "eight_bit",
  pixelImage: "pixelbild",
  trueFalse: "wahr_falsch",
  estimate: "schaetzfrage",
  ordering: "reihenfolge",
  translationReadAloud: "uebersetzt_vorgelesen",
  anagram: "anagramm",
  googleReviews: "google_rezensionen",
  pollSingle: "umfrage_einfach",
  pollMulti: "umfrage_mehrfach",
  pollScale: "umfrage_skala",
  memeCaption: "meme_beschriften",
} as const;

export function isMemeCaptionQuestionTemplateId(templateId: string | null): boolean {
  return resolveCanonicalQuestionTemplateId(templateId) === questionTemplateIds.memeCaption;
}

export function isPollQuestionTemplateId(templateId: string | null): boolean {
  const canonicalId = resolveCanonicalQuestionTemplateId(templateId);
  return canonicalId === questionTemplateIds.pollSingle ||
    canonicalId === questionTemplateIds.pollMulti ||
    canonicalId === questionTemplateIds.pollScale;
}

const questionTemplateAliases: Readonly<Record<string, string>> = {
  "multiple-choice": questionTemplateIds.multipleChoice,
  facemorph: questionTemplateIds.faceMorph,
  "music-reverse": questionTemplateIds.musicReverse,
  "music-8bit": questionTemplateIds.musicEightBit,
  musik_8bit: questionTemplateIds.musicEightBit,
  image_pixel: questionTemplateIds.pixelImage,
};

export function getQuestionTemplatePersistenceIds(
  templateId: string | null,
): readonly string[] {
  const canonicalId = resolveCanonicalQuestionTemplateId(templateId);

  if (canonicalId === null) {
    return [];
  }

  return [
    canonicalId,
    ...Object.entries(questionTemplateAliases)
      .filter(([, resolvedId]) => resolvedId === canonicalId)
      .map(([alias]) => alias),
  ];
}

export function resolveCanonicalQuestionTemplateId(
  templateId: string | null,
): string | null {
  if (templateId === null) {
    return null;
  }

  const normalizedId = templateId.trim().toLowerCase();

  if (!normalizedId || normalizedId === questionTemplateIds.standard) {
    return null;
  }

  return questionTemplateAliases[normalizedId] ?? normalizedId;
}

export function representsSameQuestionTemplate(
  persistedTemplateId: string | null,
  draftTemplateId: string | null,
): boolean {
  return (
    resolveCanonicalQuestionTemplateId(persistedTemplateId) ===
    resolveCanonicalQuestionTemplateId(draftTemplateId)
  );
}

export function findQuestionTemplate<T extends { id: string }>(
  templates: readonly T[],
  templateId: string | null,
): T | null {
  const canonicalId = resolveCanonicalQuestionTemplateId(templateId);

  if (canonicalId === null) {
    return templates.find(
      (template) => template.id === questionTemplateIds.standard,
    ) ?? null;
  }

  return templates.find((template) => template.id === canonicalId) ?? null;
}
