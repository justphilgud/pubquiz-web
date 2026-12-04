import { deRenderingMessages } from "@/app/i18n/messages/de/rendering";
import { publicHttpUrl } from "./publicEventContent";
import {
  SYSTEM_PRESENTATION_TEMPLATE_ID,
  isSelectablePresentationTemplateId,
  type PresentationTemplate,
} from "@/app/rendering/templateRegistry";

export const EVENT_SERIES_LIMITS = {
  name: 150,
  publicName: 150,
  description: 2000,
  internalNote: 2000,
  templateId: 64,
} as const;

export type EventSeriesInput = {
  venue?:string;
  name: string;
  publicName?: string;
  description?: string;
  internalNote?: string;
  reservationUrl?: string;
  isPublic: boolean;
  defaultPresentationTemplateId?: string;
};

export type NormalizedEventSeriesInput = {
  venue?:string|null;
  name: string;
  publicName: string | null;
  description: string | null;
  internalNote: string | null;
  reservationUrl: string | null;
  isPublic: boolean;
  defaultPresentationTemplateId: PresentationTemplate["id"];
  defaultAnswerFormTemplateId: PresentationTemplate["id"];
};

export function buildEventSeriesPersistenceData(
  value: NormalizedEventSeriesInput,
) {
  return {
    ...(value.venue!==undefined?{veranstaltungsort:value.venue}:{}),
    name: value.name,
    oeffentlicher_name: value.publicName,
    beschreibung: value.description,
    interne_bemerkung: value.internalNote,
    reservierungs_url: value.reservationUrl,
    ist_oeffentlich: value.isPublic,
    default_presentation_template_id: value.defaultPresentationTemplateId,
    default_answer_form_template_id: value.defaultAnswerFormTemplateId,
  };
}

export type EventSeriesValidationResult =
  | { ok: true; value: NormalizedEventSeriesInput }
  | { ok: false; errors: Record<string, string> };

function optional(value: string | undefined) {
  const normalized = value?.trim() ?? "";
  return normalized || null;
}

export function validateEventSeriesInput(
  input: EventSeriesInput,
  options?: {
    additionalPresentationTemplateIds?: readonly string[];
  },
): EventSeriesValidationResult {
  const value: NormalizedEventSeriesInput = {
    ...(input.venue!==undefined?{venue:optional(input.venue)}:{}),
    name: input.name.trim(),
    publicName: optional(input.publicName),
    description: optional(input.description),
    internalNote: optional(input.internalNote),
    reservationUrl: optional(input.reservationUrl),
    isPublic: input.isPublic,
    defaultPresentationTemplateId: (input.defaultPresentationTemplateId?.trim() || SYSTEM_PRESENTATION_TEMPLATE_ID) as PresentationTemplate["id"],
    defaultAnswerFormTemplateId: (input.defaultPresentationTemplateId?.trim() || SYSTEM_PRESENTATION_TEMPLATE_ID) as PresentationTemplate["id"],
  };
  const errors: Record<string, string> = {};
  if((value.venue?.length??0)>200)errors.venue="Veranstaltungsort darf maximal 200 Zeichen enthalten.";
  if (value.reservationUrl && (value.reservationUrl.length > 2048 || !publicHttpUrl(value.reservationUrl))) {
    errors.reservationUrl = "Reservierungslink muss eine gültige HTTP- oder HTTPS-URL ohne Zugangsdaten sein.";
  }

  if (!value.name) errors.name = "Name ist erforderlich.";
  else if (value.name.length > EVENT_SERIES_LIMITS.name) {
    errors.name = `Name darf maximal ${EVENT_SERIES_LIMITS.name} Zeichen enthalten.`;
  }
  if ((value.publicName?.length ?? 0) > EVENT_SERIES_LIMITS.publicName) {
    errors.publicName = `Öffentlicher Name darf maximal ${EVENT_SERIES_LIMITS.publicName} Zeichen enthalten.`;
  }
  if ((value.description?.length ?? 0) > EVENT_SERIES_LIMITS.description) {
    errors.description = `Beschreibung darf maximal ${EVENT_SERIES_LIMITS.description} Zeichen enthalten.`;
  }
  if ((value.internalNote?.length ?? 0) > EVENT_SERIES_LIMITS.internalNote) {
    errors.internalNote = `Interne Bemerkung darf maximal ${EVENT_SERIES_LIMITS.internalNote} Zeichen enthalten.`;
  }
  if (
    !isSelectablePresentationTemplateId(value.defaultPresentationTemplateId) &&
    !options?.additionalPresentationTemplateIds?.includes(value.defaultPresentationTemplateId)
  ) {
    errors.defaultPresentationTemplateId = deRenderingMessages.validation.unknownPresentation;
  }
  return Object.keys(errors).length > 0
    ? { ok: false, errors }
    : { ok: true, value };
}

export function eventSeriesSlugBase(name: string) {
  return name
    .trim()
    .toLocaleLowerCase("de-DE")
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || "eventreihe";
}

export async function generateUniqueEventSeriesSlug(
  name: string,
  isTaken: (slug: string) => Promise<boolean>,
) {
  const base = eventSeriesSlugBase(name);
  let candidate = base;
  let suffix = 2;

  while (await isTaken(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

export function isEventSeriesSelectable(
  series: { id: number; isArchived: boolean },
  currentEventSeriesId?: number,
) {
  return !series.isArchived || series.id === currentEventSeriesId;
}

export function eventSeriesArchiveState(isArchived: boolean, now = new Date()) {
  return isArchived
    ? { ist_archiviert: true, archiviert_am: now }
    : { ist_archiviert: false, archiviert_am: null };
}
