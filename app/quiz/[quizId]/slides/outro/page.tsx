import {FixedSlideFields} from "../FixedSlideFields";
import { notFound } from "next/navigation";
import {
  getQuizDetails,
  getQuizFixedSlideVisibility,
} from "@/app/quiz/actions";
import {
  FixedSlideEditor,
  FixedSlideEnabledField,
  FixedSlideForm,
} from "../FixedSlideEditor";
import { getFixedSlideConfig, saveOutroSlide } from "../fixedSlideActions";
import BlobUploadField from "../BlobUploadField";
import {
  isOutroSlideId,
  OUTRO_SLIDES,
} from "@/app/quiz/fixedSlidesPolicy";
import { PUBLIC_CALENDAR_LANDING_PATH } from "@/app/calendar/publicCalendar";

type Props = {
  params: Promise<{ quizId: string }>;
  searchParams: Promise<{ slide?: string }>;
};

export default async function OutroEditorPage({ params, searchParams }: Props) {
  const [{ quizId }, query] = await Promise.all([params, searchParams]);
  const [quiz, slideVisibility, questionSubmissionSlide, calendarSlide, bookingSlide] = await Promise.all([
    getQuizDetails(Number(quizId)),
    getQuizFixedSlideVisibility(Number(quizId)),
    getFixedSlideConfig(Number(quizId), "questionSubmission"),
    getFixedSlideConfig(Number(quizId), "calendar"),
    getFixedSlideConfig(Number(quizId), "booking"),
  ]);

  if (!quiz) {
    notFound();
  }

  const quizIdValue = quiz.quiz_id;
  const initialItemId = isOutroSlideId(query.slide)
    ? query.slide
    : OUTRO_SLIDES[0].id;

  return (
    <FixedSlideEditor
      eyebrow="Outro · 4 feste Slides"
      title="Outro konfigurieren"
      description="Bekanntmachungen, Frageneinreichung, Kalender und eine optionale Buchungsfolie bilden den Abschluss."
      initialItemId={initialItemId}
      backHref={`/quiz/${quizIdValue}`}
      items={[
        {
          id: OUTRO_SLIDES[0].id,
          title: OUTRO_SLIDES[0].title,
          description: OUTRO_SLIDES[0].description,
          status:
            quiz.outro_bekanntmachungen?.trim() ||
            quiz.outro_musik_url?.trim()
            ? "configured"
            : "notice",
          panel: (
            <FixedSlideForm
              action={saveOutroSlide}
              previewHref={`/quiz/${quizIdValue}/show/bekanntmachungen`}
            >
<input type="hidden" name="quizId" value={quizIdValue} />
<input type="hidden" name="slideId" value="announcements" />
<FixedSlideEnabledField defaultEnabled={slideVisibility.announcements} />
<FixedSlideFields id="announcements" config={{version:1,body:quiz.outro_bekanntmachungen??undefined}} media={<BlobUploadField
                label="Outro-Musik"
                quizId={quizIdValue}
                hiddenFieldName="outroMusikUrl"
                currentUrl={quiz.outro_musik_url}
                slot="OUTRO_AUDIO"
                accept=".mp3,audio/mpeg,audio/mp3"
              />}/>
</FixedSlideForm>
          ),
        },
        {
          id: OUTRO_SLIDES[1].id,
          title: OUTRO_SLIDES[1].title,
          description: OUTRO_SLIDES[1].description,
          status: slideVisibility.questionSubmission ? "configured" : "notice",
          panel: (
            <FixedSlideForm
              action={saveOutroSlide}
              previewHref="/frage-einreichen"
            >
<input type="hidden" name="quizId" value={quizIdValue} />
<input type="hidden" name="slideId" value="questionSubmission" />
<FixedSlideEnabledField defaultEnabled={slideVisibility.questionSubmission} />
<FixedSlideFields id="questionSubmission" config={questionSubmissionSlide}/>
</FixedSlideForm>
          ),
        },
        {
          id: OUTRO_SLIDES[2].id,
          title: OUTRO_SLIDES[2].title,
          description: OUTRO_SLIDES[2].description,
          status: "configured",
          panel: (
            <FixedSlideForm
              action={saveOutroSlide}
              previewHref={PUBLIC_CALENDAR_LANDING_PATH}
            >
<input type="hidden" name="quizId" value={quizIdValue} />
<input type="hidden" name="slideId" value="calendar" />
<FixedSlideEnabledField defaultEnabled={slideVisibility.calendar} />
<div className="rounded-2xl border border-cyan-200 bg-cyan-50 p-5 text-sm text-cyan-950">
                <p className="font-black">Kein PubQuiz mehr verpassen</p>
                <p className="mt-2 leading-6">
                  Der Slide zeigt einen großen QR-Code zum allgemeinen öffentlichen
                  PubQuiz-Kalender. Das Ziel ist bei jedem Quiz identisch und enthält
                  niemals private Termine.
                </p>
              </div>
<FixedSlideFields id="calendar" config={calendarSlide}/>
</FixedSlideForm>
          ),
        },
        {
          id: "booking", title: "Buchung / Kontakt", description: "Quizabend anfragen, Kontakt und dynamischer QR-Code",
          status: slideVisibility.booking ? "configured" : "notice",
          panel: <FixedSlideForm action={saveOutroSlide} previewHref={`/quiz/${quizIdValue}/test`}>
<input type="hidden" name="quizId" value={quizIdValue} />
<input type="hidden" name="slideId" value="booking" />
<FixedSlideEnabledField defaultEnabled={slideVisibility.booking} />
<FixedSlideFields id="booking" config={bookingSlide}/>
</FixedSlideForm>,
        },
      ]}
    />
  );
}
