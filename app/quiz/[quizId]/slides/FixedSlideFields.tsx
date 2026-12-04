import {publicCalendarHint} from "@/app/branding/publicSlideCopy";
import type {ReactNode} from 'react';
import type {QuizFlowConfig} from '@/app/quiz/flow/quizFlow';
import type {FixedSlideId} from '@/app/quiz/fixedSlidesPolicy';
import {FixedSlideField} from './FixedSlideEditor';
import {BookingFields} from './outro/BookingFields';

const inputClass='min-h-11 w-full rounded-xl border border-slate-300 px-4 py-3 text-base outline-none focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100';
/** Actual fields for both formats. Data adapters and save actions stay format-owned. */
export function FixedSlideFields({id,config,prizes=[],media}:{id:FixedSlideId;config:QuizFlowConfig&{startTime?:string};prizes?:readonly string[];media?:ReactNode}){
 if(id==='booking')return <BookingFields content={config.booking}/>;
 if(id==='waiting')return <>{media}<div className="grid gap-4 md:grid-cols-2"><FixedSlideField label="Beginn-Uhrzeit"><input name="startzeit" type="time" defaultValue={config.startTime??'19:30'} className={inputClass}/></FixedSlideField><FixedSlideField label="Wartetext" helpText="Optionaler Hinweis auf dem Wartebildschirm."><input name="wartetext" defaultValue={config.body??''} className={inputClass}/></FixedSlideField></div></>;
 if(id==='countdown')return <>{media}<FixedSlideField label="Countdowntext"><textarea name="countdownText" rows={5} defaultValue={config.body??'Ein guter Zeitpunkt, um seine Grundbedürfnisse zu befriedigen.'} className={inputClass}/></FixedSlideField></>;
 if(id==='welcome')return <><FixedSlideField label="Titel"><input name="titel" defaultValue={config.title??'Willkommen im'} className={inputClass}/></FixedSlideField><FixedSlideField label="Begrüßungstext"><textarea name="begruessung" rows={6} defaultValue={config.body??'Willkommen zum heutigen Quizabend!'} className={inputClass}/></FixedSlideField></>;
 if(id==='rules')return <FixedSlideField label="Regeln" helpText="Eine Regel pro Zeile."><textarea name="regeln" rows={12} defaultValue={(config.rules??[]).map(rule=>rule.text).join('\n')} className={inputClass}/></FixedSlideField>;
 if(id==='prizes')return <>{['z. B. Gutschein über 50 €','z. B. Getränkerunde','z. B. Ruhm und Ehre'].map((placeholder,index)=><FixedSlideField key={index} label={`${index+1}. Platz`}><input name={`platz${index+1}`} defaultValue={prizes[index]??''} placeholder={placeholder} className={inputClass}/></FixedSlideField>)}</>;
 if(id==='announcements')return <>{media}<FixedSlideField label="Bekanntmachungstext" helpText="Ein Punkt pro Zeile. Leerzeilen werden in der Präsentation ausgelassen."><textarea name="bekanntmachungen" rows={12} defaultValue={config.body??'Danke fürs Mitspielen!\n\nNächster Quizabend:\n...'} className={inputClass}/></FixedSlideField></>;
 const calendar=id==='calendar';
 return <><FixedSlideField label="Überschrift"><input name="title" defaultValue={config.title??(calendar?'Kein PubQuiz mehr verpassen':'Eure Frage fürs nächste Quiz')} className={inputClass}/></FixedSlideField><FixedSlideField label="Beschreibung / Subline"><textarea name="body" rows={calendar?5:4} defaultValue={config.body??(calendar?'Scanne den QR-Code und abonniere unsere nächsten öffentlichen PubQuiz-Termine direkt in deinem Kalender.':'Scanne den QR-Code und reiche deine eigene Quizfrage ein.')} className={inputClass}/></FixedSlideField><FixedSlideField label="CTA- / Hinweistext"><input name="ctaText" defaultValue={calendar?publicCalendarHint(config.teamHint):(config.teamHint??'Anonym möglich · jede Frage wird redaktionell geprüft.')} className={inputClass}/></FixedSlideField></>;
}
