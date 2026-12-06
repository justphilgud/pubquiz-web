import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import BingoFixedSlide from './live/BingoFixedSlide';
import {getPresentationTemplate} from '@/app/rendering/templateRegistry';
import {defaultCeremony,parseCeremonyConfig,outroConfig} from '@/app/rendering/ceremony/ceremony';
import {applyFixedSlideForm,ceremonyFixedSlide,parseFixedSlideOverrides} from '@/app/rendering/ceremony/fixedSlideConfig';
import {DEFAULT_BOOKING} from '@/app/quiz/bookingSlide';
import {buildBingoSlideMediaPath,isAllowedBingoSlideMediaPath} from './slideMediaUpload';
const form=(values:Record<string,string>)=>{const data=new FormData();for(const [key,value] of Object.entries(values))data.set(key,value);return data;};
test('live fixed slides use retained asset routes without weakening persisted design validation',()=>{
 const template=getPresentationTemplate('phil-gud')!,state={...defaultCeremony(),slide:'booking' as const};
 const design={version:1 as const,templateId:template.id,name:'Phil Gud',config:{version:1 as const,tokens:template.tokens,design:template.design,surfaces:{presentation:template.variant,moderation:'BRANDED' as const,answerForm:'BRANDED' as const}}};
 const before=JSON.stringify(design),base='/api/bingo/presentation/00000000-0000-4000-8000-000000000001/assets';
 const html=renderToStaticMarkup(createElement(BingoFixedSlide,{state,title:'Bingo',design,assetBase:base}));
 assert.ok(html.includes(`src="${base}/logo"`));assert.ok(html.includes(`${base}/body`));assert.ok(html.includes(`${base}/display`));assert.match(html,/data-phil-gud-template="true"/);assert.match(html,/booking-slide/);assert.equal(JSON.stringify(design),before);
});
test('LOVD Bingo shows Bingo in the intro and footer without changing the saved theme',()=>{
 const template=getPresentationTemplate('lovd-ungegoogelt')!;
 const design={version:1 as const,templateId:template.id,name:'LOVD',config:{version:1 as const,tokens:template.tokens,design:template.design,surfaces:{presentation:template.variant,moderation:'BRANDED' as const,answerForm:'BRANDED' as const}}};
 const html=renderToStaticMarkup(createElement(BingoFixedSlide,{state:defaultCeremony(),title:'Binglöckchen',design}));
 assert.match(html,/presentation-editorial-intro-title">Bingo</);
 assert.match(html,/<span>LOVD Bingo<\/span>/);
 assert.equal(design.config.design.occasion.eventTitle,'LOVD PubQuiz');
});
test('legacy slides are adapted without a persistence write or truncation',()=>{
 const c=defaultCeremony().config;c.waiting='x'.repeat(3990);const before=JSON.stringify(c);
 assert.equal(ceremonyFixedSlide(c,'waiting','Bingo').body,c.waiting);
 assert.equal(ceremonyFixedSlide(c,'booking','Bingo').booking,DEFAULT_BOOKING);
 assert.equal(JSON.stringify(c),before);assert.deepEqual(parseCeremonyConfig(c),c);
});
test('empty Bingo rules stay empty and never inherit Quiz team rules',()=>{
 const c=defaultCeremony().config;c.rules='';assert.deepEqual(ceremonyFixedSlide(c,'rules','Bingo').rules,[]);
 const saved=applyFixedSlideForm(defaultCeremony().config,'rules',form({regeln:'',enabled:'on'}),'Bingo');
 assert.equal(saved.rules,'');assert.deepEqual(ceremonyFixedSlide(parseCeremonyConfig(saved),'rules','Bingo').rules,[]);
});
test('saving one slide preserves unrelated visibility, independent outro, rules, extra prizes and insertions',()=>{
 const c=defaultCeremony().config;c.prizes=['1','2','3','4'];c.outro=outroConfig(c);c.outro.announcements='Unabhängig';
 c.slideOverrides={rules:{version:1,rules:[{id:'secret',text:'Nicht anzeigen',enabled:false}]}};
 const result=applyFixedSlideForm(c,'welcome',form({titel:'Willkommen',begruessung:'Eigener Text'}),'Bingo');
 assert.deepEqual(result.outro,c.outro);assert.deepEqual(result.prizes,c.prizes);assert.deepEqual(result.slideOverrides?.rules,c.slideOverrides.rules);
 assert.deepEqual(result.enabled,c.enabled.filter(id=>id!=='welcome'));assert.ok(c.enabled.includes('welcome'));
 assert.equal(ceremonyFixedSlide(parseCeremonyConfig(JSON.parse(JSON.stringify(result))),'welcome','Bingo').body,'Eigener Text');
 const rules=applyFixedSlideForm(c,'rules',form({regeln:'Nicht anzeigen\nNeue Regel',enabled:'on'}),'Bingo');
 assert.equal(rules.slideOverrides?.rules?.rules?.[0].enabled,false);
 const prizes=applyFixedSlideForm(c,'prizes',form({platz1:'Neu',platz2:'',platz3:'Bronze'}),'Bingo');assert.deepEqual(prizes.prizes,['Neu','','Bronze','4']);
});
test('booking shares Quiz validation, supports explicit clearing, and survives independent outro JSON storage',()=>{
 const c=defaultCeremony().config;
 const fields=Object.fromEntries(Object.entries(DEFAULT_BOOKING).map(([key,value])=>['booking_'+key,value]));
 const next=applyFixedSlideForm(outroConfig(c),'booking',form({...fields,booking_headline:'Eigener Abend',booking_qrUrl:'https://example.org/kontakt',enabled:'on'}),'Bingo');
 c.outro=next;const restored=parseCeremonyConfig(JSON.parse(JSON.stringify(c)));
 assert.equal(ceremonyFixedSlide(outroConfig(restored),'booking','Bingo').booking?.qrUrl,'https://example.org/kontakt');
 const clear=applyFixedSlideForm(next,'booking',form({...fields,booking_qrUrl:''}),'Bingo');assert.equal(clear.slideOverrides?.booking?.booking?.qrUrl,'');
 assert.throws(()=>applyFixedSlideForm(next,'booking',form({...fields,booking_qrUrl:'javascript:alert(1)'}),'Bingo'));
 assert.throws(()=>applyFixedSlideForm(next,'booking',form({...fields,booking_headline:'x'.repeat(91)}),'Bingo'));
});
test('invalid overrides, media references and time fields cannot enter ceremony persistence',()=>{
 for(const overrides of [{unknown:{version:1}},{booking:{version:1,startTime:'19:30'}},{waiting:{version:1,startTime:'25:01'}},{welcome:{version:1,body:'x'.repeat(2001)}},{countdown:{version:1,audioUrl:'javascript:alert(1)'}},{rules:{version:1}}])assert.throws(()=>parseCeremonyConfig({...defaultCeremony().config,slideOverrides:overrides}));
 assert.equal(parseFixedSlideOverrides({waiting:{version:1,startTime:'00:00'}}).waiting?.startTime,'00:00');
});
test('Bingo uploads are limited to the exact game, environment, slot, extension and one safe filename',()=>{
 const game='00000000-0000-4000-8000-000000000001',other='00000000-0000-4000-8000-000000000002';
 const path=buildBingoSlideMediaPath('dev',game,'INTRO_AUDIO','clip.mp3');
 assert.equal(isAllowedBingoSlideMediaPath(path,'dev',game,'INTRO_AUDIO'),true);
 for(const [p,env,id,slot] of [[path,'prod',game,'INTRO_AUDIO'],[path,'dev',other,'INTRO_AUDIO'],[path,'dev',game,'OUTRO_AUDIO'],[path.replace('.mp3','.exe'),'dev',game,'INTRO_AUDIO'],[path.replace('clip.mp3','../clip.mp3'),'dev',game,'INTRO_AUDIO']] as const)assert.equal(isAllowedBingoSlideMediaPath(p,env,id,slot),false);
 assert.throws(()=>buildBingoSlideMediaPath('dev',game,'INTRO_AUDIO','../clip.mp3'));
});
