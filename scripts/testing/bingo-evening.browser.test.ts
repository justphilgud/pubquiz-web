import test from 'node:test';
import assert from 'node:assert/strict';
import {contrastRatio} from '../../app/rendering/presentationTemplates/presentationTemplate';
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {existsSync,readFileSync,mkdtempSync,mkdirSync,writeFileSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {compile} from '@tailwindcss/node';
import {Scanner} from '@tailwindcss/oxide';

test('Bingo workstation, editable history, seven Full-HD colour schemes and ten rounds and shared prize/raffle scenes',{timeout:90000},async()=>{
 const source=String.raw`
 import React from 'react';import{createRoot}from'react-dom/client';import{flushSync}from'react-dom';
 import WinnerRoundSlide from './app/bingo/live/WinnerRoundSlide';import Audience from './app/bingo/live/AudienceClient';import Framing from './app/bingo/CeremonyControls';import Board from './app/bingo/live/BingoBoard';import Panel from './app/bingo/live/EventModerationPanel';import Ceremony from './app/rendering/ceremony/CeremonySlide';import Preparation from './app/bingo/preparation/PreparationPanel';import CeremonyEditor from './app/bingo/CeremonyEditor';
 import{getPresentationTemplate}from'./app/rendering/templateRegistry';import{generateCard,evaluateCard}from'./app/bingo/core/cards';
 import{applyEventRunEvent,initialEventRun,currentEventRound,blockingCalls}from'./app/bingo/live/eventRun';import{defaultCeremony}from'./app/rendering/ceremony/ceremony';
 import MatchingModeration from './app/bingo/live/MatchingModeration';import moderationStyles from './app/bingo/live/EventModerationPanel.module.css';import{PHIL_GUD}from'./app/branding/philGud';
 import UserMenu from './app/components/UserMenu';
 import {chooseWinnerPlace,publishAllocatedWinner} from './app/bingo/live/winnerRound';
 import {allocateRaffleBalls} from './app/bingo/live/raffleAllocation';
 const root=createRoot(document.getElementById('app')),id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 const t=getPresentationTemplate('lovd-ungegoogelt'),design={version:1,templateId:'lovd-ungegoogelt',name:'LOVD',config:{version:1,tokens:t.tokens,design:t.design,surfaces:{presentation:t.variant,answerForm:'BRANDED',moderation:'BRANDED'}}};
 const card={...generateCard(id(900),()=>0),code:'BG-SYNTHETIC-001',shortCode:'A-001',ordinal:1};let mount=0,seq=100,ceremony=defaultCeremony(),state,blockedTheme=false,fixtureTickets=[];
 let seed=12345;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 const activeCards=[card,...Array.from({length:99},(_,i)=>({...generateCard(id(901+i),random),code:'BG-SYNTHETIC-'+(i+2),shortCode:'A-'+String(i+2).padStart(3,'0'),ordinal:i+2}))];
 const round={id:id(3),label:'Binglöckchen · Runde 1',target:30,issued:null,seriesIds:[id(4)]};
 function command(c,requestId){seq++;state=applyEventRunEvent(state,{id:requestId??id(seq),at:2000+seq,actorId:1,command:c,...((c.kind==='navigateRound'||c.kind==='showRound')&&!state.frozen.some(f=>f.id===c.roundId)?{frozen:{...round,id:c.roundId,label:c.roundId===id(5)?'Musikrunde':'Runde 3',seriesIds:[id(6)]}}:{})},activeCards);}
 function view(){const r=currentEventRound(state);return{protocol:2,gameId:id(2),title:'Binglöckchen · 08.12.2026',seriesId:10,archived:false,preparationRevision:0,rounds:[{id:round.id,position:1,label:round.label,series:[{series_id:id(4),series:{code:'DECK-A',card_count:100}}]},{id:id(5),position:2,label:'Musikrunde',series:[{series_id:id(6),series:{code:'DECK-B',card_count:80}}]},...(blockedTheme?[{id:id(7),position:3,label:'Runde 3',series:[]}]:[])],frozenDecks:[{roundId:round.id,id:id(4),code:'DECK-A',count:100,prefix:1,firstOrdinal:1,lastOrdinal:100},{roundId:id(5),id:id(6),code:'DECK-B',count:80,prefix:2,firstOrdinal:1,lastOrdinal:80}],plan:[{round_id:round.id,position:1},{round_id:id(5),position:2},...(blockedTheme?[{round_id:id(7),position:3}]:[])],runs:[],preparation:{rounds:[]},ceremony,live:{id:id(1),revision:seq,startedAt:1000,round:state.frozen.find(f=>f.id===r.id),state,events:[],cards:activeCards,checkCards:activeCards,matchingEntry:null,design,serverAt:Date.now(),elapsedMs:100000,roundElapsedMs:100000,callContext:'a'.repeat(64),blocked:blockingCalls(state),between:r.status==='CLOSED'&&state.run.status!=='ENDED',summary:[],raffle:{count:fixtureTickets.length,max:fixtureTickets.length,overCapacity:false,needsReview:false,voidNumbers:[],entries:fixtureTickets}}};}
 let preparationOrder=[round.id,id(5)];
 const prep=()=>({gameId:id(2),title:'Synthetischer Abend',seriesId:10,revision:0,archived:false,roundCount:2,seriesCount:0,page:1,seriesPage:1,available:[],templates:[],termSets:[],rounds:preparationOrder.map((rid,index)=>({id:rid,position:index+1,label:rid===round.id?'Runde A':'Runde B',target:30,cardCount:0,issued:null,strategy:'NEW',series:[],history:[],locked:false}))});
 window.showEditor=placement=>flushSync(()=>root.render(<CeremonyEditor key={++mount} gameId={id(2)} initial={ceremony} placement={placement==='outro'?'outro':undefined} label={placement==='outro'?'Outro':'Intro'}/>));
 window.showPreparation=()=>flushSync(()=>root.render(<Preparation key={++mount} data={prep()} ceremony={ceremony}/>));
 window.fakePreparation=async command=>{window.prepCommands.push(command);if(command.operation==='reorderRounds')preparationOrder=command.roundIds;return{success:true};};window.prepCommands=[];
 window.fixtureView=view;
 window.savedCommands=[];window.fakeSave=async input=>{
  window.savedCommands.push(input);
  if(blockedTheme&&input.command?.kind==='showRound'&&input.command.roundId===id(5))return{success:false,message:'Kugel 1: Rätselmedium fehlt.'};
  if(input.command?.kind==='checkAndRecord'&&input.command.cardId===id(1999))return{success:false,message:'Karte gehört nicht zur aktuellen Runde.'};
  if(input.operation==='command')command(input.command,input.requestId);
  return{success:true};
 };
 window.fakeCeremony=async(_g,_r,c)=>{
  window.lastCeremonyCommand=c;
  window.ceremonyCommands=(window.ceremonyCommands??[]).concat(c);
  if(c.kind==='winnerPlace'){
   const winnerRound=chooseWinnerPlace(ceremony.winnerRound,c.runId,c.place,ceremony.config.prizes);
   if(!ceremony.winnerRound)winnerRound.allocation=allocateRaffleBalls(c.ballCount,fixtureTickets,[round.id],bound=>bound-1);
   ceremony={...ceremony,revision:ceremony.revision+1,slide:'raffle',placement:'outro',winnerRound};
   return{success:true};
  }
  if(c.kind==='winnerDraw'){
   ceremony={...ceremony,revision:ceremony.revision+1,winnerRound:publishAllocatedWinner(ceremony.winnerRound,fixtureTickets,c.number,ceremony.config.prizes,ceremony.revision+1)};
   return{success:true};
  }
  if(c.kind==='nickname'){ceremony={...ceremony,revision:ceremony.revision+1,nicknames:{...ceremony.nicknames,[c.runId+':'+c.cardId]:c.name}};return{success:true};}
  ceremony={...ceremony,...(c.kind==='configure'?{config:c.config}:{}),revision:ceremony.revision+1,slide:c.slide??ceremony.slide,revealCount:c.kind==='reveal'?ceremony.revealCount+1:0};
  return{success:true,state:ceremony};
 };
 window.fetch=async()=>({ok:true,status:200,json:async()=>view(),headers:new Headers()});
 window.showModeration=(blockTheme=false,fullHistory=false)=>{fixtureTickets=[];blockedTheme=blockTheme;seq=100;state=initialEventRun(id(1),id(2),round,1000);for(const number of [1,16,31,46,61,2,17,32,47,62])command({kind:'draw',number});if(fullHistory)for(const number of [3,4,5,6,7,8,9,10,11,12,13,14,15,18,19])command({kind:'draw',number});flushSync(()=>root.render(<Panel key={++mount} initial={view()}/>));};
 window.showDrawStability=(themed=false)=>{seq=100;state=initialEventRun(id(1),id(2),round,1000);for(const number of [4,71])command({kind:'draw',number});if(themed)state={...state,frozen:[{...state.frozen[0],terms:{version:1,name:'Theme',publication:'DIRECT',entries:Array.from({length:75},(_,i)=>({number:i+1,text:'Begriff '+(i+1)}))}}]};flushSync(()=>root.render(<Panel key={++mount} initial={view()}/>));};
 window.openCall=()=>{command({kind:'call',stage:'BINGO',context:'a'.repeat(64)});};
 window.showBoard=(roundNumber,media=false,count=20,confirmed=false)=>{const data={id:'fixture',revision:20,startedAt:1,status:'RUNNING',label:'Runde '+roundNumber,roundNumber,target:30,draws:Array.from({length:count},(_,i)=>({id:String(i),position:i+1,number:i+1})),design,assetBase:null,claims:confirmed?[{id:'feedback',action:'CONFIRM',stage:'BINGO',needsReview:false}]:[],...(media?{content:{kind:'IMAGE',url:'/fixture.svg',answer:'Musik-Bingo'}}:{})};flushSync(()=>root.render(<div style={{height:'100dvh'}}><Board data={data}/></div>));};
 window.showIntermission=()=>flushSync(()=>root.render(<Audience key={++mount} initial={{id:'audience',revision:4,startedAt:1,status:'PAUSED',phase:'BETWEEN',label:'Runde 1',roundNumber:1,nextRound:{number:2,label:'Musikrunde'},design,assetBase:null,draws:[],claims:[],target:30}}/>));
 window.showCeremony=(slide,revealCount=0)=>{const state={...defaultCeremony(),slide,revealCount,config:{...defaultCeremony().config,prizes:['Goldpreis','Silberpreis','Bronzepreis']}};flushSync(()=>root.render(<div style={{height:'100dvh'}}><Ceremony state={state} title="Binglöckchen" winner={{number:23,cardCode:'B-045',roundLabel:'Runde 2'}}/></div>));};
 window.showCompactFraming=slide=>{const framing={...defaultCeremony(),slide,config:{...defaultCeremony().config,prizes:['Gold','Silber']}};flushSync(()=>root.render(<Framing compact gameId={id(2)} state={framing} runId={id(1)} ended={true} disabled={false} onSaved={async()=>{}} raffle={{count:1,max:1,overCapacity:false,needsReview:false,voidNumbers:[],entries:[{number:1,cardCode:'A-001',roundLabel:'Runde 1',valid:true}]}}/>));};
 window.showOutroFromIntro=ready=>{window.outroCommands=[];const framing={...defaultCeremony(),slide:'countdown',config:{...defaultCeremony().config,outro:{...defaultCeremony().config,enabled:['announcements','calendar'],announcements:'Nur das Outro'}}};flushSync(()=>root.render(<Framing key={++mount} compact section="outro" outroReady={ready} gameId={id(2)} state={framing} ended={false} disabled={false} onSaved={async()=>{}}/>));};
 window.showLastRoundClosed=()=>{blockedTheme=false;seq=100;ceremony={...defaultCeremony(),slide:'countdown'};state=initialEventRun(id(1),id(2),round,1000);command({kind:'draw',number:1});command({kind:'showRound',roundId:id(5),preparationRevision:0});command({kind:'beginRound'});command({kind:'closeRound'});window.savedCommands=[];flushSync(()=>root.render(<Panel key={++mount} initial={view()}/>));};
 window.showWinnerModeration=()=>{blockedTheme=false;seq=100;state=initialEventRun(id(1),id(2),round,1000);command({kind:'end'});fixtureTickets=activeCards.slice(0,3).map((card,i)=>({number:i+1,cardId:card.id,cardCode:card.shortCode,roundId:round.id,roundLabel:round.label,stage:'BINGO',valid:true,needsReview:false,nickname:''}));ceremony={...defaultCeremony(),slide:'announcements',placement:'outro',config:{...defaultCeremony().config,winnerRoundEnabled:true,prizes:['Goldpreis','Silberpreis','Bronzepreis']}};window.ceremonyCommands=[];flushSync(()=>root.render(<Panel key={++mount} initial={view()}/>));};
 window.showAudienceScene=scene=>{const frame={...defaultCeremony(),slide:scene,placement:['announcements','calendar','booking'].includes(scene)?'outro':undefined};const data={id:'audience-'+scene,revision:0,startedAt:Date.now(),status:'PAUSED',label:'Film und Musik',eventTitle:'Binglöckchen',roundNumber:2,themed:true,draws:[],claims:[],target:25,design,...(scene==='roundTitle'?{presentation:'ROUND_TITLE'}:scene==='winner'?{winnerRound:{place:1,prize:'Hauptpreis',result:{cardCode:'A-001',nickname:'Testteam',revealKey:1}}}:{ceremony:frame})};flushSync(()=>root.render(<Audience key={++mount} initial={data}/>));};
 window.setInput=(input,value)=>flushSync(()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}));});
 window.setSelect=(select,value)=>flushSync(()=>{select.value=value;select.dispatchEvent(new Event('change',{bubbles:true}));});
 window.showLongWinner=shown=>flushSync(()=>root.render(<div style={{height:'100dvh'}}><WinnerRoundSlide data={{place:3,prize:('QA Bronze Weihnachtsüberraschung mit Veranstaltungsgutschein ').repeat(6).slice(0,300),...(shown?{result:{cardCode:'A-001',nickname:('Synthetische Gewinnerin mit einem langen Namen ').repeat(3).slice(0,80),revealKey:3}}:{})}}/></div>));
 window.showWinner=(place,shown=false,remount=false)=>flushSync(()=>root.render(<div key={remount?'reload'+place:place} style={{height:'100dvh'}}><WinnerRoundSlide data={{place,prize:['Reisegutschein','Abendessen','Überraschung'][place-1],...(shown?{result:{cardCode:'A-001',nickname:'Agatha',revealKey:place}}:{})}}/></div>));
 window.persistWinnerFixture=()=>sessionStorage.setItem('test-winner-reload',JSON.stringify({ceremony,state,seq,fixtureTickets,commands:window.ceremonyCommands}));
 window.errors=[];window.onerror=m=>window.errors.push(m);
 const savedWinner=sessionStorage.getItem('test-winner-reload');
 if(savedWinner){
  sessionStorage.removeItem('test-winner-reload');
  const saved=JSON.parse(savedWinner);
  ({ceremony,state,seq,fixtureTickets}=saved);
  window.ceremonyCommands=saved.commands;
  flushSync(()=>root.render(<Panel key={++mount} initial={view()}/>));
  window.refreshedWinnerScene=true;
 }else window.showModeration();
 window.showProfile=dark=>flushSync(()=>root.render(<div {...(dark?{'data-admin-ui':'phil-gud'}:{})}><header className={dark?'admin-brand-header':undefined} style={{background:dark?'black':'white',minHeight:120,padding:20,display:'flex',justifyContent:'flex-end'}}><UserMenu email="synthetic@example.invalid" name="Test Person" roleLabel="Admin" isAdmin={true} logoutAction={async()=>{}}/></header></div>));
 window.showPixelControls=(stage=2,disabled=false)=>{const sources=['pixel_stage_1_image','pixel_stage_2_image','pixel_stage_3_image','pixel_original_image'].map((variant,i)=>({questionId:99,revision:'a'.repeat(64),mediaId:i+1,variant,kind:'IMAGE',assetId:id(80+i)})),entry={number:1,text:'Private answer',keepNumber:false,sameText:false,answerKey:'custom',presentation:{kind:'MEDIA',source:sources[1]},pixelSources:sources};flushSync(()=>root.render(<div className={moderationStyles.root} style={{'--bingo-pink':PHIL_GUD.colors.pink,'--bingo-ink':PHIL_GUD.colors.ink,'--bingo-paper':PHIL_GUD.colors.paper,'--bingo-yellow':PHIL_GUD.colors.yellow}}><MatchingModeration gameId={id(2)} runId={id(1)} number={null} entry={entry} drawId={id(100)} publication="HIDDEN" revealed={false} disabled={disabled} special={true} playback={{id:id(101),drawId:id(100),action:'REPLAY',pixelStage:stage}} onCommand={command=>{window.lastPixelCommand=command;window.showPixelControls(command.pixelStage);}}/></div>));};
 `;
 const bundle=await build({stdin:{contents:source,resolveDir:process.cwd(),loader:'tsx'},bundle:true,write:false,platform:'browser',format:'iife',outdir:'out',loader:{'.css':'local-css'},define:{'process.env.NODE_ENV':'"production"','process.env':'{}'},plugins:[{name:'synthetic-boundaries',setup(b){
  b.onResolve({filter:/^(next\/link|next\/navigation)$/},a=>({path:a.path,namespace:'test'}));
  b.onResolve({filter:/PreparationPanel$/},a=>a.importer.endsWith('EventModerationPanel.tsx')?{path:'prep',namespace:'test'}:undefined);
  b.onResolve({filter:/useContentNavigationGuard$/},()=>({path:'guard',namespace:'test'}));
  b.onResolve({filter:/\/actions$|ceremonyActions$|termActions$/},a=>/[\\/]bingo[\\/]/.test(a.importer)?{path:a.path.includes('ceremony')?'ceremony':'actions',namespace:'test'}:undefined);
  b.onLoad({filter:/.*/,namespace:'test'},a=>({resolveDir:process.cwd(),loader:'tsx',contents:a.path==='next/link'?`import React from 'react';export default function Link({children,...props}){return <a {...props}>{children}</a>}`:a.path==='next/navigation'?`export const useRouter=()=>({replace(){},refresh(){},push(url){window.lastRoute=url;window.showPreparation();}});` :a.path==='prep'?`export const RoundEditor=()=>null;`:a.path==='guard'?`export const useContentNavigationGuard=()=>()=>{};`:a.path==='ceremony'?`export const saveCeremony=(...args)=>window.fakeCeremony(...args);`:`export async function saveRoundTerms(){return {success:true}}export async function publishContent(){return {success:true}}export async function findMatchingSources(){return []}export async function getPlannedMatchingSource(){return {success:false}};export async function getMatchingSource(){return null}export async function getMatchingTemplates(){return []}export const savePreparation=(...args)=>window.fakePreparation(...args);export const saveEventRun=(...args)=>window.fakeSave(...args);export async function resolveCardCode(_g,code){return ['A-001','A-002','B-001'].includes(code.toUpperCase())?{success:true,cardId:'00000000-0000-4000-8000-'+({ 'A-001':'000000000900','A-002':'000000000901','B-001':'000000001999'})[code.toUpperCase()]}:{success:false,message:'Karte im aktuellen Bingo-Abend nicht gefunden'}};`}));
 }}]});
 const js=bundle.outputFiles.find(f=>f.path.endsWith('.js'))!,css=bundle.outputFiles.find(f=>f.path.endsWith('.css'))!;
 // Use the installed app stylesheet/compiler so shared Quiz icon buttons and
 // preparation utilities are exercised visually, including hidden tooltips.
 const compiler=await compile(readFileSync('app/globals.css','utf8'),{base:resolve('app'),onDependency(){}});
 const scanner=new Scanner({sources:[{base:process.cwd(),pattern:'{app,components}/**/*.{ts,tsx}',negated:false}]});
 const globalCss=compiler.build(scanner.scan());
 const server=createServer((req,res)=>{
  const url=req.url??'/';if(url==='/bundle.js'){res.setHeader('Content-Type','text/javascript');res.end(js.contents);return;}if(url==='/style.css'){res.setHeader('Content-Type','text/css');res.end(globalCss+'\n'+css.text);return;}
  if(url.startsWith('/branding/')||url.startsWith('/assets/podium-ceremony/')){const path=resolve('public','.'+url);if(path.startsWith(resolve('public')+requireSeparator())&&existsSync(path)){res.setHeader('Content-Type',url.endsWith('.svg')?'image/svg+xml':url.endsWith('.woff')?'font/woff':url.endsWith('.jpg')?'image/jpeg':'image/png');res.end(readFileSync(path));return;}}
  if(url==='/fixture.svg'){res.setHeader('Content-Type','image/svg+xml');res.end('<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400"><rect width="600" height="400" fill="#f6c4dc"/></svg>');return;}
  res.setHeader('Content-Type','text/html');res.end('<meta charset="utf-8"><link rel="stylesheet" href="/style.css"><style>html,body{margin:0;width:100%;height:100%;font-family:Arial}</style><div id="app"></div><script src="/bundle.js"></script>');
 });
 await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));const address=server.address();assert.ok(address&&typeof address==='object');
 const chrome=[process.env.CHROME_BIN,'C:/Program Files/Google/Chrome/Application/chrome.exe','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p));assert.ok(chrome);
 const profile=mkdtempSync(join(tmpdir(),'bingo-evening-')),browser=spawn(chrome,['--headless=new','--no-sandbox','--disable-gpu','--no-first-run',`--user-data-dir=${profile}`,'--remote-debugging-port=0','about:blank'],{stdio:'ignore'});
 let socket:WebSocket|undefined;
 try{
  const deadline=Date.now()+30000;let portInfo='';while(Date.now()<deadline){try{portInfo=readFileSync(join(profile,'DevToolsActivePort'),'utf8');if(portInfo.trim().split(/\r?\n/).length===2)break;}catch{}await new Promise(r=>setTimeout(r,50));}assert.ok(portInfo);
  const [port,endpoint]=portInfo.trim().split(/\r?\n/);socket=new WebSocket(`ws://127.0.0.1:${port}${endpoint}`);await new Promise<void>((r,j)=>{socket!.onopen=()=>r();socket!.onerror=()=>j(Error('Browser connection'));});
  type Reply={targetId?:string;sessionId?:string;result?:{value?:unknown};exceptionDetails?:unknown;data?:string};let id=0;const pending=new Map<number,{resolve:(r:Reply)=>void;reject:(e:Error)=>void}>();
  socket.onmessage=e=>{const m=JSON.parse(String(e.data));if(!m.id)return;const p=pending.get(m.id);pending.delete(m.id);if(m.error)p?.reject(Error(m.error.message));else p?.resolve(m.result);};
  const call=(method:string,params:Record<string,unknown>,sessionId?:string)=>new Promise<Reply>((resolve,reject)=>{const n=++id;pending.set(n,{resolve,reject});socket!.send(JSON.stringify({id:n,method,params,sessionId}));});
  const {targetId}=await call('Target.createTarget',{url:`http://127.0.0.1:${address.port}`}),{sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  const evaluate=async(expression:string)=>{const result=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true},sessionId);assert.equal(result.exceptionDetails,undefined,JSON.stringify(result));return result.result?.value;};
  for(let i=0;i<200;i++){if(await evaluate('typeof window.showBoard')==='function')break;await new Promise(r=>setTimeout(r,30));}
  mkdirSync('.artifacts/bingo-readability-browser',{recursive:true});const shot=async(name:string)=>{const result=await call('Page.captureScreenshot',{format:'png',captureBeyondViewport:false},sessionId);writeFileSync(`.artifacts/bingo-readability-browser/${name}.png`,Buffer.from(result.data!,'base64'));};

  for(const [width,height] of [[1280,720],[1920,1080]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);
   for(const place of [3,2,1]){
    await evaluate(`window.showWinner(${place})`);await new Promise(r=>setTimeout(r,80));
    assert.equal(await evaluate('document.body.innerText.includes("A-001")'),false);
    assert.equal(await evaluate('getComputedStyle(document.querySelector("[aria-label^=Gewinnerrunde]")).backgroundColor'),'rgb(116, 41, 29)');
    await shot(`winner-${place}-before-${width}`);
    await evaluate(`window.showWinner(${place},true)`);await new Promise(r=>setTimeout(r,2450));
    assert.equal(await evaluate('document.body.innerText.includes("A-001")&&document.body.innerText.includes("Agatha")'),true);
    assert.equal(await evaluate('!!document.querySelector(".podium-points,.podium-team-photo-frame")'),false);assert.equal(await evaluate('getComputedStyle(document.querySelector(".podium-gudi-art--plain")).backgroundImage.includes("podium-ceremony")'),true);
    assert.equal(await evaluate('document.querySelector(".podium-ceremony").dataset.phase'),place===1?'winner':`rank${place}-reveal`);
    await shot(`winner-${place}-reveal-${width}`);
    await evaluate(`window.showWinner(${place},true,true)`);await new Promise(r=>setTimeout(r,80));
    assert.equal(await evaluate('document.querySelector(".podium-ceremony").dataset.phase'),place===1?'finale':`rank${place}-hold`);
    assert.equal(await evaluate('document.documentElement.scrollWidth>innerWidth'),false);
    await shot(`winner-${place}-hold-${width}`);
   }
  }
  for(const [width,height] of [[1366,768],[1920,1080],[1092,614],[1536,864]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);
   for(const shown of [false,true]){
    await evaluate(`window.showLongWinner(${shown});document.fonts.ready`);await new Promise(r=>setTimeout(r,shown?2450:80));
    assert.equal(await evaluate(`(()=>{const h=document.querySelector('[aria-label^="Gewinnerrunde Platz"] h1'),box=h.getBoundingClientRect();const winner=document.querySelector('.podium-team-content');return h.textContent.length===300&&h.scrollHeight<=h.clientHeight+2&&box.top>=0&&box.bottom<=innerHeight&&(!${shown}||!!winner&&winner.getBoundingClientRect().bottom<=innerHeight+1&&winner.scrollHeight<=winner.clientHeight+2&&document.querySelector('.bingo-winner-code').textContent==='A-001'&&document.querySelector('.podium-nameplate strong').textContent.length===80);})()`),true,`long winner title/name ${width}x${height}, shown=${shown}`);
    await shot(`v3-winner-long-${width}-${Number(shown)}`);
   }
  }
  for(const [width,height] of [[1280,720],[1366,768],[1920,1080]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);await evaluate('window.showModeration()');await new Promise(r=>setTimeout(r,100));await evaluate(`window.setInput(document.querySelector('[aria-label="Zahlenarbeitsfläche"] input'),'42')`);
   await shot(`live-layout-${width}`);const layout=await evaluate(`(()=>{const workspace=document.querySelector('[aria-label="Zahlenarbeitsfläche"]'),form=workspace.querySelector('form'),current=workspace.querySelector('[aria-live="polite"]'),checks=document.querySelector('[aria-label="Automatische Kartenprüfung"]');return{left:form.getBoundingClientRect().left<current.getBoundingClientRect().left,within:checks.getBoundingClientRect().bottom<=innerHeight,noMatrix:!document.querySelector('[aria-label="Zahlenübersicht"]'),ceremony:!!document.querySelector('[aria-label="Intro und Outro"] select'),history:document.querySelector('[aria-label="Ziehungshistorie"]').querySelectorAll('li').length,scroll:document.documentElement.scrollWidth>innerWidth};})()`);
   assert.deepEqual(layout,{left:true,within:true,noMatrix:true,ceremony:false,history:10,scroll:false});assert.deepEqual(await evaluate(`[...document.querySelectorAll('button')].filter(b=>['Zahl veröffentlichen','Check','Pausieren','Runde abschließen'].includes(b.textContent)).map(b=>{const r=b.getBoundingClientRect();return {text:b.textContent,top:r.top,bottom:r.bottom,height:r.height};}).filter(r=>r.top<0||r.bottom>innerHeight||r.height<44)`),[]);await shot(`moderation-${width}`);
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1366,height:768,deviceScaleFactor:1,mobile:false},sessionId);
  await evaluate('window.showModeration(false,true)');
  assert.equal(await evaluate(`(()=>{const visible=['[aria-label="Neue Zahl"]','[aria-label="Hauptaktionen"] button','[aria-label="Live-Bingo-Wahrscheinlichkeit"]'];return visible.every(selector=>{const box=document.querySelector(selector).getBoundingClientRect();return box.top>=0&&box.bottom<=innerHeight;})&&document.querySelector('[aria-label="Ziehungshistorie"] ol').children.length===25;})()`),true);
  await shot('moderation-25-ziehungen');
  await evaluate('window.showModeration()');
  assert.deepEqual(await evaluate(`(()=>{const decks=document.querySelector('[aria-label="Aktive Kartendecks"]');return{active:decks.textContent.includes('A-001–A-100'),future:decks.textContent.includes('B-001–B-080'),links:[...decks.querySelectorAll('a')].every(a=>a.href.includes('/karten?series=')),wide:document.querySelector('[aria-label="Live-Bingo-Wahrscheinlichkeit"]').getBoundingClientRect().width<=350};})()`),{active:true,future:false,links:true,wide:true});
  assert.equal(await evaluate(`(()=>{const live=document.querySelector('[aria-label="Live-Bingo-Wahrscheinlichkeit"]');return live.textContent.includes('Chance bei der nächsten Ziehung')&&live.querySelector('details summary')?.textContent.includes('noch nicht registriert')&&!document.querySelector('[aria-label="Runden und Status"]').textContent.includes('Karten vorbereitet');})()`),true);
  const checkButton=`[...document.querySelectorAll('button')].find(b=>b.textContent==='Bingo prüfen')`;
  const checkInput=`document.querySelector('[role=dialog] input[aria-label="Vollständige Kartenkennung"]')`;
  const openCheck=async()=>{await evaluate(`${checkButton}.click()`);await new Promise(r=>setTimeout(r,50));assert.equal(await evaluate(`document.activeElement===${checkInput}`),true);};
  const closeCheck=async()=>{await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`);await new Promise(r=>setTimeout(r,50));assert.equal(await evaluate(`document.activeElement===document.querySelector('[aria-label="Neue Zahl"]')`),true);};
  const before=await evaluate(`window.savedCommands.length`);
  await evaluate(`document.querySelector('[aria-label="Neue Zahl"]').focus();document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'-',code:'NumpadSubtract',bubbles:true}))`);await new Promise(r=>setTimeout(r,50));
  assert.equal(await evaluate(`document.activeElement===${checkInput}`),true);await shot('v3-check-dialog');await evaluate(`window.setInput(${checkInput},'A-001')`);await closeCheck();assert.equal(await evaluate(`window.savedCommands.length`),before);
  await openCheck();
  await evaluate(`window.setInput(${checkInput},'X-999');${checkInput}.form.requestSubmit()`); await new Promise(r=>setTimeout(r,100));assert.match(String(await evaluate(`document.querySelector('[role=dialog] [role=alert]').textContent`)),/nicht gefunden/);await closeCheck();
  await openCheck();await evaluate(`window.setInput(${checkInput},'B-001');${checkInput}.form.requestSubmit()`);await new Promise(r=>setTimeout(r,100));assert.match(String(await evaluate(`document.querySelector('[role=dialog] [role=alert]').textContent`)),/aktuellen Runde/);await closeCheck();
  await openCheck();await evaluate(`window.setInput(${checkInput},'A-002');${checkInput}.form.requestSubmit()`);await new Promise(r=>setTimeout(r,100));assert.match(String(await evaluate(`document.querySelector('[role=dialog]').textContent`)),/Kein Bingo/);await shot('v3-check-negative');await closeCheck();
  await openCheck();await evaluate(`window.setInput(${checkInput},'A-001');const form=${checkInput}.form;form.requestSubmit();form.requestSubmit()`);await new Promise(r=>setTimeout(r,150));
  assert.equal(await evaluate(`document.querySelector('main [role="status"]').textContent`),'Bingo registriert.');
  assert.ok(await evaluate(`document.querySelector('[aria-label="Automatische Kartenprüfung"]').textContent.includes('Gewinn erfasst')`));
  assert.equal(await evaluate(`window.fixtureView().live.state.checks.filter(c=>c.cardId.endsWith('900')).length`),1);
  await evaluate(`window.setInput(document.querySelector('[role=dialog] [aria-label="Gewinnername"] input'),'Agatha')`);
  assert.equal(await evaluate(`(()=>{const r=document.querySelector('[role=dialog] [aria-label="Gewinnername"] input').getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight;})()`),true);
  await shot('nickname-visible');assert.equal(await evaluate(`(()=>{const input=document.querySelector('[role=dialog] [aria-label="Gewinnername"] input');input.focus();input.dispatchEvent(new KeyboardEvent('keydown',{key:'-',code:'NumpadSubtract',bubbles:true}));input.dispatchEvent(new KeyboardEvent('keydown',{key:'+',code:'NumpadAdd',bubbles:true}));return document.activeElement===input;})()`),true);await evaluate(`document.querySelector('[role=dialog] [aria-label="Gewinnername"]').requestSubmit()`);await new Promise(r=>setTimeout(r,100));assert.equal(await evaluate(`window.savedCommands.filter(input=>input.command?.kind==='saveNickname').at(-1)?.command.name`),'Agatha');await closeCheck();
  await openCheck();await evaluate(`window.setInput(${checkInput},'A-001');${checkInput}.form.requestSubmit()`);await new Promise(r=>setTimeout(r,150));assert.match(String(await evaluate(`document.querySelector('[role=dialog]').textContent`)),/Kein neuer Gewinn/);assert.equal(await evaluate(`document.querySelector('[role=dialog] [aria-label="Gewinnername"]')===null&&document.querySelector('[role=dialog]').textContent.includes('Agatha')`),true);await closeCheck();

  await evaluate('window.showDrawStability()');
  const stableGeometry=()=>evaluate(`(()=>{const selectors=['[aria-label="Neue Zahl"]','button[aria-label="Zahl veröffentlichen"]','[aria-label="Zahlenarbeitsfläche"] [aria-live="polite"]','[aria-label="Ziehungshistorie"]'];return selectors.map(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width];});})()`);
  const originalGeometry=await stableGeometry();
  await evaluate(`document.querySelector('[aria-label="Neue Zahl"]').focus();window.setInput(document.querySelector('[aria-label="Neue Zahl"]'),'4')`);
  assert.equal(await evaluate(`!!document.querySelector('[role="alert"]')`),false);assert.deepEqual(await stableGeometry(),originalGeometry);
  await evaluate(`window.setInput(document.querySelector('[aria-label="Neue Zahl"]'),'43')`);assert.deepEqual(await stableGeometry(),originalGeometry);assert.equal(await evaluate(`!!document.querySelector('[role="alert"]')`),false);
  await evaluate(`window.setInput(document.querySelector('[aria-label="Neue Zahl"]'),'4');document.querySelector('[aria-label="Neue Zahl"]').form.requestSubmit()`);
  assert.equal(await evaluate(`document.querySelector('[role="alert"]').textContent`),'Diese Zahl wurde bereits gezogen.');assert.deepEqual(await stableGeometry(),originalGeometry);
  assert.equal(await evaluate(`window.fixtureView().live.state.run.rounds[0].draws.length`),2);
  await shot('stable-input-duplicate');await evaluate('window.showDrawStability(true)');const themedGeometry=await stableGeometry();await evaluate(`window.setInput(document.querySelector('[aria-label="Neue Zahl"]'),'43')`);assert.deepEqual(await stableGeometry(),themedGeometry,'term preview does not move the drawing history');await evaluate('window.showModeration()');
  for(const [value,letter] of [['1','B'],['15','B'],['16','I'],['30','I'],['31','N'],['45','N'],['46','G'],['60','G'],['61','O'],['75','O'],['','–'],['0','–'],['76','–'],['1e1','–'],['02','–'],['2.5','–']]){
   await evaluate(`window.setInput(document.querySelector('[aria-label="Zahlenarbeitsfläche"] input'),${JSON.stringify(value)})`);
   assert.equal(await evaluate(`document.querySelector('[aria-label="Bingo-Buchstabe"]').textContent`),letter);
  }
  await evaluate(`window.setInput(document.querySelector('[aria-label="Zahlenarbeitsfläche"] input'),'')`);
  assert.equal(await evaluate(`(()=>{const input=[...document.querySelectorAll('button')].find(b=>b.textContent==='Bingo prüfen');input.focus();document.dispatchEvent(new KeyboardEvent('keydown',{key:'+',code:'NumpadAdd',bubbles:true}));return document.activeElement===document.querySelector('[aria-label="Zahlenarbeitsfläche"] input');})()`),true);
  await evaluate(`window.setInput(document.querySelector('[aria-label="Zahlenarbeitsfläche"] input'),'3')`);
  await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',text:'\r',unmodifiedText:'\r',windowsVirtualKeyCode:13},sessionId);
  await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13},sessionId);
  await new Promise(r=>setTimeout(r,100));
  assert.equal(await evaluate(`window.savedCommands.filter(c=>c.command?.kind==='draw').length`),1);
  assert.equal(await evaluate(`document.activeElement===document.querySelector('[aria-label="Zahlenarbeitsfläche"] input')`),true);
  assert.ok(await evaluate(`document.querySelector('[aria-label="Aktive Kartendecks"]').textContent.includes('A-001–A-100')`));
  await evaluate('window.showModeration()');
  const sorts=await evaluate(`(()=>{const history=document.querySelector('[aria-label="Ziehungshistorie"]'),select=history.querySelector('select'),results={};for(const order of ['ORDER_ASC','ORDER_DESC','NUMBER_ASC','NUMBER_DESC']){window.setSelect(select,order);results[order]=[...history.querySelectorAll('li')].map(li=>li.innerText);}return results;})()` ) as Record<string,string[]>;
  assert.ok(sorts.ORDER_DESC[0].includes('#10'));assert.ok(sorts.ORDER_ASC[0].includes('#1'));assert.ok(sorts.NUMBER_ASC[0].includes('B 1'));assert.ok(sorts.NUMBER_DESC[0].includes('O 62'));
  await evaluate(`window.setSelect(document.querySelector('[aria-label="Ziehungshistorie"] select'),'ORDER_ASC');document.querySelector('[aria-label="Ziehungshistorie"] li button').click()`);
  await evaluate(`(()=>{const form=document.querySelector('[aria-label="Ziehungshistorie"] form'),inputs=form.querySelectorAll('input');window.setInput(inputs[0],'3');form.requestSubmit();})()`);
  assert.equal(await evaluate(`document.querySelectorAll('[aria-label="Ziehungshistorie"] form input').length`),1);
  assert.equal(await evaluate(`document.querySelectorAll('[role="dialog"]').length`),0);
  await new Promise(r=>setTimeout(r,100));
  assert.deepEqual(await evaluate(`(()=>{const r=window.fixtureView().live.state.run.rounds[0];return{position:r.draws[0].position,number:r.draws[0].number,latest:r.draws.at(-1).number,corrections:r.corrections.length};})()`),{position:1,number:3,latest:62,corrections:1});
  await evaluate(`window.openCall()`);await new Promise(r=>setTimeout(r,1600));assert.equal(await evaluate(`document.querySelector('[aria-label="Zahlenarbeitsfläche"] input').disabled`),false);
  assert.deepEqual(await evaluate(`(()=>{const history=[...document.querySelectorAll('details')].find(d=>d.querySelector('summary')?.textContent.includes('Historische manuelle Rufe'));return{oldControls:document.body.textContent.includes('Frühere Rufe klären'),readOnly:!!history&&!history.querySelector('input,button,form'),canFinish:![...document.querySelectorAll('button')].find(b=>b.textContent==='Runde abschließen').disabled};})()`),{oldControls:false,readOnly:true,canFinish:true});
  for(const [width,height] of [[390,844],[1280,720]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);await evaluate('window.showModeration()');await new Promise(r=>setTimeout(r,100));
   assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);await shot(width===390?'moderation-390':'moderation-return-1280');
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false},sessionId);
  const backgrounds=new Set<string>();
  for(let number=1;number<=10;number++){
   await evaluate(`window.showBoard(${number});document.fonts.ready`);await new Promise(r=>setTimeout(r,100));
   const measured=await evaluate(`(()=>{const stage=document.querySelector('[aria-label="Bingo-Präsentation"]'),bound=stage.getBoundingClientRect(),cells=[...stage.querySelectorAll('[data-number]')];return{count:cells.length,font:document.fonts.check('40px "Bingo Card Display"'),logos:[...stage.querySelectorAll('img')].every(i=>i.complete&&i.naturalWidth>0),fit:stage.dataset.fit,drawn:getComputedStyle(cells[0]).backgroundColor!==getComputedStyle(cells[40]).backgroundColor,latest:getComputedStyle(cells[19]).outlineStyle,inside:cells.every(c=>{const r=c.getBoundingClientRect();return r.left>=bound.left&&r.right<=bound.right&&r.top>=bound.top&&r.bottom<=bound.bottom}),errors:window.errors};})()`);
   assert.deepEqual(measured,{count:75,font:true,logos:true,fit:'fitted',drawn:true,latest:'solid',inside:true,errors:[]});await shot(`praesentation-runde-${String(number).padStart(2,'0')}`);
   const branding=await evaluate(`(()=>{const stage=document.querySelector('[aria-label="Bingo-Präsentation"]'),header=stage.querySelector('header'),logos=[...header.querySelectorAll('img')],status=header.querySelector('span').getBoundingClientRect();return{title:header.querySelector('strong').textContent,background:getComputedStyle(stage).backgroundColor,font:[header,header.querySelector('strong'),header.querySelector('span'),stage.querySelector('aside'),stage.querySelector('[data-current-panel]>span')].every(e=>getComputedStyle(e).fontFamily.includes('Bingo Card Display')),logos:logos.length===2&&logos[0].getAttribute('src').endsWith('/lovd-small-creme.png')&&logos[0].getBoundingClientRect().width===240&&logos[1].getBoundingClientRect().width===120&&logos.every(e=>getComputedStyle(e).objectFit==='contain'),separate:logos.every(e=>e.getBoundingClientRect().left>=status.right),currentDistinct:getComputedStyle(stage.querySelector('[data-state="current"]')).backgroundColor!==getComputedStyle(stage.querySelector('[data-state="drawn"]')).backgroundColor};})()`) as {title:string;background:string;font:boolean;logos:boolean;separate:boolean;currentDistinct:boolean};
   assert.equal(await evaluate(`document.querySelector('[aria-label="Ziehungsfortschritt"]').textContent`),'20/30');
   const colors=await evaluate(`(()=>{const e=document.querySelector('[data-state="unseen"]'),s=getComputedStyle(e);return [s.backgroundColor,s.color];})()`) as string[];
   const hex=(color:string)=>'#'+color.match(/\d+/g)!.slice(0,3).map(n=>Number(n).toString(16).padStart(2,'0')).join('');
   assert.ok(contrastRatio(hex(colors[0]),hex(colors[1]))>=4.5);
   assert.equal(branding.title,`Runde ${number}`);assert.equal(branding.font,true);assert.equal(branding.logos,true);assert.equal(branding.separate,true);assert.equal(branding.currentDistinct,true);backgrounds.add(branding.background);
  }
  assert.equal(backgrounds.size,7);
  await evaluate('window.showBoard(1,false,12);document.fonts.ready');await new Promise(r=>setTimeout(r,100));assert.equal(await evaluate(`document.querySelector('[aria-label="Ziehungsfortschritt"]').textContent`),'12/30');await shot('fortschritt-12-30');
  for(const [width,height] of [[1280,600],[1280,720],[1366,768],[1920,1080]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);
   await evaluate('window.showBoard(1,false,25);document.fonts.ready');await new Promise(r=>setTimeout(r,350));
   const geometry=await evaluate(`(()=>{const stage=document.querySelector('[aria-label="Bingo-Präsentation"]'),board=stage.querySelector('[aria-label="Alle Zahlen von 1 bis 75"]'),recent=stage.querySelector('aside'),rows=[...recent.querySelectorAll('li')],number=stage.querySelector('[data-current-number]').getBoundingClientRect();return{oneRow:rows.every(e=>Math.abs(e.getBoundingClientRect().top-rows[0].getBoundingClientRect().top)<1),order:rows.map(e=>Number(e.querySelector('span').textContent.split(' ')[0])),centered:Math.abs((stage.querySelector("[data-current-panel]").getBoundingClientRect().top+stage.querySelector("[data-current-panel]").getBoundingClientRect().bottom)/2-(board.getBoundingClientRect().top+board.getBoundingClientRect().bottom)/2)<1,noWrap:getComputedStyle(stage.querySelector("[data-current-number]")).whiteSpace==="nowrap",left:number.right<=board.getBoundingClientRect().left,below:recent.getBoundingClientRect().top>=board.getBoundingClientRect().bottom,fit:stage.dataset.fit,overflow:[stage,recent,...rows].some(e=>e.scrollWidth>e.clientWidth+1||e.scrollHeight>e.clientHeight+1)};})()`);
   assert.deepEqual(geometry,{oneRow:true,order:[25,24,23,22,21,20,19,18,17,16],centered:true,noWrap:true,left:true,below:true,fit:'fitted',overflow:false});await shot('raster-letzte10-'+width+'x'+height);
  }

  await evaluate('window.showBoard(1,false,20,true)');
  assert.ok((await evaluate(`document.querySelector('header').textContent`) as string).includes('Bingo bestätigt'));

  for(const count of [0,3,10,25]){await evaluate(`window.showBoard(1,false,${count});document.fonts.ready`);assert.equal(await evaluate(`document.querySelectorAll('aside[aria-label="Letzte 10"] li').length`),Math.min(10,count));}

  assert.equal(await evaluate(`(()=>{const e=new KeyboardEvent('keydown',{key:'+',code:'NumpadAdd',bubbles:true,cancelable:true});window.dispatchEvent(e);return e.defaultPrevented;})()`),false);
  assert.deepEqual(await evaluate(`(()=>{const footer=document.querySelector('aside[aria-label="Letzte 10"]'),rows=[...footer.querySelectorAll('li')];return{count:rows.length,label:footer.querySelector('h2').textContent,scroll:footer.scrollWidth>footer.clientWidth||footer.scrollHeight>footer.clientHeight,old:footer.textContent.includes('Moderator')};})()`),{count:10,label:'Letzte 10',scroll:false,old:false});
  for(const [width,height] of [[390,844],[1280,720]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);await evaluate('window.showBoard(1);document.fonts.ready');await new Promise(r=>setTimeout(r,100));
   assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);
   assert.equal(await evaluate(`document.querySelector('[aria-label="Bingo-Präsentation"]').dataset.fit`),width<640?'unreadable':'fitted');await shot(`presentation-${width}`);
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false},sessionId);
  await evaluate(`window.showBoard(2,true);document.fonts.ready`);await new Promise(r=>setTimeout(r,100));assert.equal(await evaluate(`document.querySelector('ol').getBoundingClientRect().top>=document.querySelector('[data-media-slot]').getBoundingClientRect().bottom`),true);assert.equal(await evaluate(`document.querySelector('[aria-label="Ziehungsfortschritt"]').textContent`),'20 von 30');assert.equal(await evaluate(`document.querySelector('[data-numeric-presentation]')===null`),true);assert.equal(await evaluate(`document.querySelector('header img').getAttribute('src')`),'/branding/lovd/lovd-stelp-creme-rgb.png');await shot('musik-bingo');
  for(const count of [0,1,2,3]){await evaluate(`window.showCeremony('prizes',${count})`);const text=await evaluate('document.body.innerText') as string;assert.equal(text.includes('Goldpreis'),count===3);assert.equal(text.includes('Silberpreis'),count>=2);assert.equal(text.includes('Bronzepreis'),count>=1);}
  await shot('preise-aufgedeckt');await evaluate(`window.showCeremony('raffle',2)`);await shot('abschlussverlosung');
  await evaluate(`window.showCompactFraming('prizes')`);assert.deepEqual(await evaluate(`({selectors:document.querySelectorAll('select').length,navigation:!!document.querySelector('[aria-label="Foliennavigation"]'),prizes:document.body.textContent.includes('Nächsten Preis aufdecken')})`),{selectors:0,navigation:true,prizes:true});
  await evaluate(`window.showCompactFraming('raffle')`);assert.equal(await evaluate(`document.body.textContent.includes('Abschlussziehung ankündigen')`),true);
  await evaluate('window.showOutroFromIntro(false)');assert.equal(await evaluate(`document.querySelector('[aria-label="Ablaufsteuerung"] h2').textContent`),'Outro');assert.equal(await evaluate(`document.querySelector('[aria-label="Foliennavigation"]')===null&&document.body.innerText.includes('noch Runden offen')`),true);
  await evaluate('window.showOutroFromIntro(true)');await evaluate(`[...document.querySelectorAll('button')].find(e=>e.textContent==='Outro anzeigen').click()`);await new Promise(r=>setTimeout(r,50));assert.deepEqual(await evaluate('window.lastCeremonyCommand'),{kind:'show',slide:'announcements',placement:'outro'});
  await evaluate('window.showLastRoundClosed()');assert.equal(await evaluate(`document.querySelector('[aria-label="Ablaufsteuerung"] h2').textContent`),'Outro');assert.equal(await evaluate(`document.body.innerText.includes('noch Runden offen')`),true);
  await evaluate(`[...document.querySelectorAll('button')].find(e=>e.textContent==='Abend abschließen und Outro anzeigen').click()`);assert.equal(await evaluate('window.savedCommands.length'),0);assert.equal(await evaluate(`document.querySelector('[role="dialog"]').textContent.includes('Dieser Durchlauf wird endgültig beendet')`),true);
  await evaluate(`[...document.querySelector('[role="dialog"]').querySelectorAll('button')].find(e=>e.textContent==='Bestätigen').click()`);await new Promise(r=>setTimeout(r,100));assert.equal(await evaluate('window.savedCommands.at(-1).command.kind'),'end');
  for(const scene of ['roundTitle','welcome','rules','announcements','calendar','booking','winner']){
   await evaluate(`window.showAudienceScene(${JSON.stringify(scene)});document.fonts.ready`);await new Promise(r=>setTimeout(r,80));
   const issues=await evaluate(`(()=>{const root=document.querySelector('[data-bingo-presentation]');if(root.dataset.sharedFixedSlide==='true'){const scope=root.querySelector('.presentation-template.presentation-readable[data-quiz-theme-version="1"]');return scope&&scope.querySelector('.presentation-stage')&&getComputedStyle(scope).fontFamily!=='"Bingo Audience Display", sans-serif'?[]:['Missing shared Quiz canvas'];}return [...root.querySelectorAll('*')].filter(e=>e.getClientRects().length&&!e.closest('svg,style,script')&&[...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())).map(e=>({text:e.textContent.slice(0,55),font:getComputedStyle(e).fontFamily})).filter(e=>!['Bingo Audience Display','Bingo Winner Display','Bingo Card Display'].some(f=>e.font.includes(f)));})()`);
   assert.deepEqual(issues,[],`Phil Gud audience font: ${scene}`);
   if(['roundTitle','winner'].includes(scene))assert.equal(await evaluate(`document.fonts.check('24px "Bingo Audience Display"')`),true);
   if(scene==='announcements'){assert.equal(await evaluate(`!!document.querySelector('[data-ceremony-slide="announcements"]')&&document.body.innerText.includes('Danke fürs Mitspielen!')&&!document.body.innerText.includes('Willkommen zum Bingoabend')`),true);await shot('outro-announcements-font');}
  }
  await evaluate('window.showModeration()');
  await evaluate(`document.querySelector('[aria-label="Rundennavigation"] button:last-child').click()`);
  assert.ok((await evaluate(`document.querySelector('[role="dialog"]').textContent`) as string).includes('10 von 30'));
  await shot('rundenwechsel-warnung');
  await evaluate(`[...document.querySelector('[role="dialog"]').querySelectorAll('button')].find(b=>b.textContent==='Abbrechen').click()`);
  assert.equal(await evaluate(`window.fixtureView().live.round.id`),'00000000-0000-4000-8000-000000000003');
  await evaluate(`document.querySelector('[aria-label="Rundennavigation"] button:last-child').click()`);
  await evaluate(`[...document.querySelector('[role="dialog"]').querySelectorAll('button')].find(b=>b.textContent==='Wechsel fortsetzen').click()`);await new Promise(r=>setTimeout(r,100));
  assert.equal(await evaluate(`window.fixtureView().live.round.id`),'00000000-0000-4000-8000-000000000005');
  assert.ok(await evaluate(`document.querySelector('[aria-label="Aktive Kartendecks"]').textContent.includes('B-001–B-080')`));
  assert.equal(await evaluate(`window.fixtureView().live.state.run.rounds[0].draws.length`),10);
  assert.equal(await evaluate(`window.fixtureView().live.state.presentation`),'ROUND_TITLE');
  await evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Runde starten').click()`);await new Promise(r=>setTimeout(r,100));
  assert.deepEqual(await evaluate(`(()=>{const publish=document.querySelector('button[aria-label="Zahl veröffentlichen"]'),link=document.querySelector('a[aria-label="Präsentation öffnen"]'),history=document.querySelector('[aria-label="Ziehungshistorie"] ol');return{publish:!!publish?.querySelector('svg')&&!!publish.title&&!publish.textContent,link:!!link?.querySelector('svg'),history:!history||history.scrollHeight<=history.clientHeight+1,noPencil:!document.querySelector('[aria-label="Ziehungshistorie"]').textContent.includes('✎'),outroLocked:!document.querySelector('[aria-label="Intro und Outro"]')};})()`),{publish:true,link:true,history:true,noPencil:true,outroLocked:true});
  await evaluate('window.showIntermission()');
  assert.equal(await evaluate(`document.querySelector('[aria-label="Kurze Pause"] h1').textContent`),'Kurze Pause');
  assert.equal(await evaluate(`[...document.querySelectorAll('[aria-label="Kurze Pause"] p')].at(-1).textContent`),'Als Nächstes: Runde 2 · Musikrunde');
  await evaluate('window.showModeration(true)');
  await evaluate(`document.querySelector('[aria-label="Rundennavigation"] button:last-child').click()`);
  const confirmRoundSwitch=`[...document.querySelector('[role="dialog"]').querySelectorAll('button')].find(b=>b.textContent==='Wechsel fortsetzen').click()`;
  await evaluate(confirmRoundSwitch);await new Promise(r=>setTimeout(r,100));
  assert.ok(await evaluate(`document.querySelector('main [role="status"]').textContent.includes('Rätselmedium fehlt')`));
  await evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent==='Runde 2 überspringen').click()`);
  await evaluate(confirmRoundSwitch);await new Promise(r=>setTimeout(r,100));
  assert.equal(await evaluate(`window.fixtureView().live.round.id`),'00000000-0000-4000-8000-000000000007');
  assert.equal(await evaluate(`window.fixtureView().live.state.run.rounds[0].draws.length`),10);
  await evaluate('window.showWinnerModeration()');
  for(const [place,ticket] of [[3,1],[2,2],[1,3]]){
   const start=`[...document.querySelectorAll('button')].find(b=>b.textContent==='Platz ${place} auslosen')`;
   assert.equal(await evaluate(`!!${start}.closest('[aria-label="Gewinnerrunde"]')&&!${start}.closest('aside')&&${start}.getBoundingClientRect().top<240`),true);await shot('v3-outro-place-'+place);
   await evaluate(`{const b=${start};b.click();b.click();}`);await new Promise(r=>setTimeout(r,120));assert.equal(await evaluate(`window.ceremonyCommands.filter(c=>c.kind==='winnerPlace'&&c.place===${place}).length`),1);
   const invalidBall=place===3?90:await evaluate('window.fixtureView().ceremony.winnerRound.history[0].number');
   await evaluate(`window.setInput(document.querySelector('[aria-label="Gewinnerrunde"] input'),String(${invalidBall}));document.querySelector('[aria-label="Gewinnerrunde"] form').requestSubmit()`);assert.equal(await evaluate(`window.ceremonyCommands.filter(c=>c.kind==='winnerDraw').length`),3-place);assert.equal(await evaluate(`!!document.querySelector('[aria-label="Gewinnerrunde"] [role=alert]')`),true);
   const ball=await evaluate(`window.fixtureView().ceremony.winnerRound.allocation.lots.find(lot=>lot.ticketNumber===${ticket}).balls[0]`);
   await evaluate(`window.setInput(document.querySelector('[aria-label="Gewinnerrunde"] input'),String(${ball}));document.querySelector('[aria-label="Gewinnerrunde"] form').requestSubmit()`);await new Promise(r=>setTimeout(r,120));
   assert.equal(await evaluate(`window.fixtureView().ceremony.winnerRound.results.length`),4-place);
   if(place===3){
    const saved=await evaluate('window.fixtureView().ceremony.winnerRound');
    await evaluate('window.persistWinnerFixture()');
    await call('Page.reload',{},sessionId);
    for(let i=0;i<200;i++){
     if(await evaluate('window.refreshedWinnerScene===true').catch(()=>false))break;
     await new Promise(resolve=>setTimeout(resolve,35));
    }
    assert.deepEqual(await evaluate('window.fixtureView().ceremony.winnerRound'),saved);
    assert.equal(await evaluate(`document.querySelector('[aria-label="Gewinnerrunde"]').innerText.includes('74 verfügbare Kugeln')`),true);
   }
  }
  assert.equal(await evaluate(`document.body.innerText.includes('Alle vorgesehenen Platzierungen veröffentlicht')`),true);await shot('v3-outro-complete');await evaluate('window.showModeration()');
  await evaluate('window.showPreparation()');
  assert.deepEqual(await evaluate(`(()=>{const intro=document.querySelector('section[aria-label="Intro"]'),outro=document.querySelector('section[aria-label="Outro"]'),round=document.querySelector('[data-round-id]');return{intro:!!(intro.compareDocumentPosition(round)&Node.DOCUMENT_POSITION_FOLLOWING),outro:!!(round.compareDocumentPosition(outro)&Node.DOCUMENT_POSITION_FOLLOWING),fields:document.querySelectorAll('textarea').length,links:[...document.querySelectorAll('a')].filter(a=>a.href.includes('/slides/')).map(a=>a.getAttribute('href').split('/').pop())};})()`),{intro:true,outro:true,fields:0,links:['intro','outro']});
  await shot('verwaltung-kompakt');
  await evaluate(`window.showEditor('outro')`);
  await evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Gewinnerrunde')).click()`);
  assert.equal(await evaluate(`document.querySelector('form label:not([hidden]) input[type=checkbox]').checked`),true);
  await shot('gewinnerrunde-konfiguration');
  await evaluate(`document.querySelector('form label:not([hidden]) input[type=checkbox]').click()`);
  assert.equal(await evaluate(`document.querySelector('form label:not([hidden]) input[type=checkbox]').checked`),false);
  await shot('gewinnerrunde-deaktiviert');
  await evaluate(`document.querySelector('form label:not([hidden]) input[type=checkbox]').click();[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Bekanntmachungen')).click()`);

  assert.equal(await evaluate(`document.querySelector('nav').querySelectorAll('button').length`),5);
  await evaluate(`(()=>{const input=document.querySelector('textarea[name=bekanntmachungen]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(input,'Nur im Outro');input.dispatchEvent(new Event('input',{bubbles:true}));})()`);
  await shot('outro-konfiguration');
  await evaluate(`document.querySelector('textarea[name="bekanntmachungen"]').closest('form').requestSubmit()`);await new Promise(r=>setTimeout(r,100));
  assert.equal(await evaluate(`window.fixtureView().ceremony.config.outro.announcements`),'Nur im Outro');
  assert.equal(await evaluate(`window.fixtureView().ceremony.config.welcome`),'Willkommen zum Bingoabend');
  assert.equal(await evaluate(`document.querySelector('textarea[name="bekanntmachungen"]').value`),'Nur im Outro');
  assert.equal(await evaluate(`document.body.innerText.includes('Slide gespeichert.')`),true);
  await evaluate('window.showPreparation()');
  for(const [width,height] of [[390,844],[1280,720]]){
   await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false},sessionId);
   await evaluate('window.showPreparation()');assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);await shot(`vorbereitung-${width}`);
   await evaluate(`window.showEditor('intro')`);assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'),true);await shot(`intro-editor-${width}`);
  }
  await call('Emulation.setDeviceMetricsOverride',{width:1920,height:1080,deviceScaleFactor:1,mobile:false},sessionId);
  await evaluate(`window.showEditor('intro');window.setInput(document.querySelector('input[name="wartetext"]'),'Nicht speichern')`);
  await evaluate(`[...document.querySelectorAll('nav button')].find(b=>b.textContent.includes('Begrüßung')).click()`);
  await evaluate(`[...document.querySelectorAll('nav button')].find(b=>b.textContent.includes('Wartebildschirm')).click()`);
  assert.equal(await evaluate(`document.querySelector('input[name="wartetext"]').value`),'Nicht speichern');
  assert.equal(await evaluate(`document.querySelector('a').textContent.trim()`),'Zurück zur Bingo-Vorbereitung');
  assert.equal(await evaluate(`window.fixtureView().ceremony.config.waiting`),'Schön, dass ihr da seid!');
  await evaluate('window.showPreparation()');
  await evaluate('window.scrollTo(0,0)');await new Promise(r=>setTimeout(r,150));
  await evaluate(`document.querySelector('[aria-label="Runde verschieben"]').focus()`);
  for(const key of ['Space','ArrowDown','Space']){await call('Input.dispatchKeyEvent',{type:'keyDown',key:key==='Space'?' ':key,code:key,windowsVirtualKeyCode:key==='Space'?32:40},sessionId);await call('Input.dispatchKeyEvent',{type:'keyUp',key:key==='Space'?' ':key,code:key,windowsVirtualKeyCode:key==='Space'?32:40},sessionId);await new Promise(r=>setTimeout(r,100));}
  await new Promise(r=>setTimeout(r,100));
  assert.equal(await evaluate(`window.prepCommands.at(-1)?.operation`),'reorderRounds');
  await evaluate('window.showPreparation()');
  assert.equal(await evaluate(`document.querySelector('[data-round-id]').getAttribute('data-round-id')`),'00000000-0000-4000-8000-000000000005');
  await shot('verwaltung-sortiert');
  const previousCommands=await evaluate('window.prepCommands.length');
  await evaluate(`window.confirm=()=>false;document.querySelector('button[aria-label="Runde A löschen"]').click()`);
  assert.equal(await evaluate('window.prepCommands.length'),previousCommands);
  await evaluate(`window.confirm=message=>{window.lastConfirmation=message;return true};document.querySelector('button[aria-label="Runde A löschen"]').click()`);
  assert.equal(await evaluate('window.prepCommands.at(-1)?.operation'),'removeRound');
  assert.equal(await evaluate('window.prepCommands.at(-1)?.roundId'),'00000000-0000-4000-8000-000000000003');
  assert.ok((await evaluate('window.lastConfirmation') as string).includes('Runde A wirklich löschen?'));

  await evaluate('window.showPixelControls()');
  for(const label of ['Stufe 3','Stufe 1','Originalbild anzeigen','Stufe 2']){
   await evaluate(`[...document.querySelectorAll('[aria-label="Pixelsteuerung"] button')].find(e=>e.textContent===${JSON.stringify(label)}).click()`);
   const selected=await evaluate(`(()=>{const buttons=[...document.querySelectorAll('[aria-label="Pixelsteuerung"] button')],active=buttons.find(e=>e.getAttribute('aria-pressed')==='true'),style=getComputedStyle(active);return {label:active.textContent,background:style.backgroundColor,underline:style.boxShadow,otherPink:buttons.filter(e=>e!==active).some(e=>getComputedStyle(e).backgroundColor===style.backgroundColor)}})()`) as {label:string;background:string;underline:string;otherPink:boolean};
   assert.equal(selected.label,label);assert.equal(selected.background,'rgb(246, 196, 220)');assert.match(selected.underline,/inset/);assert.equal(selected.otherPink,false);
   assert.equal(await evaluate('window.lastPixelCommand.drawId'),'00000000-0000-4000-8000-000000000100');
  }
  await shot('pixel-selected-control');await evaluate('window.showPixelControls(2,true)');assert.equal(await evaluate(`[...document.querySelectorAll('[aria-label="Pixelsteuerung"] button')].every(e=>e.disabled&&getComputedStyle(e).backgroundColor!=='rgb(246, 196, 220)')`),true);
  for(const dark of [true,false]){
   await evaluate(`window.showProfile(${dark})`);await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:1,y:1},sessionId);
   assert.deepEqual(await evaluate(`(()=>{const b=document.querySelector('.profile-menu-trigger');return {background:getComputedStyle(b).backgroundColor,arrow:getComputedStyle(b.querySelector('svg')).color,avatar:getComputedStyle(b.querySelector('div')).backgroundColor}})()`),{background:'rgb(0, 0, 0)',arrow:'rgb(255, 255, 255)',avatar:'rgb(246, 196, 220)'});
   assert.equal(await evaluate(`(async()=>{const b=document.querySelector('.profile-menu-trigger');b.click();for(let i=0;i<100&&b.getAttribute('aria-expanded')!=='true';i++)await new Promise(r=>setTimeout(r,10));return b.getAttribute('aria-expanded')==='true'&&b.parentElement.innerText.includes('Abmelden')})()`),true);
   await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape'},sessionId);assert.equal(await evaluate(`(async()=>{const b=document.querySelector('.profile-menu-trigger');for(let i=0;i<100&&b.getAttribute('aria-expanded')!=='false';i++)await new Promise(r=>setTimeout(r,10));return b.getAttribute('aria-expanded')})()`),'false');
   await shot(dark?'profile-dark-contrast':'profile-light-contrast');
  }
  assert.deepEqual(await evaluate('window.errors'),[]);
 }finally{socket?.close();browser.kill();if(browser.exitCode===null)await new Promise(r=>browser.once('exit',r));await new Promise<void>(r=>server.close(()=>r()));rmSync(profile,{recursive:true,force:true,maxRetries:10,retryDelay:100});}
});
function requireSeparator(){return process.platform==='win32'?'\\':'/';}
