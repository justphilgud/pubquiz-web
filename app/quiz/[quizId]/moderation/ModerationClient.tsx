"use client";

import {isPrizeSlide,prizeRevealOrder} from "@/app/rendering/ceremony/prizeSequence";
import {parsePrizeSlots} from "@/app/quiz/fixedSlidesPolicy";
import { getMemeAdvanceLabel } from "@/app/quiz/memeVoting";
import { nextIndexAfterSkippedMeme } from "@/app/quiz/memeNavigationPolicy";
import { NavigationTransition } from "@/app/quiz/navigationTransition";
import { usePresentationWindowReceipt } from "@/app/quiz/presentationWindowSync";
import { getQuizIntroAudioUrl } from "@/app/quiz/quizIntroMedia";

import { getPresentationSlideMedia, getSlideSpeech, isIntroMusicSlide } from "@/app/rendering/presentation/presentationSlideMetadata";
import { mayApplyLiveSnapshot } from "../../liveSnapshotRevision";
import { EstimationTiebreakPanel } from "../../EstimationTiebreakPanel";

import { countdownRemainingSeconds } from "../../blockCountdown";
import { pollEvaluation } from "../../evaluation/pollEvaluation";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useModerationHotkeys } from "./hooks/useModerationHotkeys";

import {
  freigabeQuizBlock,
  schliesseQuizBlock,
  QuizPraesentationResult,
  getPresentationFunnyAnswers,
  getSchaetzfrageById,
  getZufaelligeSchaetzfrage,
  setQuizLiveResultVisibility,
  closeQuizQuestionAnswerPhase,
  setLiveTextResponsePublication,
} from "../../actions";
import {
  buildPraesentationSlides,
  getPauseDurationSeconds,
  getPresentationSlideKey,
  getSlideModeratorNote,
  isPauseSlide,
  isIntermediateStandingsSlide,
  isPodiumRevealSlide,
  isStandingsSlide,
} from "../praesentation/buildPraesentationSlides";
import {
  setPraesentationSlideIndex,
  speicherePraesentationsdauer,
  setMediumOverlayAktiv,
  setAudioAktion,
  starteCountdown,
  resetCountdown,
  setEndstandRevealCount as persistRevealCount,
  setSchaetzfrageStatus,
  getAntwortStatus,
  getPraesentationAudienceZwischenstand,
  getPraesentationJahreswertung,
  getPraesentationPunktestand,
  stoppeQuiz,
  setQuizQuestionHidden,
} from "../praesentation/statusActions";

import QuizLifecycleControls from "./components/QuizLifecycleControls";
import ModerationToolbar from "./components/ModerationToolbar";
import ModerationSidebar from "./components/ModerationSidebar";
import SlideNotes from "./components/SlideNotes";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import AuswertungOverlay from "./components/AuswertungOverlay";
import CurrentSlidePanel from "./components/CurrentSlidePanel";
import MemeModerationReview, { type MemeModerationReviewHandle } from "./components/MemeModerationReview";
import MemePresentationControls, { type MemePresentationControlsHandle } from "./components/MemePresentationControls";
import MemeSubmissionControls from "./components/MemeSubmissionControls";
import MemeFlowGuide from "./components/MemeFlowGuide";
import { startMemePresentationAction } from "@/app/quiz/memeVotingActions";
import type { ResolvedQuizTheme } from "@/app/rendering/theme/quizTheme";
import type { PresentationLiveState } from "@/app/rendering/presentation/presentationLiveState";
import { resolvePresentationSequenceIndex, resolvePresentationLiveState } from "@/app/rendering/presentation/presentationLiveState";
import {
  getQuizFlowTypeLabel,
  getQuizSolutionStrategyLabel,
} from "@/app/quiz/flow/quizFlow";
import { isPixelStageOpenEnded, PIXEL_OPEN_STAGE_LABEL, type PixelLiveState } from "@/app/quiz/interaction/pixelLiveInteraction";
import type { PollLiveState } from "@/app/quiz/interaction/pollInteraction";
import type { LiveChoiceResultState } from "@/app/quiz/liveResults/liveChoiceResults";
import type { LiveTextResultState } from "@/app/quiz/liveResults/liveTextResults";
import type { LivePollAudienceState, LivePollModerationResponse } from "@/app/umfragen/livePollRuntime";
import { getLivePollPollingDelay } from "@/app/umfragen/livePollRuntime";
import { closeLivePoll, moderateLivePollResponse } from "@/app/umfragen/actions";
import {
  canCloseLiveResultAnswerPhase,
  canToggleLiveResultVisibility,
} from "@/app/quiz/liveResults/liveResultControls";
import { parseQuizBlockPreviewSectionId } from "@/app/quiz/quizBlockLiveState";
import type { TeamAvatarCode } from "@/app/teams/teamProfile";
import { getFunnyAnswerPageCount, type FunnyAnswerEntry } from "@/app/quiz/funnyAnswerReveal";
import {
  resolvePodiumReveal,
  type IntermediateStandingsAudienceEntry,
} from "@/app/rendering/presentation/presentationRankingPolicy";
import type { YearlyRankingEntry } from "@/app/quiz/yearlyRanking";
import { TeamIdentityVisual } from "@/app/teams/TeamIdentityVisual";
import type { MemeLiveState } from "@/app/quiz/memeCaption";

type QuizLiveSnapshot = Awaited<
  ReturnType<typeof import("../../actions").getQuizLiveSnapshot>
>;

async function fetchQuizLiveSnapshot(
  quizId: number,
  includeTeamJoinState: boolean,
  presentationQuestionAssignmentId?: number,
  signal?: AbortSignal,
) {
  const response = await fetch("/api/quiz/live-snapshot", {
    method: "POST",
    cache: "no-store",
    signal,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      quizId,
      includeTeamJoinState,
      presentationQuestionAssignmentId,
      includeLiveModeration: true,
    }),
  });
  if (!response.ok) throw new Error("Live-Status konnte nicht geladen werden.");
  return await response.json() as QuizLiveSnapshot;
}

type EstimationQuestion = {
  fragen_id: number;
  frage: string;
  richtigeAntwort: string | null;
};

type AntwortStatus = {
  teamsAngemeldet: number;
  antwortenEingegangen: number;
  finaleAntworten: number;
  prozent: number;
  letzteAntwortAt: string | null;
};

type Props = {
  quizId: number;
  quiz: QuizPraesentationResult;
  initialLiveState: PresentationLiveState;
  initialEstimationQuestion: EstimationQuestion | null;
  initialAntwortStatus: AntwortStatus;
  backToQuizLabel: string;
  theme: ResolvedQuizTheme;
};

export default function ModerationClient({
  quizId,
  quiz,
  initialLiveState,
  initialEstimationQuestion,
  initialAntwortStatus,
  backToQuizLabel,
  theme,
}: Props) {
  const transition = useRef(new NavigationTransition());
  const [transitionPending, setTransitionPending] = useState(false);
  const [unconfirmedPosition, setUnconfirmedPosition] = useState<{ key: string; reveal: number } | null>(null);
  const waitForPresentation = usePresentationWindowReceipt(quizId, position => {
    setUnconfirmedPosition(previous => previous?.key === position.key && previous.reveal === position.reveal ? null : previous);
  });

  async function confirmPresentation(position: { key: string; reveal: number }) {
    setUnconfirmedPosition(position);
    if (await waitForPresentation(position)) setUnconfirmedPosition(null);
  }

  async function runNavigation(action: () => Promise<void>) {
    await transition.current.run(async () => {
      performance.mark("pubquiz-navigation-input");
      setTransitionPending(true);
      try {
        setActionError(null);
        await action();
      } catch (cause) {
        setActionError(`${cause instanceof Error ? cause.message : "Wechsel fehlgeschlagen."} Bitte Verbindung prüfen und erneut versuchen.`);
      } finally { setTransitionPending(false); }
    });
  }

  async function setEndstandRevealCount(data: { quizId: number; revealCount: number }) {
    await persistRevealCount({ ...data, lifecycleRevision: lifecycleState.lifecycleRevision });
    setEndstandRevealCountLokal(data.revealCount);
    if (aktuellerSlide) await confirmPresentation({ key: getPresentationSlideKey(aktuellerSlide), reveal: data.revealCount });
  }
  const [activeBlockId, setActiveBlockId] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [initialClockOffset] = useState(() => (initialLiveState.serverNow ?? Date.now()) - Date.now());
  const pixelClockOffset = useRef(initialClockOffset);
  const [pixelState, setPixelState] = useState<PixelLiveState | null>(null);
  const [memeState, setMemeState] = useState<MemeLiveState | null>(null);
  const [memePresentationState, setMemePresentationState] = useState<
    QuizLiveSnapshot["memePresentationState"]
  >(null);
  const [pollState, setPollState] = useState<PollLiveState | null>(null);
  const [liveResultState, setLiveResultState] = useState<LiveChoiceResultState | LiveTextResultState | null>(null);
  const [livePollState, setLivePollState] = useState<LivePollAudienceState | null>(null);
  const [livePollModeration, setLivePollModeration] = useState<LivePollModerationResponse[]>([]);
  const [liveResultPending, setLiveResultPending] = useState(false);
  const [liveResultControlError, setLiveResultControlError] = useState<string | null>(null);
  const [liveTextPublicationError, setLiveTextPublicationError] = useState<string | null>(null);
  const liveResultMutationRevisionRef = useRef(0);
  const [funnyAnswers, setFunnyAnswers] = useState<FunnyAnswerEntry[]>([]);
  const [funnyQuestionIds, setFunnyQuestionIds] = useState(
    () => new Set(
      quiz.fragen
        .filter((question) => question.funnyRevealAvailable)
        .map((question) => question.quiz_fragen_id),
    ),
  );
  const slides = useMemo(
    () => buildPraesentationSlides(quiz, { funnyQuestionAssignmentIds: funnyQuestionIds }),
    [funnyQuestionIds, quiz],
  );
  // The live context depends on the deck's identities, not freshly projected slides.
  const slideKeysSignature = JSON.stringify(slides.map(getPresentationSlideKey));
  const [teamJoinState, setTeamJoinState] = useState<QuizLiveSnapshot["teamJoinState"]>(null);

  const [slideIndex, setSlideIndex] = useState(() => {
    return resolvePresentationSequenceIndex(
      initialLiveState,
      slides.map(getPresentationSlideKey),
    ).index;
  });

  const [slideStartedAt, setSlideStartedAt] = useState(
    initialLiveState.slideStartedAt,
  );
  const [lifecycleState, setLifecycleState] = useState(initialLiveState);
  const quizStartedAt = lifecycleState.quizStartedAt;
  const [questionHidden, setQuestionHidden] = useState(false);
  const navigationPending = useRef(false);
  const navigationRevision = useRef(0);
  const memeReviewRef = useRef<MemeModerationReviewHandle>(null);
  const memePresentationControlsRef = useRef<MemePresentationControlsHandle>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [antwortStatus, setAntwortStatus] = useState(initialAntwortStatus);
  const [mediumOverlayAktiv, setMediumOverlayAktivLokal] = useState(
    initialLiveState.mediaOverlayActive,
  );

  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const quizBeendet = lifecycleState.lifecycle === "STOPPED";

  const aktuellerSlide = slides[slideIndex];
  const currentSlideType = aktuellerSlide?.typ;
  const showTeamJoinState =
    (aktuellerSlide?.typ === "ablauf" && aktuellerSlide.element.type === "QR_CODE") ||
    (aktuellerSlide?.typ === "fixer-slide" && aktuellerSlide.slideTyp === "qrcode") ||
    aktuellerSlide?.typ === "meme-erklaerung";
  const presentationQuestionAssignmentId =
    aktuellerSlide?.typ === "frage" || aktuellerSlide?.typ === "funny" || aktuellerSlide?.typ === "aufloesung"
      ? aktuellerSlide.frage.quiz_fragen_id
      : undefined;
  const naechsterSlide = slides[slideIndex + 1];
  const istCountdownSlide = isPauseSlide(aktuellerSlide);

  const aktuelleMedien =
    aktuellerSlide?.typ === "frage"
      ? getPresentationSlideMedia(aktuellerSlide, pixelState?.effectivePixelStage ?? 1)
      : aktuellerSlide?.typ === "aufloesung"
        ? getPresentationSlideMedia(aktuellerSlide)
        : aktuellerSlide?.typ === "ablauf" && aktuellerSlide.element.type === "AUDIO" && aktuellerSlide.element.config.audioUrl
          ? [{ medien_id: aktuellerSlide.element.persistentId ?? -1, datei: aktuellerSlide.element.config.audioUrl, medientyp: "Audio", sortierung: 1, bemerkung: aktuellerSlide.element.config.description ?? null }]
          : aktuellerSlide?.typ === "ablauf" && aktuellerSlide.element.type === "VIDEO" && aktuellerSlide.element.config.videoUrl
            ? [{ medien_id: aktuellerSlide.element.persistentId ?? -1, datei: aktuellerSlide.element.config.videoUrl, medientyp: "Video", sortierung: 1, bemerkung: aktuellerSlide.element.config.description ?? null }]
        : [];
  const memeImageFile =
    aktuellerSlide?.typ === "frage" && memeState
      ? aktuellerSlide.frage.medien.find(
          (medium) => medium.slotKey === "question_image",
        )?.datei ?? null
      : null;
  const memeImageUrl = memeImageFile
    ? memeImageFile.startsWith("http://") || memeImageFile.startsWith("https://")
      ? memeImageFile
      : `/medien/${memeImageFile}`
    : null;

  const [punktestand, setPunktestand] = useState<
    { teamId: number; teamname: string; punkte: number; avatarCode: TeamAvatarCode; photoUrl: string | null }[]
  >([]);
  const [audienceInterimStandings, setAudienceInterimStandings] = useState<
    IntermediateStandingsAudienceEntry[]
  >([]);
  const [yearlyStandings, setYearlyStandings] = useState<YearlyRankingEntry[]>([]);

  const hatMedien = aktuelleMedien.length > 0 && !(
    aktuellerSlide &&
    (aktuellerSlide.typ === "frage" || aktuellerSlide.typ === "aufloesung") &&
    aktuellerSlide.frage.templateId === "meme_beschriften"
  );

  const istIntroMusikSlide = isIntroMusicSlide(aktuellerSlide) && Boolean(getQuizIntroAudioUrl(quiz.intro_musik_url));
  const hatAudioAufFixemSlide =
    aktuellerSlide?.typ === "fixer-slide" &&
    ((aktuellerSlide.slideTyp === "qrcode" &&
        Boolean(quiz.intro_musik_url)) ||
      (aktuellerSlide.slideTyp === "bekanntmachungen" &&
        Boolean(quiz.outro_musik_url)));
  const hatAudioAufAblaufSlide =
    aktuellerSlide?.typ === "ablauf" &&
    ((aktuellerSlide.element.type === "CLOSING" && Boolean(quiz.outro_musik_url)) ||
      (aktuellerSlide.element.type === "AUDIO" && Boolean(aktuellerSlide.element.config.audioUrl)) ||
      (aktuellerSlide.element.type === "VIDEO" && Boolean(aktuellerSlide.element.config.videoUrl)));
  const hatAudio =
    istIntroMusikSlide ||
    Boolean(getSlideSpeech(aktuellerSlide)) ||
    hatAudioAufFixemSlide ||
    hatAudioAufAblaufSlide ||
    aktuelleMedien.some((medium) =>
      ["audio", "video"].some((type) =>
        medium.medientyp.toLowerCase().includes(type),
      ),
    );

  const [audioLaeuft, setAudioLaeuft] = useState(
    initialLiveState.playbackCommand === "play" || initialLiveState.playbackCommand === "replay",
  );
  const [playbackCommand, setPlaybackCommand] = useState(
    initialLiveState.playbackCommand,
  );
  const [playbackCommandId, setPlaybackCommandId] = useState(
    initialLiveState.playbackCommandId,
  );

  const [showAuswertungDialog, setShowAuswertungDialog] = useState(false);

  const [blockFreigegeben, setBlockFreigegeben] = useState(false);

  const [countdownDauerMinuten, setCountdownDauerMinuten] = useState(
    Math.max(
      1,
      Math.round((initialLiveState.countdownDurationSeconds ?? 300) / 60),
    ),
  );

  const [countdownStartedAt, setCountdownStartedAt] = useState<string | null>(
    initialLiveState.countdownStartedAt,
  );

  const [countdownStatus, setCountdownStatus] = useState<string | null>(
    initialLiveState.countdownStatus,
  );

  const [showAuswertungIframe, setShowAuswertungIframe] = useState(false);

  const countdownRestSekunden = countdownRemainingSeconds(
    countdownStartedAt,
    countdownStatus === "idle" ? countdownDauerMinuten * 60 : lifecycleState.countdownDurationSeconds ?? countdownDauerMinuten * 60,
    countdownStatus,
    now + pixelClockOffset.current,
  );

  const [auswertungDialogBereitsGezeigt, setAuswertungDialogBereitsGezeigt] =
    useState(false);

  const [endstandRevealCount, setEndstandRevealCountLokal] = useState(
    initialLiveState.revealCount,
  );
  const [estimationPhase, setEstimationPhase] = useState(
    initialLiveState.estimation.phase,
  );
  const [estimationQuestion, setEstimationQuestion] =
    useState(initialEstimationQuestion);
  useEffect(() => {
    let active = true;
    const id = lifecycleState.estimation.questionId;
    if (id !== null) void getSchaetzfrageById(quizId, id).then(question => { if (active) setEstimationQuestion(question); });
    return () => { active = false; };
  }, [quizId, lifecycleState.estimation.questionId]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  const applyLiveState = useCallback((state: PresentationLiveState) => {
    setLifecycleState(state);
    setSlideIndex(resolvePresentationSequenceIndex(state, JSON.parse(slideKeysSignature) as string[]).index);
    setSlideStartedAt(state.slideStartedAt);
    setCountdownStartedAt(state.countdownStartedAt);
    setCountdownStatus(state.countdownStatus);
    setMediumOverlayAktivLokal(state.mediaOverlayActive);
    setPlaybackCommand(state.playbackCommand);
    setPlaybackCommandId(state.playbackCommandId);
    setAudioLaeuft(state.playbackCommand === "play" || state.playbackCommand === "replay");
    setEndstandRevealCountLokal(state.revealCount);
    setEstimationPhase(state.estimation.phase);
  }, [slideKeysSignature]);

  useEffect(() => {
    let active = true;
    let refreshing = false;
    let timeout: number | null = null;
    const controller = new AbortController();
    let pollActive = false;
    let consecutiveFailures = 0;
    function schedule() {
      if (!active) return;
      timeout = window.setTimeout(
        () => void refreshPixelState(),
        pollActive ? getLivePollPollingDelay({ hidden: document.hidden, consecutiveFailures }) : 750,
      );
    }
    async function refreshPixelState() {
      if (refreshing) return schedule();
      refreshing = true;
      const liveResultMutationRevision = liveResultMutationRevisionRef.current;
      const requestedNavigationRevision = navigationRevision.current;
      try {
      const snapshot = await fetchQuizLiveSnapshot(
        quizId,
        showTeamJoinState,
        presentationQuestionAssignmentId,
        controller.signal,
      );
      if (mayApplyLiveSnapshot(requestedNavigationRevision, navigationRevision.current, active, navigationPending.current || transition.current.busy)) {
        applyLiveState(snapshot.presentationState);
        setQuestionHidden(snapshot.questionHidden);
        setPixelState(snapshot.pixelState);
        setMemeState(snapshot.memeState);
        setMemePresentationState(snapshot.memePresentationState);
        pixelClockOffset.current = new Date(snapshot.serverNow).getTime() - Date.now();
        setPollState(snapshot.pollState);
        setLivePollState(snapshot.livePollState);
        pollActive = snapshot.livePollState !== null;
        consecutiveFailures = 0;
        setLivePollModeration(snapshot.livePollModeration ?? []);
        if (liveResultMutationRevision === liveResultMutationRevisionRef.current) {
          setLiveResultState(snapshot.liveResultState);
        }
        setTeamJoinState(snapshot.teamJoinState);
        setActiveBlockId(snapshot.blockState?.quizAbschnittId ?? null);
        setBlockFreigegeben(Boolean(
          snapshot.blockState?.isReleased && !snapshot.blockState.isClosed,
        ));
      }
      } catch {
        consecutiveFailures += 1;
      } finally {
        refreshing = false;
        schedule();
      }
    }
    void refreshPixelState();
    return () => {
      active = false;
      controller.abort();
      if (timeout !== null) window.clearTimeout(timeout);
    };
  }, [quizId, showTeamJoinState, presentationQuestionAssignmentId, applyLiveState, lifecycleState.lifecycleRevision, lifecycleState.lifecycle]);

  async function speichereDauerVomAktuellenSlide() {
    if (lifecycleState.lifecycle !== "RUNNING" || aktuellerSlide?.typ !== "frage" || !slideStartedAt) {
      return;
    }

    const dauerSekunden = Math.max(
      0,
      Math.round((Date.now() - new Date(slideStartedAt).getTime()) / 1000),
    );

    await speicherePraesentationsdauer({
      quizId,
      quizFragenId: aktuellerSlide.frage.quiz_fragen_id,
      dauerSekunden,
    });
  }

  const handleBlockFreigeben = useCallback(async () => {
    const abschnitt =
      aktuellerSlide && "abschnitt" in aktuellerSlide
        ? aktuellerSlide.abschnitt
        : null;

    if (!abschnitt?.quiz_abschnitt_id) return;

    await freigabeQuizBlock({
      quizId,
      lifecycleRevision: lifecycleState.lifecycleRevision,
      quizAbschnittId: abschnitt.quiz_abschnitt_id,
    });
  }, [aktuellerSlide, quizId, lifecycleState.lifecycleRevision]);

  const handleBlockSchliessen = useCallback(async () => {
    const abschnitt =
      aktuellerSlide && "abschnitt" in aktuellerSlide
        ? aktuellerSlide.abschnitt
        : null;

    const sectionId = abschnitt?.quiz_abschnitt_id ?? activeBlockId;
    if (sectionId === null) return;

    await schliesseQuizBlock({
      quizId,
      lifecycleRevision: lifecycleState.lifecycleRevision,
      quizAbschnittId: sectionId,
    });
  }, [aktuellerSlide, activeBlockId, quizId, lifecycleState.lifecycleRevision]);

  function vorherigerSlide() {
    void runNavigation(() => goToSlide(slideIndex - 1));
  }

  async function naechsterSlideAction() {
    if (
      aktuellerSlide?.typ === "frage" &&
      aktuellerSlide.frage.templateId === "meme_beschriften" &&
      !memePresentationState?.result
    ) {
      setActionError(null);
      if (memeState?.state === "OPEN" || memeState?.state === "COUNTDOWN") {
        try {
          const result = await closeQuizQuestionAnswerPhase({
            quizId,
            quizFragenId: aktuellerSlide.frage.quiz_fragen_id,
          });
          setMemeState({ ...memeState, state: result.state });
        } catch (error) {
          setActionError(error instanceof Error ? error.message : "Die Meme-Antwortphase konnte nicht geschlossen werden.");
        }
        return;
      }
      if (!memePresentationState) {
        const prepared = await memeReviewRef.current?.preparePresentation();
        if (prepared?.ready) {
          try {
            const result = await startMemePresentationAction({
              quizId,
              quizFragenId: aktuellerSlide.frage.quiz_fragen_id,
              selectionId: prepared.selectionId,
            });
            if (result.view) setMemePresentationState(result.view);
          } catch (error) {
            setActionError(error instanceof Error ? error.message : "Die Meme-Präsentation konnte nicht gestartet werden.");
          }
          return;
        }
        if (!prepared?.skipped) {
          setActionError("Prüfe die final eingereichten Memes und schließe den Review ab.");
          return;
        }
        await goToSlide(nextIndexAfterSkippedMeme(slides, slideIndex));
        return;
      }
      if (await memePresentationControlsRef.current?.advance()) return;
    }
    if (
      aktuellerSlide?.typ === "aufloesung" &&
      aktuellerSlide.frage.templateId === "meme_beschriften" &&
      memePresentationState?.result &&
      endstandRevealCount < memePresentationState.result.pageCount
    ) {
      const nextPage = endstandRevealCount + 1;
      await setEndstandRevealCount({ quizId, revealCount: nextPage });
      return;
    }
    if (aktuellerSlide?.typ === "funny") {
      const pageCount = getFunnyAnswerPageCount(funnyAnswers.length);
      if (endstandRevealCount < pageCount) {
        const nextPage = endstandRevealCount + 1;
        await setEndstandRevealCount({ quizId, revealCount: nextPage });
        return;
      }
    }
    if (aktuellerSlide?.typ === "frage" && naechsterSlide?.typ === "funny" && funnyAnswers.length === 0) {
      await goToSlide(slideIndex + 2);
      return;
    }
    const templateData =
      aktuellerSlide?.typ === "frage"
        ? aktuellerSlide.frage.templateConfig?.templateData
        : null;
    if (
      templateData?.kind === "GOOGLE_REVIEWS" &&
      templateData.sequentialReveal &&
      endstandRevealCount < templateData.reviews.length
    ) {
      const nextRevealCount = Math.min(
        endstandRevealCount + 1,
        templateData.reviews.length,
      );
      await setEndstandRevealCount({
        quizId,
        revealCount: nextRevealCount,
      });
      return;
    }

    if(isPrizeSlide(aktuellerSlide)&&endstandRevealCount<prizeRevealOrder(parsePrizeSlots(quiz.intro_preise)).length){await setEndstandRevealCount({quizId,revealCount:endstandRevealCount+1});return;}
    if (isPodiumRevealSlide(aktuellerSlide)) {
      const punktestand = await getPraesentationPunktestand(quizId);
      const reveal = resolvePodiumReveal(
        punktestand,
        endstandRevealCount,
      );
      const revealStageCount = reveal.revealStageCount;

      if (endstandRevealCount < revealStageCount) {
        const neuerRevealCount = Math.min(
          revealStageCount,
          endstandRevealCount + 1,
        );

        await setEndstandRevealCount({
          quizId,
          revealCount: neuerRevealCount,
        });

        return;
      }
    }

    await goToSlide(slideIndex + 1);
  }

  function showFunnyAnswers() {
    void runNavigation(() => goToSlide(slideIndex + 1));
  }

  function skipFunnyAnswers() {
    void runNavigation(() => goToSlide(slideIndex + 2));
  }

  const handleMediumToggle = useCallback(async () => {
    const neuerWert = !mediumOverlayAktiv;

    setMediumOverlayAktivLokal(neuerWert);

    await setMediumOverlayAktiv({
      quizId,
      lifecycleRevision: lifecycleState.lifecycleRevision,
      aktiv: neuerWert,
    });
  }, [mediumOverlayAktiv, quizId, lifecycleState.lifecycleRevision]);

  const handleAudioPlay = useCallback(async () => {
    if (lifecycleState.lifecycle !== "RUNNING") {
      setActionError("Starte zuerst das Quiz in der Moderation und aktiviere danach im Präsentationsfenster „Präsentation starten / fortsetzen“. Anschließend startet das Lautsprechersymbol die Audiowiedergabe.");
      return;
    }
    const naechsteAktion = audioLaeuft ? "pause" : "play";

    setAudioLaeuft(!audioLaeuft);
    setPlaybackCommand(naechsteAktion);
    setPlaybackCommandId((current) => current + 1);
    try {
      await setAudioAktion({
        quizId,
        lifecycleRevision: lifecycleState.lifecycleRevision,
        aktion: naechsteAktion,
      });
      setActionError(null);
    } catch {
      setAudioLaeuft(audioLaeuft);
      setActionError("Musiksteuerung nicht gespeichert. Bitte Verbindung prüfen und erneut starten oder pausieren.");
    }
  }, [audioLaeuft, quizId, lifecycleState.lifecycle, lifecycleState.lifecycleRevision]);

  const handleVideoReplay = useCallback(async () => {
    if (lifecycleState.lifecycle !== "RUNNING") return;
    try {
      await setAudioAktion({quizId,lifecycleRevision:lifecycleState.lifecycleRevision,aktion:"replay"});
      setAudioLaeuft(true);
      setPlaybackCommand("replay");
      setPlaybackCommandId(current=>current+1);
      setActionError(null);
    } catch {setActionError("Video konnte nicht erneut gestartet werden. Bitte erneut versuchen.");}
  }, [quizId,lifecycleState.lifecycle,lifecycleState.lifecycleRevision]);

  const handleAuswertungOeffnen = useCallback(() => {
    setShowAuswertungIframe(true);
    setShowAuswertungDialog(false);
  }, []);

  async function goToSlide(nextIndex: number) {
    const safeIndex = Math.min(
      Math.max(nextIndex, 0),
      Math.max(slides.length - 1, 0),
    );

    if (safeIndex === slideIndex || navigationPending.current || quizBeendet) return;
    navigationPending.current = true;
    navigationRevision.current += 1;

    const nextSlide = slides[safeIndex];
    if (!nextSlide) { navigationPending.current = false; return; }
    const nextSlideKey = getPresentationSlideKey(nextSlide);
    const sponsorMoment = nextSlide.typ === "ablauf" && nextSlide.presentationRole?.kind === "SPONSOR";
    const newStartedAt = new Date().toISOString();
    // Keep the confirmed position until the server has committed the transition.
    if (!sponsorMoment) {
      setShowAuswertungDialog(false);
      setAuswertungDialogBereitsGezeigt(false);
      setEndstandRevealCountLokal(isPodiumRevealSlide(nextSlide) || isPrizeSlide(nextSlide) ? 0 : 1);
      setMediumOverlayAktivLokal(false);
      setAudioLaeuft(false);
      setPlaybackCommand("stop");
      setPlaybackCommandId((current) => current + 1);
      setCountdownStartedAt(null);
      setCountdownStatus("idle");
    }
    if (isPauseSlide(nextSlide)) {
      setCountdownDauerMinuten(
        Math.max(1, Math.round(getPauseDurationSeconds(nextSlide) / 60)),
      );
    }
    let committed = false;
    try {
      const status = await setPraesentationSlideIndex(quizId, safeIndex, nextSlideKey, lifecycleState.lifecycleRevision, lifecycleState.slideKey);
      committed = true;
      performance.measure("pubquiz-navigation-server", "pubquiz-navigation-input");
      setSlideIndex(safeIndex);
      setSlideStartedAt(newStartedAt);
      applyLiveState(resolvePresentationLiveState(status));
      await confirmPresentation({ key: nextSlideKey, reveal: status.endstand_reveal_count });
      setActionError(null);
    } catch (cause) {
      if (!committed) applyLiveState(lifecycleState);
      throw cause;
    } finally {
      navigationPending.current = false;
    }
    void speichereDauerVomAktuellenSlide().catch(() => {
      // Presentation timing is diagnostic and must not delay live-state publication.
    });
    if (parseQuizBlockPreviewSectionId(nextSlideKey) !== null) {
      setBlockFreigegeben(true);
    }
  }

  async function handleBlockToggle() {
    if (blockFreigegeben) {
      await handleBlockSchliessen();
      setBlockFreigegeben(false);
      return;
    }

    await handleBlockFreigeben();
    setBlockFreigegeben(true);
  }

  function zurErstenSlide() {
    void runNavigation(() => goToSlide(0));
  }

  async function handleQuizBeenden() {
    try {
      const status = await stoppeQuiz(quizId, lifecycleState.lifecycleRevision);
      applyLiveState(resolvePresentationLiveState(status));
      setConfirmEndOpen(false);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Beenden fehlgeschlagen.");
    }
  }

  async function handleSchaetzfrageStarten() {
    const frage = await getZufaelligeSchaetzfrage(quizId);
    setEstimationQuestion(frage);
    setEstimationPhase("RUNNING");

    await setSchaetzfrageStatus({
      quizId,
      lifecycleRevision: lifecycleState.lifecycleRevision,
      showSchaetzfrage: true,
      zeigeSchaetzantwort: false,
      schaetzfrageId: frage?.fragen_id ?? null,
    });
  }

  async function handleSchaetzfrageLoesungZeigen() {
    setEstimationPhase("SOLUTION");
    await setSchaetzfrageStatus({
      quizId,
      lifecycleRevision: lifecycleState.lifecycleRevision,
      showSchaetzfrage: true,
      zeigeSchaetzantwort: true,
    });
  }

  async function handleSchaetzfrageZurueck() {
    setEstimationPhase("HIDDEN");
    setEstimationQuestion(null);
    await setSchaetzfrageStatus({
      quizId,
      lifecycleRevision: lifecycleState.lifecycleRevision,
      showSchaetzfrage: false,
      zeigeSchaetzantwort: false,
      schaetzfrageId: null,
    });
  }

  async function handleCountdownStart() {
    const result = await starteCountdown({
      quizId,
      lifecycleRevision: lifecycleState.lifecycleRevision,
      dauerSekunden: countdownDauerMinuten * 60,
    });

    applyLiveState(resolvePresentationLiveState(result.status));
  }

  async function handleCountdownReset() {
    const result = await resetCountdown({
      quizId,
      lifecycleRevision: lifecycleState.lifecycleRevision,
    });

    applyLiveState(resolvePresentationLiveState(result.status));
  }

  const countdownIstAbgelaufen =
    countdownStatus === "finished" &&
    !auswertungDialogBereitsGezeigt;

  useEffect(() => {
    if (presentationQuestionAssignmentId === undefined) {
      const timeout = window.setTimeout(() => setFunnyAnswers([]), 0);
      return () => window.clearTimeout(timeout);
    }
    let active = true;
    void getPresentationFunnyAnswers(quizId, presentationQuestionAssignmentId).then((answers) => {
      if (!active) return;
      setFunnyAnswers(answers);
      if (currentSlideType === "frage") {
        setFunnyQuestionIds((current) => {
          if (current.has(presentationQuestionAssignmentId) === (answers.length > 0)) return current;
          const next = new Set(current);
          if (answers.length > 0) next.add(presentationQuestionAssignmentId);
          else next.delete(presentationQuestionAssignmentId);
          return next;
        });
      }
    });
    return () => { active = false; };
  }, [presentationQuestionAssignmentId, currentSlideType, quizId, lifecycleState.lifecycleRevision, lifecycleState.lifecycle]);

  useEffect(() => {
    if (!countdownIstAbgelaufen) return;

    const timeoutId = window.setTimeout(() => {
      setAuswertungDialogBereitsGezeigt(true);
      setShowAuswertungDialog(true);

    }, 0);

    return () => window.clearTimeout(timeoutId);
  }, [countdownIstAbgelaufen]);

  useEffect(() => {
    if (!isStandingsSlide(aktuellerSlide)) return;
    if (isIntermediateStandingsSlide(aktuellerSlide)) {
      return pollEvaluation(() => getPraesentationAudienceZwischenstand(quizId), setAudienceInterimStandings);
    }
    return pollEvaluation(
      () => Promise.all([getPraesentationPunktestand(quizId), getPraesentationJahreswertung(quizId)]),
      ([scores, yearly]) => { setPunktestand(scores); setYearlyStandings(yearly); },
    );
  }, [aktuellerSlide, quizId, lifecycleState.lifecycleRevision]);

  useEffect(() => {
    let active = true;
    let refreshing = false;
    async function refresh() {
      if (!active || refreshing) return;
      refreshing = true;
      try {
        const questionId = presentationQuestionAssignmentId ?? null;
        const next = await getAntwortStatus(quizId, questionId);
        if (!active) return;
        setAntwortStatus({ ...next, letzteAntwortAt: next.letzteAntwortAt?.toISOString() ?? null });
      } catch {
        // Keep the last confirmed value; the existing poll retries transient failures.
      } finally {
        refreshing = false;
      }
    }
    void refresh();
    const interval = window.setInterval(() => void refresh(), 1_500);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [presentationQuestionAssignmentId, quizId, lifecycleState.lifecycleRevision]);

  async function toggleLiveResults() {
    if (aktuellerSlide?.typ !== "frage" || !liveResultState) return;
    if (!canToggleLiveResultVisibility(liveResultState.state)) return;
    liveResultMutationRevisionRef.current += 1;
    setLiveResultPending(true);
    setLiveResultControlError(null);
    try {
      const result = await setQuizLiveResultVisibility({
        quizId,
        quizFragenId: aktuellerSlide.frage.quiz_fragen_id,
        visible: !liveResultState.visible,
      });
      setLiveResultState({
        ...liveResultState,
        visible: result.visible,
        state: result.state,
      });
    } catch (error) {
      setLiveResultControlError(
        error instanceof Error
          ? error.message
          : "Die Publikumsansicht konnte nicht geändert werden.",
      );
    } finally {
      setLiveResultPending(false);
    }
  }

  async function closeLiveAnswerPhase() {
    if (aktuellerSlide?.typ !== "frage" || !liveResultState) return;
    if (!canCloseLiveResultAnswerPhase(liveResultState.state)) return;
    liveResultMutationRevisionRef.current += 1;
    setLiveResultPending(true);
    setLiveResultControlError(null);
    try {
      const result = await closeQuizQuestionAnswerPhase({
        quizId,
        quizFragenId: aktuellerSlide.frage.quiz_fragen_id,
      });
      setLiveResultState({
        ...liveResultState,
        state: result.state,
      });
    } catch (error) {
      setLiveResultControlError(
        error instanceof Error
          ? error.message
          : "Die Antwortphase konnte nicht geschlossen werden.",
      );
    } finally {
      setLiveResultPending(false);
    }
  }

  async function toggleLiveTextPublication(submissionId: number, visible: boolean) {
    if (aktuellerSlide?.typ !== "frage" || liveResultState?.kind !== "TEXT") return;
    liveResultMutationRevisionRef.current += 1;
    setLiveResultPending(true);
    setLiveTextPublicationError(null);
    try {
      await setLiveTextResponsePublication({
        quizId,
        quizFragenId: aktuellerSlide.frage.quiz_fragen_id,
        submissionId,
        visible,
      });
      setLiveResultState({
        ...liveResultState,
        moderationResponses: liveResultState.moderationResponses?.map((entry) =>
          entry.submissionId === submissionId ? { ...entry, isVisible: visible } : entry,
        ),
        publicResponses: visible
          ? [
              ...liveResultState.publicResponses.filter((entry) => entry.submissionId !== submissionId),
              ...liveResultState.moderationResponses
                ?.filter((entry) => entry.submissionId === submissionId)
                .flatMap(({ submissionId: id, publicText }) => id === null ? [] : [{ submissionId: id, publicText }]) ?? [],
            ]
          : liveResultState.publicResponses.filter((entry) => entry.submissionId !== submissionId),
      });
    } catch (error) {
      setLiveTextPublicationError(
        error instanceof Error
          ? error.message
          : "Die Freigabe konnte nicht gespeichert werden.",
      );
    } finally {
      setLiveResultPending(false);
    }
  }

  async function setPollResponseVisible(responseId: number, visible: boolean) {
    const result = await moderateLivePollResponse({ quizId, responseId, visible });
    if (!result.success) return;
    setLivePollModeration((current) => current.map((entry) => entry.id === responseId ? { ...entry, isVisible: visible } : entry));
  }

  async function closeContentPoll() {
    if (!livePollState || livePollState.state !== "OPEN") return;
    const result = await closeLivePoll({ quizId, runId: livePollState.runId });
    if (result.success) setLivePollState({ ...livePollState, state: "CLOSED" });
  }

  useModerationHotkeys({
    hatMedien,
    hatAudio,
    onWeiter: () => {
      void runNavigation(naechsterSlideAction);
    },
    onZurueck: vorherigerSlide,
    onBlockFreigeben: () => {
      void handleBlockFreigeben();
    },
    onBlockSchliessen: () => {
      void handleBlockSchliessen();
    },
    onAuswertungOeffnen: handleAuswertungOeffnen,
    onMediumToggle: () => {
      void handleMediumToggle();
    },
    onAudioToggle: () => {
      void handleAudioPlay();
    },
  });

  return (
    <>
      <ConfirmDialog
        open={confirmEndOpen}
        title="Quiz wirklich beenden?"
        danger
        confirmLabel="Quiz beenden"
        onClose={() => setConfirmEndOpen(false)}
        onConfirm={handleQuizBeenden}
      >
        <p className="text-sm text-gray-600">
          Der Timer wird gestoppt. Bereits abgegebene Antworten bleiben
          erhalten.
        </p>
      </ConfirmDialog>

      <AuswertungOverlay
        quizId={quizId}
        dialogOpen={showAuswertungDialog}
        iframeOpen={showAuswertungIframe}
        onAuswertungOeffnen={handleAuswertungOeffnen}
        onDialogSchliessen={() => setShowAuswertungDialog(false)}
        onIframeSchliessen={() => setShowAuswertungIframe(false)}
      />

      <main className="flex min-h-dvh flex-col bg-zinc-950 p-3 text-zinc-100 lg:h-dvh lg:overflow-hidden lg:p-4">
        <header className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-1.5">
          <div className="min-w-0 max-w-full sm:max-w-64 xl:max-w-80">
            <div className="truncate text-sm font-semibold" title={quiz.titel ?? `Quiz ${quizId}`}>{quiz.titel ?? `Quiz ${quizId}`}</div>
          </div>
          <QuizLifecycleControls quizId={quizId} state={lifecycleState} onChange={applyLiveState} onRequestEnd={() => setConfirmEndOpen(true)} />
          {presentationQuestionAssignmentId && !quizBeendet && <button className="min-h-9 rounded-lg border border-zinc-700 px-3 text-sm" onClick={async () => {
            try {
              await setQuizQuestionHidden(quizId, presentationQuestionAssignmentId, !questionHidden, lifecycleState.lifecycleRevision);
              setQuestionHidden(!questionHidden);
              setActionError(null);
            } catch (cause) { setActionError(cause instanceof Error ? cause.message : "Aktion fehlgeschlagen."); }
          }}>{questionHidden ? "Frage wieder einblenden" : "Frage schließen / ausblenden"}</button>}
          {actionError && <p role="alert">{actionError}</p>}
          {transitionPending && <p role="status">Folienwechsel läuft … Bitte warten.</p>}
          {unconfirmedPosition && !transitionPending && <div role="status">Wechsel gespeichert. Die Rückmeldung des Präsentationsfensters steht noch aus; weitere Navigation ist möglich. <button type="button" onClick={() => void runNavigation(() => confirmPresentation(unconfirmedPosition))}>Anzeige erneut prüfen</button></div>}
          {actionError && <button type="button" disabled={transitionPending} onClick={() => void runNavigation(async () => { const snapshot = await fetchQuizLiveSnapshot(quizId, false); applyLiveState(snapshot.presentationState); setUnconfirmedPosition(null); })}>Gespeicherten Folienstand synchronisieren</button>}
          <Link href={`/quiz/${quizId}`} className="ml-auto inline-flex min-h-9 items-center rounded-lg px-2 py-1 text-sm font-medium text-zinc-300 underline-offset-4 hover:text-white hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300">
            {backToQuizLabel}
          </Link>
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,2.4fr)_360px] lg:overflow-hidden">
          <section className="flex min-h-0 min-w-0 flex-col gap-4 lg:overflow-y-auto lg:pr-1">
            <CurrentSlidePanel
              slideIndex={slideIndex}
              slides={slides}
              aktuellerSlide={aktuellerSlide}
              countdownRestSekunden={countdownRestSekunden}
              punktestand={punktestand}
              audienceInterimStandings={audienceInterimStandings}
              yearlyStandings={yearlyStandings}
              endstandRevealCount={endstandRevealCount}
              quiz={quiz}
              theme={theme}
              mediaOverlayActive={mediumOverlayAktiv}
              playbackCommand={playbackCommand}
              playbackCommandId={playbackCommandId}
              estimationPhase={estimationPhase}
              estimationQuestion={estimationQuestion}
              now={now + pixelClockOffset.current}
              pixelState={pixelState}
              memeState={memeState}
              memePresentationState={memePresentationState}
              pollState={pollState}
              liveResultState={liveResultState}
              livePollState={livePollState}
              teamJoinState={teamJoinState}
              funnyAnswers={funnyAnswers}
            />

            <div className="sticky top-0 z-20 rounded-xl border border-zinc-800 bg-zinc-950/95 p-2 shadow-lg backdrop-blur">
              {(aktuellerSlide?.typ === "frage" || aktuellerSlide?.typ === "aufloesung") && aktuellerSlide.frage.templateId === "meme_beschriften" && <MemeFlowGuide />}
              <ModerationToolbar
                navigationPending={transitionPending}
                nextLabel={isPrizeSlide(aktuellerSlide)&&endstandRevealCount<prizeRevealOrder(parsePrizeSlots(quiz.intro_preise)).length ? "Nächsten Preis aufdecken" : aktuellerSlide?.typ === "frage" && aktuellerSlide.frage.templateId === "meme_beschriften"
                  ? memePresentationState
                    ? getMemeAdvanceLabel({ ...memePresentationState, hasResult: Boolean(memePresentationState.result) })
                    : memeState?.state === "OPEN" || memeState?.state === "COUNTDOWN"
                      ? "Antwortphase schließen"
                      : "Memes prüfen / vorstellen"
                  : "Weiter"}
                blockFreigegeben={blockFreigegeben}
                mediumOverlayAktiv={mediumOverlayAktiv}
                audioLaeuft={audioLaeuft}
                istIntroMusikSlide={istIntroMusikSlide}
                hatMedien={hatMedien}
                hatAudio={hatAudio}
                istCountdownSlide={istCountdownSlide}
                countdownDauerMinuten={countdownDauerMinuten}
                countdownRestSekunden={countdownRestSekunden}
                showSchaetzfrageControls={false}
                onZurErstenSlide={zurErstenSlide}
                onZurueck={vorherigerSlide}
                onWeiter={() => void runNavigation(naechsterSlideAction)}
                onBlockToggle={handleBlockToggle}
                onMediumToggle={handleMediumToggle}
                onAudioToggle={handleAudioPlay}
                onVideoReplay={aktuellerSlide?.typ==="frage"&&aktuellerSlide.frage.templateId==="video"?handleVideoReplay:undefined}
                onAuswertungOeffnen={handleAuswertungOeffnen}
                onSchaetzfrageStarten={handleSchaetzfrageStarten}
                onSchaetzfrageLoesungZeigen={handleSchaetzfrageLoesungZeigen}
                onSchaetzfrageZurueck={handleSchaetzfrageZurueck}
                onCountdownDauerChange={setCountdownDauerMinuten}
                onCountdownStart={handleCountdownStart}
                onCountdownReset={handleCountdownReset}
              />
              {hatAudio && audioLaeuft && <p role="status" className="mt-2 text-sm text-amber-200">Audiostart angefordert. Falls noch kein Ton zu hören ist: im separaten Präsentationsfenster „Präsentation starten / fortsetzen“ anklicken.</p>}
            </div>

            {(aktuellerSlide?.typ === "endstand" || (aktuellerSlide?.typ === "ablauf" && aktuellerSlide.element.type === "FINAL_STANDINGS")) && (
              <EstimationTiebreakPanel quizId={quizId} moderator />
            )}

            {aktuellerSlide?.typ === "frage" && naechsterSlide?.typ === "funny" && funnyAnswers.length > 0 && (
              <section className="rounded-2xl border border-pink-500/50 bg-pink-950/30 p-4">
                <h2 className="font-bold">{funnyAnswers.length} skurrile {funnyAnswers.length === 1 ? "Antwort" : "Antworten"}</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" onClick={showFunnyAnswers} className="min-h-11 rounded-xl bg-pink-600 px-4 py-2 font-bold text-white">Falsch aber lustig anzeigen</button>
                  <button type="button" onClick={skipFunnyAnswers} className="min-h-11 rounded-xl border border-zinc-600 px-4 py-2 font-bold">Direkt zur Auflösung</button>
                </div>
              </section>
            )}

            {aktuellerSlide?.typ === "ablauf" && aktuellerSlide.element.type === "LIVE_POLL" && livePollState && (
              <section className="rounded-2xl border border-cyan-500/50 bg-cyan-950/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-bold">Content-Umfrage</h2><p className="text-sm text-zinc-300">{livePollState.totalResponses} Antworten · {livePollState.state === "OPEN" ? "offen" : "geschlossen"}</p></div>{livePollState.state === "OPEN" ? <button type="button" onClick={() => void closeContentPoll()} className="min-h-11 rounded-xl border border-zinc-500 px-4 py-2 font-bold">Umfrage schließen</button> : null}</div>
                {livePollState.type === "SINGLE_CHOICE" ? <div className="mt-4 grid gap-2">{livePollState.options.map((option) => <div key={option.id} className="flex justify-between rounded-lg border border-zinc-700 bg-zinc-900/70 px-3 py-2"><span>{option.label}</span><strong>{option.count} · {option.share.toLocaleString("de-DE")} %</strong></div>)}</div> : <div className="mt-4 grid gap-3 md:grid-cols-2">{livePollModeration.map((response) => <article key={response.id} className="rounded-xl border border-zinc-700 bg-zinc-900/80 p-3"><div className="flex items-center gap-2"><TeamIdentityVisual name={response.teamName} photoUrl={response.photoUrl} avatarCode={response.avatarCode} className="h-9 w-9" /><strong className="truncate">{response.teamName}</strong></div><p className="mt-2 break-words">„{response.originalText}“</p>{response.changed ? <p className="mt-1 break-words text-sm text-amber-200">Öffentlich: „{response.publicText}“</p> : null}<button type="button" onClick={() => void setPollResponseVisible(response.id, !response.isVisible)} className="mt-3 min-h-10 rounded-lg border border-zinc-600 px-3 py-1.5 text-sm font-bold">{response.isVisible ? "Ausblenden" : "Freigeben"}</button></article>)}</div>}
              </section>
            )}

            {aktuellerSlide?.typ === "frage" && liveResultState && (
              <section className="rounded-2xl border border-cyan-500/50 bg-cyan-950/30 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold">Quiz-Live-Ergebnis</h2>
                    <p className="text-sm text-zinc-300">{liveResultState.finalAnswers} / {liveResultState.totalTeams} Teams haben geantwortet · {liveResultState.state === "OPEN" || liveResultState.state === "COUNTDOWN" ? "Antwortphase offen" : "Antwortphase geschlossen"}</p>
                    <p className="mt-1 text-xs text-cyan-100">
                      Publikumsansicht: {liveResultState.visible ? "Ergebnis" : "Frage"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canCloseLiveResultAnswerPhase(liveResultState.state) && (
                      <button type="button" disabled={liveResultPending} onClick={() => void closeLiveAnswerPhase()} className="min-h-11 rounded-xl border border-zinc-600 px-4 py-2 font-bold disabled:opacity-50">Antwortphase schließen</button>
                    )}
                    {canToggleLiveResultVisibility(liveResultState.state) && (
                      <button type="button" aria-pressed={liveResultState.visible} disabled={liveResultPending} onClick={() => void toggleLiveResults()} className="min-h-11 rounded-xl bg-cyan-600 px-4 py-2 font-bold text-white disabled:opacity-50">
                        {liveResultState.visible ? "Ergebnis ausblenden" : "Ergebnis anzeigen"}
                      </button>
                    )}
                  </div>
                </div>
                {(liveResultState.state === "OPEN" || liveResultState.state === "COUNTDOWN") && (
                  <p className="mt-3 text-sm text-zinc-300">
                    Während der Antwortphase sieht das Publikum ausschließlich die Frage. Antworten können hier intern geprüft und Freitexte für die spätere Veröffentlichung vorbereitet werden.
                  </p>
                )}
                {liveResultState.state === "CLOSED" && !liveResultState.visible && (
                  <p className="mt-3 text-sm text-zinc-300">
                    Die Antwortphase ist geschlossen. „Ergebnis anzeigen“ veröffentlicht jetzt die anonyme Verteilung oder die freigegebenen Texte; die Lösung bleibt ein eigener Schritt.
                  </p>
                )}
                {liveResultState.finalAnswers === 0 && (
                  <p className="mt-2 text-sm text-amber-200">
                    Noch keine finale Antwort – die Ergebnisansicht ist derzeit leer.
                  </p>
                )}
                {liveResultControlError && (
                  <p role="alert" className="mt-3 rounded-xl border border-red-400/60 bg-red-950/50 p-3 text-sm text-red-100">
                    {liveResultControlError}
                  </p>
                )}
                <details className="mt-4 rounded-xl border border-zinc-700 bg-zinc-950/35 p-3">
                  <summary className="min-h-10 cursor-pointer select-none font-bold text-cyan-100">
                    Antworten ansehen (intern)
                  </summary>
                  <p className="mt-1 text-xs text-zinc-400">Nur in der Moderation sichtbar, nicht auf der Präsentationsfolie.</p>
                  {liveResultState.kind === "CHOICE" && (
                    <div className="mt-3 grid gap-3">
                      {liveResultState.moderationResponses?.map((response) => (
                        <article key={response.responseKey} className="rounded-xl border border-zinc-700 bg-zinc-900/80 p-3 text-sm">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-2">
                              <TeamIdentityVisual name={response.teamName} photoUrl={response.photoUrl} avatarCode={response.avatarCode} className="h-9 w-9" />
                              <strong className="truncate">{response.teamName}</strong>
                            </div>
                            <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${response.status === "FINAL" ? "bg-emerald-950 text-emerald-200" : "bg-amber-950 text-amber-200"}`}>
                              {response.status === "FINAL" ? "Final" : "Entwurf"}
                            </span>
                          </div>
                          <p className="mt-2 break-words">{response.labels.join(", ")}</p>
                        </article>
                      ))}
                      {(liveResultState.moderationResponses?.length ?? 0) === 0 && (
                        <p className="rounded-xl border border-dashed border-zinc-700 p-4 text-sm text-zinc-300">Noch keine gespeicherten Antworten eingegangen.</p>
                      )}
                      <div className="mt-1 grid gap-2 border-t border-zinc-700 pt-3">
                      {liveResultState.options.map((entry) => (
                        <div key={entry.id} className="flex items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-2 text-sm">
                          <span className="truncate">{entry.label}</span>
                          <strong className="shrink-0">{entry.count} · {entry.share.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %</strong>
                        </div>
                      ))}
                      {liveResultState.scale?.values.map((entry) => (
                        <div key={entry.value} className="flex items-center justify-between gap-4 rounded-lg border border-zinc-800 bg-zinc-900/80 px-3 py-2 text-sm">
                          <span>Wert {entry.value.toLocaleString("de-DE")}</span>
                          <strong>{entry.count} · {entry.share.toLocaleString("de-DE", { maximumFractionDigits: 1 })} %</strong>
                        </div>
                      ))}
                      </div>
                    </div>
                  )}
                  {liveResultState.kind === "TEXT" && (
                    <div className="mt-4">
                    {liveTextPublicationError && (
                      <p role="alert" className="mb-3 rounded-xl border border-red-400/60 bg-red-950/50 p-3 text-sm text-red-100">
                        {liveTextPublicationError}
                      </p>
                    )}
                    <div className="grid gap-3 md:grid-cols-2">
                      {liveResultState.moderationResponses?.map((response) => (
                        <article key={response.responseKey} className="rounded-xl border border-zinc-700 bg-zinc-900/80 p-3">
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex min-w-0 items-center gap-2">
                              <TeamIdentityVisual name={response.teamName} photoUrl={response.photoUrl} avatarCode={response.avatarCode} className="h-9 w-9" />
                              <strong className="truncate">{response.teamName}</strong>
                            </div>
                            <span className={`shrink-0 rounded-full px-2 py-1 text-xs font-semibold ${response.status === "FINAL" ? "bg-emerald-950 text-emerald-200" : "bg-amber-950 text-amber-200"}`}>
                              {response.status === "FINAL" ? "Final" : "Entwurf"}
                            </span>
                          </div>
                          <dl className="mt-3 grid gap-2 text-sm">
                            <div>
                              <dt className="font-semibold text-zinc-400">Original</dt>
                              <dd className="break-words">„{response.originalText}“</dd>
                            </div>
                            <div>
                              <dt className="flex items-center gap-2 font-semibold text-zinc-400">
                                Öffentlich
                                {response.changed && (
                                  <span className="rounded-full bg-amber-950 px-2 py-0.5 text-[0.7rem] text-amber-200">
                                    Ersetzung angewendet
                                  </span>
                                )}
                              </dt>
                              <dd className={`break-words ${response.changed ? "text-amber-100" : "text-zinc-100"}`}>
                                „{response.publicText}“
                              </dd>
                            </div>
                          </dl>
                          {response.submissionId !== null ? (
                            <button type="button" disabled={liveResultPending} onClick={() => void toggleLiveTextPublication(response.submissionId!, !response.isVisible)} className="mt-3 min-h-10 rounded-lg border border-zinc-600 px-3 py-1.5 text-sm font-bold disabled:opacity-50">
                              {response.isVisible ? "Freigabe zurücknehmen" : "Für Publikum freigeben"}
                            </button>
                          ) : (
                            <p className="mt-3 text-xs text-zinc-400">Entwürfe können erst nach der Finalisierung veröffentlicht werden.</p>
                          )}
                        </article>
                      ))}
                      {(liveResultState.moderationResponses?.length ?? 0) === 0 && (
                        <p className="rounded-xl border border-dashed border-zinc-700 p-4 text-sm text-zinc-300 md:col-span-2">
                          Noch keine gespeicherten Freitextantworten eingegangen.
                        </p>
                      )}
                    </div>
                    </div>
                  )}
                </details>
              </section>
            )}

            {aktuellerSlide?.typ === "frage" && memeState && memeImageUrl ? (
              <>
                <MemeSubmissionControls
                  quizId={quizId}
                  quizFragenId={aktuellerSlide.frage.quiz_fragen_id}
                  state={memeState}
                  onChange={setMemeState}
                />
                <MemeModerationReview
                  ref={memeReviewRef}
                  key={`${aktuellerSlide.frage.quiz_fragen_id}:${memeState.state}`}
                  quizId={quizId}
                  quizFragenId={aktuellerSlide.frage.quiz_fragen_id}
                  imageUrl={memeImageUrl}
                />
              </>
            ) : null}

            {aktuellerSlide?.typ === "frage" && memePresentationState ? (
              <MemePresentationControls
                ref={memePresentationControlsRef}
                quizId={quizId}
                quizFragenId={aktuellerSlide.frage.quiz_fragen_id}
                state={memePresentationState}
                solutionStrategy={aktuellerSlide.solutionStrategy ?? "AFTER_EACH_QUESTION"}
                onChange={setMemePresentationState}
              />
            ) : null}

            <SlideNotes>
              <div className="space-y-2">
                {pixelState && (aktuellerSlide?.typ === "frage" || aktuellerSlide?.typ === "aufloesung") && (
                  <div className="rounded-xl border border-fuchsia-500/50 bg-fuchsia-950/30 p-3">
                    <p><strong>Pixel:</strong> {pixelState.mode === "STAGED" ? "Stufenwertung" : "Challenge"} · Stufe {4 - pixelState.effectivePixelStage}</p>
                    {pixelState.mode !== "STAGED" && <p><strong>Challenge:</strong> {pixelState.stopped ? `${pixelState.stoppedByTeamName ?? "Team"} hat gestoppt` : pixelState.effectivePixelStage < 3 ? "Stop möglich" : "Stop deaktiviert"}</p>}
                    <p><strong>Finale Antworten:</strong> {antwortStatus.finaleAntworten} / {antwortStatus.teamsAngemeldet}</p>
                    <p className="text-lg font-bold tabular-nums"><strong>{isPixelStageOpenEnded(pixelState) ? "Antwortphase:" : "Restzeit:"}</strong> {pixelState.stageDeadlineAt ? `${Math.max(0, Math.ceil((new Date(pixelState.stageDeadlineAt).getTime() - now - pixelClockOffset.current) / 1000))} Sekunden` : (isPixelStageOpenEnded(pixelState) ? PIXEL_OPEN_STAGE_LABEL : "Antwortphase beendet")}</p>
                  </div>
                )}
                {pollState && (aktuellerSlide?.typ === "frage" || aktuellerSlide?.typ === "aufloesung") && (
                  <div className="rounded-xl border border-cyan-500/50 bg-cyan-950/30 p-3">
                    <p><strong>Umfrage:</strong> {pollState.state === "OPEN" ? "offen" : "geschlossen"}</p>
                    <p><strong>Finale Antworten:</strong> {pollState.finalAnswers} / {pollState.totalTeams}</p>
                  </div>
                )}
                {aktuellerSlide?.typ === "ablauf" && (
                  <p><strong>Typ:</strong> {getQuizFlowTypeLabel(aktuellerSlide.element.type)}</p>
                )}
                {(aktuellerSlide?.typ === "frage" || aktuellerSlide?.typ === "aufloesung") && aktuellerSlide.solutionStrategy && aktuellerSlide.solutionStrategy !== "END_OF_BLOCK" && (
                  <p><strong>Auflösungsstrategie:</strong> {getQuizSolutionStrategyLabel(aktuellerSlide.solutionStrategy)}</p>
                )}
                {aktuellerSlide?.typ === "ablauf" && aktuellerSlide.element.config.durationSeconds !== undefined && (
                  <p><strong>Geplante Verweildauer:</strong> {aktuellerSlide.element.config.durationSeconds} Sekunden</p>
                )}
                {getSlideModeratorNote(aktuellerSlide) && <p>{getSlideModeratorNote(aktuellerSlide)}</p>}
                {funnyAnswers.length > 0 && (aktuellerSlide?.typ === "frage" || aktuellerSlide?.typ === "funny" || aktuellerSlide?.typ === "aufloesung") && (
                  <div className="rounded-xl border border-pink-500/40 bg-pink-950/25 p-3">
                    <strong>Skurrile Antworten</strong>
                    <ul className="mt-2 space-y-1">{funnyAnswers.map((answer) => <li key={answer.teamAnswerId}><strong>{answer.teamName}:</strong> „{answer.answerText}“ · skurril</li>)}</ul>
                  </div>
                )}
              </div>
            </SlideNotes>

          </section>

          <ModerationSidebar
            naechsterSlide={naechsterSlide}
            antwortStatus={antwortStatus}
            slideStartedAt={slideStartedAt}
            quizStartedAt={quizStartedAt}
            now={now}
            quizBeendet={quizBeendet}
            slideIndex={slideIndex}
            slides={slides}
            quizId={quizId}
          />
        </div>
      </main>
    </>
  );
}
