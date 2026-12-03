import assert from 'node:assert/strict';
import fs from 'node:fs';

export async function exerciseContentFlowDrag({call,evaluate,until,s,report}){
 assert.ok(await evaluate(s,`(()=>{const outro=document.querySelector('[aria-label="Outro"]'),waiting=document.querySelector('[aria-label="Vorgemerkter Themen-Content"]');return !!outro&&!!waiting&&!!(outro.compareDocumentPosition(waiting)&Node.DOCUMENT_POSITION_FOLLOWING)})()`),'assigned content must follow the actual Outro');
 const flowHeight=await evaluate(s,'Math.min(16000,Math.max(3000,document.documentElement.scrollHeight))');
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:flowHeight,deviceScaleFactor:1,mobile:false},s);
 const drag=async(fromExpression,toExpression)=>{
  await evaluate(s,`document.fonts.ready.then(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))).then(()=>Promise.all(document.getAnimations().filter(a=>a.playState==='running'&&Number.isFinite(a.effect?.getComputedTiming().endTime)).map(a=>a.finished.catch(()=>{}))))`);
  const points=await evaluate(s,`(()=>{window.scrollTo(0,0);const a=${fromExpression},b=${toExpression};if(!a||!b)throw Error('Missing drag endpoint');const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();return {from:{x:p.x+p.width/2,y:p.y+p.height/2},to:{x:q.x+q.width/2,y:q.y+q.height/2}}})()`);
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',...points.from},s);await call('Input.dispatchMouseEvent',{type:'mousePressed',...points.from,button:'left',clickCount:1},s);
  for(let i=1;i<=8;i++){await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:points.from.x+(points.to.x-points.from.x)*i/8,y:points.from.y+(points.to.y-points.from.y)*i/8,button:'left',buttons:1},s);await new Promise(r=>setTimeout(r,15));}
  await call('Input.dispatchMouseEvent',{type:'mouseReleased',...points.to,button:'left',clickCount:1},s);
 };
 const pending=`document.querySelector('[aria-label="Film und Musik · umordnen QA einordnen"]')`;
 await until(()=>evaluate(s,`(()=>{const select=${pending},handle=select?.closest('div').querySelector('button');return !!select&&!select.disabled&&!!handle&&!handle.disabled&&!!document.getElementById(handle.getAttribute('aria-describedby'))})()`),'hydrated pending drag handle and DnD instructions ready');
 report.dragReadiness=await evaluate(s,`(()=>{const handle=${pending}.closest('div').querySelector('button');return {disabled:handle.disabled,instructionsMounted:!!document.getElementById(handle.getAttribute('aria-describedby'))}})()`);
 await drag(`${pending}.closest('div').querySelector('button')`,`document.querySelector('[data-round-id]')`);
 await until(()=>evaluate(s,`!${pending}&&document.querySelectorAll('[data-round-id]').length===3`),'pointer drag into flow');
 const placed=`[...document.querySelectorAll('[data-round-id]')].find(e=>e.textContent.includes('Film und Musik · umordnen QA'))`;
 assert.ok(await evaluate(s,`document.querySelector('[data-round-id]')===${placed}`));
 await drag(`${placed}.querySelector('[aria-label="Runde verschieben"]')`,`document.querySelector('[aria-label="Vorgemerkter Themen-Content"]')`);
 await until(()=>evaluate(s,`!!${pending}&&document.querySelectorAll('[data-round-id]').length===2`),'pointer drag back under outro');
 await call('Emulation.setDeviceMetricsOverride',{width:1366,height:1000,deviceScaleFactor:1,mobile:false},s);
 report.checks.push('Actual pointer drag of assigned content into first position and back under Outro; both server operations confirmed before alternate keyboard-accessible position selection');
}

/** Additional hosted acceptance; same isolated browser, account and header-only bypass as the central suite. */
export async function exerciseBingloeckchenBrowser({call,evaluate,until,click,s,origin,fixture,out,report}){
 const navigate=async path=>{await call('Page.navigate',{url:origin+path},s);await until(()=>evaluate(s,`document.readyState==='complete'&&location.pathname===${JSON.stringify(path.split('?')[0])}`),'new page '+path);};
 const shot=async name=>{const png=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},s);fs.writeFileSync(`${out}/${name}.png`,Buffer.from(png.data,'base64'));};
 const set=async(selector,value)=>evaluate(s,`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing input');Object.getOwnPropertyDescriptor(e.tagName==='SELECT'?HTMLSelectElement.prototype:e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`);
 // AP2/6: all 75 actual ball positions, explicit pending source, no invented media/ready claim.
 await navigate('/bingo/content/'+fixture.christmasTemplateId);
 await until(()=>evaluate(s,'document.querySelectorAll("table tbody tr").length===75&&document.body.innerText.includes("0 von 75 vollständig")'),'75 pending Christmas questions');
 assert.deepEqual(await evaluate(s,'[...document.querySelectorAll("table tbody tr")].map(r=>Number(r.querySelector("th")?.textContent?.trim()||r.querySelector("td")?.textContent?.match(/[0-9]+/)?.[0]))'),Array.from({length:75},(_,i)=>i+1));
 assert.equal(await evaluate(s,'document.querySelectorAll("table audio,table video,table img").length'),0);
 assert.equal(fixture.christmasPlan.length,18);assert.equal(fixture.christmasPlan.filter(p=>p.variant==='question_audio').length,17);assert.equal(fixture.christmasPlan.find(p=>p.variant==='music_reverse_audio').workingNumber,33);
 await evaluate(s,`document.querySelector('table').scrollIntoView({block:'start'})`);await shot('christmas-pending-75');
 await evaluate(s,`document.querySelector('[aria-label="Kugel 27: Aus Quizbestand auswählen"]').closest('tr').scrollIntoView({block:'center'})`);await shot('christmas-converted-027');
 await evaluate(s,`document.querySelector('[aria-label="Kugel 27: Aus Quizbestand auswählen"]').click()`);
 await until(()=>evaluate(s,'!!document.querySelector("[role=dialog]")'),'planning picker');
 await evaluate(s,`[...document.querySelectorAll('[role=dialog] label')].find(l=>l.textContent.includes('Frage vormerken')).querySelector('input').click()`);
 await until(()=>evaluate(s,`document.querySelector('[role=dialog]').textContent.includes('Nur redaktionell bearbeitbare Fragen')`),'planning scope');
 await shot('planning-source-picker');await evaluate(s,`document.querySelector('[role=dialog] button[aria-label="Schließen"]')?.click()`);
 // AP4: negative geometric result, explicit reason, normal winner/ticket, reload and no double action.
 await navigate('/bingo/'+fixture.gameId+'/moderation?run='+fixture.manualRunId);
 await until(()=>evaluate(s,'!!document.querySelector("#card-checks")&&document.body.innerText.includes("Kein Bingo")'),'negative check');
 await evaluate(s,`document.querySelector('#card-checks button[aria-label$="Prüfungen und Entscheidung"]').click()`);
 await until(()=>evaluate(s,'document.body.innerText.includes("Bingo-Ruf manuell anerkennen")'),'manual form');
 assert.equal(await evaluate(s,`[...document.querySelectorAll('button')].find(b=>b.textContent==='Diesen Bingo-Ruf trotz negativem Befund anerkennen').disabled`),true);
 await set('[aria-label="Ausgewählte Kartenprüfung"] textarea','Olaf als Snowman nachvollziehbar markiert · synthetische Abnahme');
 await click('Diesen Bingo-Ruf trotz negativem Befund anerkennen');
 await until(()=>evaluate(s,'document.querySelector("#card-checks").innerText.includes("Manuell anerkannt")&&document.querySelector("#card-checks").innerText.includes("Lose 1")'),'manual ticket');
 await shot('manual-negative-accepted');await call('Page.reload',{},s);
 await until(()=>evaluate(s,'document.readyState==="complete"&&document.querySelector("#card-checks")?.innerText.includes("Manuell anerkannt")'),'manual persisted');
 await navigate('/bingo/'+fixture.gameId+'/praesentation');await until(()=>evaluate(s,'document.body.innerText.includes("Bingo bestätigt")'),'manual decision in regular audience feedback');await shot('manual-audience-confirmed');
 // AP5: real result-list approval error persists; original-only approval and editor source persist.
 await navigate('/content?contentType=QUESTION&q='+encodeURIComponent(fixture.missingTextQuestionTitle));
 await until(()=>evaluate(s,`!!document.querySelector('[data-content-key="QUESTION:${fixture.missingTextQuestionId}"]')`),'missing text row');
 await click('Freigeben');await until(()=>evaluate(s,'document.body.innerText.includes("ausgewählte Originaltext fehlt")'),'correct approval error');
 const feedback=await evaluate(s,`[...document.querySelectorAll('[role=status]')].find(e=>e.textContent.includes('ausgewählte Originaltext fehlt'))?.textContent`);assert.ok(feedback);await new Promise(r=>setTimeout(r,3500));assert.equal(await evaluate(s,'document.body.innerText.includes("ausgewählte Originaltext fehlt")'),true);
 await evaluate(s,`[...document.querySelectorAll('[role=status]')].find(e=>e.textContent.includes('ausgewählte Originaltext fehlt')).scrollIntoView({block:'center'})`);await shot('speech-approval-error');
 await navigate('/content?contentType=QUESTION&q='+encodeURIComponent(fixture.speechQuestionTitle));
 await until(()=>evaluate(s,`!!document.querySelector('[data-content-key="QUESTION:${fixture.speechQuestionId}"]')`),'original text row');
 await evaluate(s,`document.querySelector('[data-content-key="QUESTION:${fixture.speechQuestionId}"] button[aria-label^="Duplizieren:"]').scrollIntoView({block:'center'})`);await shot('quiz-content-icons');await click('Freigeben');await until(()=>evaluate(s,'document.body.innerText.includes("Gerade freigegeben")'),'German original approved');
 await navigate('/content/questions/'+fixture.speechQuestionId);
 await until(()=>evaluate(s,`[...document.querySelectorAll('label')].some(l=>l.textContent.startsWith('Vorlesequelle'))`),'speech editor');
 assert.equal(await evaluate(s,`[...document.querySelectorAll('label')].find(l=>l.textContent.startsWith('Vorlesequelle')).querySelector('select').value`),'ORIGINAL');
 assert.equal(await evaluate(s,`[...document.querySelectorAll('label')].find(l=>l.textContent.trim().startsWith('Übersetzung')&&l.querySelector('textarea'))?.querySelector('textarea').value`),'');
 await evaluate(s,`window.__spoken=[];window.speechSynthesis.speak=u=>window.__spoken.push({text:u.text,lang:u.lang});`);
 await click('Audio-Vorschau abspielen');assert.deepEqual(await evaluate(s,'window.__spoken'),[{text:'Ein deutscher Filmtext. Genau dieser Text wird vorgelesen.',lang:'de'}]);
 await evaluate(s,`[...document.querySelectorAll('label')].find(l=>l.textContent.startsWith('Vorlesequelle')).scrollIntoView({block:'start'})`);await shot('speech-original-only');
 // AP1: original Quiz/Bingo/content icon sizes and copy/edit affordances.
 await navigate('/bingo/content');await until(()=>evaluate(s,`!!document.querySelector('[aria-label^="Bearbeiten:"]')`),'Bingo action icons');
 const bingoIcons=await evaluate(s,`['Bearbeiten:','Duplizieren:'].map(label=>{const e=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')?.startsWith(label));const svg=e.querySelector('svg'),r=svg.getBoundingClientRect();return {size:[r.width,r.height],label:!!e.title}})`);assert.ok(bingoIcons.every(i=>i.size[0]===20&&i.size[1]===20&&i.label));await evaluate(s,`document.querySelector('button[aria-label^="Bearbeiten:"]').scrollIntoView({block:'center'})`);await shot('bingo-content-icons');
 const article=id=>`document.querySelector('article a[href="/bingo/content/${id}"]').closest('article')`;
 const membership=async(id,title,selected)=>{
  const root=article(id),label=`[...(${root}).querySelectorAll('label')].find(l=>l.textContent.trim()===${JSON.stringify(title)})`,input=`(${label}).querySelector('input[type=checkbox]')`;
  await evaluate(s,`(()=>{const root=${root},details=[...root.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent.startsWith('Bingoabende'));if(!details.open)details.querySelector('summary').click();})()`);
  await until(()=>evaluate(s,`${input}&&!(${input}).disabled`),'evening checkbox interactive');
  assert.notEqual(await evaluate(s,`${input}.checked`),selected);
  await evaluate(s,`${input}.click()`);
  await until(()=>evaluate(s,`${input}.checked===${selected}&&!(${input}).matches(':disabled')&&(${root}).textContent.includes(${JSON.stringify(selected?'Nicht im Ablauf“ vorgemerkt':'Abendzuordnung entfernt')})`),'membership saved and read back');
 };
 await membership(fixture.copyId,fixture.retainedEveningTitle,true);
 // Second membership in a running evening is allowed; it must stay outside its frozen flow.
 const currentEvening=fixture.gameTitle;assert.equal(typeof currentEvening,'string');
 await membership(fixture.copyId,currentEvening,true);
 await membership(fixture.copyId,fixture.secondGameTitle,false);
 assert.ok(await evaluate(s,`${article(fixture.copyId)}.querySelector('details[open] fieldset').getBoundingClientRect().height<=322`),'evening choices remain a bounded scrollable list');
 await evaluate(s,`${article(fixture.copyId)}.querySelector('details[open] input:checked').closest('label').scrollIntoView({block:'center'})`);await shot('multiple-evening-checkboxes');
 await evaluate(s,`(()=>{const root=${article(fixture.templateId)},details=[...root.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent.startsWith('Bingoabende'));if(!details.open)details.querySelector('summary').click();[...root.querySelectorAll('label')].find(l=>l.textContent.trim()===${JSON.stringify(currentEvening)}).querySelector('input').click()})()`);
 await until(()=>evaluate(s,`${article(fixture.templateId)}.textContent.includes('Gedruckte, geplante oder historische Runden bleiben zugeordnet')`),'printed/history membership denied');
 await navigate('/bingo/'+fixture.retainedEveningId+'/vorbereitung');await until(()=>evaluate(s,`document.querySelector('[aria-label="Vorgemerkter Themen-Content"]')?.textContent.includes("Film und Musik · umordnen QA")`),'Bingo-Test waiting content visible');await evaluate(s,`document.querySelector('[aria-label="Outro"]').scrollIntoView({block:'start'})`);await shot('bingo-test-under-outro');
 await navigate('/bingo/'+fixture.gameId+'/vorbereitung');await until(()=>evaluate(s,`document.querySelector('[aria-label="Vorgemerkter Themen-Content"]')?.textContent.includes("Film und Musik · umordnen QA")`),'running evening waiting content visible');
 assert.equal(await evaluate(s,`document.querySelector('[aria-label="Film und Musik · umordnen QA einordnen"]').disabled`),true);
 await navigate('/bingo/content');await until(()=>evaluate(s,`!!document.querySelector('[aria-label^="Bearbeiten:"]')`),'Bingo icons reloaded');
 await evaluate(s,`${article(fixture.copyId)}.querySelector('[aria-label^="Bearbeiten:"]').click()`);assert.equal(await evaluate(s,'document.body.innerText.includes("Name und Einstellungen bearbeiten")'),true);
 await click('Abbrechen');
 await evaluate(s,`${article(fixture.copyId)}.querySelector('[aria-label^="Duplizieren:"]').click()`);
 const duplicateName='UI-Kopie · '+fixture.gameId.slice(0,8);
 await set('article input[maxlength="80"]',duplicateName);await click('Kopie erstellen');
 await until(()=>evaluate(s,`location.pathname.startsWith('/bingo/content/')&&!location.pathname.endsWith(${JSON.stringify(fixture.copyId)})&&document.querySelectorAll('table tbody tr').length===75&&document.body.innerText.includes(${JSON.stringify(duplicateName)})`),'Bingo UI copy persisted');await shot('bingo-copy-created');
 await navigate('/content?contentType=QUESTION&q='+encodeURIComponent(fixture.speechQuestionTitle));
 await until(()=>evaluate(s,`!!document.querySelector('[data-content-key="QUESTION:${fixture.speechQuestionId}"] button[aria-label^="Duplizieren:"]')`),'question copy icon');
 await evaluate(s,`document.querySelector('[data-content-key="QUESTION:${fixture.speechQuestionId}"] button[aria-label^="Duplizieren:"]').click()`);
 await until(()=>evaluate(s,`location.pathname.startsWith('/content/questions/')&&location.pathname!='/content/questions/${fixture.speechQuestionId}'&&[...document.querySelectorAll('label')].some(l=>l.textContent.startsWith('Vorlesequelle'))`),'question UI copy created');await shot('question-copy-created');
 await navigate('/quiz?eventreiheId='+fixture.publicSeriesId);await until(()=>evaluate(s,`!!document.querySelector('button[aria-label="Quiz kopieren"]')`),'Quiz copy icon');
 const quizArticle=`document.querySelector('a[href^="/quiz/${fixture.publicQuizId}?"]').closest('article')`;
 await evaluate(s,`${quizArticle}.scrollIntoView({block:'center'})`);await shot('quiz-overview-icons');
 await evaluate(s,`${quizArticle}.querySelector('button[aria-label="Quiz kopieren"]').click()`);await until(()=>evaluate(s,'!!document.querySelector("dialog[open]")'),'Quiz copy dialog');
 const quizCopyName='Quiz-Kopie QA '+fixture.gameId.slice(0,8);
 await set('dialog[open] input:not([type=date])',quizCopyName);await set('dialog[open] input[type=date]',fixture.publicDate);await click('Kopie anlegen');
 await until(()=>evaluate(s,`location.pathname.startsWith('/quiz/')&&Number.isInteger(Number(location.pathname.slice(6)))&&location.pathname!='/quiz/${fixture.publicQuizId}'&&document.body.innerText.includes(${JSON.stringify(quizCopyName)})`),'Quiz UI copy persisted');await shot('quiz-copy-created');
 report.checks.push('AP1 icons rendered on all three surfaces, actual independent Bingo/question/Quiz copies created through UI; AP2/AP6 75 pending Christmas references and 18 independent variants; AP3 overview multi-checkboxes/Bingo-Test visibility, deselection removes unused placement, protected historical membership denied, running flow cannot be reordered; AP4 negative check -> justified manual ticket -> reload; AP5 actual server approval/rejection, persistent feedback, selected Original text/lang passed to browser speech adapter');
 report.speechLimit='Deterministic browser adapter records actual speak input; audible pronunciation and system voice remain a device acceptance item.';
}
