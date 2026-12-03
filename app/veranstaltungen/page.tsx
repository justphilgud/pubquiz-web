import Link from 'next/link';
import {readPublicProgramme} from '@/app/calendar/programme.server';
import {programmeLabels,programmeQuery,programmeSubscribe} from '@/app/calendar/programme';
import {getCalendarRequestOrigin} from '@/app/calendar/calendarOrigin.server';
export const dynamic='force-dynamic';
export default async function Page({searchParams}:{searchParams:Promise<{format?:string}>}){
 const raw=await searchParams;let options;
 try{options=programmeQuery(new URLSearchParams(raw.format?{format:raw.format}:{}));}catch{options=programmeQuery(new URLSearchParams());}
 const origin=await getCalendarRequestOrigin();let data:Awaited<ReturnType<typeof readPublicProgramme>>|null=null;
 try{data=await readPublicProgramme(options);}catch{}
 return <main className="min-h-screen bg-[#FAF8F2] px-5 py-10 text-[#171717]"><div className="mx-auto max-w-4xl"><p>Phil Gud Entertainment</p><h1 className="my-5 text-4xl">Die nächsten Veranstaltungen</h1><nav aria-label="Veranstaltungsformat" className="my-6 flex flex-wrap gap-3">{(['ALL','QUIZ','BINGO'] as const).map(f=><Link aria-current={f===options.format?'page':undefined} className="inline-flex min-h-11 items-center rounded border px-4 py-2" key={f} href={`/veranstaltungen?format=${f}`}>{programmeLabels[f]}</Link>)}</nav>
 <section className="my-6 rounded-xl border bg-white p-5"><h2>{programmeLabels[options.format]} abonnieren</h2><a className="my-4 inline-flex min-h-11 items-center rounded bg-[#F0FC16] px-5 py-3 font-semibold" href={programmeSubscribe(origin,options.format)}>Kalender dauerhaft abonnieren</a><p>Neue öffentliche Termine, Änderungen und Absagen werden beim nächsten Abruf übernommen. Das Aktualisierungsintervall bestimmt deine Kalender-App.</p></section>
 {!data?<p role="alert">Termine konnten nicht geladen werden. Bitte versuche es später erneut.</p>:data.events.length===0?<p role="status">Aktuell sind keine kommenden öffentlichen Termine für diese Auswahl veröffentlicht.</p>:<ul className="space-y-4">{data.events.map(e=><li key={e.uid} className="rounded-xl border bg-white p-5"><p>{programmeLabels[e.format]} · {e.date}{e.time?' · '+e.time+' Uhr':''} (Europe/Berlin)</p><h2>{e.title}{e.cancelled?' · Abgesagt':''}</h2>{e.location&&<p>{e.location}</p>}{e.description&&<p className="whitespace-pre-line">{e.description}</p>}{e.eventUrl&&<a href={e.eventUrl} className="inline-flex min-h-11 items-center underline" rel="noopener noreferrer">Veranstaltungsdetails</a>}</li>)}</ul>}
 <p className="mt-8 text-sm">Nur ausdrücklich öffentliche Termine. Das bestehende <Link href="/kalender" className="underline">PubQuiz-Abo</Link> bleibt unverändert.</p></div></main>;
}
