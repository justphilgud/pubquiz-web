"use client";

import {DEFAULT_SPEECH_VOICE} from "@/app/fragen/editor/speechDefaults";
import { useEffect, useRef, useState } from "react";
import { resolveSpeechVoice } from "@/app/fragen/editor/components/useSpeechVoices";
import type { PresentationPlaybackCommand } from "./presentationLiveState";

/** The editor's browser speech output, driven by the existing presentation commands. */
export function SynchronizedSpeech({ text, language, voiceId, speed, command, commandId, requireVoiceMatch = false, onEnd, onPlaybackBlocked }: {
  text: string;
  language: string;
  voiceId: string;
  speed: number;
  command: PresentationPlaybackCommand;
  commandId: number;
  requireVoiceMatch?: boolean;
  onEnd?: () => void;
  onPlaybackBlocked?: () => void;
}) {
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const completedCommandRef = useRef<number | null>(null);
  const [status, setStatus] = useState("Bereit zum Vorlesen");
  const [error, setError] = useState<string | null>(null);
  const [position, setPosition] = useState(0);
  useEffect(() => {
    let active = true;
    const supported = typeof window.speechSynthesis?.speak === "function" && typeof window.SpeechSynthesisUtterance === "function";
    queueMicrotask(() => {
      if (!active) return;
      setPosition(0);
      if (!supported) setError("Dieser Browser unterstützt keine Sprachausgabe. Verwende eine vorbereitete Audiodatei oder einen Browser mit Sprachausgabe.");
    });
    if (!supported) return () => { active = false; };
    const synthesis = window.speechSynthesis;
    const cancel = () => {
      if (utteranceRef.current) {
        utteranceRef.current.onstart = null;
        utteranceRef.current.onend = null;
        utteranceRef.current.onerror = null;
        utteranceRef.current.onboundary = null;
        synthesis.cancel();
        utteranceRef.current = null;
      }
    };
    cancel();
    completedCommandRef.current = null;
    return () => { active = false; cancel(); };
  }, [text, language, voiceId, speed]);

  useEffect(() => {
    if (typeof window.speechSynthesis?.speak !== "function" || typeof window.SpeechSynthesisUtterance !== "function") return;
    const synthesis = window.speechSynthesis;
    if (command === "pause") {
      if (utteranceRef.current) synthesis.pause();
      setStatus(utteranceRef.current ? "Vorlesen pausiert" : "Bereit zum Vorlesen");
      return;
    }
    if (command !== "play") {
      if(command===null)completedCommandRef.current=null;
      if (utteranceRef.current) {
        utteranceRef.current.onerror = null;
        utteranceRef.current.onend = null;
        utteranceRef.current.onstart = null;
        utteranceRef.current.onboundary = null;
        synthesis.cancel();
        utteranceRef.current = null;
      }
      setStatus("Bereit zum Vorlesen");
      return;
    }
    if (utteranceRef.current) {
      synthesis.resume();
      setStatus("Text wird vorgelesen");
      return;
    }
    if (completedCommandRef.current===commandId) return;
    if (!text.trim()) {
      setError("Für diese Frage ist kein übersetzter Text zum Vorlesen hinterlegt.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = resolveSpeechVoice(voiceId);
    if ((voiceId === DEFAULT_SPEECH_VOICE || requireVoiceMatch && voiceId !== "default") && !voice) {
      setError(voiceId === DEFAULT_SPEECH_VOICE ? "Keine niederländische Stimme verfügbar. Bitte eine niederländische Systemstimme installieren oder eine andere Stimme ausdrücklich auswählen." : "Die gespeicherte Stimme ist auf diesem Gerät nicht verfügbar. Bitte diese Systemstimme installieren oder die Quellfrage ausdrücklich bearbeiten.");
      return;
    }
    utterance.lang = voiceId === DEFAULT_SPEECH_VOICE ? voice!.lang : language;
    utterance.rate = speed;
    utterance.voice = voice;
    utteranceRef.current = utterance;
    setError(null);
    setStatus("Vorlesen wird gestartet …");
    utterance.onstart = () => { if (utteranceRef.current === utterance) setStatus("Text wird vorgelesen"); };
    utterance.onboundary = (event) => { if (utteranceRef.current === utterance) setPosition(event.charIndex); };
    utterance.onend = () => {
      if (utteranceRef.current !== utterance) return;
      utteranceRef.current = null;
      completedCommandRef.current=commandId;
      setStatus("Vorlesen beendet");
      onEnd?.();
    };
    utterance.onerror = (event) => {
      if (utteranceRef.current !== utterance) return;
      utteranceRef.current = null;
      setError(`Sprachausgabe konnte nicht starten (${event.error}). Aktiviere dieses Präsentationsfenster und starte das Audio erneut in der Moderation.`);
      if (event.error === "not-allowed") onPlaybackBlocked?.();
    };
    try {
      synthesis.resume();
      synthesis.speak(utterance);
    } catch {
      utteranceRef.current = null;
      setError("Sprachausgabe konnte nicht starten. Aktiviere das Präsentationsfenster und starte das Audio erneut in der Moderation.");
      onPlaybackBlocked?.();
    }
  }, [command, commandId, text, language, voiceId, speed, requireVoiceMatch, onEnd, onPlaybackBlocked]);

  return error ? <p role="alert" className="mt-4 text-lg">{error}</p>
    : <p role="status" data-speech-position={position} className="mt-4 text-lg">{status}</p>;
}
