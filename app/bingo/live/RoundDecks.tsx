import {shortCardCode} from '../preparation/bingoPrint';
import Link from '@/app/bingo/BingoLink';
import type {EventModerationView} from './eventRepository.server';
import styles from './EventModerationPanel.module.css';

/** Frozen round membership wins over later preparation edits. No deck selection is invented. */
export default function RoundDecks({data,compact=false}:{data:EventModerationView;compact?:boolean}) {
  const live=data.live;
  const current=live?.round.id;
  const rows=live?data.plan.map(p=>({id:p.round_id,position:p.position})):data.rounds;
  function renderRows(selected:typeof rows) {
    return <ol className={styles.deckList}>{selected.map(row=>{
      const round=data.rounds.find(r=>r.id===row.id),frozen=live?.state.frozen.find(r=>r.id===row.id);
      const active=current===row.id&&live?.state.run.status!=='ENDED'&&!live?.between;
      const decks=frozen?data.frozenDecks.filter(d=>d.roundId===row.id):round?.series.map(s=>({id:s.series_id,code:s.series.code,count:data.preparation.rounds.find(r=>r.id===row.id)?.series.find(item=>item.id===s.series_id)?.count??s.series.card_count,gameId:s.series.game_id,wildcard:Boolean(s.series.wildcard),publicFirst:null,publicLast:null,firstOrdinal:undefined,lastOrdinal:undefined,prefix:undefined}))??[];
      return <li key={row.id} data-active={active||undefined}><strong>{frozen?.label??round?.label??`Runde ${row.position}`}</strong><span>{active?'Aktive Decks':frozen?'Eingefrorene Decks':'Geplante Decks'}</span>
        {decks.length?<ul>{decks.map(deck=><li key={deck.id}><Link href={`/bingo/${deck.gameId??data.gameId}/karten?series=${deck.id}`}>{deck.code}</Link> · {deck.count} Karten{deck.prefix!==undefined&&deck.firstOrdinal!==undefined&&deck.lastOrdinal!==undefined&&<span>Karten: {shortCardCode(deck.prefix,deck.firstOrdinal,deck.wildcard,deck.publicFirst)}–{shortCardCode(deck.prefix,deck.lastOrdinal,deck.wildcard,deck.publicLast)}</span>}</li>)}</ul>:<p>Keine Decks zugeordnet.</p>}
      </li>;
    })}</ol>;
  }
  if(compact){const decks=data.frozenDecks.filter(deck=>deck.roundId===current);return <section className={styles.activeDecks} aria-label="Aktive Kartendecks"><h3>Aktive Kartendecks</h3>{decks.map(deck=><p key={deck.id}><Link href={`/bingo/${deck.gameId??data.gameId}/karten?series=${deck.id}`}>{deck.prefix!==undefined&&deck.firstOrdinal!==undefined&&deck.lastOrdinal!==undefined?`${shortCardCode(deck.prefix,deck.firstOrdinal,deck.wildcard,deck.publicFirst)}–${shortCardCode(deck.prefix,deck.lastOrdinal,deck.wildcard,deck.publicLast)}`:deck.code}</Link><span>{deck.count} Karten</span></p>)}{!decks.length&&<p>Keine aktiven Decks.</p>}</section>;}
  return <section className={`${styles.panel} ${styles.deckPanel}`} aria-label="Kartendecks je Runde"><h2>Kartendecks je Runde</h2>
    {renderRows(current?rows.filter(r=>r.id===current):rows)}
    {current&&rows.some(r=>r.id!==current)&&<details><summary>Weitere Runden und Decks</summary>{renderRows(rows.filter(r=>r.id!==current))}</details>}
  </section>;
}
