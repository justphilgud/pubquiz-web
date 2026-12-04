import { systemPrintTemplates, parsePrintSelection } from '@/app/bingo/preparation/printTemplates';
import "server-only";

import { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/app/lib/prisma";
import {
  getAnswerFormTemplate,
  templateRegistry,
  type PresentationTemplate,
} from "@/app/rendering/templateRegistry";
import {
  parsePresentationTemplateConfig,
  type ManagedPresentationTemplate,
  type PresentationTemplateConfig,
  type PresentationTemplateStatus,
} from "./presentationTemplate";

function systemTemplates(): ManagedPresentationTemplate[] {
  return [...systemPrintTemplates(), ...templateRegistry.presentation
    .filter((template) => template.selectable)
    .map((template):ManagedPresentationTemplate => {
      const runtimeTemplate: PresentationTemplate = template;
      return {
        id: template.id,
        name:
          ({
            "phil-gud": "Phil Gud",
            "ungegoogelt-default": "philgud.events Neon",
            "birthday-reference": "Storybook",
            "lovd-ungegoogelt": "LOVD × Phil Gud",
            "komm-one-pubquiz": "Komm.ONE PubQuiz",
          } as Record<string, string>)[template.id] ?? template.id,
        description:
          ({
            "phil-gud": "Originale Phil-Gud-Markenwelt der Website mit lokal geladener Markenschrift.",
            "ungegoogelt-default": "Mehrfarbige philgud.events-Neonbühne auf dunkler Fläche.",
            "birthday-reference":
              "Persönliches Referenzdesign für hochwertige, redaktionelle Erinnerungsquizze.",
            "lovd-ungegoogelt":
              "Warm-reduziertes Venue-Template für die LOVD × Phil Gud Kollaboration.",
            "komm-one-pubquiz":
              "Moderne Komm.ONE-Markenbühne für hochwertige Quizveranstaltungen.",
          } as Record<string, string>)[template.id] ?? null,
        status: "SYSTEM",
        source: "SYSTEM",
        isSystem: true,
        contractVersion: 1,
        config: {
          version: 1,
          tokens: template.tokens,
          surfaces: {
            presentation: template.variant,
            moderation: runtimeTemplate.moderationVariant ?? "BRANDED",
            answerForm: getAnswerFormTemplate(template.id)?.variant ?? "BRANDED",
          },
          design: structuredClone(template.design),
        },
        tags: ["System"],
        sourceTemplateId: null,
        creatorName: null,
        updatedAt: null,
        usageCount: 0,
      };
    })];
}

function isMissingTable(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2021"
  );
}

export type PresentationTemplateRepositoryResult = {
  templates: ManagedPresentationTemplate[];
  persistenceAvailable: boolean;
};

export type AssignablePresentationTemplate = Pick<
  ManagedPresentationTemplate,
  "id" | "name" | "config"
>;

export async function listAssignablePresentationTemplates(): Promise<
  AssignablePresentationTemplate[]
> {
  const { templates } = await listManagedPresentationTemplates();
  return templates
    .filter((template) => !template.config.purpose && (template.status === "SYSTEM" || template.status === "ACTIVE"))
    .map(({ id, name, config }) => ({ id, name, config }));
}

export async function listManagedPresentationTemplates(): Promise<PresentationTemplateRepositoryResult> {
  try {
    const [stored, eventSeries, quizzes, games] = await Promise.all([
      prisma.presentation_templates.findMany({
        include: { created_by: { select: { name: true, email: true } } },
        orderBy: [{ status: "asc" }, { updated_at: "desc" }],
      }),
      prisma.eventreihen.findMany({
        select: {
          default_presentation_template_id: true,
          default_answer_form_template_id: true,
          shared_design_template_id:true,bingo_print_config:true,
        },
      }),
      prisma.quiz.findMany({
        select: {
          presentation_template_id: true,
          answer_form_template_id: true,
          shared_design_template_id:true,
        },
      }),
      prisma.game_drafts.findMany({select:{shared_design_template_id:true,bingo_print_config:true}}),
    ]);

    const usage = new Map<string, number>();
    const count = (id: string | null) => {
      if (id && id!=="INHERIT") usage.set(id, (usage.get(id) ?? 0) + 1);
    };
    for (const series of eventSeries) {
      count(parsePrintSelection(series.bingo_print_config)?.templateId??null);
      if(series.shared_design_template_id!==series.default_presentation_template_id&&series.shared_design_template_id!==series.default_answer_form_template_id)count(series.shared_design_template_id);
      count(series.default_presentation_template_id);
      if (series.default_answer_form_template_id !== series.default_presentation_template_id) {
        count(series.default_answer_form_template_id);
      }
    }
    for (const quiz of quizzes) {
      if(quiz.shared_design_template_id!==quiz.presentation_template_id&&quiz.shared_design_template_id!==quiz.answer_form_template_id)count(quiz.shared_design_template_id);
      count(quiz.presentation_template_id);
      if (quiz.answer_form_template_id !== quiz.presentation_template_id) {
        count(quiz.answer_form_template_id);
      }
    }

    for(const game of games){count(game.shared_design_template_id);count(parsePrintSelection(game.bingo_print_config)?.templateId??null);}

    const userTemplates = stored.flatMap((template) => {
      const config = parsePresentationTemplateConfig(template.theme_config_json);
      if (!config) return [];
      return [
        {
          id: template.presentation_template_id,
          name: template.name,
          description: template.beschreibung,
          status: template.status as PresentationTemplateStatus,
          source: "USER" as const,
          isSystem: template.ist_systemtemplate,
          contractVersion: template.contract_version,
          config,
          tags: template.tags,
          sourceTemplateId: template.source_template_id,
          creatorName:
            template.created_by?.name ?? template.created_by?.email ?? null,
          updatedAt: template.updated_at,
          usageCount: usage.get(template.presentation_template_id) ?? 0,
        },
      ];
    });

    return {
      templates: [
        ...systemTemplates().map((template) => ({
          ...template,
          usageCount: usage.get(template.id) ?? 0,
        })),
        ...userTemplates,
      ],
      persistenceAvailable: true,
    };
  } catch (error) {
    if (!isMissingTable(error)) throw error;
    return { templates: systemTemplates(), persistenceAvailable: false };
  }
}

export async function getManagedPresentationTemplate(id: string) {
  const system = systemTemplates().find((template) => template.id === id);
  if (system) return system;

  try {
    const template = await prisma.presentation_templates.findUnique({
      where: { presentation_template_id: id },
      include: { created_by: { select: { name: true, email: true } } },
    });
    if (!template) return null;
    const config = parsePresentationTemplateConfig(template.theme_config_json);
    if (!config) return null;
    return {
      id: template.presentation_template_id,
      name: template.name,
      description: template.beschreibung,
      status: template.status as PresentationTemplateStatus,
      source: "USER" as const,
      isSystem: template.ist_systemtemplate,
      contractVersion: template.contract_version,
      config,
      tags: template.tags,
      sourceTemplateId: template.source_template_id,
      creatorName: template.created_by?.name ?? template.created_by?.email ?? null,
      updatedAt: template.updated_at,
      usageCount: 0,
    } satisfies ManagedPresentationTemplate;
  } catch (error) {
    if (isMissingTable(error)) return null;
    throw error;
  }
}

export async function loadStoredPresentationTemplateConfigs(ids: readonly string[]) {
  const customIds = ids.filter(
    (id) => id && !templateRegistry.presentation.some((template) => template.id === id),
  );
  if (customIds.length === 0) return new Map<string, PresentationTemplateConfig>();
  try {
    const rows = await prisma.presentation_templates.findMany({
      where: { presentation_template_id: { in: [...new Set(customIds)] } },
      select: { presentation_template_id: true, theme_config_json: true },
    });
    return new Map(
      rows.flatMap((row) => {
        const config = parsePresentationTemplateConfig(row.theme_config_json);
        return config && !config.purpose ? [[row.presentation_template_id, config] as const] : [];
      }),
    );
  } catch (error) {
    if (isMissingTable(error)) return new Map<string, PresentationTemplateConfig>();
    throw error;
  }
}
