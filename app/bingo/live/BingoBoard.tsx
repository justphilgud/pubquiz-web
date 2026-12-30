"use client";
/* eslint-disable @next/next/no-img-element -- Existing validated shared-design assets, native aspect ratio. */
import { useEffect, useRef, useId, type CSSProperties } from "react";
import { contrastRatio } from '@/app/rendering/presentationTemplates/presentationTemplate';
import { PHIL_GUD } from "@/app/branding/philGud";
import type { AudienceView } from "./repository.server";
import styles from "./board.module.css";
import { bingoNumber, BINGO_LETTERS } from './numberDisplay';
import MatchingPresentation from './MatchingPresentation';
import SpecialBingoPresentation from './SpecialBingoPresentation';
import {roundColor} from '../roundColors';
import {LOVD_LIGHT_LOGO,LOVD_SMALL_LOGO,PHIL_PRINT_LOGO} from '../preparation/bingoPrint';
import {unseenNumberAppearance} from './numberAppearance';
export function fitBingoBoard(root: HTMLElement) {
  const width = root.clientWidth, height = root.clientHeight;
  if (!width || !height) return;
  // Re-measure the actual board after a narrow-window fallback. Measuring a
  // display:none content area would otherwise keep a larger window unreadable.
  delete root.dataset.fit;
  const board = root.querySelector<HTMLElement>('[aria-label="Alle Zahlen von 1 bis 75"]');
  const content=root.querySelector<HTMLElement>('[data-board-content]'),currentPanel=root.querySelector<HTMLElement>('[data-current-panel]'),media=root.querySelector<HTMLElement>('[data-media-slot]');
  const grid = root.querySelector<HTMLElement>('[data-number-grid]');
  const availableHeight=media?(content?.clientHeight??height-138)-(currentPanel?.clientHeight??100)-media.clientHeight-48-70:(grid?.clientHeight??height-138)-116;
  const cell = Math.floor(Math.min(((board?.clientWidth ?? width) - 75) / 16, availableHeight / 5)*2)/2;
  root.style.setProperty("--bingo-cell-edge", `${Math.max(26,cell)}px`);
  root.dataset.fit = cell >= 26 && width >= 640 && height >= 300 ? "fitted" : "unreadable";
  root.style.setProperty("--bingo-recent-font", `${Math.min(32, Math.max(16, cell * .36))}px`);
  root.style.setProperty("--bingo-cell-font", `${Math.min(68, Math.max(18, cell * .57))}px`);
  root.style.setProperty("--bingo-current-font", `${Math.min(width * .3, (height - 150) * .34)}px`);
  const current = root.querySelector<HTMLElement>("[data-current-number]");
  const area = current?.parentElement;
  if (current && area) {
    const max = Math.min(width * .3, (height - 150) * .34);
    let low = 24, high = max;
    for (let i = 0; i < 9; i++) {
      const size = (low + high) / 2;
      root.style.setProperty("--bingo-current-font", `${size}px`);
      if (current.scrollWidth <= area.clientWidth && current.scrollHeight + (area.querySelector<HTMLElement>(':scope > span')?.offsetHeight??30) <= area.clientHeight) low = size;
      else high = size;
    }
    root.style.setProperty("--bingo-current-font", `${Math.max(24, low - .5)}px`);
    const heading=area.querySelector<HTMLElement>(':scope > span');
    if(heading){heading.style.width=`${Math.min(area.clientWidth,current.offsetWidth*.9)}px`;heading.style.whiteSpace='nowrap';let size=Math.min(74,current.offsetWidth/6);heading.style.fontSize=`${size}px`;while(heading.scrollWidth>heading.clientWidth&&size>18){size-=1;heading.style.fontSize=`${size}px`;}}

  }
}
export default function BingoBoard({ data,connected=true,suspendMedia=false,initialAutoplayId }: { data: AudienceView;connected?:boolean;suspendMedia?:boolean;initialAutoplayId?:string }) {
  const statusId=useId();
  const ref = useRef<HTMLElement>(null), t = data.design.config.tokens;
  const theme=data.roundNumber?roundColor(data.roundNumber,data.roundColor):null;
  const termsOnly=Boolean(data.matchingTerms);
  const numeric = !termsOnly&&!data.termMode&&!data.content;
  const unseen=theme&&numeric?unseenNumberAppearance(theme.background):null;
  const currentNumber = data.draws.at(-1)?.number;
  const mediaMode=Boolean(data.content&&data.content.kind!=='TEXT');
  const currentTerm=data.content?.kind==='TEXT'?data.content.text:currentNumber===undefined?undefined:data.labels?.[currentNumber];
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const fit = () => {if(data.special||termsOnly)root.dataset.fit="fitted";else fitBingoBoard(root);}, observer = new ResizeObserver(fit);
    observer.observe(root); fit();
    let disposed = false;
    void document.fonts.ready.then(() => { if (!disposed) fit(); });
    document.fonts.addEventListener("loadingdone", fit);
    document.addEventListener("fullscreenchange", fit);
    return () => { disposed = true; observer.disconnect(); document.fonts.removeEventListener("loadingdone", fit); document.removeEventListener("fullscreenchange", fit); };
  }, [currentNumber,currentTerm,data.termMode,mediaMode,data.special,termsOnly]);
  const current = data.draws.at(-1)?.number ?? null, drawn = new Set(data.draws.map(d => d.number));
  const status = data.phase==="BETWEEN"?"Runde beendet · nächste Runde noch nicht gestartet":data.status === "PREPARED" ? "Vorbereitet · noch nicht gestartet" : data.status === "PAUSED" ? "Pause" : data.status === "ENDED" ? "Beendet" : (data.matchingTerms?.count??data.draws.length) ? "Läuft" : termsOnly?"Bereit für das erste Rätsel":"Bereit für die erste Zahl";

  const feedback=data.claims.filter(c=>c.action).at(-1);
  const style = { background: theme?theme.background:t.colors.background, color: theme?theme.foreground:t.colors.text, "--bingo-surface": theme?`color-mix(in srgb, ${theme.background} 72%, white)`:t.colors.surface,
    ...(unseen?{'--bingo-unseen-surface':unseen.background,'--bingo-unseen-ink':unseen.foreground}:{}),
    ...(theme?{'--bingo-round-color':theme.background,'--bingo-round-ink':theme.foreground}:{}),
    "--bingo-highlight-ink":contrastRatio(t.colors.primary,"#171717")>=contrastRatio(t.colors.primary,"#FFFFFF")?"#171717":"#FFFFFF", "--bingo-primary": t.colors.primary, "--bingo-secondary": t.colors.secondary, "--bingo-ink": t.colors.background, "--bingo-border": theme?'#5F6C76':t.colors.border,
    "--bingo-radius": t.radii.medium,
    "--bingo-muted": theme?theme.foreground:t.colors.textMuted, fontFamily: theme ? '"Bingo Card Display", sans-serif' : data.assetBase ? '"Bingo Live Body", sans-serif' : t.typography.family,
    backgroundImage: !theme&&t.assets.backgroundImage ? `url("${data.assetBase ? data.assetBase + "/background" : t.assets.backgroundImage}")` : undefined } as CSSProperties;
  return <section ref={ref} className={styles.stage} style={style} data-round-number={data.roundNumber} data-numeric-presentation={numeric?"true":undefined} data-light-round={theme&&theme.foreground!=="#FFFFFF"?"true":undefined} data-quiz-theme-version="1" aria-label="Bingo-Präsentation" aria-describedby={statusId} data-media-mode={mediaMode?"true":undefined} data-card-terms-only={termsOnly?"true":undefined} data-term-mode={data.termMode||data.content?.kind==="TEXT"?"true":undefined} data-run-id={data.id} data-revision={data.revision} data-status={data.status} data-bingo-brand={data.design.templateId === "phil-gud" && t.colors.primary.toLowerCase() === PHIL_GUD.colors.yellow.toLowerCase() && t.colors.secondary.toLowerCase() === PHIL_GUD.colors.pink.toLowerCase() && t.colors.background.toLowerCase() === PHIL_GUD.colors.black.toLowerCase() ? "phil-gud" : undefined}>
    <style>{`@font-face{font-family:"Bingo Card Display";font-display:swap;src:url("/branding/phil-gud/phil-gud.woff") format("woff")}`+(data.assetBase ? `@font-face{font-family:"Bingo Live Body";font-display:swap;src:url("${data.assetBase}/body")}@font-face{font-family:"Bingo Live Display";font-display:swap;src:url("${data.assetBase}/display")}` : "")}</style>
    <header className={styles.header}><div className={styles.headerTitle}><strong style={{ fontFamily: theme ? '"Bingo Card Display", sans-serif' : data.assetBase ? '"Bingo Live Display", sans-serif' : t.typography.displayFamily ?? t.typography.family, fontWeight: t.typography.displayWeight }}>{data.label}{data.special&&data.special.motto.trim()!==data.label.trim()?` · ${data.special.motto}`:""}</strong><span className={styles.progress} aria-label="Ziehungsfortschritt">{data.special?.count??data.matchingTerms?.count??data.draws.length}{numeric?"/":" von "}{data.target}</span></div>{feedback&&<span aria-live="polite">{feedback.needsReview?"Bingo: Nachprüfung erforderlich":feedback.action==="CONFIRM"?"Bingo bestätigt":feedback.action==="REVOKE"?"Bestätigung zurückgenommen":"Bingo-Ruf ungültig"}</span>}{theme&&<div className={styles.partnerLogos}><img src={numeric?LOVD_SMALL_LOGO:LOVD_LIGHT_LOGO} alt="LOVD"/><span className={styles.logoSeparator} aria-hidden="true">×</span><img src={PHIL_PRINT_LOGO} alt="Phil Gud"/></div>}{!theme&&t.assets.logo && <img src={data.assetBase ? `${data.assetBase}/logo` : t.assets.logo} alt={data.design.name} onLoad={() => { if (ref.current&&!data.special&&!termsOnly) fitBingoBoard(ref.current); }} />}</header>
    <span id={statusId} hidden>{status}</span>
    <p className={styles.insufficient}>Für das vollständige Zahlenboard ist mehr Platz erforderlich. Bitte ein größeres Fenster oder die Vollbildansicht verwenden.</p>
    {data.special?<SpecialBingoPresentation data={{...data,special:data.special}} connected={connected} suspendMedia={suspendMedia}/>:termsOnly?<div className={styles.mediaSlot} data-media-slot>
      {mediaMode?<MatchingPresentation key={data.id} data={data} connected={connected} suspendMedia={suspendMedia} initialAutoplayId={initialAutoplayId}/>:<div className={styles.themeText}>{data.content?.column&&<p>Spalte {data.content.column} · {data.content.prompt}</p>}{data.content?.kind==='TEXT'?<strong>{data.content.text}</strong>:<p>Bereit für das nächste Rätsel</p>}</div>}
    </div>:<div data-board-content className={styles.content}><div data-current-panel className={styles.current}><span>{mediaMode?'Aktuelle Zahl':data.content?`Kugel ${bingoNumber(current)}`:data.termMode?"Aktueller Begriff":"Aktuelle Zahl"}</span><strong data-current-number key={data.draws.at(-1)?.id ?? "empty"}>{current===null?"–":data.content?.kind==='TEXT'?data.content.text:data.termMode?(data.labels?.[current]??"Verdeckt"):bingoNumber(current)}</strong></div>{mediaMode&&<div data-media-slot className={styles.mediaSlot}><MatchingPresentation key={data.id} data={data} connected={connected} suspendMedia={suspendMedia} initialAutoplayId={initialAutoplayId}/></div>}
    <div data-number-grid className={styles.numberGrid}><ol className={styles.board} aria-label="Alle Zahlen von 1 bis 75">{BINGO_LETTERS.flatMap((letter,row)=>[<li className={styles.rowLetter} key={letter} aria-label={`Reihe ${letter}`}>{letter}</li>,...Array.from({length:15},(_,col)=>{const n=row*15+col+1;return <li key={n} data-number={n} data-state={n===current?'current':drawn.has(n)?'drawn':'unseen'} aria-label={`${bingoNumber(n)}: ${n===current?'aktuell':drawn.has(n)?'gezogen':'noch nicht gezogen'}`}>{n}</li>;})])}</ol><aside className={styles.recent} aria-label="Letzte 10"><h2>Letzte 10</h2><ol className={styles.recentList}>{data.draws.slice(-10).reverse().map(d=><li key={d.id}><span>{d.position} ·</span><strong>{bingoNumber(d.number)}</strong></li>)}</ol>{!data.draws.length&&<p>Noch keine Ziehung</p>}</aside></div></div>}

  </section>;
}
