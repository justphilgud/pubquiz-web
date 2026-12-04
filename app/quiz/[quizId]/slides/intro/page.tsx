import {FixedSlideFields} from "../FixedSlideFields";
import { notFound } from "next/navigation";
import {
  getQuizDetails,
  getQuizFixedSlideVisibility,
} from "@/app/quiz/actions";
import {
  getIntroSlideStatus,
  INTRO_SLIDES,
  isIntroSlideId,
  parsePrizeSlots,
} from "@/app/quiz/fixedSlidesPolicy";
import BlobUploadField from "../BlobUploadField";
import {
  FixedSlideEditor,
  FixedSlideEnabledField,
  FixedSlideForm,
} from "../FixedSlideEditor";
import { getFixedSlideConfig, saveIntroSlide } from "../fixedSlideActions";

type Props = {
  params: Promise<{ quizId: string }>;
  searchParams: Promise<{ slide?: string }>;
};

import { rulesFromText } from "@/app/quiz/flow/quizFlow";

function HiddenSlideFields({
  quizId,
  slideId,
}: {
  quizId: number;
  slideId: string;
}) {
  return (
    <>
      <input type="hidden" name="quizId" value={quizId} />
      <input type="hidden" name="slideId" value={slideId} />
    </>
  );
}

export default async function IntroEditorPage({ params, searchParams }: Props) {
  const [{ quizId }, query] = await Promise.all([params, searchParams]);
  const [quiz, slideVisibility, ruleConfig] = await Promise.all([
    getQuizDetails(Number(quizId)),
    getQuizFixedSlideVisibility(Number(quizId)),
    getFixedSlideConfig(Number(quizId), "rules"),
  ]);

  if (!quiz) {
    notFound();
  }

  const initialItemId = isIntroSlideId(query.slide)
    ? query.slide
    : INTRO_SLIDES[0].id;
  const [platz1, platz2, platz3] = parsePrizeSlots(quiz.intro_preise);
  const storedRules = ruleConfig.rules ?? rulesFromText(quiz.intro_regeln);
  const legacyRuleText = quiz.intro_regeln === "" ? "" : rulesFromText(quiz.intro_regeln).map(rule => rule.text).join("\n");
  const legacyRulesDiffer = storedRules.filter(rule => rule.enabled).map(rule => rule.text).join("\n") !== legacyRuleText;
  const quizIdValue = quiz.quiz_id;
  const previewHref = (route: string) =>
    `/quiz/${quizIdValue}/show/${route}`;

  const panels = {
    waiting: (
      <FixedSlideForm
        action={saveIntroSlide}
        previewHref={previewHref("vor-dem-start")}
      >
<HiddenSlideFields quizId={quizIdValue} slideId="waiting" />
<FixedSlideEnabledField defaultEnabled={slideVisibility.waiting} />
<FixedSlideFields id="waiting" config={{version:1,startTime:quiz.intro_startzeit??"19:30",body:quiz.intro_wartetext??""}} media={<BlobUploadField
          label="Intro-Video"
          quizId={quizIdValue}
          hiddenFieldName="introVideoUrl"
          currentUrl={quiz.intro_video_url}
          slot="INTRO_VIDEO"
          accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime"
        />}/>
</FixedSlideForm>
    ),
    countdown: (
      <FixedSlideForm
        action={saveIntroSlide}
        previewHref={previewHref("startsequenz")}
      >
<HiddenSlideFields quizId={quizIdValue} slideId="countdown" />
<FixedSlideEnabledField defaultEnabled={slideVisibility.countdown} />
<FixedSlideFields id="countdown" config={{version:1,body:quiz.intro_startsequenz_text??undefined}} media={<BlobUploadField
          label="Intro-Musik"
          quizId={quizIdValue}
          hiddenFieldName="introMusikUrl"
          currentUrl={quiz.intro_musik_url}
          slot="INTRO_AUDIO"
          accept=".mp3,audio/mpeg,audio/mp3"
        />}/>
</FixedSlideForm>
    ),
    welcome: (
      <FixedSlideForm
        action={saveIntroSlide}
        previewHref={previewHref("begruessung")}
      >
<HiddenSlideFields quizId={quizIdValue} slideId="welcome" />
<FixedSlideEnabledField defaultEnabled={slideVisibility.welcome} />
<FixedSlideFields id="welcome" config={{version:1,title:quiz.intro_begruessungstitel??quiz.titel??"Willkommen im",body:quiz.intro_begruessungstext??undefined}}/>
</FixedSlideForm>
    ),
    rules: (
      <FixedSlideForm
        action={saveIntroSlide}
        previewHref={previewHref("regeln")}
      >
<HiddenSlideFields quizId={quizIdValue} slideId="rules" />
{storedRules.some(rule => !rule.enabled) && <p className="text-sm text-slate-600">Einzelne Regeln sind im Ablauf ausgeblendet. Unveränderte Einträge bleiben beim Speichern ausgeblendet; im Ablaufeditor kannst du sie wieder aktivieren.</p>}
{legacyRulesDiffer && <p role="status" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">Der gespeicherte Ablauf weicht vom älteren Intro-Regeltext ab. Angezeigt wird der Präsentationsinhalt. Beim Speichern werden beide Quellen synchronisiert; individuelle Regelfolien bleiben erhalten.</p>}
<FixedSlideEnabledField defaultEnabled={slideVisibility.rules} />
<FixedSlideFields id="rules" config={{version:1,rules:storedRules}}/>
</FixedSlideForm>
    ),
    prizes: (
      <FixedSlideForm
        action={saveIntroSlide}
        previewHref={previewHref("preise")}
      >
<HiddenSlideFields quizId={quizIdValue} slideId="prizes" />
<FixedSlideEnabledField defaultEnabled={slideVisibility.prizes} />
<FixedSlideFields id="prizes" config={{version:1}} prizes={[platz1,platz2,platz3]}/>
</FixedSlideForm>
    ),
  };

  return (
    <FixedSlideEditor
      eyebrow="Intro · 5 feste Slides"
      title="Intro konfigurieren"
      description="Alle Intro-Inhalte an einem Ort. Der QR-Code zum Teambeitritt folgt immer als letzter Intro-Slide; weiter geht es erst durch die Moderation. Beim Wechsel bleiben noch nicht gespeicherte Eingaben erhalten."
      initialItemId={initialItemId}
      backHref={`/quiz/${quizIdValue}`}
      items={INTRO_SLIDES.map((slide) => ({
        id: slide.id,
        title: slide.title,
        description: slide.description,
        status: getIntroSlideStatus(slide.id, quiz),
        panel: panels[slide.id],
      }))}
    />
  );
}
