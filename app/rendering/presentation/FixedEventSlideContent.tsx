"use client";
import {publicCalendarHint} from "@/app/branding/publicSlideCopy";

/* eslint-disable @next/next/no-img-element -- Shared fixed slides preserve validated event media. */
import type {ReactNode} from "react";
import QRCode from "react-qr-code";
import {BookingSlide} from "./BookingSlide";
import {PrizeReveal} from "../ceremony/PrizeReveal";
import type {QuizFlowConfig} from "@/app/quiz/flow/quizFlow";

export type FixedEditorialType='WELCOME'|'RULES'|'CLOSING'|'CALENDAR_SUBSCRIPTION'|'QUESTION_SUBMISSION_QR'|'BOOKING_CONTACT';
export type FixedCalendarTarget={url:string;label:string;hint:string;format?:string};
export function FixedEditorialSlide({type,config,questionSubmissionUrl='',calendarUrl='',calendarTargets,welcomeTitleCase=false,media}:{type:FixedEditorialType;config:QuizFlowConfig;questionSubmissionUrl?:string;calendarUrl?:string;calendarTargets?:readonly FixedCalendarTarget[];welcomeTitleCase?:boolean;media?:ReactNode}){
 if(type==='BOOKING_CONTACT')return <BookingSlide content={config.booking}/>;
 if(type==='CALENDAR_SUBSCRIPTION'||type==='QUESTION_SUBMISSION_QR'){
  const calendar=type==='CALENDAR_SUBSCRIPTION';
  const targets=calendar?calendarTargets??[{url:calendarUrl,label:'PubQuiz-Termine',hint:publicCalendarHint(config.teamHint)}]:[{url:questionSubmissionUrl,label:'Quizfrage einreichen',hint:config.teamHint??'Anonym möglich · jede Frage wird redaktionell geprüft.'}];
  const panels=targets.map(target=><div key={target.url} className="presentation-flow-qr-layout" data-calendar-format={target.format}><div className="presentation-flow-qr"><QRCode value={target.url} size={400}/></div><div><strong>{target.label}</strong><p>{target.hint}</p><p className="mt-5 break-all text-base opacity-80">{target.url}</p></div></div>);
  return <section className="presentation-flow-slide" data-fixed-editorial-qr data-flow-type={type}><p className="presentation-flow-kicker">{calendar?'Nächste Termine':'Mitmachen'}</p><h2>{config.title??(calendar?'Kein PubQuiz mehr verpassen':'Eure Frage fürs nächste Quiz')}</h2><p className="presentation-flow-lead">{config.body??(calendar?'Scanne den QR-Code und abonniere unsere nächsten öffentlichen PubQuiz-Termine direkt in deinem Kalender.':'Scanne den QR-Code und reiche deine eigene Quizfrage ein.')}</p>{targets.length===1?panels:<div className="presentation-flow-calendar-pair">{panels}</div>}</section>;
 }
 const rules=config.rules?.filter(rule=>rule.enabled)??[];
 return <section className="presentation-flow-slide" data-flow-type={type}><p className="presentation-flow-kicker">{type==='WELCOME'?'Willkommen':type==='RULES'?'Gut zu wissen':'Zum Abschluss'}</p><h2 style={welcomeTitleCase?{textTransform:'none'}:undefined}>{config.title??'Quizabend'}</h2>{config.subtitle&&<p className="presentation-flow-subtitle">{config.subtitle}</p>}{config.body&&<p className="presentation-flow-lead">{config.body}</p>}{type==='RULES'&&<ol className="presentation-flow-rules" data-rule-count={rules.length} data-many={rules.length>4}>{rules.map((rule,index)=><li key={rule.id}><span>{index+1}</span><strong>{rule.text}</strong></li>)}</ol>}{config.imageUrl&&<img className="presentation-flow-image" src={config.imageUrl} alt=""/>}{config.contact&&<p className="presentation-flow-contact">{config.contact}</p>}{media}</section>;
}
export function FixedArrivalSlide({videoUrl,startTime,text}:{videoUrl?:string|null;startTime?:string|null;text?:string|null}) {
  return (
    <div className="vor-dem-start-player presentation-arrival-slide relative h-full min-h-0 w-full overflow-hidden rounded-[1.5rem] bg-black">
      {videoUrl && (
        <video
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 h-full w-full object-contain"
        >
          <source
            src={videoUrl}
            type="video/mp4"
          />
        </video>
      )}

      {text && (
        <p className="presentation-arrival-message absolute inset-x-8 top-8 z-20 max-h-[calc(100%_-_10rem)] overflow-auto whitespace-pre-line rounded-2xl bg-black/70 px-7 py-4 text-3xl font-bold text-white">
          {text}
        </p>
      )}
      <div className="presentation-arrival-time absolute bottom-8 right-8 z-20 rounded-2xl border-4 border-yellow-300 bg-black/70 px-7 py-4 text-3xl font-black text-yellow-200 shadow-[5px_5px_0_#ff00aa]">
        Beginn: {startTime ?? "19:30"} Uhr
      </div>
    </div>
  );
}

export function FixedStartSequenceSlide({editorial,text,introMedia}:{editorial:boolean;text?:string|null;introMedia?:ReactNode}) {
  return (
    <section className="presentation-start-sequence relative flex h-full min-h-0 w-full items-center justify-center overflow-hidden rounded-[1.5rem] bg-[var(--quiz-background)] text-[var(--quiz-text)]">
      <div className="presentation-start-sequence-backdrop absolute inset-0" />
      <div className="presentation-start-sequence-content relative flex h-full w-full flex-col items-center justify-center rounded-[1.5rem] border-4 border-[var(--quiz-secondary)] bg-[var(--quiz-surface-strong)] p-12 text-center text-[var(--quiz-surface-strong-text)]">
        {editorial && <>
          {introMedia && <div className="lovd-start-countdown-slot">{introMedia}</div>}
          <h2 className="lovd-start-title">Gleich geht’s los</h2>
        </>}
        <p className="mb-10 max-w-5xl text-5xl font-black leading-tight">
          {text?.trim() ||
            "Ein guter Zeitpunkt, um seine Grundbedürfnisse zu befriedigen."}
        </p>
        {!editorial && introMedia && <div
          aria-hidden="true"
          className="presentation-start-play-mark rounded-3xl border-4 border-[var(--quiz-primary)] px-20 py-10 text-[7rem] font-black leading-none text-[var(--quiz-surface-strong-accent)]"
        >
          ▶
        </div>}
        {!editorial && introMedia}
      </div>
    </section>
  );
}

export function FixedPrizesSlide({prizes,revealCount}:{prizes:readonly string[];revealCount:number}) {
    return (
      <div className="presentation-legacy-slide presentation-prizes-slide flex h-full min-h-0 flex-col items-center justify-center rounded-[1.5rem] border-4 border-yellow-300 bg-black/60 p-10 text-center shadow-[8px_8px_0_#ff00aa]">
        <div className="presentation-legacy-kicker mb-6 inline-flex rotate-[-2deg] rounded-xl bg-pink-500 px-5 py-3 text-sm font-black uppercase tracking-[0.3em] text-yellow-200 shadow-[4px_4px_0_#00e5ff]">
          Preise
        </div>

        <h2 className="text-7xl font-black uppercase tracking-tight text-yellow-200 drop-shadow-[6px_6px_0_#ff00aa]">
          Heute gibt es was zu gewinnen
        </h2>

        <PrizeReveal prizes={prizes} revealCount={revealCount}/>
      </div>
    );
}
