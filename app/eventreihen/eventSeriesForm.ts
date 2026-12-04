import type { EventSeriesInput } from "./eventSeriesPolicy";

function stringField(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

// Runtime contract: docs/architecture/quiz-runtime-contracts.md
// Submitted FormData, including an absent checkbox, is the persisted source.
export function eventSeriesInputFromFormData(
  formData: FormData,
): EventSeriesInput {
  return {
    ...(formData.has("venue")?{venue:stringField(formData,"venue")}:{}),
    name: stringField(formData, "name"),
    publicName: stringField(formData, "publicName"),
    description: stringField(formData, "description"),
    internalNote: stringField(formData, "internalNote"),
    reservationUrl: stringField(formData, "reservationUrl"),
    isPublic: formData.get("isPublic") === "true",
    defaultPresentationTemplateId: stringField(
      formData,
      "defaultPresentationTemplateId",
    ),
  };
}
