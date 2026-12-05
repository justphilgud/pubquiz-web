export async function exerciseCr06({assert,call,evaluate,until,click,navigate,setInput,shot,startBingo,fixture,report,s,origin,registerAudience}) {
 const moderation=`/bingo/${fixture.publicId}/moderation`;
 const presentation=`/bingo/${fixture.publicId}/praesentation`;
 const newWindow=async path=>{
  const target=await call('Target.createTarget',{url:origin+path,newWindow:true});
  const session=(await call('Target.attachToTarget',{targetId:target.targetId,flatten:true})).sessionId;
  await call('Page.enable',{},session);
  await call('Runtime.enable',{},session);
  await call('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false},session);
  return session;
 };
 const read=()=>evaluate(s,`fetch('/api/bingo/live/${fixture.gameId}',{cache:'no-store'}).then(response=>{if(!response.ok)throw Error('Moderation read failed '+response.status);return response.json();})`);
 const live=async()=>{const result=await read();assert.equal(result.gameId,fixture.gameId);assert.ok(result.live);return result.live;};
 const round=async()=>{const result=await live();return result.state.run.rounds.find(item=>item.id===result.round.id);};
 const checkSelector='#card-checks form input[placeholder="001"], #card-checks form input[placeholder="Karte prüfen"]';
 const draw=async number=>{
  await setInput('[aria-label="Neue Zahl"]',String(number));
  await evaluate(s,'document.querySelector(\'[aria-label="Zahl veröffentlichen"]\').click()');
  await until(async()=>(await round()).draws.some(item=>item.number===number),'stored draw '+number);
  await until(()=>evaluate(s,'document.querySelector(\'[aria-label="Neue Zahl"]\')?.value===""'),'cleared draw field');
 };
 const stageCard=async(session,card)=>{
  await until(()=>evaluate(session,`(()=>{
   const input=document.querySelector(${JSON.stringify(checkSelector)});
   if(!input||input.disabled)return false;
   if(!${card.id===fixture.wildcard?.id}||input.placeholder==='Karte prüfen')return true;
   if(document.querySelector('#card-checks [aria-label="Runde"]')?.value==='00')return true;
   const toggle=[...document.querySelectorAll('#card-checks button')].find(button=>button.textContent==='Wildcard prüfen'&&!button.disabled);
   toggle?.click();
   return false;
  })()`),'editable card identifier and wildcard mode');
  const mode=await evaluate(session,`document.querySelector(${JSON.stringify(checkSelector)}).placeholder`);
  const code=mode==='001'?String(card.ordinal).padStart(3,'0'):card.shortCode??card.code;
  await until(()=>evaluate(session,`(()=>{
   const input=document.querySelector(${JSON.stringify(checkSelector)});
   if(input.value!==${JSON.stringify(code)}){
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,${JSON.stringify(code)});
    input.dispatchEvent(new Event('input',{bubbles:true}));
   }
   return document.querySelector('[aria-label="Karte prüfen"]')?.disabled===false;
  })()`),'card submit ready');
 };
 const submitCard=session=>evaluate(session,'document.querySelector(\'[aria-label="Karte prüfen"]\').click()');
 const finishRound=async()=>{
  await click('Runde abschließen');
  await click('Bestätigen');
  await until(async()=>(await round()).status==='CLOSED','closed round');
 };
 await navigate(moderation);
 const audience=await newWindow(presentation);
 registerAudience(audience);
 await startBingo();
 await click('Runde 1 anzeigen');
 await click('Runde starten');
 await until(async()=>(await live()).state.presentation==='PLAY','first round running');
 const first=await live();
 assert.equal(first.raffle.count,0);
 const card=fixture.wildcard;
 assert.ok(card?.id&&card.shortCode);
 const numbers=[...new Set(card.cells.slice(0,3).flat().filter(number=>number!==null))];
 for(const number of numbers)await draw(number);

 report.cr06Step='parallel-card-check';
 const secondModerator=await newWindow(moderation);
 await Promise.all([stageCard(s,card),stageCard(secondModerator,card)]);
 await Promise.all([submitCard(s),submitCard(secondModerator)]);
 await until(async()=>((await live()).state.checks?.length??0)===2,'two independent card requests recorded');
 let state=await live();
 assert.equal(state.raffle.count,3);
 assert.deepEqual(state.raffle.entries.map(ticket=>ticket.number),[1,2,3]);
 assert.equal(new Set(state.raffle.entries.map(ticket=>ticket.line)).size,3);
 assert.ok(state.raffle.entries.every(ticket=>ticket.valid&&ticket.cardId===card.id&&ticket.roundId===first.round.id&&Number.isFinite(ticket.registeredAt)));
 const nickname='#card-checks form[aria-label="Gewinnername"] input';
 await setInput(nickname,'Synthetische Gewinnerin');
 await click('Speichern');
 await until(async()=>(await live()).raffle.entries.every(ticket=>ticket.nickname==='Synthetische Gewinnerin'),'optional name persisted');
 await navigate(moderation);
 await stageCard(s,card);
 await submitCard(s);
 await until(async()=>((await live()).state.checks?.length??0)===3,'recheck after reload recorded');
 assert.equal((await live()).raffle.count,3);
 await shot('cr06-three-lines-one-card');
 report.checks.push('Two independent browser requests on one card recorded exactly three different lines, with timestamps and names. Reload and another check created no further tickets.');

 const beginNextRound=async(previousRound)=>{
  await finishRound();
  await click('Nächste Runde anzeigen');
  await click('Runde starten');
  await until(async()=>{const current=await live();return current.round.id!==previousRound&&current.state.presentation==='PLAY';},'next round running');
  return live();
 };
 const checkSingleLine=async(target,count,roundId)=>{
  for(const number of target.cells[0].filter(value=>value!==null))await draw(number);
  await stageCard(s,target);
  await submitCard(s);
  await until(async()=>(await live()).raffle.count===count,'round ticket recorded');
  const current=await live();
  assert.deepEqual(current.raffle.entries.map(ticket=>ticket.number),Array.from({length:count},(_,index)=>index+1));
  assert.equal(current.raffle.entries.at(-1).cardId,target.id);
  assert.equal(current.raffle.entries.at(-1).roundId,roundId);
  return current.raffle.entries.at(-1);
 };
 report.cr06Step='additional-rounds';
 const themed=await beginNextRound(first.round.id);
 assert.ok(themed.round.matching);
 const unnamed=themed.cards[0];
 assert.equal((await checkSingleLine(unnamed,4,themed.round.id)).nickname,'');
 const numericAgain=await beginNextRound(themed.round.id);
 assert.equal(numericAgain.round.matching,undefined);
 assert.equal((await checkSingleLine(card,5,numericAgain.round.id)).nickname,'Synthetische Gewinnerin');
 const themedAgain=await beginNextRound(numericAgain.round.id);
 assert.ok(themedAgain.round.matching);
 await checkSingleLine(themedAgain.cards[0],6,themedAgain.round.id);
 await finishRound();
 await evaluate(s,`document.querySelector('[aria-label="Weitere Aktionen"]').parentElement.open=true`);
 await click('Event abschließen');
 await click('Bestätigen');
 await until(async()=>(await live()).state.run.status==='ENDED','event ended');
 report.checks.push('Four numeric and themed rounds shared one numbering sequence. The same numeric wildcard won in two rounds, and a themed card won with no name.');

 report.cr06Step='winner-round';
 const drawing='[aria-label="Gewinnerrunde"] form input';
 const selectPlace=async place=>{
  await navigate(moderation);
  await click(`Platz ${place} auslosen`);
  await until(async()=>{
   if((await read()).ceremony.winnerRound?.place===place)return true;
   if(await evaluate(s,`document.querySelector('[aria-label="Gewinnerrunde"] [role="alert"]')?.innerText.includes('Ein anderes Fenster')`))
    throw Error('Moderation ceremony revision conflict after reload');
   return false;
  },`persisted place ${place}`);
 };
 const section=place=>`[aria-label="Gewinnerrunde Platz ${place}"]`;
 const drawWinner=async value=>{await setInput(drawing,String(value));await click('Gewinner veröffentlichen');};
 const published=async(place,code,name)=>{
  await until(()=>evaluate(audience,`(()=>{const e=document.querySelector(${JSON.stringify(section(place))});return e?.innerText.includes(${JSON.stringify(code)})${name?'&&e.innerText.includes('+JSON.stringify(name)+')':''};})()`),'winner published in separate presentation for '+place);
  await shot('cr06-winner-'+place,audience);
 };
 await selectPlace(3);
 await until(()=>evaluate(audience,`!!document.querySelector(${JSON.stringify(section(3))})`),'third-place audience frame');
 assert.equal(await evaluate(audience,`document.querySelector(${JSON.stringify(section(3))}).innerText.includes(${JSON.stringify(card.shortCode)})`),false);
 await drawWinner(90);
 await until(()=>evaluate(s,'!!document.querySelector(\'[aria-label="Gewinnerrunde"] [role="alert"]\')'),'invalid number rejected');
 assert.equal((await read()).ceremony.winnerRound.results.length,0);
 await setInput(drawing,'1');
 await setInput(drawing,'3');
 assert.equal((await read()).ceremony.winnerRound.results.length,0);
 await click('Gewinner veröffentlichen');
 await published(3,card.shortCode,'Synthetische Gewinnerin');
 await selectPlace(2);
 await drawWinner(3);
 await until(()=>evaluate(s,'!!document.querySelector(\'[aria-label="Gewinnerrunde"] [role="alert"]\')'),'duplicate number rejected');
 assert.equal((await read()).ceremony.winnerRound.results.length,1);
 await drawWinner(4);
 await published(2,unnamed.shortCode,'');
 await selectPlace(1);
 await drawWinner(5);
 await published(1,card.shortCode,'Synthetische Gewinnerin');
 const expected=[[3,3],[2,4],[1,5]];
 const placement=async()=>(await read()).ceremony.winnerRound.results.map(entry=>[entry.place,entry.number]);
 assert.deepEqual(await placement(),expected);
 report.cr06Step='publication-restored';
 await Promise.all([navigate(moderation),navigate(presentation,audience)]);
 assert.deepEqual(await placement(),expected);
 await published(1,card.shortCode,'Synthetische Gewinnerin');
 report.checks.push('All three places were released manually. An invalid number and a duplicate were rejected, input was corrected before publication, and both windows restored the published result after reload.');
}
