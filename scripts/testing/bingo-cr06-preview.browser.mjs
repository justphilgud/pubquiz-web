export async function exerciseCr06({assert,call,evaluate,until,click,navigate,setInput,shot,startBingo,fixture,report,s,origin,registerAudience}) {
 const newUx=process.env.DEPLOYMENT_BRANCH==='codex/bingo-evening-2027-01-ux';
 const v3=['codex/bingo-v3-ux','codex/bingo-evening-2027-01-ux'].includes(process.env.DEPLOYMENT_BRANCH??'');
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
 const checkSelector='[role=dialog] form input[placeholder="001"], [role=dialog] form input[placeholder="Karte prüfen"]';
 const closeCard=async session=>{await until(()=>evaluate(session,`(()=>{const b=[...document.querySelectorAll('[role=dialog] button')].find(button=>button.textContent==='Zurück zur Zahleneingabe');if(!b||b.disabled)return false;b.click();return true;})()`),'check result ready');await until(()=>evaluate(session,`!document.querySelector('[role=dialog]')`),'check dialog closed');};
 const key=async (name,code,windowsVirtualKeyCode)=>{await call('Page.bringToFront',{},s);await call('Input.dispatchKeyEvent',{type:'keyDown',key:name,code,windowsVirtualKeyCode,...(name==='Enter'?{text:'\r',unmodifiedText:'\r'}:{})},s);await call('Input.dispatchKeyEvent',{type:'keyUp',key:name,code,windowsVirtualKeyCode},s);};
 const draw=async (number,keyboard=false)=>{
  await setInput('[aria-label="Neue Zahl"]',String(number));
  if(keyboard){await evaluate(s,`document.querySelector('[aria-label="Neue Zahl"]').focus()`);await key('Enter','Enter',13);}
  else await evaluate(s,'document.querySelector(\'[aria-label="Zahl veröffentlichen"]\').click()');
  await until(async()=>(await round()).draws.some(item=>item.number===number),'stored draw '+number);
  await until(()=>evaluate(s,'document.querySelector(\'[aria-label="Neue Zahl"]\')?.value===""'),'cleared draw field');
 };
 const stageCard=async(session,card)=>{
  await until(()=>evaluate(session,`(()=>{if(document.querySelector(${JSON.stringify(checkSelector)}))return true;const button=[...document.querySelectorAll('button')].find(item=>item.textContent==='Bingo prüfen'&&!item.disabled);button?.click();return false;})()`),'open check dialog');
  await until(()=>evaluate(session,`(()=>{
   const input=document.querySelector(${JSON.stringify(checkSelector)});
   if(!input||input.disabled)return false;
   if(!${card.id===fixture.wildcard?.id}||input.placeholder==='Karte prüfen')return true;
   if(document.querySelector('[role=dialog] [aria-label="Runde"]')?.value==='00')return true;
   const toggle=[...document.querySelectorAll('[role=dialog] button')].find(button=>button.textContent==='Wildcard prüfen'&&!button.disabled);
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
   return document.querySelector('[aria-label="Prüfen und erfassen"]')?.disabled===false;
  })()`),'card submit ready');
 };
 const submitCard=session=>evaluate(session,'document.querySelector(\'[aria-label="Prüfen und erfassen"]\').click()');
 const finishRound=async()=>{
  await click('Runde abschließen');
  await click('Bestätigen');
  await until(async()=>(await round()).status==='CLOSED','closed round');
 };
 await navigate(moderation);
 const audience=await newWindow(presentation);
 registerAudience(audience);
 await startBingo();
 if(v3){
  report.cr06Step='v3-intro-prizes';
  for(let i=0;i<5;i++){
   const before=await read();if(before.ceremony.slide==='prizes')break;
   await click('Nächste Slide →');await until(async()=>(await read()).ceremony.revision>before.ceremony.revision,'next Intro slide');
  }
  assert.equal((await read()).ceremony.slide,'prizes');
  for(let count=0;count<=3;count++){
   if(count){await click(`Nächsten Preis aufdecken (${count-1})`);await until(async()=>(await read()).ceremony.revealCount===count,'stored reveal '+count);}
   await until(()=>evaluate(audience,`document.querySelectorAll('.ceremony-prize[data-revealed="true"]').length===${count}&&document.querySelectorAll('.ceremony-prize').length===3`),'audience reveal '+count);
   for(const [width,height] of [[1366,768],[1920,1080],[1092,614],[1536,864]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},audience);
    const measure=`(()=>{const v=document.querySelector('.presentation-content-viewport');if(!v||document.fonts.status!=='loaded')return null;const b=v.getBoundingClientRect(),elements=[...document.querySelectorAll('.ceremony-prize,.presentation-prizes-slide h2,.presentation-prizes-slide .presentation-legacy-kicker')];return {viewport:{height:v.clientHeight,scrollHeight:v.scrollHeight,width:v.clientWidth,scrollWidth:v.scrollWidth},elements:elements.map(e=>{const r=e.getBoundingClientRect(),range=document.createRange();range.selectNodeContents(e);const t=range.getBoundingClientRect();return {className:e.className,within:r.top>=b.top-1&&r.bottom<=b.bottom+1&&r.left>=b.left-1&&r.right<=b.right+1,textWithin:t.top>=b.top-1&&t.bottom<=b.bottom+1&&t.left>=b.left-1&&t.right<=b.right+1,height:e.clientHeight,scrollHeight:e.scrollHeight,width:e.clientWidth,scrollWidth:e.scrollWidth};})};})()`;
    const geometry=()=>evaluate(audience,measure);
    try {await until(async()=>{const g=await geometry();return g&&g.elements.length>=4&&g.viewport.scrollHeight<=g.viewport.height+2&&g.viewport.scrollWidth<=g.viewport.width+2&&g.elements.every(e=>e.within&&e.textWithin);},'scroll-free prize stage '+count+' at '+width+'x'+height);}
    catch(error){report.prizeFailureGeometry=await geometry();await shot(`v3-prizes-failure-${width}x${height}-stage-${count}`,audience);throw error;}
    (report.prizeGeometry??=[]).push({width,height,count,...await geometry()});
    await shot(`v3-prizes-${width}x${height}-stage-${count}`,audience);
   }
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false},audience);
  report.checks.push('V3: Intro prizes 0–3 fully visible at both resolutions and corresponding 125% layout viewports.');
 }
 await click('Runde 1 anzeigen');
 await click('Runde starten');
 await until(async()=>(await live()).state.presentation==='PLAY','first round running');
 const first=await live();
 assert.equal(first.raffle.count,0);
 const card=fixture.wildcard;
 assert.ok(card?.id&&card.shortCode);
 let priorChecks=0;
 if(v3){
  report.cr06Step='v3-card-dialog-keyboard';
  const drawSelector='[aria-label="Neue Zahl"]';
  await call('Page.bringToFront',{},s);
  await until(()=>evaluate(s,`(()=>{const input=document.querySelector('${drawSelector}');const button=[...document.querySelectorAll('button')].find(b=>b.textContent==='Bingo prüfen');return input?.disabled===false&&button?.disabled===false&&!document.querySelector('[aria-modal="true"]');})()`),'draw field and check action ready after round start');
  await evaluate(s,`document.querySelector('${drawSelector}').focus();new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))`);
  await key('-','NumpadSubtract',109);
  await until(()=>evaluate(s,`document.activeElement===document.querySelector(${JSON.stringify(checkSelector)})`),'numpad minus focuses card');
  await key('Escape','Escape',27);
  await until(()=>evaluate(s,`!document.querySelector('[role=dialog]')&&document.activeElement===document.querySelector('${drawSelector}')`),'Escape restores draw focus');
  assert.equal((await live()).state.checks?.length??0,0);
  assert.ok(fixture.foreignCard?.shortCode);
  await click('Bingo prüfen');
  await until(()=>evaluate(s,`(()=>{if(document.querySelector('[role=dialog] input[placeholder="Karte prüfen"]'))return true;const b=[...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent.includes('Alte / vollständige')&&!b.disabled);b?.click();return false;})()`),'switch to full code');
  await until(()=>evaluate(s,`document.querySelector('[role=dialog] input[placeholder="Karte prüfen"]')?.disabled===false`),'full code entry');
  await setInput('[role=dialog] input[placeholder="Karte prüfen"]',fixture.foreignCard.shortCode);
  await submitCard(s);
  await until(()=>evaluate(s,`(()=>{const dialog=document.querySelector('[role=dialog]');const alert=dialog?.querySelector('[role=alert]');const input=dialog?.querySelector('input[placeholder="Karte prüfen"]');const cancel=[...dialog?.querySelectorAll('button')??[]].find(b=>b.textContent==='Abbrechen');return Boolean(alert?.textContent.includes('anderen Bingorunde')&&input?.disabled===false&&cancel?.disabled===false);})()`),'foreign card rejected and check completed');
  assert.equal((await live()).state.checks?.length??0,0);
  await key('Escape','Escape',27);
  await until(()=>evaluate(s,`!document.querySelector('[role=dialog]')`),'foreign dialog closed');
  await stageCard(s,first.cards[0]);await submitCard(s);
  await until(async()=>((await live()).state.checks?.length??0)===1,'negative check saved');
  await until(()=>evaluate(s,`document.querySelector('[role=dialog]')?.innerText.includes('Kein Bingo')`),'negative check visible');
  assert.equal((await live()).raffle.count,0);if(newUx){await until(()=>evaluate(audience,`document.querySelector('[aria-label="Bingo-Rückmeldung"]')?.innerText.includes('Noch kein Bingo!')`),'anonymous negative overlay');await until(()=>evaluate(audience,`getComputedStyle(document.querySelector('[aria-label="Bingo-Rückmeldung"] section')).opacity==='1'`),'negative animation settled');await shot('new-ux-negative',audience);}await shot('v3-negative-card');await closeCard(s);
  priorChecks=1;
  await evaluate(s,`[...document.querySelectorAll('button')].find(b=>b.textContent==='Bingo prüfen').focus()`);
  await key('+','NumpadAdd',107);
  await until(()=>evaluate(s,`document.activeElement===document.querySelector('${drawSelector}')`),'plus focuses draw input');
  report.checks.push('V3: Numpad minus and Escape focus, abort without persistence, wrong round rejected, negative result with no ticket, plus focuses number field.');
 }
 const numbers=[...new Set(card.cells.slice(0,3).flat().filter(number=>number!==null))];
 for(const [index,number] of numbers.entries())await draw(number,v3&&index===0);

 report.cr06Step='parallel-card-check';
 const secondModerator=await newWindow(moderation);
 try {
  await Promise.all([stageCard(s,card),stageCard(secondModerator,card)]);
 } catch(error) {
  report.parallelCardWindows=await Promise.all([s,secondModerator].map(session=>evaluate(session,`(()=>{const dialog=document.querySelector('[role=dialog]');return {path:location.pathname,ready:document.readyState,dialog:dialog?.innerText,inputs:[...dialog?.querySelectorAll('input')??[]].map(input=>({label:input.getAttribute('aria-label'),value:input.value,disabled:input.disabled})),buttons:[...dialog?.querySelectorAll('button')??[]].map(button=>({text:button.textContent,disabled:button.disabled}))};})()`)));
  await shot('cr06-parallel-second-failure',secondModerator);
  throw error;
 }
 await Promise.all([submitCard(s),submitCard(secondModerator)]);
 await until(async()=>((await live()).state.checks?.length??0)===priorChecks+2,'two independent card requests recorded');
 let state=await live();
 assert.equal(state.raffle.count,3);
 assert.deepEqual(state.raffle.entries.map(ticket=>ticket.number),[1,2,3]);
 assert.equal(new Set(state.raffle.entries.map(ticket=>ticket.line)).size,3);
 assert.ok(state.raffle.entries.every(ticket=>ticket.valid&&ticket.cardId===card.id&&ticket.roundId===first.round.id&&Number.isFinite(ticket.registeredAt)));
 const nickname='[role=dialog] form[aria-label="Gewinnername"] input';
 await until(()=>evaluate(s,`!!document.querySelector(${JSON.stringify(nickname)})`),'name field after result');
 await setInput(nickname,'Synthetische Gewinnerin');
 if(newUx){await evaluate(s,`document.querySelector(${JSON.stringify(nickname)}).focus()`);await key('Enter','Enter',13);}else await evaluate(s,`document.querySelector('[role=dialog] form[aria-label="Gewinnername"]').requestSubmit()`);
 await until(async()=>(await live()).raffle.entries.every(ticket=>ticket.nickname==='Synthetische Gewinnerin'),'optional name persisted');
 if(newUx){await until(()=>evaluate(audience,`document.querySelector('[aria-label="Bingo-Rückmeldung"]')?.innerText.toLocaleUpperCase('de-DE').includes('SYNTHETISCHE GEWINNERIN')`),'one celebration after Enter');await until(()=>evaluate(audience,`getComputedStyle(document.querySelector('[aria-label="Bingo-Rückmeldung"] section')).opacity==='1'`),'celebration animation settled');await shot('new-ux-celebration',audience);}
 await closeCard(s);await closeCard(secondModerator);
 await navigate(moderation);
 await stageCard(s,card);
 await submitCard(s);
 await until(async()=>((await live()).state.checks?.length??0)===priorChecks+3,'recheck after reload recorded');
 assert.equal((await live()).raffle.count,3);
 await closeCard(s);await shot('cr06-three-lines-one-card');
 report.checks.push('Two independent browser requests on one card recorded exactly three different lines, with timestamps and names. Reload and another check created no further tickets.');

 const beginNextRound=async(previousRound)=>{
  await finishRound();
  if(newUx){
   await until(()=>evaluate(audience,`!!document.querySelector('[aria-label="Kurze Pause"]')`),'static break slide');
   await click('Countdown starten / ändern');
   await until(async()=>Number.isFinite((await live()).state.breakTimer?.endsAt),'break timer persisted');
   const end=(await live()).state.breakTimer.endsAt;
   await click('+ 1 Min.');await until(async()=>(await live()).state.breakTimer.endsAt>end,'break extended');
   await click('− 1 Min.');await until(async()=>(await live()).state.breakTimer.endsAt<end+60000,'break shortened');
   await shot('new-ux-break',audience);
   await click('Pause beenden');await until(async()=>(await live()).state.breakTimer?.ended===true,'break ended manually');
   assert.equal((await round()).status,'CLOSED');
  }
  await click('Nächste Runde anzeigen');
  await click('Runde starten');
  await until(async()=>{const current=await live();return current.round.id!==previousRound&&current.state.presentation==='PLAY';},'next round running');
  return live();
 };
 const checkSingleLine=async(target,count,roundId)=>{
  for(const number of target.cells[0].filter(value=>value!==null))if(!(await round()).draws.some(item=>item.number===number))await draw(number);
  await stageCard(s,target);
  await submitCard(s);
  await until(async()=>(await live()).raffle.count===count,'round ticket recorded');
  await closeCard(s);
  const current=await live();
  assert.deepEqual(current.raffle.entries.map(ticket=>ticket.number),Array.from({length:count},(_,index)=>index+1));
  assert.equal(current.raffle.entries.at(-1).cardId,target.id);
  assert.equal(current.raffle.entries.at(-1).roundId,roundId);
  return current.raffle.entries.at(-1);
 };
 report.cr06Step='additional-rounds';
 const themed=await beginNextRound(first.round.id);
 assert.ok(themed.round.matching);
 if(newUx){
  report.cr06Step='new-ux-audio-hint';
  for(const [number,kind] of [[1,'FORWARD'],[2,'REVERSE'],[3,'EIGHT_BIT'],[5,'SPEECH']]){
   await draw(number);
   const selector='[data-audio-kind="'+kind+'"]';
   await until(()=>evaluate(audience,`!!document.querySelector(${JSON.stringify(selector)})&&document.body.innerText.includes('Spalte B')`),'audio type and B column '+kind);
   if(number===1){
    if(await evaluate(audience,`[...document.querySelectorAll('button')].some(b=>b.textContent==='Audio für diese Präsentation aktivieren')`))await click('Audio für diese Präsentation aktivieren',audience);
    const press=async label=>{await until(()=>evaluate(s,`(()=>{const b=document.querySelector('[aria-label="'+${JSON.stringify(label)}+'"]');if(!b||b.disabled)return false;b.click();return true;})()`),'media action '+label);};
    await until(()=>evaluate(audience,`(()=>{const a=document.querySelector('audio');if(!a||a.paused)return false;window.__beforeReplay=a;return true;})()`),'first playback observed before replay');
    await evaluate(audience,`(()=>{window.__replayStart=null;document.addEventListener('playing',event=>{const a=event.target;if(a instanceof HTMLAudioElement&&a!==window.__beforeReplay&&!window.__replayStart){window.__replayedAudio=a;window.__replayStart={time:a.currentTime};} },true);})()`);
    const beforeReplay=(await live()).state.playback.id;
    await press('Präsentationsmedium erneut abspielen');
    await until(async()=>{const cue=(await live()).state.playback;return cue.action==='REPLAY'&&cue.id!==beforeReplay;},'new replay command stored');
    await until(()=>evaluate(audience,`window.__replayStart!==null&&document.querySelector('audio')===window.__replayedAudio`),'distinct replay observed');
    assert.ok((await evaluate(audience,'window.__replayStart.time'))<.5,'replay must start at the actual beginning');
    const replayPosition=await evaluate(audience,`window.__replayedAudio.currentTime`);
    await press('Präsentationsmedium pausieren');
    await until(async()=>(await live()).state.playback?.action==='PAUSE','pause command stored');
    await until(()=>evaluate(audience,`document.querySelector('audio')===window.__replayedAudio&&window.__replayedAudio.paused===true`),'same replay audio paused');
    const heard=await evaluate(audience,`document.querySelector('audio').currentTime`);
    assert.ok(heard>=replayPosition-.1&&heard<12,'pause must retain heard media position');
    await evaluate(audience,`(()=>{window.__resumeStart=null;window.__replayedAudio.addEventListener('playing',()=>{window.__resumeStart=window.__replayedAudio.currentTime;},{once:true});})()`);
    await press('Präsentationsmedium starten / fortsetzen');
    await until(async()=>(await live()).state.playback?.action==='PLAY','resume command stored');
    await until(()=>evaluate(audience,`window.__resumeStart!==null`),'actual resume playing event');
    const resumedAt=await evaluate(audience,`window.__resumeStart`);
    assert.ok(resumedAt>=heard-.1&&resumedAt<heard+.5,'resume from heard position');
    const note='Synthetischer Hinweis: Achte auf den Anfang des Testtons.';
    await until(()=>evaluate(s,`document.body.innerText.includes(${JSON.stringify(note)})`),'private moderation note');
    assert.equal(await evaluate(audience,`document.body.innerText.includes(${JSON.stringify(note)})`),false);
    await press('Hinweis anzeigen');
    await until(()=>evaluate(audience,`document.querySelector('[aria-label="Hinweis"]')?.innerText.includes(${JSON.stringify(note)})`),'published note');
    await shot('new-ux-hint',audience);
    await press('Hinweis ausblenden');
    await until(()=>evaluate(audience,`!document.querySelector('[aria-label="Hinweis"]')`),'hidden again');
   }
   for(const [width,height] of [[1366,768],[1920,1080]]){
    await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},audience);
    await shot('new-ux-'+kind+'-'+width+'x'+height,audience);
   }
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false},audience);
  report.checks.push('Four media types and B column, private/published hint toggle, two presentation resolutions.');
 }
 const unnamed=newUx?themed.cards.find(card=>{
  const marked=new Set([1,2,3,5,...card.cells[0].filter(n=>n!==null)]);
  const lines=[...card.cells,...Array.from({length:5},(_,i)=>card.cells.map(row=>row[i])),card.cells.map((row,i)=>row[i]),card.cells.map((row,i)=>row[4-i])];
  return lines.filter(line=>line.every(n=>n===null||marked.has(n))).length===1;
 }):themed.cards[0];assert.ok(unnamed);
 assert.equal((await checkSingleLine(unnamed,4,themed.round.id)).nickname,'');
 const numericAgain=await beginNextRound(themed.round.id);
 assert.equal(numericAgain.round.matching,undefined);
 assert.equal((await checkSingleLine(card,5,numericAgain.round.id)).nickname,newUx?'':'Synthetische Gewinnerin');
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
  if(v3)await until(()=>evaluate(s,`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent==='Platz ${place} auslosen');return !!b&&!b.disabled&&!b.closest('aside')&&!!b.closest('[aria-label=Gewinnerrunde]')&&b.getBoundingClientRect().top<240;})()`),'central winner action '+place);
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
  if(v3)await until(()=>evaluate(audience,`(()=>{const h=document.querySelector(${JSON.stringify(section(place))}+' h1'),winner=document.querySelector('.podium-team-content');if(!h||!winner)return false;const b=h.getBoundingClientRect(),r=winner.getBoundingClientRect();return b.top>=0&&b.bottom<=innerHeight&&h.scrollHeight<=h.clientHeight+2&&r.top>=0&&r.bottom<=innerHeight+1&&winner.scrollHeight<=winner.clientHeight+2;})()`),'scroll-free published winner '+place);
  await shot('cr06-winner-'+place,audience);
 };
 await selectPlace(3);
 await until(()=>evaluate(audience,`!!document.querySelector(${JSON.stringify(section(3))})`),'third-place audience frame');
 assert.equal(await evaluate(audience,`document.querySelector(${JSON.stringify(section(3))}).innerText.includes(${JSON.stringify(card.shortCode)})`),false);
 await setInput(drawing,'90');
 await until(()=>evaluate(s,'!!document.querySelector(\'[aria-label="Gewinnerrunde"] [role="alert"]\')'),'invalid number rejected');
 assert.equal((await read()).ceremony.winnerRound.results.length,0);
 await setInput(drawing,'1');
 await setInput(drawing,'3');
 assert.equal((await read()).ceremony.winnerRound.results.length,0);
 await click('Gewinner veröffentlichen');
 await published(3,card.shortCode,'Synthetische Gewinnerin');
 await selectPlace(2);
 await setInput(drawing,'3');
 await until(()=>evaluate(s,'!!document.querySelector(\'[aria-label="Gewinnerrunde"] [role="alert"]\')'),'duplicate number rejected');
 assert.equal((await read()).ceremony.winnerRound.results.length,1);
 await drawWinner(4);
 await published(2,unnamed.shortCode,'');
 await selectPlace(1);
 await drawWinner(5);
 await published(1,card.shortCode,newUx?'':'Synthetische Gewinnerin');
 const expected=[[3,3],[2,4],[1,5]];
 const placement=async()=>(await read()).ceremony.winnerRound.results.map(entry=>[entry.place,entry.number]);
 assert.deepEqual(await placement(),expected);
 report.cr06Step='publication-restored';
 await Promise.all([navigate(moderation),navigate(presentation,audience)]);
 assert.deepEqual(await placement(),expected);
 await published(1,card.shortCode,newUx?'':'Synthetische Gewinnerin');
 report.checks.push('All three places were released manually. An invalid number and a duplicate were rejected, input was corrected before publication, and both windows restored the published result after reload.');
}
