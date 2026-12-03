 'use client';
import QRCode from 'react-qr-code';
import {PHIL_GUD} from '@/app/branding/philGud';
import {programmeSubscribe} from '@/app/calendar/programme';
import styles from './BingoCalendarSlide.module.css';
/** Presentation-only: no new journal command, date source or stored Preview URL. */
export default function BingoCalendarSlide({origin}:{origin:string}){
 return <section className={styles.stage} aria-label="Bingo und Veranstaltungskalender" style={{background:PHIL_GUD.colors.paper,color:PHIL_GUD.colors.ink,fontFamily:PHIL_GUD.bodyFont}}><style>{`@font-face{font-family:"Phil Gud Display";src:url("${PHIL_GUD.displayFontSource}") format("woff");font-display:swap}`}</style><p>Phil Gud Entertainment</p><h1>Keinen Bingoabend verpassen</h1><p>Einmal abonnieren. Neue öffentliche Termine, Änderungen und Absagen erscheinen beim nächsten Kalenderabruf.</p><div className={styles.calendars}>{(['BINGO','ALL'] as const).map(format=><article key={format}><h2>{format==='BINGO'?'Nur Bingo':'Alle Veranstaltungen'}</h2><p>{format==='BINGO'?'Unsere öffentlichen Bingoabende':'PubQuiz und Bingo gemeinsam'}</p>{origin&&<div className={styles.qr} data-calendar-format={format}><QRCode value={programmeSubscribe(origin,format)} size={320} level="M"/></div>}<p className={styles.label}>Kalender abonnieren</p></article>)}</div><p className={styles.note}>Das Aktualisierungsintervall bestimmt deine Kalender-App.</p></section>;
}
