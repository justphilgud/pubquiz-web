import assert from 'node:assert/strict';
import fs from 'node:fs';

/** Additional hosted acceptance; same isolated browser, account and header-only bypass as the central suite. */
export async function exerciseBingloeckchenBrowser({call,evaluate,until,click,s,origin,fixture,out,report}){
 const navigate=async path=>{await call('Page.navigate',{url:origin+path},s);await until(()=>evaluate(s,`document.readyState==='complete'&&location.pathname===${JSON.stringify(path.split('?')[0])}`),'new page '+path);};
 const shot=async name=>{const png=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},s);fs.writeFileSync(`${out}/${name}.png`,Buffer.from(png.data,'base64'));};
 const set=async(selector,value)=>evaluate(s,`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)throw Error('Missing input');Object.getOwnPropertyDescriptor(e.tagName==='SELECT'?HTMLSelectElement.prototype:e.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event(e.tagName==='SELECT'?'change':'input',{bubbles:true}));})()`);
 // AP2/6: all 75 actual ball positions, explicit pending source, no invented media/ready claim.
 await navigate('/bingo/content/'+fixture.christmasTemplateId);
 await until(()=>evaluate(s,'document.querySelectorAll("table tbody tr").length===75&&document.body.innerText.includes("0 von 75 vollständig")'),'75 pending Christmas questions');
 assert.deepEqual(await evaluate(s,'[...document.querySelectorAll("table tbody tr")].map(r=>Number(r.querySelector("th")?.textContent?.trim()||r.querySelector("td")?.textContent?.match(/\d+/)?.[0]))'),Array.from({length:75},(_,i)=>i+1));
 assert.equal(await evaluate(s,'document.querySelectorAll("table audio,table video,table img").length'),0);
 assert.equal(fixture.christmasPlan.length,18);assert.equal(fixture.christmasPlan.filter(p=>p.variant==='music_original_audio').length,17);assert.equal(fixture.christmasPlan.find(p=>p.variant==='music_reverse_audio').workingNumber,33);
 await shot('christmas-pending-75');
 await evaluate(s,'document.querySelector("[aria-label=\"Kugel 27: Aus Quizbestand auswählen\"]").click()');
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
 // AP5: real result-list approval error persists; original-only approval and editor source persist.
 await navigate('/content?contentType=QUESTION&q='+encodeURIComponent(fixture.missingTextQuestionTitle));
 await until(()=>evaluate(s,`!!document.querySelector('[data-content-key="QUESTION:${fixture.missingTextQuestionId}"]')`),'missing text row');
 await click('Freigeben');await until(()=>evaluate(s,'document.body.innerText.includes("ausgewählte Originaltext fehlt")'),'correct approval error');
 const feedback=await evaluate(s,`[...document.querySelectorAll('[role=status]')].find(e=>e.textContent.includes('ausgewählte Originaltext fehlt'))?.textContent`);assert.ok(feedback);await new Promise(r=>setTimeout(r,3500));assert.equal(await evaluate(s,'document.body.innerText.includes("ausgewählte Originaltext fehlt")'),true);await shot('speech-approval-error');
 await navigate('/content?contentType=QUESTION&q='+encodeURIComponent(fixture.speechQuestionTitle));
 await until(()=>evaluate(s,`!!document.querySelector('[data-content-key="QUESTION:${fixture.speechQuestionId}"]')`),'original text row');
 await shot('quiz-content-icons');await click('Freigeben');await until(()=>evaluate(s,'document.body.innerText.includes("Gerade freigegeben")'),'German original approved');
 await navigate('/content/questions/'+fixture.speechQuestionId);
 await until(()=>evaluate(s,`[...document.querySelectorAll('label')].some(l=>l.textContent.startsWith('Vorlesequelle'))`),'speech editor');
 assert.equal(await evaluate(s,`[...document.querySelectorAll('label')].find(l=>l.textContent.startsWith('Vorlesequelle')).querySelector('select').value`),'ORIGINAL');
 assert.equal(await evaluate(s,`[...document.querySelectorAll('label')].find(l=>l.textContent.trim().startsWith('Übersetzung')&&l.querySelector('textarea'))?.querySelector('textarea').value`),'');
 await evaluate(s,`window.__spoken=[];window.speechSynthesis.speak=u=>window.__spoken.push({text:u.text,lang:u.lang});`);
 await click('Audio-Vorschau abspielen');assert.deepEqual(await evaluate(s,'window.__spoken'),[{text:'Ein deutscher Filmtext. Genau dieser Text wird vorgelesen.',lang:'de'}]);
 await shot('speech-original-only');
 // AP1: original Quiz/Bingo/content icon sizes and copy/edit affordances.
 await navigate('/bingo/content');await until(()=>evaluate(s,'!!document.querySelector("[aria-label^=\"Bearbeiten:\"]")'),'Bingo action icons');
 const bingoIcons=await evaluate(s,`['Bearbeiten:','Duplizieren:'].map(label=>{const e=[...document.querySelectorAll('button')].find(b=>b.getAttribute('aria-label')?.startsWith(label));const svg=e.querySelector('svg'),r=svg.getBoundingClientRect();return {size:[r.width,r.height],label:!!e.title}})`);assert.ok(bingoIcons.every(i=>i.size[0]===20&&i.size[1]===20&&i.label));await shot('bingo-content-icons');
 await evaluate(s,`document.querySelector('[aria-label^="Bearbeiten:"]').click()`);assert.equal(await evaluate(s,'document.body.innerText.includes("Name und Einstellungen bearbeiten")'),true);
 await navigate('/quiz');await until(()=>evaluate(s,'!!document.querySelector("button[aria-label=\"Quiz kopieren\"]")'),'Quiz copy icon');await shot('quiz-overview-icons');
 await evaluate(s,'document.querySelector("button[aria-label=\"Quiz kopieren\"]").click()');await until(()=>evaluate(s,'!!document.querySelector("dialog[open]")'),'Quiz copy dialog');
 report.checks.push('AP1 icons rendered on all three surfaces; AP2/AP6 75 pending Christmas references and 18 independent variants; AP4 negative check -> justified manual ticket -> reload; AP5 actual server approval/rejection, persistent feedback, selected Original text/lang passed to browser speech adapter');
 report.speechLimit='Deterministic browser adapter records actual speak input; audible pronunciation and system voice remain a device acceptance item.';
}
