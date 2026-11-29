import assert from 'node:assert/strict';
import test from 'node:test';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import CardCheckView from './CardCheckView';
import {generateCard,evaluateCard} from '../core/cards';
import {initialMatchingEntries,parseMatchingSet} from '../preparation/matching';
import ModerationTermHints from './ModerationTermHints';

test('ordinary term hints remain available but special moderation hides both entered and current answers',()=>{
 const terms=parseMatchingSet({version:2,name:'Film',publication:'HIDDEN',entries:initialMatchingEntries().map(e=>({...e,keepNumber:false,sameText:false,text:`Geheime Lösung ${e.number}`,presentation:{kind:'TEXT',text:'Rätsel'}}))});
 const props={terms,number:2,last:{id:'draw',number:1},revealed:false,disabled:false,onReveal:()=>{}};
 assert.equal(renderToStaticMarkup(<ModerationTermHints {...props} special={true}/>),'');
 const ordinary=renderToStaticMarkup(<ModerationTermHints {...props} special={false}/>);
 assert.match(ordinary,/Geheime Lösung 1/);assert.match(ordinary,/Geheime Lösung 2/);assert.match(ordinary,/Begriff auflösen/);
});

test('special proof shows full frozen terms, drawn markers, winning rows and unchanged numerical evaluation',()=>{
 const card={...generateCard('card',()=>0),code:'BG-CARD',ordinal:1,terms:parseMatchingSet({version:2,name:'Film',publication:'HIDDEN',entries:initialMatchingEntries().map(e=>({...e,keepNumber:false,sameText:false,text:`Langer Begriff ${e.number}`,presentation:{kind:'TEXT',text:'Nicht auf der Karte'}}))})};
 const draws=card.cells[0].map((number,i)=>({id:`d${i}`,number:number!,position:i+1}));
 const check={id:'check',cardId:card.id,roundId:'round',at:1000,throughPosition:5,draws,original:evaluateCard(card.cells,draws.map(d=>d.number))};
 const html=renderToStaticMarkup(<CardCheckView card={card} check={check} correctedDraws={draws}/>);
 assert.match(html,/Langer Begriff/);assert.match(html,/aria-label="markiert"/);assert.equal((html.match(/data-winning-line="true"/g)??[]).length,5);
 assert.doesNotMatch(html,/Nicht auf der Karte/);assert.equal(check.original.lines.length,1);
});
