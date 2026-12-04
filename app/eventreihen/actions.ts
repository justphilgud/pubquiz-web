"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/app/lib/prisma";
import { isAdmin, requireActor, requireAdmin, requireSession } from "@/app/lib/permissions";
import {
  getEventSeriesIdsForCapability,
  requireEventSeriesEditor,
  requireEventSeriesViewer,
} from "./eventSeriesAccess.server";
import {
  generateUniqueEventSeriesSlug,
  buildEventSeriesPersistenceData,
  eventSeriesArchiveState,
  validateEventSeriesInput,
  type EventSeriesInput,
} from "./eventSeriesPolicy";
import { getQuizTemporalStatus } from "@/app/quiz/quizMasterData";
import { getActorForSession } from "@/app/roles/roleAssignments.server";
import { canManageEventSeries, canManageEventSeriesQuizzes, isAdministrator } from "@/app/roles/roleAssignmentPolicy";
import { listAssignablePresentationTemplates } from "@/app/rendering/presentationTemplates/presentationTemplateRepository.server";
import { isEventType, type EventType } from "@/app/roles/eventTypes";
import { persistSeriesSettings, type SeriesSaveOptions } from "./settingsRepository.server";
import { eventSeriesSettingsRevision } from "./settingsRevision";
import { verifyEventSeriesLogo } from "./eventSeriesLogoValidation.server";

async function getTemplateValidationOptions(additionallyAllowed: readonly string[] = []) {
  const { actor } = await requireActor();
  const templates = isAdmin(actor)
    ? await listAssignablePresentationTemplates()
    : [];
  const ids = [...templates.map((template) => template.id), ...additionallyAllowed];
  return {
    additionalPresentationTemplateIds: ids,
  };
}

export type EventSeriesOption = {
  id: number;
  name: string;
  isArchived: boolean;
  defaultPresentationTemplateId: string;
  venue?:string|null;
  reservationUrl?: string | null;
  logoUrl?: string | null;
  description?: string | null;
};

export type EventSeriesListItem = EventSeriesOption & {
  logoUrl: string | null;
  slug: string;
  publicName: string | null;
  description: string | null;
  internalNote: string | null;
  isPublic: boolean;
  defaultPresentationTemplateId: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  quizCount: number;
  enabledEventTypes?: EventType[];
  canManageProducts?: boolean;
  settingsRevision?: string;
  canEdit: boolean;
  canChangeArchiveState: boolean;
};

export type EventSeriesActionResult = {
  success: boolean;
  message: string;
  errors?: Record<string, string>;
  eventSeriesId?: number;
  settingsRevision?: string;
  savedValue?: {
    name: string;
    publicName: string | null;
    description: string | null;
    internalNote: string | null;
    venue?:string|null;
    reservationUrl: string | null;
    isPublic: boolean;
    defaultPresentationTemplateId: string;
  };
};

function toListItem(series: {
  logo_url: string | null;
  veranstaltungsort?:string|null;
  reservierungs_url: string | null;
  eventreihe_id: number;
  name: string;
  slug: string;
  oeffentlicher_name: string | null;
  beschreibung: string | null;
  interne_bemerkung: string | null;
  ist_oeffentlich: boolean;
  default_presentation_template_id: string;
  ist_archiviert: boolean;
  archiviert_am: Date | null;
  created_at: Date;
  updated_at: Date;
  eventarten?: {eventart:string;ist_freigeschaltet:boolean}[];
  _count: { quiz: number };
}, capabilities: { canEdit: boolean; canChangeArchiveState: boolean; canManageProducts?:boolean }): EventSeriesListItem {
  return {
    id: series.eventreihe_id,
    logoUrl: series.logo_url,
    venue:series.veranstaltungsort??null,
    reservationUrl: series.reservierungs_url,
    name: series.name,
    slug: series.slug,
    publicName: series.oeffentlicher_name,
    description: series.beschreibung,
    internalNote: series.interne_bemerkung,
    isPublic: series.ist_oeffentlich,
    defaultPresentationTemplateId: series.default_presentation_template_id,
    isArchived: series.ist_archiviert,
    archivedAt: series.archiviert_am?.toISOString() ?? null,
    createdAt: series.created_at.toISOString(),
    updatedAt: series.updated_at.toISOString(),
    quizCount: series._count.quiz,
    enabledEventTypes:(series.eventarten??[]).filter(p=>p.ist_freigeschaltet&&isEventType(p.eventart)).map(p=>p.eventart as EventType),
    settingsRevision:eventSeriesSettingsRevision(series.updated_at,series.eventarten??[],series.logo_url),
    ...capabilities,
  };
}

export async function getEventSeriesList(): Promise<EventSeriesListItem[]> {
  const session = await requireSession();
  const actor = await getActorForSession(session);
  const visibleIds = await getEventSeriesIdsForCapability("VIEW", session);
  const editableIds = await getEventSeriesIdsForCapability("EDIT", session);
  const series = await prisma.eventreihen.findMany({
    where: visibleIds === null ? undefined : { eventreihe_id: { in: visibleIds } },
    include: { eventarten:true, _count: { select: { quiz: true } } },
    orderBy: [{ ist_archiviert: "asc" }, { name: "asc" }],
  });
  return series.map((entry) => toListItem({ ...entry, _count: { quiz: canManageEventSeriesQuizzes(actor, entry.eventreihe_id) ? entry._count.quiz : 0 } }, {
    canEdit: editableIds === null || editableIds.includes(entry.eventreihe_id),
    canChangeArchiveState: isAdministrator(actor),canManageProducts:isAdministrator(actor),
  }));
}

export async function getEventSeriesOptions(
  includeArchived = false,
): Promise<EventSeriesOption[]> {
  const session = await requireSession();
  const manageableIds = await getEventSeriesIdsForCapability("MANAGE_QUIZZES", session);
  const series = await prisma.eventreihen.findMany({
    where: {
      ...(includeArchived ? {} : { ist_archiviert: false }),
      ...(manageableIds === null ? {} : { eventreihe_id: { in: manageableIds } }),
    },
    orderBy: [{ ist_archiviert: "asc" }, { name: "asc" }],
    select: {
      eventreihe_id: true,
      name: true,
      ist_archiviert: true,
      default_presentation_template_id: true,
      reservierungs_url: true, logo_url: true, beschreibung: true,
    },
  });
  return series.map((entry) => ({
    id: entry.eventreihe_id,
    name: entry.name,
    isArchived: entry.ist_archiviert,
    defaultPresentationTemplateId: entry.default_presentation_template_id,
    reservationUrl: entry.reservierungs_url, logoUrl: entry.logo_url, description: entry.beschreibung,
  }));
}

async function hasDuplicateName(name: string, exceptId?: number) {
  const duplicate = await prisma.eventreihen.findFirst({
    where: {
      name: { equals: name, mode: "insensitive" },
      ...(exceptId ? { eventreihe_id: { not: exceptId } } : {}),
    },
    select: { eventreihe_id: true },
  });
  return Boolean(duplicate);
}

export async function createEventSeries(
  input: EventSeriesInput,
  enabledEventTypes: EventType[] = [],
): Promise<EventSeriesActionResult> {
  await requireAdmin();
  if (!Array.isArray(enabledEventTypes) || enabledEventTypes.length > 3 || !enabledEventTypes.every(isEventType)) {
    return { success: false, message: "Ungültige Eventartauswahl." };
  }
  const validated = validateEventSeriesInput(
    input,
    await getTemplateValidationOptions(),
  );
  if (!validated.ok) {
    return { success: false, message: "Bitte Eingaben prüfen.", errors: validated.errors };
  }
  if (await hasDuplicateName(validated.value.name)) {
    return {
      success: false,
      message: "Eine Eventreihe mit diesem Namen existiert bereits.",
      errors: { name: "Name ist bereits vergeben." },
    };
  }

  const slug = await generateUniqueEventSeriesSlug(
    validated.value.name,
    async (candidate) =>
      Boolean(
        await prisma.eventreihen.findUnique({
          where: { slug: candidate },
          select: { eventreihe_id: true },
        }),
      ),
  );
  const created = await prisma.eventreihen.create({
    data: {
      slug,
      ...buildEventSeriesPersistenceData(validated.value),
      eventarten: { create: [...new Set(enabledEventTypes)].map(eventart => ({ eventart, ist_freigeschaltet: true })) },
    },
    include: { eventarten: true },
  });
  revalidatePath("/admin/eventreihen");
  revalidatePath("/quiz");
  return {
    success: true,
    message: "Eventreihe wurde angelegt.",
    eventSeriesId: created.eventreihe_id,
    settingsRevision:eventSeriesSettingsRevision(created.updated_at,created.eventarten,created.logo_url),
    savedValue:validated.value,
  };
}

export async function updateEventSeries(
  eventSeriesId: number,
  input: EventSeriesInput,
  options?:SeriesSaveOptions,
): Promise<EventSeriesActionResult> {
  if (!Number.isInteger(eventSeriesId) || eventSeriesId <= 0) {
    return { success: false, message: "Ungültige Eventreihe." };
  }
  await requireEventSeriesEditor(eventSeriesId);
  const existing = await prisma.eventreihen.findUnique({
    where: { eventreihe_id: eventSeriesId },
    select: {
      eventreihe_id: true,
      default_presentation_template_id: true,
    },
  });
  if (!existing) return { success: false, message: "Eventreihe nicht gefunden." };
  const validated = validateEventSeriesInput(
    input,
    await getTemplateValidationOptions([
      existing.default_presentation_template_id,
    ]),
  );
  if (!validated.ok) {
    return { success: false, message: "Bitte Eingaben prüfen.", errors: validated.errors };
  }
  if (await hasDuplicateName(validated.value.name, eventSeriesId)) {
    return {
      success: false,
      message: "Eine Eventreihe mit diesem Namen existiert bereits.",
      errors: { name: "Name ist bereits vergeben." },
    };
  }
  if(!options)return {success:false,message:"Bitte die Reiheneinstellungen neu laden."};
  if(options.logoUrl!==undefined&&options.logoUrl!==null)await verifyEventSeriesLogo(options.logoUrl,eventSeriesId);
  let saved;
  try { const {actor}=await requireActor(); saved=await persistSeriesSettings(actor.userId,eventSeriesId,validated.value,options); }
  catch(error){return {success:false,message:error instanceof Error?error.message:"Nicht gespeichert. Bitte erneut versuchen."};}
  revalidatePath("/admin/eventreihen");
  revalidatePath(`/admin/eventreihen/${eventSeriesId}`);
  revalidatePath("/calendar/public.ics");
  revalidatePath(`/calendar/event-series/${eventSeriesId}.ics`);
  revalidatePath("/quiz");
  return {
    success: true,
    message: "Eventreihe wurde aktualisiert.",
    eventSeriesId,
    settingsRevision:saved.settingsRevision,
    savedValue: {
      name: saved.name,
      publicName: saved.oeffentlicher_name,
      description: saved.beschreibung,
      internalNote: saved.interne_bemerkung,
      venue:saved.veranstaltungsort,
      reservationUrl: saved.reservierungs_url,
      isPublic: saved.ist_oeffentlich,
      defaultPresentationTemplateId: saved.default_presentation_template_id,
    },
  };
}

export async function archiveEventSeries(
  eventSeriesId: number,
): Promise<EventSeriesActionResult> {
  await requireAdmin();
  const result = await prisma.eventreihen.updateMany({
    where: { eventreihe_id: eventSeriesId, ist_archiviert: false },
    data: eventSeriesArchiveState(true),
  });
  if (result.count === 0) return { success: false, message: "Aktive Eventreihe nicht gefunden." };
  revalidatePath("/admin/eventreihen");
  revalidatePath(`/admin/eventreihen/${eventSeriesId}`);
  revalidatePath("/quiz");
  return { success: true, message: "Eventreihe wurde archiviert." };
}

export async function restoreEventSeries(
  eventSeriesId: number,
): Promise<EventSeriesActionResult> {
  await requireAdmin();
  const result = await prisma.eventreihen.updateMany({
    where: { eventreihe_id: eventSeriesId, ist_archiviert: true },
    data: eventSeriesArchiveState(false),
  });
  if (result.count === 0) return { success: false, message: "Archivierte Eventreihe nicht gefunden." };
  revalidatePath("/admin/eventreihen");
  revalidatePath(`/admin/eventreihen/${eventSeriesId}`);
  revalidatePath("/quiz");
  return { success: true, message: "Eventreihe wurde wiederhergestellt." };
}

export async function getEventSeriesDetails(eventSeriesId: number) {
  if (!Number.isInteger(eventSeriesId) || eventSeriesId <= 0) return null;
  const access = await requireEventSeriesViewer(eventSeriesId);
  const series = await prisma.eventreihen.findUnique({
    where: { eventreihe_id: eventSeriesId },
    include: {
      eventarten: true,
      _count: { select: { quiz: true } },
      quiz: { orderBy: [{ quiz_datum: "desc" }, { quiz_id: "desc" }] },
      reihenrollen: {
        where: { benutzer: { is_active: true } },
        orderBy: [{ rolle: "asc" }, { benutzer: { name: "asc" } }],
        select: {
          rolle: true,
          benutzer: { select: { name: true, email: true } },
        },
      },
    },
  });
  if (!series) return null;
  return {
    ...toListItem({ ...series, _count: { quiz: canManageEventSeriesQuizzes(access.actor, eventSeriesId) ? series._count.quiz : 0 } }, {
      canEdit: canManageEventSeries(access.actor, eventSeriesId),
      canChangeArchiveState: isAdministrator(access.actor),
    }),
    logoUrl: series.logo_url,
    canManageQuizzes: canManageEventSeriesQuizzes(access.actor, eventSeriesId),
    enabledEventTypes: series.eventarten.filter(p => p.ist_freigeschaltet).map(p => p.eventart),
    canManageProducts: isAdministrator(access.actor),
    canManageMemberships: isAdministrator(access.actor),
    accessSummary: {
      managerCount: series.reihenrollen.filter(
        ({ rolle }) => rolle === "EVENT_MANAGER",
      ).length,
      editorCount: series.reihenrollen.filter(
        ({ rolle }) => rolle === "EDITOR",
      ).length,
    },
    quizzes: (canManageEventSeriesQuizzes(access.actor, eventSeriesId) ? series.quiz : []).map((quiz) => ({
      id: quiz.quiz_id,
      title: quiz.titel?.trim() || `Quiz ${quiz.quiz_id}`,
      date: quiz.quiz_datum?.toISOString().slice(0, 10) ?? null,
      venueName: quiz.veranstaltungsname,
      status: getQuizTemporalStatus(quiz.quiz_datum, quiz.ist_archiviert),
    })),
  };
}
