"use client";
import {useState} from 'react';
import {HintOverlay,RoundBreak,CelebrationOverlay,useBingoServerTime} from './LiveOverlays';
import {useCelebrationSound} from './CelebrationSounds';
import BingoFixedSlide from './BingoFixedSlide';
import WinnerRoundSlide from './WinnerRoundSlide';
import GrandFinaleSlide from './GrandFinaleSlide';
import CeremonySlide from "@/app/rendering/ceremony/CeremonySlide";
import RoundTitle from './RoundTitle';
import BingoBoard from "./BingoBoard";
import type { AudienceView } from "./repository.server";
import { useLivePolling } from "./useLivePolling";
import styles from './AudienceClient.module.css';
import {PHIL_GUD} from '@/app/branding/philGud';

export default function AudienceClient({ initial, audienceKey, gameId }: { initial: AudienceView; audienceKey?: string; gameId?: string }) {
  const { data, connected } = useLivePolling(gameId ? `/api/bingo/presentation-game/${gameId}` : `/api/bingo/presentation/${audienceKey}`, initial);
  const now=useBingoServerTime(data.serverAt);
  const notice=data.status!=='ENDED'&&data.phase!=='BETWEEN'?data.notices?.find(n=>n.startsAt<=now&&now<n.endsAt):undefined;
  const soundEnabled=data.status!=='ENDED'&&data.celebrationSoundEnabled!==false;
  const sound=useCelebrationSound(notice,soundEnabled,data.id,notice?notice.endsAt-now:undefined);
  const [mediaActivated,setMediaActivated]=useState(false);
  const initialAutoplayId=initial.playback?.autoplay?initial.playback.id:undefined;
  const offerMediaActivation=Boolean(!mediaActivated&&data.matchingTerms?.count===0&&data.status!=='ENDED');
  const activate=()=>{setMediaActivated(true);sound.activate();};
  const showTitle = data.presentation === 'ROUND_TITLE' && data.status !== 'ENDED' && data.phase !== 'BETWEEN';
  return <main className={styles.stage} data-bingo-presentation data-bingo-sound-status={sound.status} onClickCapture={activate} data-shared-fixed-slide={Boolean(!data.grandFinale&&!data.winnerRound&&!showTitle&&data.ceremony?.slide&&data.ceremony.slide!=='raffle')} style={{ position: "fixed", inset: 0, background: "#fff" }}>
    <style>{`@font-face{font-family:"Bingo Audience Display";src:url("${PHIL_GUD.displayFontSource}") format("woff");font-display:swap}`}</style>
    {data.winnerRound ? <WinnerRoundSlide key={data.winnerRound.place} data={data.winnerRound}/> : showTitle ? <RoundTitle data={data}/> : data.grandFinale ? <GrandFinaleSlide/> : data.ceremony?.slide
      ? data.ceremony.slide!=='raffle' ? <BingoFixedSlide state={data.ceremony} title={data.eventTitle??data.label} design={data.design} assetBase={data.assetBase} mediaContext={data.id}/> : <CeremonySlide calendarFormat="BINGO" state={data.ceremony} title={data.eventTitle??data.label} winner={data.winner}/>
      : data.phase === 'BETWEEN' ? data.nextRound?<RoundBreak data={data}/>:<RoundTitle data={data} between/> : <BingoBoard data={data} connected={connected} initialAutoplayId={initialAutoplayId} suspendMedia={Boolean(notice&&soundEnabled&&sound.ready)} />}
    {data.hint&&data.phase!=='BETWEEN'&&data.status!=='ENDED'&&<HintOverlay text={data.hint}/>}
    {notice&&<CelebrationOverlay notice={notice}/>}
    {offerMediaActivation?<button type="button" className={styles.soundActivation}>Medienwiedergabe aktivieren</button>:soundEnabled&&!sound.ready&&<button type="button" className={styles.soundActivation} onClick={sound.activate} disabled={sound.status==='loading'}>{sound.status==='loading'?'Soundeffekte werden geladen':sound.status==='error'?'Soundeffekte erneut aktivieren':'Soundeffekte aktivieren'}</button>}
    {!connected && <p role="status" style={{ position: "absolute", bottom: 0, left: 0, background: "#fff", color: "#111", padding: 8 }}>Verbindung unterbrochen · letzter bestätigter Stand</p>}
  </main>;
}
