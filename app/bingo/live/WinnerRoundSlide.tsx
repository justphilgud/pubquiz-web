'use client';
import Image from 'next/image';
import {PodiumCeremony} from '@/app/rendering/presentation/PodiumCeremony';
import {LOVD_RED,LOVD_LIGHT_LOGO,PHIL_PRINT_LOGO} from '../preparation/bingoPrint';
import {PHIL_GUD} from '@/app/branding/philGud';
import type {AudienceView} from './repository.server';
import styles from './WinnerRound.module.css';
export default function WinnerRoundSlide({data}:{data:NonNullable<AudienceView['winnerRound']>}){
 const winner=data.result;
 return <section className={styles.stage} style={{background:LOVD_RED}} aria-label={`Gewinnerrunde Platz ${data.place}`}>
  <style>{`@font-face{font-family:"Bingo Winner Display";src:url("${PHIL_GUD.displayFontSource}") format("woff");font-display:swap}`}</style>
  <header><span>Platz {data.place}</span><div><Image src={LOVD_LIGHT_LOGO} alt="LOVD" width={160} height={80} unoptimized/><Image src={PHIL_PRINT_LOGO} alt="Phil Gud" width={160} height={80} unoptimized/></div></header>
  <h1 data-long={data.prize.length>60}>{data.prize}</h1>
  <div className={styles.scene} data-long-name={Boolean(winner&&(winner.nickname||winner.cardCode).length>30)} data-long-code={Boolean(winner&&winner.cardCode.length>24)}><PodiumCeremony singlePlace={data.place} identityCode={winner?.cardCode} scores={winner?[{teamname:winner.nickname||winner.cardCode,punkte:1}]:[]} revealCount={winner?1:0} showPoints={false}/></div>
 </section>;
}
