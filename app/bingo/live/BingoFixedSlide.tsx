'use client';
import {publicCalendarHint} from '@/app/branding/publicSlideCopy';
import type {TemplateAssetReference} from '@/app/rendering/templateRegistry';
import {useEffect,useState,type CSSProperties} from 'react';
import type {SharedDesign} from '@/app/rendering/sharedDesign/sharedDesign';
import {toRuntimePresentationTemplate,toRuntimeAnswerFormTemplate} from '@/app/rendering/presentationTemplates/presentationTemplate';
import {resolveQuizTheme} from '@/app/rendering/theme/quizTheme';
import {QuizThemeScope} from '@/app/rendering/theme/QuizThemeScope';
import {PresentationDesignBackdrop,PresentationDesignHeader,PresentationDesignStage,PresentationDesignFooter} from '@/app/rendering/presentation/PresentationDesignSystem';
import {FixedArrivalSlide,FixedStartSequenceSlide,FixedPrizesSlide,FixedEditorialSlide} from '@/app/rendering/presentation/FixedEventSlideContent';
import {SynchronizedMedia} from '@/app/rendering/presentation/PresentationSlideRenderer';
import {FIXED_SLIDE_FLOW_TYPES} from '@/app/quiz/fixedSlidesPolicy';
import {CEREMONY_SLIDES,type CeremonyState} from '@/app/rendering/ceremony/ceremony';
import {ceremonyFixedSlide,isFixedSlideId} from '@/app/rendering/ceremony/fixedSlideConfig';
import {programmeSubscribe} from '@/app/calendar/programme';

/** Bingo owns navigation/media commands. Quiz owns the actual fixed-slide canvas. */
export default function BingoFixedSlide({state,title,design,assetBase,preview=false,mediaContext}:{state:CeremonyState;title:string;design:SharedDesign;assetBase?:string|null;preview?:boolean;mediaContext?:string}){
 const [origin,setOrigin]=useState('');
 useEffect(()=>{const timer=setTimeout(()=>setOrigin(window.location.origin),0);return()=>clearTimeout(timer);},[]);
 const id=state.slide;
 if(!id||!isFixedSlideId(id))return null;
 const c=ceremonyFixedSlide(state.config,id,title),managed={id:design.templateId,name:design.name,config:structuredClone(design.config)};
 const theme=resolveQuizTheme({displayName:title,presentation:{template:toRuntimePresentationTemplate(managed),source:'EVENT_SERIES',requestedId:design.templateId,usedFallback:false},answerForm:{template:toRuntimeAnswerFormTemplate(managed),source:'EVENT_SERIES',requestedId:design.templateId,usedFallback:false}});
 if(theme.design.stylePreset==='EDITORIAL')theme.design.occasion.eventTitle=(theme.design.occasion.eventTitle||'Bingo').replace(/PubQuiz/gi,'Bingo');
 if(assetBase){if(theme.identity.logoUrl)theme.identity.logoUrl=theme.assets.logo=`${assetBase}/logo` as TemplateAssetReference;if(theme.assets.backgroundImage)theme.assets.backgroundImage=`${assetBase}/background` as TemplateAssetReference;}
 const fontStyle=assetBase?{'--brand-font-family':'"Bingo Fixed Body", sans-serif','--quiz-font-family':'"Bingo Fixed Body", sans-serif',fontFamily:'"Bingo Fixed Body", sans-serif'} as CSSProperties:undefined;
 const slides=CEREMONY_SLIDES.filter(slide=>slide.id!=='raffle'&&slide.phase===(CEREMONY_SLIDES.find(slide=>slide.id===id)!.phase));
 const label=CEREMONY_SLIDES.find(slide=>slide.id===id)!.label;
 const media=c.audioUrl?<SynchronizedMedia key={`${id}:${c.audioUrl}`} kind="audio" src={c.audioUrl} command={preview?'stop':state.media?.action??'stop'} commandId={state.media?.commandId??0} renderMode="PRESENTATION" loop={id==='announcements'} showCountdown={id==='countdown'} countdownClassName={id==='countdown'&&theme.design.stylePreset==='EDITORIAL'?'lovd-start-countdown':undefined} activationClassName={id==='countdown'?'presentation-start-media-activation':undefined} resumeContext={id==='countdown'?`bingo:${mediaContext??state.runId??title}`:undefined}/>:undefined;
 return <QuizThemeScope theme={theme} className="presentation-template presentation-readable relative flex h-full min-h-0 flex-col text-white" data-ceremony-slide={id} data-bingo-fixed-slide data-bingo-frozen-assets={Boolean(assetBase)} style={fontStyle}>
  {assetBase&&<style>{`@font-face{font-family:"Bingo Fixed Body";font-display:swap;src:url("${assetBase}/body")}@font-face{font-family:"Bingo Fixed Display";font-display:swap;src:url("${assetBase}/display")}`}</style>}
  <PresentationDesignBackdrop theme={theme} images={[]} editorialIntroTitle="Bingo"/>
  {id!=='waiting'&&<PresentationDesignHeader theme={theme} slideLabel={label} slideNumber={slides.findIndex(slide=>slide.id===id)+1} slideCount={slides.length}/>}
  <PresentationDesignStage theme={theme} contentKey={`${id}:${state.revision}:${state.revealCount}`}>
   {id==='waiting'?<FixedArrivalSlide videoUrl={c.videoUrl} startTime={c.startTime} text={c.body}/>:
    id==='countdown'?<FixedStartSequenceSlide editorial={theme.design.stylePreset==='EDITORIAL'} text={c.body} introMedia={media}/>:
    id==='prizes'?<FixedPrizesSlide prizes={state.config.prizes} revealCount={state.revealCount}/>:
    <FixedEditorialSlide type={FIXED_SLIDE_FLOW_TYPES[id]} config={c} welcomeTitleCase={id==='welcome'&&theme.design.stylePreset==='EDITORIAL'} questionSubmissionUrl={origin?`${origin}/frage-einreichen`:''} media={id==='announcements'?media:undefined} calendarTargets={origin?(['BINGO','ALL'] as const).map(format=>({format,url:programmeSubscribe(origin,format),label:format==='BINGO'?'Nur Bingo':'Alle Veranstaltungen',hint:c.teamHint!==undefined?publicCalendarHint(c.teamHint):(format==='BINGO'?'Unsere öffentlichen Bingoabende':'PubQuiz und Bingo gemeinsam')})):[]}/>
   }
  </PresentationDesignStage>
  <PresentationDesignFooter theme={theme}/>
 </QuizThemeScope>;
}
