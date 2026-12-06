import { PodiumCelebrationCrowd } from '@/app/rendering/presentation/PodiumCelebrationCrowd';
import { LOVD_RED } from '../preparation/bingoPrint';
import styles from './WinnerRound.module.css';

export default function GrandFinaleSlide() {
  return <section className={styles.finale} style={{ background: LOVD_RED }} aria-labelledby="bingo-grand-finale-title">
    <div className={styles.finaleCopy}>
      <h1 id="bingo-grand-finale-title">Grand Finale</h1>
      <p>Verlosung der drei Hauptpreise unter allen Bingos der Runden 1–6</p>
    </div>
    <div className={`${styles.finaleCrowd} podium-ceremony`} data-phase="dance">
      <PodiumCelebrationCrowd phase="dance" burstKey={0} />
    </div>
  </section>;
}
