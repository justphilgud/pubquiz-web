import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { questionTemplateIds } from "@/app/fragen/editor/templates/questionTemplateRegistry";
import { newQuizIntroMedia } from "@/app/quiz/quizIntroMedia";
import { buildStorybookExperienceRuntime } from "@/app/rendering/presentationTemplates/storybookExperienceFixture";
import {
  ArtworkSolutionSlide,
  formatArtworkAlternatives,
} from "./ArtworkSolutionSlide";
import PresentationSlideRenderer, {
  type PresentationSlideDisplayState,
} from "./PresentationSlideRenderer";
import { buildPresentationQualityFixture } from "./presentationQualityFixtures";
import { resolvePresentationLayout } from "./presentationLayoutResolver";
import { isIntroMusicSlide } from "./presentationSlideMetadata";
import ModerationToolbar from "../../quiz/[quizId]/moderation/components/ModerationToolbar";
import PresentationPreview from "../../quiz/[quizId]/moderation/components/PresentationPreview";
import {
  resolveIntermediateStandingsAudience,
} from "./presentationRankingPolicy";
import {
  buildPraesentationSlides,
  type Slide,
} from "../../quiz/[quizId]/praesentation/buildPraesentationSlides";

const rendererSource = readFileSync(
  new URL("./PresentationSlideRenderer.tsx", import.meta.url),
  "utf8",
) + readFileSync(new URL("./FixedEventSlideContent.tsx",import.meta.url),"utf8");

test("LOVD November: every registered question template exposes the shared block number", () => {
  for (const templateId of Object.values(questionTemplateIds)) {
    const fixture = buildPresentationQualityFixture("short", "EDITORIAL");
    assert.ok(fixture.slide.typ === "frage");
    fixture.slide.frage.templateId = templateId;
    fixture.slide.frageIndexImBlock = 17;
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, fixture));
    assert.match(html, /aria-label="Frage 17, Folie 1 von 1"/, templateId);
  }
});

test("Meme, translation and pairs keep deck numbers on question, solution and moderation preview in every layout", () => {
  for (const style of ["EDITORIAL", "NEON", "KOMM_ONE", "BIRTHDAY", "CORPORATE", "PHIL_GUD"] as const) {
    for (const templateId of [questionTemplateIds.memeCaption, questionTemplateIds.translationReadAloud, questionTemplateIds.pairs]) {
      const fixture = buildPresentationQualityFixture("short", style);
      assert.ok(fixture.slide.typ === "frage");
      fixture.slide.frage.templateId = templateId;
      for(const number of [17,1,8,17]) for(const typ of ["frage","aufloesung"] as const) {
        const slide = {...fixture.slide,typ,frageIndexImBlock:number};
        const html = renderToStaticMarkup(createElement(PresentationSlideRenderer,{...fixture,slide}));
        assert.match(html,new RegExp(`Frage ${number}${typ==='aufloesung'?' · Auflösung':''}`),`${style}/${templateId}/${typ}`);
        assert.match(html,new RegExp(`data-question-sequence="${number}"`),"number is inside the question composition, not only in header metadata");
        const preview = renderToStaticMarkup(createElement(PresentationPreview,{slide}));
        assert.match(preview,new RegExp(`Frage ${number}`));
      }
    }
  }
});

test("LOVD November: next preview follows reordered flow with configured title and type fallback", () => {
  const fixture = buildPresentationQualityFixture("qr", "EDITORIAL");
  assert.ok(fixture.slide.typ === "ablauf");
  const rules: Slide = { ...fixture.slide, element: { ...fixture.slide.element, type: "RULES", label: "", config: { version: 1, title: "Unsere Regeln" } } };
  const ceremony: Slide = { ...fixture.slide, element: { ...fixture.slide.element, type: "WINNER", label: "", config: { version: 1 } } };
  for (const [sequence, title] of [[[ceremony, rules], "Gewinner"], [[rules, ceremony], "Unsere Regeln"]] as const) {
    assert.match(renderToStaticMarkup(createElement(PresentationPreview, { slide: sequence[0] })), new RegExp(title));
  }
});

for (const style of ["EDITORIAL", "NEON", "KOMM_ONE", "BIRTHDAY", "CORPORATE"] as const) {
  test(`${style}: waiting preserves configured copy and paragraphs alongside video and start time`, () => {
    const fixture = buildPresentationQualityFixture("lovd-intro", style);
    fixture.quiz.intro_wartetext = "Eigener Wartehinweis\n\nZweiter Absatz";
    fixture.quiz.intro_video_url = "/qa-intro.mp4";
    fixture.quiz.intro_startzeit = "20:15";
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, fixture));
    assert.ok(html.includes(fixture.quiz.intro_wartetext));
    assert.match(html, /whitespace-pre-line/);
    assert.match(html, /qa-intro.mp4/);
    assert.match(html, /20:15/);
  });
}

test("standard welcome renders current quiz copy with intact paragraphs and title casing", () => {
  const fixture = buildPresentationQualityFixture("intro", "CORPORATE");
  fixture.quiz.intro_begruessungstitel = "im LOVD";
  fixture.quiz.intro_begruessungstext = "Willkommen zum heutigen Quizabend!\n\nNATAN heißt jetzt LOVD";
  fixture.quiz.ablaufElemente = [{
    quiz_ablauf_element_id: 31, typ: "WELCOME", anker_typ: "BEFORE_QUIZ",
    anker_schluessel: "QUIZ", quiz_abschnitt_id: null, sortierung: 30,
    ist_sichtbar: true, ist_standard: true, bezeichnung: "Begrüßung",
    konfiguration: { version: 1, title: "Oktober", body: "Willkommen zum heutigen Quizabend!" },
  }];
  const slides = buildPraesentationSlides(fixture.quiz);
  const slideIndex = slides.findIndex((slide) => slide.typ === "ablauf" && slide.element.type === "WELCOME");
  const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    ...fixture, slides, slideIndex, slide: slides[slideIndex],
  }));
  assert.match(html, /<h2 style="text-transform:none">im LOVD<\/h2>/);
  assert.ok(html.includes(`class="presentation-flow-lead">${fixture.quiz.intro_begruessungstext}</p>`));
  assert.ok(!html.includes(">Oktober<"));
});

for (const style of ["EDITORIAL", "NEON", "KOMM_ONE", "BIRTHDAY", "CORPORATE"] as const) {
  test(`${style}: image choices retain order and only resolution renders answer information`, () => {
    const fixture = buildPresentationQualityFixture("choice4", style);
    assert.equal(fixture.slide.typ, "frage");
    if (fixture.slide.typ !== "frage") return;
    const question = fixture.slide.frage;
    question.medien = [{ medien_id: 77, datei: "flag.png", medientyp: "Bild", sortierung: 1, bemerkung: null }];
    question.antwort_reihenfolge = [3, 1, 4, 2];
    question.antworten = question.antworten.map((answer, index) => ({ ...answer,
      zusatzinformation: index < 2 ? `Information-${answer.antwort_id}\nZweite Zeile` : null,
    }));
    question.presentationLayouts.question = resolvePresentationLayout({ templateId: null,
      phase: "QUESTION", questionText: question.frage, answerOptionCount: 4,
      structuredFieldCount: 0, media: [{ fileName: "flag.png", mediaType: "Bild", scope: "QUESTION" }],
    });
    assert.equal(question.presentationLayouts.question.variant, "MEDIA_FOCUS");
    const before = renderToStaticMarkup(createElement(PresentationSlideRenderer, fixture));
    assert.match(before, /data-media-choices="true"/);
    assert.match(before, /src="[^"]*flag.png"/);
    const options = [...before.matchAll(/class="presentation-answer-option[^"]*"[^>]*>([\s\S]*?)<\/div>/g)];
    assert.equal(options.length, 4);
    for (const [index, id] of question.antwort_reihenfolge.entries()) {
      assert.ok(options[index][1].includes(question.antworten.find(answer => answer.antwort_id === id)!.antwort));
      assert.ok(options[index][1].includes(`${String.fromCharCode(65 + index)}.`));
    }
    assert.doesNotMatch(before, /Information-|data-correct=|Richtige Antwort/);
    const after = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
      ...fixture, slide: { ...fixture.slide, typ: "aufloesung" },
    }));
    const resolved = [...after.matchAll(/class="presentation-solution-option[^"]*"[^>]*>([\s\S]*?)<\/div>/g)];
    assert.equal(resolved.length, 4);
    for (const [index, id] of question.antwort_reihenfolge.entries()) {
      const answer = question.antworten.find(entry => entry.antwort_id === id)!;
      if (answer.zusatzinformation) assert.ok(resolved[index][1].includes(answer.zusatzinformation));
      else assert.doesNotMatch(resolved[index][1], /presentation-answer-information/);
    }
    assert.match(after, /data-correct="true"/);
  });
}

for (const style of ["EDITORIAL", "NEON", "KOMM_ONE", "BIRTHDAY", "CORPORATE"] as const) {
  test(`${style}: stored image-question reproduction keeps notes exclusively on the associated resolution`, () => {
    const question = renderToStaticMarkup(createElement(PresentationSlideRenderer,
      buildPresentationQualityFixture("image-choice", style)));
    const solution = renderToStaticMarkup(createElement(PresentationSlideRenderer,
      buildPresentationQualityFixture("image-choice-solution", style)));
    for (const answer of ["Hollywood", "Samsung", "Copacabana", "Coca-Cola"]) {
      assert.ok(question.includes(answer));
      assert.ok(solution.includes(answer));
    }
    assert.doesNotMatch(question, /ca\. 107|41x13m|Gibt es gar nicht|data-correct=/);
    for (const note of ["ca. 107 × 13,7 m", "41x13m", "Gibt es gar nicht"]) assert.ok(solution.includes(note));
    assert.match(solution, /data-correct="true"/);
  });
}

test("default intro audio is controllable for flow and legacy slides with visible start/pause labels", () => {
  const fixture = buildPresentationQualityFixture("short", "EDITORIAL");
  const quiz = { ...fixture.quiz, intro_musik_url: null, intro_startsequenz_text: "Intro-Test" };
  const flowSlide = buildPraesentationSlides(quiz).find(isIntroMusicSlide);
  assert.ok(flowSlide);
  assert.equal(flowSlide.typ, "ablauf");
  const legacySlide: Slide = { typ: "fixer-slide", slideTyp: "startsequenz" };
  const action = () => {};
  for (const slide of [flowSlide, legacySlide]) {
    assert.equal(isIntroMusicSlide(slide), true);
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, { ...fixture, quiz, slide, slides: [slide] }));
    assert.match(html, /src="\/medien\/audio\/intro\/mexico.mp3"/);
    for (const playing of [false, true]) {
      const controls = renderToStaticMarkup(createElement(ModerationToolbar, {
        blockFreigegeben: false, mediumOverlayAktiv: false, audioLaeuft: playing,
        istIntroMusikSlide: isIntroMusicSlide(slide), hatMedien: false, hatAudio: isIntroMusicSlide(slide),
        istCountdownSlide: false, countdownDauerMinuten: 5, countdownRestSekunden: 300,
        showSchaetzfrageControls: false, onZurErstenSlide: action, onZurueck: action, onWeiter: action,
        onBlockToggle: action, onMediumToggle: action, onAudioToggle: action, onAuswertungOeffnen: action,
        onSchaetzfrageStarten: action, onSchaetzfrageLoesungZeigen: action, onSchaetzfrageZurueck: action,
        onCountdownDauerChange: action, onCountdownStart: action, onCountdownReset: action,
      }));
      assert.match(controls, playing ? /Intro-Musik pausieren/ : /Intro-Musik starten \/ fortsetzen/);
      assert.match(controls, /data-testid="intro-speaker-control"/);
      assert.match(controls, new RegExp(`aria-pressed="${playing}"`));
      assert.match(controls, /aria-describedby="intro-audio-activation-help"/);
      const speakerContent = controls.match(/<button[^>]*data-testid="intro-speaker-control"[^>]*>([\s\S]*?)<\/button>/)?.[1];
      assert.ok(speakerContent);
      assert.match(speakerContent, /<svg/);
      assert.doesNotMatch(speakerContent, /Intro-Musik/);
      assert.doesNotMatch(controls, /disabled=""[^>]*>[^<]*Intro-Musik/);
    }
  }
  assert.equal(isIntroMusicSlide(undefined), false);
  assert.equal(isIntroMusicSlide({ typ: "fixer-slide", slideTyp: "regeln" }), false);
});

test("LOVD waiting video and synchronized countdown use stored sources and stay silent after removal", () => {
  const fixture = buildPresentationQualityFixture("lovd-intro", "EDITORIAL");
  const quiz = { ...fixture.quiz, intro_startsequenz_text: "Gleich geht’s los",
    ...newQuizIntroMedia({ slug: "lovd", default_presentation_template_id: null }) };
  const slides = buildPraesentationSlides(quiz);
  const waiting = slides.find((slide) => slide.typ === "ablauf" && slide.element.type === "WAITING");
  const countdown = slides.find(isIntroMusicSlide);
  assert.ok(waiting && countdown && quiz.intro_video_url && quiz.intro_musik_url);
  const render = (slide: Slide, stored = quiz) => renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    ...fixture, quiz: stored, slide, slides,
  }));
  assert.ok(render(waiting).includes(`<source src="${quiz.intro_video_url}" type="video/mp4"`));
  for (const slide of [countdown, { typ: "fixer-slide", slideTyp: "startsequenz" } as const]) {
    const configured = render(slide);
    assert.ok(configured.includes(`src="${quiz.intro_musik_url}"`));
    assert.match(configured, /class="lovd-start-countdown-slot"><audio/);
    const removed = render(slide, { ...quiz, intro_musik_url: "" });
    assert.doesNotMatch(removed, /<audio|mexico\.mp3|lovd-start-countdown-slot/);
    assert.match(removed, /Gleich geht’s los/);
  }
  assert.doesNotMatch(render(waiting, { ...quiz, intro_video_url: "" }), /<video|<source/);
});

test("LOVD open text has no empty answer surface while closed choices and media remain", () => {
  for (const scenario of ["short", "choice4", "image-long"] as const) {
    const fixture = buildPresentationQualityFixture(scenario, "EDITORIAL");
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, fixture));
    assert.doesNotMatch(html, /Keine Antwortmöglichkeiten/);
    if (scenario === "short") assert.doesNotMatch(html, /presentation-answer-panel/);
    if (scenario === "choice4") assert.match(html, /Berlin/);
    if (scenario === "image-long") assert.match(html, /img/);
  }
});

test("LOVD start sequence keeps audio countdown before copy without public activation", () => {
  const fixture = buildPresentationQualityFixture("short", "EDITORIAL");
  const start: Slide = { typ: "fixer-slide", slideTyp: "startsequenz" };
  const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    ...fixture, slide: start, slides: [start],
    displayState: { ...fixture.displayState, remoteCountdownDauerSekunden: 212, remoteCountdownStatus: "idle" },
  }));
  assert.match(html, /Gleich geht’s los/);
  assert.doesNotMatch(html, /presentation-start-play-mark|Medienwiedergabe einmalig aktivieren/);
  assert.ok(html.indexOf("lovd-start-countdown-slot") < html.indexOf("Gleich geht’s los"));
  const startRenderer = rendererSource.slice(rendererSource.indexOf("function renderStartsequenzSlide"), rendererSource.indexOf("function renderFixenSlide"));
  assert.doesNotMatch(startRenderer, /remoteCountdown|setInterval|Date\.now/);
});

test("AP3: both rules slides render distinct modes without revealing the answer", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const pixel = runtime.quiz.fragen.find((question) => question.templateId === "pixelbild");
  assert.ok(pixel);
  for (const mode of ["STAGED", "CHALLENGE"] as const) {
    const slide: Slide = { typ: "pixel-erklaerung", abschnitt: null, frage: { ...pixel,
      templateConfig: { ...pixel.templateConfig!, pixelMode: mode } } };
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
      quiz: runtime.quiz, slide, slides: [slide], slideIndex: 0, slideLabel: "Pixelbild · Spielregeln",
      theme: runtime.theme, displayState,
    }));
    assert.match(html, mode === "STAGED" ? /Stufenwertung/ : /Challenge/);
    assert.match(html, mode === "STAGED" ? /Stufe 3: 3 Punkte/ : /Falscher Stop: −1/);
    assert.doesNotMatch(html, /pixel_original_image/);
  }
});

test("AP3: live pixel audience displays stage and absolute countdown before and after a Challenge", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const pixel = runtime.quiz.fragen.find((question) => question.templateId === "pixelbild");
  assert.ok(pixel);
  const slide: Slide = { typ: "frage", abschnitt: null, frage: pixel, frageIndexImBlock: 1, fragenAnzahlImBlock: 1 };
  for (const stopped of [false, true]) {
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
      quiz: runtime.quiz, slide, slides: [slide], slideIndex: 0, slideLabel: "Pixelbild",
      theme: runtime.theme, displayState: { ...displayState, pixelState: {
        interactionType: "PIXEL_STOP", mode: "CHALLENGE", state: stopped ? "COUNTDOWN" : "OPEN",
        effectivePixelStage: 1, stopped, stoppedByTeamName: stopped ? "Testteam" : null,
        stoppedAt: stopped ? new Date(displayState.now).toISOString() : null,
        stoppedAtStage: stopped ? 1 : null, submissionDeadlineAt: null,
        stageDeadlineAt: new Date(displayState.now + 12_000).toISOString(), resolution: null,
      } },
    }));
    assert.match(html, /12 s/);
    assert.match(html, /Challenge · Stufe 3/);
    if (stopped) assert.match(html, /Restantwortzeit/);
  }
});

test("meme intro and live question reflect the authoritative timed or untimed configuration", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const baseQuestion = runtime.quiz.fragen[0];
  assert.ok(baseQuestion);
  const memeQuestion = {
    ...baseQuestion,
    frage: "Beschriftet dieses Meme",
    templateId: "meme_beschriften",
    memeConfig: {
      version: 1 as const,
      timerEnabled: true as const,
      responseDurationSeconds: 120,
      maxPresentedMemes: 4,
    },
    medien: [{
      medien_id: 901,
      datei: "questions/meme-base.webp",
      medientyp: "Bild",
      sortierung: 1,
      bemerkung: "Meme-Basisbild",
      slotKey: "question_image",
    }],
    bildMedien: [{
      medien_id: 901,
      datei: "questions/meme-base.webp",
      medientyp: "Bild",
      slotKey: "question_image",
    }],
    antworten: [],
    antwortfelder: [],
  };
  const quiz = { ...runtime.quiz, fragen: [memeQuestion] };
  const introSlide: Slide = {
    typ: "meme-erklaerung",
    abschnitt: null,
    frage: memeQuestion,
  };
  const questionSlide: Slide = {
    typ: "frage",
    abschnitt: null,
    frage: memeQuestion,
    frageIndexImBlock: 1,
    fragenAnzahlImBlock: 1,
  };
  const introHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz,
    slide: introSlide,
    slides: [introSlide, questionSlide],
    slideIndex: 0,
    slideLabel: "Meme-Runde",
    theme: runtime.theme,
    displayState: {
      ...displayState,
      teamJoinState: { teams: [], totalTeams: 3, remainingTeams: 3 },
      memeState: null,
    },
  }));
  assert.match(introHtml, /2 Minuten/);
  assert.match(introHtml, /Maximal 4 Memes/);
  assert.match(introHtml, /3 Teams angemeldet/);
  assert.doesNotMatch(introHtml, /Sekunden verbleibend/);

  const liveHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz,
    slide: questionSlide,
    slides: [introSlide, questionSlide],
    slideIndex: 1,
    slideLabel: "What the Meme!",
    theme: runtime.theme,
    displayState: {
      ...displayState,
      memeState: {
        state: "COUNTDOWN",
        deadlineAt: new Date(displayState.now + 42_000).toISOString(),
        timerEnabled: true,
        responseDurationSeconds: 120,
        maxPresentedMemes: 4,
      },
      liveResultState: {
        kind: "TEXT",
        visible: true,
        state: "COUNTDOWN",
        finalAnswers: 1,
        totalTeams: 3,
        publicResponses: [{
          submissionId: 1,
          publicText: "Darf nicht auf der Leinwand erscheinen",
        }],
      },
    },
  }));
  assert.match(liveHtml, /questions\/meme-base\.webp/);
  assert.match(liveHtml, /42/);
  assert.match(liveHtml, /42 Sekunden verbleibend/);
  assert.doesNotMatch(liveHtml, /Darf nicht auf der Leinwand erscheinen|Live-Antworten/);

  const untimedQuestion = {
    ...memeQuestion,
    memeConfig: {
      version: 1 as const,
      timerEnabled: false as const,
      responseDurationSeconds: null,
      maxPresentedMemes: 4,
    },
  };
  const untimedIntro: Slide = { typ: "meme-erklaerung", abschnitt: null, frage: untimedQuestion };
  const untimedLive: Slide = { ...questionSlide, frage: untimedQuestion };
  const untimedIntroHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz: { ...quiz, fragen: [untimedQuestion] },
    slide: untimedIntro,
    slides: [untimedIntro, untimedLive],
    slideIndex: 0,
    slideLabel: "Meme-Runde",
    theme: runtime.theme,
    displayState: { ...displayState, teamJoinState: { teams: [], totalTeams: 3, remainingTeams: 3 } },
  }));
  assert.match(untimedIntroHtml, /Moderator beendet die Einreichungsphase|Ohne Zeitlimit/);
  assert.doesNotMatch(untimedIntroHtml, /\d+ Sekunden|\d+ Minuten/);

  const untimedLiveHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz: { ...quiz, fragen: [untimedQuestion] },
    slide: untimedLive,
    slides: [untimedIntro, untimedLive],
    slideIndex: 1,
    slideLabel: "What the Meme!",
    theme: runtime.theme,
    displayState: {
      ...displayState,
      memeState: {
        state: "OPEN",
        deadlineAt: null,
        timerEnabled: false,
        responseDurationSeconds: null,
        maxPresentedMemes: 4,
      },
    },
  }));
  assert.match(untimedLiveHtml, /Einreichungen geöffnet/);
  assert.doesNotMatch(untimedLiveHtml, /Sekunden verbleibend|>–</);

  const untimedClosedHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz: { ...quiz, fragen: [untimedQuestion] },
    slide: untimedLive,
    slides: [untimedIntro, untimedLive],
    slideIndex: 1,
    slideLabel: "What the Meme!",
    theme: runtime.theme,
    displayState: {
      ...displayState,
      memeState: {
        state: "CLOSED",
        deadlineAt: null,
        timerEnabled: false,
        responseDurationSeconds: null,
        maxPresentedMemes: 4,
      },
    },
  }));
  assert.match(untimedClosedHtml, /Einreichungen beendet/);
  assert.doesNotMatch(untimedClosedHtml, /Sekunden verbleibend|>0<|Sekunden/);
});
const playerSource = readFileSync(
  new URL(
    "../../quiz/[quizId]/praesentation/QuizPraesentationPlayer.tsx",
    import.meta.url,
  ),
  "utf8",
);
const moderationPreviewSource = readFileSync(
  new URL(
    "../../quiz/[quizId]/moderation/components/CurrentSlidePanel.tsx",
    import.meta.url,
  ),
  "utf8",
);
const moderationClientSource = readFileSync(
  new URL(
    "../../quiz/[quizId]/moderation/ModerationClient.tsx",
    import.meta.url,
  ),
  "utf8",
);
const designSystemSource = readFileSync(
  new URL("./PresentationDesignSystem.tsx", import.meta.url),
  "utf8",
);
const globalStylesSource = readFileSync(
  new URL("../../globals.css", import.meta.url),
  "utf8",
);

const displayState: PresentationSlideDisplayState = {
  renderMode: "DESIGN_PREVIEW",
  templateRevealCount: 0,
  punktestand: [],
  intermediateStandings: [],
  endstandRevealCount: 0,
  now: Date.UTC(2026, 7, 21, 20),
  estimationPhase: "HIDDEN",
  schaetzfrage: null,
  isSchaetzfrageLoading: false,
  remoteCountdownDauerSekunden: null,
  remoteCountdownStartedAt: null,
  remoteCountdownStatus: null,
  mediaOverlayActive: false,
  playbackCommand: null,
  playbackCommandId: 0,
};

test("true/false stays neutral before reveal and marks the configured false answer after reveal", () => {
  const fixture = buildPresentationQualityFixture("true-false", "KOMM_ONE");
  const questionHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, fixture));
  assert.match(questionHtml, /data-presentation-phase="question"/);
  assert.equal((questionHtml.match(/presentation-true-false-option/g) ?? []).length, 2);
  assert.doesNotMatch(questionHtml, /data-correct=/);

  assert.equal(fixture.slide.typ, "frage");
  if (fixture.slide.typ !== "frage") return;
  const falseQuestion = structuredClone(fixture.slide.frage);
  assert.equal(falseQuestion.templateConfig?.templateData?.kind, "TRUE_FALSE");
  if (falseQuestion.templateConfig?.templateData?.kind !== "TRUE_FALSE") return;
  falseQuestion.templateConfig.templateData.correctAnswer = false;
  const solutionSlide: Slide = {
    typ: "aufloesung",
    abschnitt: null,
    frage: falseQuestion,
    frageIndexImBlock: 1,
    fragenAnzahlImBlock: 1,
  };
  const solutionHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    ...fixture,
    slide: solutionSlide,
    slides: [solutionSlide],
    slideLabel: "Auflösung",
  }));

  assert.match(solutionHtml, /data-presentation-phase="solution"/);
  assert.match(solutionHtml, /data-correct="false"[^>]*>[\s\S]*Wahr[\s\S]*✕ Falsche Antwort/);
  assert.match(solutionHtml, /data-correct="true"[^>]*>[\s\S]*Falsch[\s\S]*✓ Richtige Antwort/);

  const storybook = buildPresentationQualityFixture("true-false", "BIRTHDAY");
  assert.equal(storybook.slide.typ, "frage");
  if (storybook.slide.typ !== "frage") return;
  const storybookQuestion = structuredClone(storybook.slide.frage);
  assert.equal(storybookQuestion.templateConfig?.templateData?.kind, "TRUE_FALSE");
  if (storybookQuestion.templateConfig?.templateData?.kind !== "TRUE_FALSE") return;
  storybookQuestion.templateConfig.templateData.correctAnswer = false;
  const storybookSolution: Slide = {
    typ: "aufloesung",
    abschnitt: null,
    frage: storybookQuestion,
    frageIndexImBlock: 1,
    fragenAnzahlImBlock: 1,
  };
  const storybookHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    ...storybook,
    slide: storybookSolution,
    slides: [storybookSolution],
    slideLabel: "Auflösung",
  }));
  assert.match(storybookHtml, /data-presentation-layout="SOLUTION_FOCUS"/);
  assert.match(storybookHtml, /data-storybook-question-kind="TRUE_FALSE"/);
  assert.match(storybookHtml, /data-correct="false"[^>]*>[\s\S]*Wahr[\s\S]*✕ Falsche Antwort/);
  assert.match(storybookHtml, /data-correct="true"[^>]*>[\s\S]*Falsch[\s\S]*✓ Richtige Antwort/);
});

test("start sequence and shared legacy labels use theme-aware hooks", () => {
  assert.match(rendererSource, /presentation-start-sequence-backdrop/);
  assert.match(rendererSource, /activationClassName="presentation-start-media-activation"/);
  assert.match(rendererSource, /presentation-start-play-mark[^\n]*var\(--quiz-primary\)/);
  assert.match(rendererSource, /presentation-prizes-slide[\s\S]*presentation-legacy-kicker[\s\S]*Preise/);
  assert.doesNotMatch(
    rendererSource.match(/className="presentation-start-play-mark[^\n]+/)?.[0] ?? "",
    /pink-/,
  );
});

test("renderer covers the central slide types without player orchestration", () => {
  for (const slideType of [
    '"fixer-slide"',
    '"block"',
    '"frage"',
    '"aufloesung"',
    '"pause"',
    '"zwischenstand"',
    '"endstand"',
  ]) {
    assert.match(rendererSource, new RegExp(slideType));
  }

  assert.match(rendererSource, /templateData\?\.kind === "GOOGLE_REVIEWS"/);
  assert.match(rendererSource, /renderMedienKarte/);
  for (const editorialType of [
    "IMAGE",
    "IMAGE_GALLERY",
    "TEXT",
    "QUOTE",
    "PORTRAIT",
    "MEDIA_SEQUENCE",
    "AUDIO",
    "VIDEO",
  ]) {
    assert.match(rendererSource, new RegExp(`type === "${editorialType}"`));
  }
  assert.match(rendererSource, /SynchronizedMedia kind="audio"/);
  assert.match(rendererSource, /SynchronizedMedia kind="video"/);
  assert.match(rendererSource, /CALENDAR_SUBSCRIPTION/);
  assert.match(rendererSource, /url:calendarUrl/);
  assert.match(rendererSource, /QRCode value=\{target.url\}/);
  assert.doesNotMatch(rendererSource, /statusActions/);
  assert.doesNotMatch(
    rendererSource,
    /freigabeQuizBlock|schliesseQuizBlock|setPraesentationSlideIndex|starteQuiz/,
  );
  assert.doesNotMatch(rendererSource, /Zurück|Weiter →|setPraesentationSlideIndex/);
});

test("renderer exposes semantic hooks for LOVD badges, media and legacy flow slides", () => {
  for (const semanticHook of [
    "presentation-question-label",
    "presentation-solution-label",
    "presentation-solution-answer",
    "presentation-correct-answer-value",
    "presentation-audio-control",
    "presentation-media-fallback",
    "presentation-audio-status",
    "presentation-estimation-slide",
    "presentation-legacy-slide",
    "presentation-countdown-slide",
    "presentation-qr-slide",
    "presentation-runtime-status",
    "presentation-media-overlay",
  ]) {
    assert.match(rendererSource, new RegExp(semanticHook));
  }
  assert.match(rendererSource, /<PresentationAudioWaveform/);
  assert.match(readFileSync("app/rendering/presentation/PresentationAudioWaveform.tsx","utf8"), /presentation-audio-waveform/);
  assert.match(rendererSource, /data-correct=\{antwort\.ist_richtig\}/);
  assert.match(rendererSource, /data-correct="true"/);
  assert.doesNotMatch(rendererSource, /PreviewAudioPlayer|presentation-preview-audio|presentation-audio-play-mark/);
});

test("open solutions render short and long canonical answers without fake alternatives", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const theme = structuredClone(runtime.theme);
  theme.design.stylePreset = "EDITORIAL";

  for (const solutionText of ["7", "Never Gonna Give You Up"]) {
    const baseQuestion = runtime.quiz.fragen[0];
    assert.ok(baseQuestion);
    const answerId = 70;
    const layoutInput = {
      templateId: null,
      questionText: "Wie lautet die gesuchte Lösung?",
      answerOptionCount: 1,
      structuredFieldCount: 0,
      media: [],
    };
    const question = {
      ...baseQuestion,
      frage: "Wie lautet die gesuchte Lösung?",
      templateId: null,
      templateConfig: null,
      freie_antwort_erlaubt: true,
      urspruenglicher_antwortmodus: "OPEN" as const,
      effektiver_antwortmodus: "OPEN" as const,
      presentationLayouts: {
        question: resolvePresentationLayout({ ...layoutInput, phase: "QUESTION" }),
        solution: resolvePresentationLayout({ ...layoutInput, phase: "SOLUTION" }),
      },
      antwort_reihenfolge: [answerId],
      medien: [],
      bildMedien: [],
      antwortfelder: [],
      antworten: [{
        antwort_id: answerId,
        antwort: solutionText,
        ist_richtig: true,
        antworttyp: "Text",
        medien: [],
      }],
    };
    const quiz = { ...runtime.quiz, fragen: [question] };
    const slide: Slide = {
      typ: "aufloesung",
      abschnitt: quiz.abschnitte[0],
      frage: question,
      frageIndexImBlock: 1,
      fragenAnzahlImBlock: 1,
    };
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
      quiz,
      slide,
      slides: [slide],
      slideIndex: 0,
      slideLabel: "Offene Frage · Auflösung",
      theme,
      displayState,
    }));

    assert.match(html, /data-presentation-layout="SOLUTION_FOCUS"/);
    assert.match(html, /data-correct="true"/);
    assert.ok(html.includes(solutionText));
    assert.doesNotMatch(html, /presentation-solution-option/);
    assert.equal((html.match(/presentation-correct-answer-value/g) ?? []).length, 1);
  }
});

test("solution respects the effective quiz answer form when stored choices exist", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const theme = structuredClone(runtime.theme);
  theme.design.stylePreset = "EDITORIAL";
  const baseQuestion = runtime.quiz.fragen[0];
  assert.ok(baseQuestion);
  const answers = [
    { antwort_id: 40, antwort: "40", ist_richtig: true, antworttyp: "Text", medien: [] },
    { antwort_id: 50, antwort: "50", ist_richtig: false, antworttyp: "Text", medien: [] },
    { antwort_id: 60, antwort: "60", ist_richtig: false, antworttyp: "Text", medien: [] },
    { antwort_id: 90, antwort: "90", ist_richtig: false, antworttyp: "Text", medien: [] },
  ];

  const renderSolution = (effectiveMode: "OPEN" | "CLOSED") => {
    const layoutInput = {
      templateId: null,
      questionText: "Welcher Zahl entspricht die römische Zahl XL?",
      answerOptionCount: answers.length,
      structuredFieldCount: 0,
      media: [],
    };
    const question = {
      ...baseQuestion,
      frage: layoutInput.questionText,
      templateId: null,
      templateConfig: null,
      freie_antwort_erlaubt: effectiveMode === "OPEN",
      urspruenglicher_antwortmodus: "CLOSED" as const,
      effektiver_antwortmodus: effectiveMode,
      presentationLayouts: {
        question: resolvePresentationLayout({ ...layoutInput, phase: "QUESTION" }),
        solution: resolvePresentationLayout({ ...layoutInput, phase: "SOLUTION" }),
      },
      antwort_reihenfolge: answers.map((answer) => answer.antwort_id),
      medien: [],
      bildMedien: [],
      antwortfelder: [],
      antworten: answers,
    };
    const quiz = { ...runtime.quiz, fragen: [question] };
    const slide: Slide = {
      typ: "aufloesung",
      abschnitt: quiz.abschnitte[0],
      frage: question,
      frageIndexImBlock: 1,
      fragenAnzahlImBlock: 1,
    };
    return renderToStaticMarkup(createElement(PresentationSlideRenderer, {
      quiz,
      slide,
      slides: [slide],
      slideIndex: 0,
      slideLabel: "XL · Auflösung",
      theme,
      displayState,
    }));
  };

  const openHtml = renderSolution("OPEN");
  assert.match(openHtml, />40</);
  assert.doesNotMatch(openHtml, />50</);
  assert.doesNotMatch(openHtml, />60</);
  assert.doesNotMatch(openHtml, />90</);
  assert.doesNotMatch(openHtml, /presentation-solution-option/);

  const closedHtml = renderSolution("CLOSED");
  for (const answer of answers) assert.ok(closedHtml.includes(answer.antwort));
  assert.equal((closedHtml.match(/presentation-solution-option/g) ?? []).length, 4);
});

test("FaceMorph keeps structured answer fields out of the question slide and reveals both people", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const baseQuestion = runtime.quiz.fragen[0];
  assert.ok(baseQuestion);
  const faceMorphQuestion = {
    ...baseQuestion,
    frage: "Welche zwei Personen wurden hier kombiniert?",
    templateId: "face_morph",
    templateConfig: null,
    presentationLayouts: {
      question: resolvePresentationLayout({
        templateId: "face_morph",
        phase: "QUESTION",
        legacyLayout: "standard",
        questionText: "Welche zwei Personen wurden hier kombiniert?",
        answerOptionCount: 0,
        structuredFieldCount: 2,
        media: [{
          fileName: "questions/face-morph.webp",
          mediaType: "Bild",
          scope: "QUESTION",
          slotKey: "face_morph_result",
        }],
      }),
      solution: resolvePresentationLayout({
        templateId: "face_morph",
        phase: "SOLUTION",
        legacyLayout: "standard",
        questionText: "Welche zwei Personen wurden hier kombiniert?",
        answerOptionCount: 0,
        structuredFieldCount: 2,
        media: [{
          fileName: "questions/face-morph.webp",
          mediaType: "Bild",
          scope: "QUESTION",
          slotKey: "face_morph_result",
        }],
      }),
    },
    medien: [{
      medien_id: 44, datei: "questions/person-b-original.webp", medientyp: "Bild", sortierung: 0, bemerkung: null, slotKey: "face_morph_person_b_original",
    }, {
      medien_id: 43, datei: "questions/person-a-original.webp", medientyp: "Bild", sortierung: 2, bemerkung: null, slotKey: "face_morph_person_a_original",
    }, {
      medien_id: 42,
      datei: "questions/face-morph.webp",
      medientyp: "Bild",
      sortierung: 1,
      bemerkung: null,
      slotKey: "face_morph_result",
    }],
    bildMedien: [{
      medien_id: 42,
      datei: "questions/face-morph.webp",
      medientyp: "Bild",
      slotKey: "face_morph_result",
    }],
    antworten: [],
    antwortfelder: [
      { antwortfeld_id: 1, label: "Person A", sortierung: 1, ist_pflicht: true, medien: [], loesungen: [{ loesung_text: "Taylor Swift", sortierung: 1, ist_akzeptiert: true }] },
      { antwortfeld_id: 2, label: "Person B", sortierung: 2, ist_pflicht: true, medien: [], loesungen: [{ loesung_text: "Albert Einstein", sortierung: 1, ist_akzeptiert: true }] },
    ],
  };
  const quiz = { ...runtime.quiz, fragen: [faceMorphQuestion] };
  const questionSlide: Slide = { typ: "frage", abschnitt: quiz.abschnitte[0], frage: faceMorphQuestion, frageIndexImBlock: 1, fragenAnzahlImBlock: 1 };
  const solutionSlide: Slide = { typ: "aufloesung", abschnitt: quiz.abschnitte[0], frage: faceMorphQuestion, frageIndexImBlock: 1, fragenAnzahlImBlock: 1 };
  const theme = structuredClone(runtime.theme);

  const questionHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz, slide: questionSlide, slides: [questionSlide, solutionSlide], slideIndex: 0,
    slideLabel: "FACEMORPH", theme, displayState,
  }));
  const solutionHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz, slide: solutionSlide, slides: [questionSlide, solutionSlide], slideIndex: 1,
    slideLabel: "FACEMORPH · AUFLÖSUNG", theme, displayState,
  }));

  assert.match(questionHtml, /data-question-template="face_morph"/);
  assert.match(questionHtml, /questions\/face-morph\.webp/);
  assert.doesNotMatch(questionHtml, /person-[ab]-original|Taylor Swift|Albert Einstein/);
  assert.doesNotMatch(questionHtml, /Mehrteilige Antwort|Antwortteil|Person A|Person B|Pflichtangabe/);
  assert.match(solutionHtml, /questions\/face-morph\.webp/);
  assert.match(solutionHtml, /Person A/);
  assert.match(solutionHtml, /Taylor Swift/);
  assert.match(solutionHtml, /Person B/);
  assert.match(solutionHtml, /Albert Einstein/);
  const enlargedQuestion = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz, slide: questionSlide, slides: [questionSlide, solutionSlide], slideIndex: 0, slideLabel: "FaceMorph", theme, displayState: { ...displayState, mediaOverlayActive: true },
  }));
  assert.doesNotMatch(enlargedQuestion, /person-[ab]-original|Taylor Swift|Albert Einstein/);
  const enlargedSolution = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz, slide: solutionSlide, slides: [questionSlide, solutionSlide], slideIndex: 1, slideLabel: "Auflösung", theme, displayState: { ...displayState, mediaOverlayActive: true },
  }));
  assert.doesNotMatch(enlargedSolution, /presentation-media-overlay/);
  assert.match(enlargedSolution, /data-facemorph-solution/);
  assert.match(solutionHtml, /data-facemorph-role="person-a"[\s\S]*?person-a-original\.webp[\s\S]*?Taylor Swift[\s\S]*?data-facemorph-role="morph"[\s\S]*?face-morph\.webp[\s\S]*?data-facemorph-role="person-b"[\s\S]*?person-b-original\.webp[\s\S]*?Albert Einstein/);
  const missing = { ...faceMorphQuestion, medien: faceMorphQuestion.medien.filter(m => m.slotKey !== "face_morph_person_a_original") };
  const missingHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz, slide: { ...solutionSlide, frage: missing }, slides: [solutionSlide], slideIndex: 0, slideLabel: "Auflösung", theme, displayState,
  }));
  assert.match(missingHtml, /Originalbild Person A fehlt/);
  assert.match(missingHtml, /Taylor Swift/);
  const originalsOnly = { ...faceMorphQuestion, medien: faceMorphQuestion.medien.filter(m => m.slotKey !== "face_morph_result") };
  assert.doesNotMatch(renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz, slide: { ...questionSlide, frage: originalsOnly }, slides: [questionSlide], slideIndex: 0, slideLabel: "Frage", theme, displayState,
  })), /person-[ab]-original|Taylor Swift|Albert Einstein/);
});

test("public interim standings expose competition ranks and points without identity", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const quiz = {
    ...runtime.quiz,
    abschnitte: runtime.quiz.abschnitte.map((section) => ({
      ...section,
      abschnitt_typ: "fragenrunde",
    })),
  };
  const slides = buildPraesentationSlides(quiz);
  const slide = slides.find(
    (candidate) =>
      candidate.typ === "ablauf" &&
      candidate.element.type === "INTERMEDIATE_STANDINGS",
  );
  assert.ok(slide, "productive slide builder must emit an interim standings slide");
  const scores = [
    { teamId: 1, teamname: "Team Kolibri", punkte: 19, avatarCode: "teekanne" as const, photoUrl: "/kolibri.jpg" },
    { teamId: 2, teamname: "Team Adler", punkte: 17, avatarCode: "wecker" as const, photoUrl: "/adler.jpg" },
    { teamId: 3, teamname: "Team Lampe", punkte: 17, avatarCode: "tischlampe" as const, photoUrl: null },
    { teamId: 4, teamname: "Team Kanne", punkte: 16, avatarCode: "gummistiefel" as const, photoUrl: null },
  ];
  const render = (state: PresentationSlideDisplayState) =>
    renderToStaticMarkup(createElement(PresentationSlideRenderer, {
      quiz,
      slide,
      slides,
      slideIndex: slides.indexOf(slide),
      slideLabel: "ZWISCHENSTAND",
      theme: runtime.theme,
      displayState: state,
    }));

  const audienceModel = resolveIntermediateStandingsAudience(scores);
  assert.deepEqual(Object.keys(audienceModel[0] ?? {}).sort(), ["key", "place", "punkte"]);
  const publicHtml = render({
    ...displayState,
    renderMode: "PRESENTATION",
    punktestand: scores,
    intermediateStandings: audienceModel,
  });
  assert.match(publicHtml, />1<\/span><strong[^>]*>1\. Platz/);
  assert.equal((publicHtml.match(/>2<\/span><strong[^>]*>2\. Platz/g) ?? []).length, 2);
  assert.match(publicHtml, />4<\/span><strong[^>]*>4\. Platz/);
  assert.match(publicHtml, /19 Punkte/);
  assert.doesNotMatch(publicHtml, /Kolibri|Adler|Lampe|Kanne|kolibri\.jpg|adler\.jpg/);

  const moderationHtml = render({
    ...displayState,
    renderMode: "MODERATION_PREVIEW",
    punktestand: [],
    intermediateStandings: audienceModel,
  });
  assert.equal(moderationHtml, publicHtml.replace(
    'data-render-mode="PRESENTATION"',
    'data-render-mode="MODERATION_PREVIEW"',
  ));
  assert.doesNotMatch(moderationHtml, /Kolibri|Adler|Lampe|Kanne|kolibri\.jpg|adler\.jpg|teekanne|wecker/);
});

test("podium ceremony reveals 3-2-1 before the full final table", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const finalSlide: Slide = {
    typ: "ablauf",
    abschnitt: runtime.quiz.abschnitte[0],
    element: {
      id: "final-test",
      persistentId: null,
      type: "FINAL_STANDINGS",
      anchorType: "AFTER_QUIZ",
      anchorKey: "QUIZ",
      sectionId: null,
      order: 1,
      enabled: true,
      label: "Endstand",
      config: { version: 1, title: "Finale Tabelle", standingsSize: "TOP_5", showPoints: true },
      configVersion: 1,
      questionAssignmentId: null,
      isStandard: true,
    },
  };
  const podiumSlide: Slide = {
    ...finalSlide,
    element: {
      ...finalSlide.element,
      id: "podium-test",
      type: "WINNER",
      label: "Siegerehrung",
      config: { version: 1, title: "Unsere Siegerteams", body: "Danke fürs Miträtseln!", standingsSize: "TOP_3", showPoints: true },
    },
  };
  const scores = Array.from({ length: 12 }, (_, index) => ({
    teamId: index + 1,
    teamname: `Finalteam ${index + 1}`,
    punkte: 120 - index * 5,
    avatarCode: "teekanne" as const,
    photoUrl: null,
  }));
  const render = (slide: Slide, revealCount: number, count = 5) =>
    renderToStaticMarkup(createElement(PresentationSlideRenderer, {
      quiz: runtime.quiz,
      slide,
      slides: [podiumSlide, finalSlide],
      slideIndex: 0,
      slideLabel: "ENDSTAND",
      theme: runtime.theme,
      displayState: {
        ...displayState,
        renderMode: "PRESENTATION",
        endstandRevealCount: revealCount,
        punktestand: scores.slice(0, count),
      },
    }));

  const placeThree = render(podiumSlide, 1);
  assert.match(placeThree, /Unsere Siegerteams/);
  assert.match(placeThree, /Danke fürs Miträtseln!/);
  assert.match(placeThree, /Finalteam 3/);
  assert.doesNotMatch(placeThree, /Finalteam 1|Finalteam 2|Finalteam 4/);
  const placeTwo = render(podiumSlide, 2);
  assert.match(placeTwo, /Finalteam 2/);
  assert.match(placeTwo, /Finalteam 3/);
  assert.doesNotMatch(placeTwo, /Finalteam 1|Finalteam 4/);
  const placeOne = render(podiumSlide, 3);
  assert.match(placeOne, /Finalteam 1/);
  assert.doesNotMatch(placeOne, /Finalteam 4/);

  for (const count of [5, 8, 10, 12]) {
    const full = render(finalSlide, 1, count);
    for (let index = 1; index <= count; index += 1) {
      assert.match(full, new RegExp(`Finalteam ${index}(?!\\d)`));
    }
    assert.doesNotMatch(full, /Noch geheim/);
    assert.match(full, new RegExp(`data-team-count="${count}"`));
    assert.match(full, /<table[^>]+presentation-ranking-table/);
    assert.doesNotMatch(full, /presentation-ranking-podium/);
    assert.equal((full.match(/<tr data-place=/g) ?? []).length, count);
  }
});

test("yearly standings render every team with accessible movement markers", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const slide: Slide = {
    typ: "ablauf",
    abschnitt: null,
    element: {
      id: "yearly-test",
      persistentId: null,
      type: "YEARLY_STANDINGS",
      anchorType: "AFTER_QUIZ",
      anchorKey: "QUIZ",
      sectionId: null,
      order: 30,
      enabled: true,
      label: "Jahreswertung",
      config: { version: 1, title: "Jahreswertung", standingsSize: "ALL", showPoints: true },
      configVersion: 1,
      questionAssignmentId: null,
      isStandard: true,
    },
  };
  const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz: runtime.quiz,
    slide,
    slides: [slide],
    slideIndex: 0,
    slideLabel: "JAHRESWERTUNG",
    theme: runtime.theme,
    displayState: {
      ...displayState,
      yearlyStandings: [
        { teamId: 1, teamname: "Aufsteiger", punkte: 88, place: 1, previousPlace: 2, trend: "UP", avatarCode: "teekanne", photoUrl: null },
        { teamId: 2, teamname: "Absteiger", punkte: 80, place: 2, previousPlace: 1, trend: "DOWN", avatarCode: "wecker", photoUrl: null },
        { teamId: 3, teamname: "Konstant", punkte: 70, place: 3, previousPlace: 3, trend: "SAME", avatarCode: "tischlampe", photoUrl: null },
        { teamId: 4, teamname: "Neu dabei", punkte: 60, place: 4, previousPlace: null, trend: "SAME", avatarCode: "gummistiefel", photoUrl: null },
      ],
    },
  }));

  assert.match(html, /Aufsteiger/);
  assert.match(html, /Absteiger/);
  assert.match(html, /Konstant/);
  assert.match(html, /Neu dabei/);
  assert.match(html, /Verbessert von Platz 2 auf Platz 1/);
  assert.match(html, /Gefallen von Platz 1 auf Platz 2/);
  assert.match(html, /Unverändert auf Platz 3/);
  assert.match(html, /Noch kein Vorher-Rang/);
  assert.match(html, /<table[^>]+presentation-ranking-table/);
  assert.match(html, /data-team-count="4"/);
  assert.doesNotMatch(html, /presentation-ranking-podium/);
  assert.equal((html.match(/<tr data-place=/g) ?? []).length, 4);
  assert.equal((html.match(/class="presentation-ranking-table-trend"/g) ?? []).length, 4);
});

test("LOVD rules keep every configured entry in the bounded slide layout", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const theme = structuredClone(runtime.theme);
  theme.design.stylePreset = "EDITORIAL";

  for (const count of [2, 4, 6]) {
    const rules = Array.from({ length: count }, (_, index) => ({
      id: `rule-${index + 1}`,
      text: `Regel ${index + 1}: gemeinsam fair und aufmerksam spielen`,
      enabled: true,
    }));
    const rulesSlide: Slide = {
      typ: "ablauf",
      abschnitt: null,
      element: {
        id: `rules-${count}`,
        persistentId: null,
        type: "RULES",
        anchorType: "BEFORE_QUIZ",
        anchorKey: "QUIZ",
        sectionId: null,
        order: 10,
        enabled: true,
        label: "Regeln",
        config: { version: 1, title: "Die Regeln", rules },
        configVersion: 1,
        questionAssignmentId: null,
        isStandard: true,
      },
    };
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
      quiz: runtime.quiz,
      slide: rulesSlide,
      slides: [rulesSlide],
      slideIndex: 0,
      slideLabel: "REGELN",
      theme,
      displayState,
    }));

    assert.match(html, new RegExp(`data-rule-count="${count}"`));
    assert.match(html, new RegExp(`data-many="${count > 4}"`));
    for (let index = 1; index <= count; index += 1) {
      assert.match(html, new RegExp(`Regel ${index}:`));
    }
  }
});

test("LOVD logo framing and rules overflow are explicit theme contracts", () => {
  assert.match(designSystemSource, /data-logo-framing="lovd-wordmark"/);
  assert.match(globalStylesSource, /aspect-ratio:\s*2\.12 \/ 1/);
  assert.match(globalStylesSource, /presentation-flow-rules\[data-many="true"\]/);
  assert.match(globalStylesSource, /presentation-rules-slide > \.grid\[data-many="true"\]/);
  assert.match(
    globalStylesSource,
    /presentation-flow-slide\[data-flow-type="RULES"\][^{]*\{[\s\S]*?overflow:\s*visible/,
  );
});

test("player and moderation preview share the presentation renderer", () => {
  assert.match(playerSource, /<PresentationSlideRenderer/);
  assert.match(moderationPreviewSource, /<PresentationSlideRenderer/);
  assert.doesNotMatch(moderationPreviewSource, /<SlidePreview/);
  assert.match(playerSource, /getPraesentationAudienceZwischenstand\(quizId\)/);
  assert.match(playerSource, /punktestand: showIntermediateStandings \? \[\] : scores/);
  assert.doesNotMatch(playerSource, /resolveIntermediateStandingsModeration/);
  assert.match(moderationClientSource, /getPraesentationAudienceZwischenstand\(quizId\)/);
  assert.match(moderationPreviewSource, /punktestand: showIntermediateStandings \? \[\] : punktestand/);
  assert.match(moderationPreviewSource, /\? audienceInterimStandings/);
  assert.doesNotMatch(moderationPreviewSource, /resolveIntermediateStandingsModeration/);
});

test("calendar CTA leaves the team join QR payload and overflow UI intact", () => {
  assert.match(rendererSource, /QRCode value=\{answerUrl\}/);
  assert.match(rendererSource, /teamJoinState\.teams\.map/);
  assert.match(rendererSource, /teamJoinState\.remainingTeams > 0/);
  assert.match(rendererSource, /\+ \{teamJoinState\.remainingTeams\} weitere/);
});

test("question submission QR uses the public route and remains separate from join", () => {
  assert.match(rendererSource, /relativeQuestionSubmissionUrl = "\/frage-einreichen"/);
  assert.match(rendererSource, /url:questionSubmissionUrl/);
  assert.match(rendererSource, /QRCode value=\{target.url\}/);
  assert.match(rendererSource, /Anonym möglich/);
});

test("join slide keeps the QR dominant and renders compact identity chips for up to twelve teams", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const slide: Slide = {
    typ: "ablauf",
    abschnitt: null,
    element: {
      id: "join-test",
      persistentId: null,
      type: "QR_CODE",
      anchorType: "BEFORE_QUIZ",
      anchorKey: "QUIZ",
      sectionId: null,
      order: 1,
      enabled: true,
      label: "Mitspielen",
      config: { version: 1, title: "Jetzt mitspielen", teamHint: "QR-Code scannen" },
      configVersion: 1,
      questionAssignmentId: null,
      isStandard: true,
    },
  };

  for (const count of [3, 6, 9, 12]) {
    const teams = Array.from({ length: count }, (_, index) => ({
      teamId: index + 1,
      teamName: `Join Team ${index + 1}`,
      avatarCode: "teekanne" as const,
      photoUrl: index === 0 ? "/join-team-photo.jpg" : null,
    }));
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
      quiz: runtime.quiz,
      slide,
      slides: [slide],
      slideIndex: 0,
      slideLabel: "MITMACHEN",
      theme: runtime.theme,
      displayState: {
        ...displayState,
        teamJoinState: { teams, totalTeams: count, remainingTeams: 0 },
      },
    }));

    assert.match(html, new RegExp(`data-team-count="${count}"`));
    assert.match(html, /presentation-flow-qr/);
    assert.match(html, /join-team-photo\.jpg/);
    for (let index = 1; index <= count; index += 1) {
      assert.match(html, new RegExp(`Join Team ${index}(?!\\d)`));
    }
    assert.equal((html.match(/presentation-team-join-chip/g) ?? []).length, count);
  }
});

test("translated reading keeps its TTS payload invisible and renders only the stored solution title", () => {
  const runtime = buildStorybookExperienceRuntime({
    questionCount: 30,
    personCount: 1,
  });
  const questionMoment = runtime.moments.find(
    (moment) => moment.kind === "QUESTION" && moment.questionType === "OPEN",
  );
  assert.ok(questionMoment?.slide.typ === "frage");
  const solutionMoment = runtime.moments.find(
    (moment) =>
      moment.kind === "SOLUTION" &&
      moment.questionNumber === questionMoment.questionNumber,
  );
  assert.ok(solutionMoment?.slide.typ === "aufloesung");
  const storedAnswer = questionMoment.slide.frage.antworten[0];
  assert.ok(storedAnswer);
  const translatedContext = "Sehr langer übersetzter Kontext. ".repeat(50);
  const translatedQuestion = {
    ...questionMoment.slide.frage,
    frage: "Welcher Songtext wurde hier übersetzt?",
    templateId: questionTemplateIds.translationReadAloud,
    templateConfig: {
      stageDurationsSeconds: { stage3: 20, stage2: 20, stage1: 20 },
      createPixelQuestionByAnswer: { answer1: false, answer2: false },
      templateData: {
        kind: "TRANSLATION_READ_ALOUD" as const,
        originalText: "I like big butts and I cannot lie",
        sourceLanguage: "en",
        targetLanguage: "de",
        translation: translatedContext,
        voiceProvider: "BROWSER" as const,
        voiceId: "default",
        voiceStyle: "",
        voiceInstruction: "",
        speed: 1,
      },
    },
    antworten: [
      {
        ...storedAnswer,
        antwort: "Baby Got Back",
        ist_richtig: true,
      },
    ],
    antwort_reihenfolge: [storedAnswer.antwort_id],
    medien: [
      {
        medien_id: 987_654,
        datei: "questions/translated-reading.mp3",
        medientyp: "Audio",
        sortierung: 1,
        bemerkung: null,
        slotKey: "lyrics_tts_audio",
      },
    ],
  };
  const questionSlide = {
    ...questionMoment.slide,
    frage: translatedQuestion,
  };
  const solutionSlide = {
    ...solutionMoment.slide,
    frage: translatedQuestion,
  };
  const slides = [questionSlide, solutionSlide];
  const theme = structuredClone(runtime.theme);
  theme.design.stylePreset = "NEON";

  const questionHtml = renderToStaticMarkup(
    createElement(PresentationSlideRenderer, {
      quiz: runtime.quiz,
      slide: questionSlide,
      slides,
      slideIndex: 0,
      slideLabel: "FRAGE",
      theme,
      displayState,
    }),
  );
  const solutionHtml = renderToStaticMarkup(
    createElement(PresentationSlideRenderer, {
      quiz: runtime.quiz,
      slide: solutionSlide,
      slides,
      slideIndex: 1,
      slideLabel: "AUFLÖSUNG",
      theme,
      displayState,
    }),
  );
  const presentationAudioHtml = renderToStaticMarkup(
    createElement(PresentationSlideRenderer, {
      quiz: runtime.quiz,
      slide: questionSlide,
      slides,
      slideIndex: 0,
      slideLabel: "FRAGE",
      theme,
      displayState: {
        ...displayState,
        renderMode: "PRESENTATION",
        mediaOverlayActive: true,
        playbackCommand: "play",
        playbackCommandId: 1,
      },
    }),
  );

  assert.match(questionHtml, /Welcher Songtext wurde hier übersetzt\?/);
  assert.doesNotMatch(questionHtml, /Wiedergabe über das Lautsprechersymbol/);
  assert.doesNotMatch(questionHtml, /Sehr langer übersetzter Kontext/);
  assert.doesNotMatch(questionHtml, /I like big butts and I cannot lie/);
  assert.match(solutionHtml, /Baby Got Back/);
  assert.doesNotMatch(solutionHtml, /Sehr langer übersetzter Kontext/);
  assert.match(
    presentationAudioHtml,
    /<audio[^>]+src="\/medien\/questions\/translated-reading\.mp3"/,
  );
  assert.doesNotMatch(
    presentationAudioHtml,
    /Sehr langer übersetzter Kontext/,
  );
  const directAudioHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz: runtime.quiz, slide: questionSlide, slides, slideIndex: 0, slideLabel: "FRAGE", theme,
    displayState: { ...displayState, renderMode: "PRESENTATION", playbackCommand: "play", playbackCommandId: 2, mediaOverlayActive: false },
  }));
  assert.equal((directAudioHtml.match(/<audio/g) ?? []).length, 1);
  assert.match(directAudioHtml, /translated-reading\.mp3/);
  assert.doesNotMatch(directAudioHtml, /data-speech-position/);
  const importedSpeech = { ...translatedQuestion, templateConfig: { ...translatedQuestion.templateConfig,
    templateData: { ...translatedQuestion.templateConfig.templateData, speechSource: "ORIGINAL" as const },
    preparedBingoMedia: [{ slotKey: "lyrics_tts_audio" as const, mediaId: 987_654 }],
  } };
  const importedSlide = { ...questionSlide, frage: importedSpeech };
  const importedHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz: runtime.quiz, slide: importedSlide, slides: [importedSlide], slideIndex: 0, slideLabel: "FRAGE", theme,
    displayState: { ...displayState, renderMode: "PRESENTATION", playbackCommand: "play", playbackCommandId: 3, mediaOverlayActive: false },
  }));
  assert.match(importedHtml, /translated-reading\.mp3/);
  assert.doesNotMatch(importedHtml, /data-speech-position/);
  const speechSlide = { ...questionSlide, frage: { ...translatedQuestion, medien: [] } };
  const speechHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    quiz: runtime.quiz, slide: speechSlide, slides: [speechSlide], slideIndex: 0, slideLabel: "FRAGE", theme,
    displayState: { ...displayState, renderMode: "PRESENTATION", playbackCommand: "play", playbackCommandId: 2, mediaOverlayActive: false },
  }));
  assert.match(speechHtml, /data-speech-position="0"/);
  assert.doesNotMatch(speechHtml, /Sehr langer übersetzter Kontext|I like big butts|<audio/);
});

test("empty answer panels disappear across themes while real choices and question media remain", () => {
  for (const style of ["NEON", "EDITORIAL", "CORPORATE", "KOMM_ONE"] as const) {
    const fixture = buildPresentationQualityFixture("choice4", style);
    assert.ok(fixture.slide.typ === "frage");
    const open = { ...fixture.slide, frage: { ...fixture.slide.frage, effektiver_antwortmodus: "OPEN" as const, medien: [] } };
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, { ...fixture, slide: open }));
    assert.doesNotMatch(html, /Keine Antwortmöglichkeiten|presentation-answer-panel|presentation-answer-option/);
    assert.match(html, /grid-cols-1/);
    const closedHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, fixture));
    assert.match(closedHtml, /presentation-answer-option/);
    const mediaSlide = { ...open, frage: { ...open.frage, medien: [{ medien_id: 777, datei: "qa/drums.jpg", medientyp: "Bild", slotKey: "question_image", sortierung: 1, bemerkung: null }] } };
    const mediaHtml = renderToStaticMarkup(createElement(PresentationSlideRenderer, { ...fixture, slide: mediaSlide }));
    assert.match(mediaHtml, /drums\.jpg/);
    assert.doesNotMatch(mediaHtml, /Keine Antwortmöglichkeiten/);
  }
});

test("pixel enlargement shows only the current pixel stage; artwork enlargement still shows its image", () => {
  const fixture = buildPresentationQualityFixture("pixel", "EDITORIAL");
  assert.ok(fixture.slide.typ === "frage");
  const media = [
    { medien_id: 800, datei: "qa/secret-original.jpg", slotKey: "question_image", sortierung: 0 },
    ...[3, 2, 1].map((stage, index) => ({ medien_id: 801 + index, datei: `qa/pixel-${stage}.jpg`, slotKey: `pixel_stage_${stage}_image`, sortierung: index + 1 })),
  ].map(m => ({ ...m, medientyp: "Bild", bemerkung: null }));
  const slide = { ...fixture.slide, frage: { ...fixture.slide.frage, medien: media } };
  for (const stage of [1, 2, 3] as const) {
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
      ...fixture, slide, displayState: { ...fixture.displayState, mediaOverlayActive: true, templateRevealCount: stage },
    }));
    assert.match(html, new RegExp(`qa/pixel-${4 - stage}\\.jpg`));
    assert.doesNotMatch(html, /secret-original\.jpg/);
    for (const other of [1, 2, 3].filter(s => s !== 4 - stage)) assert.doesNotMatch(html, new RegExp(`qa/pixel-${other}\\.jpg`));
  }
  const solution = { ...slide, typ: "aufloesung" as const };
  const missingStage = { ...slide, frage: { ...slide.frage, medien: media.filter(m => m.slotKey !== "pixel_stage_3_image") } };
  assert.doesNotMatch(renderToStaticMarkup(createElement(PresentationSlideRenderer, {
    ...fixture, slide: missingStage, displayState: { ...fixture.displayState, mediaOverlayActive: true, templateRevealCount: 1 },
  })), /secret-original\.jpg|qa\/pixel-[12]\.jpg/);
  assert.match(renderToStaticMarkup(createElement(PresentationSlideRenderer, { ...fixture, slide: solution, displayState: { ...fixture.displayState, mediaOverlayActive: true } })), /secret-original\.jpg/);
  const artwork = buildPresentationQualityFixture("artwork", "EDITORIAL");
  assert.match(renderToStaticMarkup(createElement(PresentationSlideRenderer, { ...artwork, displayState: { ...artwork.displayState, mediaOverlayActive: true } })), /artwork-layout-test\.svg/);
});


test("B09: untimed open stage is visibly distinct from a closed answer phase", () => {
  const runtime = buildStorybookExperienceRuntime({ questionCount: 30, personCount: 1 });
  const pixel = runtime.quiz.fragen.find((question) => question.templateId === "pixelbild");
  assert.ok(pixel);
  const slide: Slide = { typ: "frage", abschnitt: null, frage: pixel, frageIndexImBlock: 1, fragenAnzahlImBlock: 1 };
  for (const state of ["OPEN", "CLOSED"] as const) {
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, {
      quiz: runtime.quiz, slide, slides: [slide], slideIndex: 0, slideLabel: "Pixelbild",
      theme: runtime.theme, displayState: { ...displayState, pixelState: {
        interactionType: "PIXEL_STOP", mode: "STAGED", state, effectivePixelStage: 3,
        stopped: false, stoppedByTeamName: null, stoppedAt: null, stoppedAtStage: null,
        submissionDeadlineAt: null, stageDeadlineAt: null, resolution: null,
      } },
    }));
    assert.match(html, /Stufenwertung · Stufe 1/);
    assert.match(html, state === "OPEN" ? /Offen bis zum Abschluss durch Moderation/ : /Antwortphase beendet/);
    if (state === "OPEN") assert.doesNotMatch(html, /Antwortphase beendet|[0-9]+ s</);
  }
});

test("artwork solution renders the image, artist, compact title alternatives and source", () => {
  const markup = renderToStaticMarkup(
    createElement(ArtworkSolutionSlide, {
      questionText:
        "Von welchem Künstler stammt dieses Kunstwerk und wie heißt es?",
      source:
        "Wikimedia Commons · public domain · https://commons.wikimedia.org/wiki/File:Mona_Lisa,_by_Leonardo_da_Vinci,_from_C2RMF.jpg",
      image: {
        src: "https://example.test/mona-lisa.svg",
        alt: "Mona Lisa",
      },
      artistSolutions: ["Leonardo da Vinci"],
      titleSolutions: ["Mona Lisa", "La Gioconda", "Mona Lisa"],
    }),
  );

  assert.match(markup, /data-artwork-solution/);
  assert.match(markup, /mona-lisa\.svg/);
  assert.match(markup, /object-contain/);
  assert.match(markup, /Leonardo da Vinci/);
  assert.match(markup, /Mona Lisa \(La Gioconda\)/);
  assert.match(markup, /Wikimedia Commons · public domain/);
  assert.match(markup, /overflow-hidden/);
  assert.match(markup, /overflow-wrap:anywhere/);
  assert.equal(
    formatArtworkAlternatives(["Mona Lisa", "La Gioconda"]),
    "Mona Lisa (La Gioconda)",
  );
  assert.match(rendererSource, /frage\.templateId === questionTemplateIds\.artwork/);
  assert.match(rendererSource, /medium\.slotKey === "question_image"/);
});

test("artwork question exposes an isolated layout hook without changing other media templates", () => {
  for (const scenario of ["artwork", "artwork-long"] as const) {
    const fixture = buildPresentationQualityFixture(scenario, "EDITORIAL");
    const markup = renderToStaticMarkup(
      createElement(PresentationSlideRenderer, fixture),
    );
    assert.match(markup, /data-question-template="kunstwerk"/);
    assert.ok(
      markup.includes(
        scenario === "artwork"
          ? "Von welchem Künstler stammt dieses Kunstwerk und wie heißt es?"
          : "Von welchem Künstler stammt das abgebildete Kunstwerk und unter welchem Titel ist es bekannt?",
      ),
    );
    assert.match(markup, /artwork-layout-test\.svg/);
    assert.match(markup, /object-contain/);
  }

  const standardMedia = renderToStaticMarkup(
    createElement(
      PresentationSlideRenderer,
      buildPresentationQualityFixture("image-long", "EDITORIAL"),
    ),
  );
  assert.doesNotMatch(standardMedia, /data-question-template="kunstwerk"/);

  const pixel = renderToStaticMarkup(
    createElement(
      PresentationSlideRenderer,
      buildPresentationQualityFixture("pixel", "EDITORIAL"),
    ),
  );
  assert.match(pixel, /data-question-template="pixelbild"/);
  assert.doesNotMatch(pixel, /data-question-template="kunstwerk"/);
});


test("every registered template has an explicit phase/surface specification", () => {
  const specification = readFileSync(new URL("../../../docs/architecture/presentation-rendering.md", import.meta.url), "utf8");
  for (const id of Object.values(questionTemplateIds)) assert.ok(specification.includes(`| \`${id}\` |`), `Missing surface contract: ${id}`);
});

for (const style of ["EDITORIAL", "NEON", "KOMM_ONE", "BIRTHDAY", "CORPORATE"] as const) {
  test(`${style}: open questions never render a meaningless empty choice placeholder`, () => {
    const fixture = buildPresentationQualityFixture("short", style);
    const html = renderToStaticMarkup(createElement(PresentationSlideRenderer, fixture));
    assert.ok(html.includes("Wie heißt die Hauptstadt von Deutschland?"));
    assert.doesNotMatch(html, /keine Antwortmöglichkeiten|presentation-answer-option|data-correct=/i);
  });
}
