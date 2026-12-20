"use client";
import {HintOverlay,RoundBreak,CelebrationOverlay} from './LiveOverlays';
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
  const showTitle = data.presentation === 'ROUND_TITLE' && data.status !== 'ENDED' && data.phase !== 'BETWEEN';
  return <main className={styles.stage} data-bingo-presentation data-shared-fixed-slide={Boolean(!data.grandFinale&&!data.winnerRound&&!showTitle&&data.ceremony?.slide&&data.ceremony.slide!=='raffle')} style={{ position: "fixed", inset: 0, background: "#fff" }}>
    <style>{`@font-face{font-family:"Bingo Audience Display";src:url("${PHIL_GUD.displayFontSource}") format("woff");font-display:swap}`}</style>
    {data.winnerRound ? <WinnerRoundSlide key={data.winnerRound.place} data={data.winnerRound}/> : showTitle ? <RoundTitle data={data}/> : data.grandFinale ? <GrandFinaleSlide/> : data.ceremony?.slide
      ? data.ceremony.slide!=='raffle' ? <BingoFixedSlide state={data.ceremony} title={data.eventTitle??data.label} design={data.design} assetBase={data.assetBase} mediaContext={data.id}/> : <CeremonySlide calendarFormat="BINGO" state={data.ceremony} title={data.eventTitle??data.label} winner={data.winner}/>
      : data.phase === 'BETWEEN' ? data.nextRound?<RoundBreak data={data}/>:<RoundTitle data={data} between/> : <BingoBoard data={data} connected={connected} />}
    {data.hint&&data.phase!=='BETWEEN'&&data.status!=='ENDED'&&<HintOverlay text={data.hint}/>}
    {data.notices?.length&&data.status!=='ENDED'&&data.phase!=='BETWEEN'?<CelebrationOverlay data={data}/>:null}
    {!connected && <p role="status" style={{ position: "absolute", bottom: 0, left: 0, background: "#fff", color: "#111", padding: 8 }}>Verbindung unterbrochen · letzter bestätigter Stand</p>}
  </main>;
}
