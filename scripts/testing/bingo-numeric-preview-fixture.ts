import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {prisma} from '@/app/lib/prisma';
import {createBingoEvent} from '@/app/bingo/eventCreation.server';
import {readCardSet} from '@/app/bingo/preparation/cardSetRead.server';
import {writeCardSet} from '@/app/bingo/preparation/cardSetRepository.server';
import {writeRoundTerms} from '@/app/bingo/preparation/termRepository.server';
import {readPrintDesign,savePrintDesign} from '@/app/bingo/preparation/printDesignRepository.server';
import {systemPrintTemplates} from '@/app/bingo/preparation/printTemplates';
import {initialMatchingEntries,parseMatchingSet} from '@/app/bingo/preparation/matching';
import approved from '@/app/bingo/preparation/fixtures/bingloeckchen-approved-card-terms.json';

async function main(){
 assert.equal(process.env.DEPLOYMENT_ENV,'preview');assert.equal(process.env.DEPLOYMENT_BRANCH,'codex/bingo-pdf-numeric-wildcards');
 const url=new URL(process.env.DATABASE_URL!);assert.equal(url.pathname,'/bingo_evening_review');assert.ok(['ep-holy-term-baa881iq-pooler.c-8.eu-central-1.aws.neon.tech','ep-holy-term-baa881iq.c-8.eu-central-1.aws.neon.tech'].includes(url.hostname));
 const account=JSON.parse(process.env.BINGO_EVENING_ACCOUNTS!);assert.ok(account.email.endsWith('@example.invalid'));
 const user=await prisma.users.findUniqueOrThrow({where:{email:account.email}});
 const rows=await prisma.eventreihen.findMany({where:{slug:'bingo-evening-review'},select:{eventreihe_id:true}});
 // Reuse the already authorized synthetic account's existing Bingo context.
 const reference=await prisma.game_drafts.findFirst({where:{eventart:'BINGO',titel:{not:{startsWith:'PR205'}}},orderBy:{created_at:'asc'}});
 assert.ok(reference);const seriesId=rows[0]?.eventreihe_id??reference.eventreihe_id;
 const created=await createBingoEvent(user.id,{seriesId,title:`PR205 · 720 Karten und Zahlen-Wildcards · ${randomUUID().slice(0,8)}`,date:'2031-12-01',time:'19:00',roundCount:6,defaultSheets:10,requestId:randomUUID()});
 let view=await readCardSet(user.id,created.id);
 const settings=structuredClone(systemPrintTemplates().find(t=>t.id==='bingo-print-lovd-phil-gud')!.config.bingoPrint!);
 settings.layout={version:4,format:'SRA3_TWELVE',cardProfile:'A4_FOUR',textFont:'OSWALD'};
 const target={kind:'BINGO',id:created.id},design=await readPrintDesign(user.id,target);
 await savePrintDesign(user.id,{target,expectedStateHash:design.stateHash,config:settings});
 const themes=Object.values(approved);
 for(const [i,index] of [2,5].entries()){
  view=await readCardSet(user.id,created.id);
  const terms=parseMatchingSet({version:2,name:i===0?'Weihnachtsbingo':'Film und Musik',publication:'HIDDEN',special:{motto:i===0?'Weihnachten':'Film und Musik',delaySeconds:3,imageSeconds:20},entries:initialMatchingEntries({entries:themes[i].map(e=>({number:e.number,text:e.printed}))})});
  await writeRoundTerms(user.id,{gameId:created.id,roundId:view.rounds[index].id,revision:view.revision,config:terms});
 }
 view=await readCardSet(user.id,created.id);
 const plan={version:3,format:'SRA3',defaultSheets:10,rounds:view.rounds.map(r=>({id:r.id,selected:true,sheets:null})),wildcards:0};
 const first=await writeCardSet(user.id,{gameId:created.id,expectedSeriesId:seriesId,revision:view.revision,config:plan,requestId:randomUUID(),operation:'prepare'});
 view=await readCardSet(user.id,created.id);
 const second=await writeCardSet(user.id,{gameId:created.id,expectedSeriesId:seriesId,revision:view.revision,config:{...plan,wildcards:120},requestId:randomUUID(),operation:'prepare'});
 const final=await readCardSet(user.id,created.id);assert.ok(final.rounds.every(r=>r.stock===120));assert.equal(final.numericWildcardStock,120);
 mkdirSync('.artifacts/bingo-numeric-hosted',{recursive:true});
 writeFileSync('.artifacts/bingo-numeric-hosted/fixture.json',JSON.stringify({gameId:created.id,set720:first.setId,set840:second.setId,sha:process.env.DEPLOYMENT_SHA,rounds:final.rounds.map(r=>({id:r.id,special:r.special,stock:r.stock}))},null,2));
 console.info('Only synthetic PR205 fixture prepared: six times 120 cards, two themes, 120 numeric wildcards.');
}
void main().catch(()=>{console.error('BLOCKED: synthetic numeric wildcard fixture could not be prepared.');process.exitCode=1;}).finally(()=>prisma.$disconnect());
