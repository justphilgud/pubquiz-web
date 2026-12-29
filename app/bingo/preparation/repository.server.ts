import {attachCentralContent,contentRoundState} from '../content/links.server';
import {samePrintedCardTerms} from './cardTerms';
import {allocateCardCodes} from './numericCardCode.server';
import {MAX_BINGO_ROUNDS,roundColor} from "../roundColors";
import {WILDCARD_COLOR} from './cardSet';
import {instantiateRoundTemplate} from '../content/repository.server';
import { validateReferenceTerms } from './pdfReference.server';
import { validateModernTerms } from './pdfModern.server';
import { parseTermSet } from './termSet';
import { parsePrintSnapshot } from './printSnapshot';
import "server-only";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import type { Prisma } from "@/app/generated/prisma/client";
import { prisma } from "@/app/lib/prisma";
import { resolveSharedDesign } from "@/app/rendering/sharedDesign/sharedDesignRepository.server";
import { generateCard } from "../core/cards";
import { preparationContext as context } from "./access.server";
export { readExport } from "./readExport.server";
export { readPreparation, readCards } from "./readPreparation.server";
import { captureNewPrintSnapshot } from "./printAssets.server";
import { canonical, sha256 } from "./printSnapshot";
import { BingoPreparationError, denied, parseCommand } from "./policy";
import { resolveSelectedPrint,selectedPrintSource } from "./printTemplateRepository.server";

export async function writePreparation(userId: number, input: unknown) {
  const command = parseCommand(input);
  return prisma.$transaction(async tx => {
    const { game, series } = await context(tx, userId, command.gameId, true);
    if (game.eventreihe_id !== command.expectedSeriesId) throw new BingoPreparationError("Die Eventreihe wurde inzwischen geändert. Bitte neu laden; deine Eingaben bleiben erhalten.");
    const requestHash = sha256(canonical(command));
    if(command.operation==='generateEvening') {
      const [old]=await tx.$queryRaw<{request_hash:string}[]>`SELECT request_hash FROM pubquiz.bingo_print_jobs WHERE id=${command.requestId}::uuid AND game_id=${game.id}::uuid`;
      if(old){if(old.request_hash!==requestHash)throw new BingoPreparationError('Diese Druckanfrage wurde bereits mit anderen Angaben verwendet.');return {jobId:command.requestId,repeated:true};}
    }
    if (command.operation === "generate") {
      const existing = await tx.bingo_card_series.findUnique({ where: { game_id_request_id: { game_id: game.id, request_id: command.requestId } } });
      if (existing) {
        if (existing.request_hash !== requestHash) throw new BingoPreparationError("Diese Erzeugungsanfrage wurde bereits mit anderen Angaben verwendet.");
        return { seriesId: existing.id, repeated: true };
      }
    }
    const prep = await tx.bingo_preparations.upsert({ where: { game_id: game.id }, create: { game_id: game.id }, update: {} });
    if (prep.revision !== command.revision) throw new BingoPreparationError("Die Vorbereitung wurde inzwischen geändert. Bitte neu laden; deine Eingaben bleiben erhalten.");
    const round = "roundId" in command ? await tx.bingo_rounds.findFirst({ where: { id: command.roundId, game_id: game.id }, include: { series: { select: {series_id:true,series: { select: { id: true, code: true, card_count: true, origin_round_id: true } } } } } }) : null;
    if ("roundId" in command && !round) throw denied();
    const ranges=round?await tx.$queryRaw<{series_id:string;active_from:number|null;active_to:number|null}[]>`SELECT series_id,(to_jsonb(rs)->>'active_from')::int active_from,(to_jsonb(rs)->>'active_to')::int active_to FROM pubquiz.bingo_round_series rs WHERE round_id=${round.id}::uuid`:[];
    const range=(id:string)=>ranges.find(r=>r.series_id===id);
    const countFor=(s:{id:string;card_count:number})=>{const r=range(s.id);return r?.active_from!=null&&r.active_to!=null?r.active_to-r.active_from+1:s.card_count;};
    if(round&&(await tx.$queryRaw<{present:string|null}[]>`SELECT to_regclass('pubquiz.bingo_event_rounds')::text present`)[0].present){
      if((await tx.$queryRaw<{round_id:string}[]>`SELECT f.round_id FROM pubquiz.bingo_event_rounds f JOIN pubquiz.bingo_live_runs r ON r.id=f.run_id WHERE f.round_id=${round.id}::uuid AND f.game_id=${game.id}::uuid AND r.status IN ('RUNNING','PAUSED') LIMIT 1`).length)throw new BingoPreparationError("Diese Runde wurde bereits gestartet. Karten, Planung und Historie bleiben unverändert.");
    }
    let result: { seriesId?: string; jobId?:string;roundLabel?:string;roundTarget?:number; repeated?: boolean } = {};
    switch (command.operation) {
      case 'placeContent': {
        const [active]=await tx.$queryRaw<{n:number}[]>`SELECT count(*)::int n FROM pubquiz.bingo_live_runs WHERE game_id=${game.id}::uuid AND status IN ('RUNNING','PAUSED')`;
        if(active.n)throw new BingoPreparationError('Der Ablauf eines laufenden oder pausierten Abends bleibt unverändert. Vorgemerkten Content nach Ende des Durchlaufs einordnen.');
        const links=await tx.bingo_content_assignments.findMany({where:{game_id:game.id,template_id:command.templateId,detached_at:null}});
        if(!links.length)throw new BingoPreparationError('Content zuerst diesem Abend zuordnen.');
        const placed=links.filter(l=>l.round_id!==null);
        if(placed.length>1)throw new BingoPreparationError('Dieser Content ist mehrfach im Ablauf. Bitte die konkreten Rundenzuordnungen prüfen.');
        let movingId=placed[0]?.round_id;
        if(command.position===null){
          if(!movingId)break;
          const current=await tx.bingo_rounds.findUniqueOrThrow({where:{id:movingId}}),state=await contentRoundState(tx,movingId);
          const planned=await tx.bingo_event_round_plan.count({where:{round_id:movingId}});
          if(state.printed||state.historical||planned||current.issued_count!==null||await tx.bingo_issuance_changes.count({where:{round_id:movingId}}))throw new BingoPreparationError('Gedruckte Karten, Planung und Historie schützen diese Runde. Zurücknehmen ist gesperrt.');
          await tx.bingo_content_assignments.updateMany({where:{round_id:movingId},data:{round_id:null,detached_at:new Date(),revision:{increment:1}}});
          await tx.bingo_rounds.delete({where:{id:movingId}});
          if(!links.some(l=>l.round_id===null))await tx.bingo_content_assignments.create({data:{id:randomUUID(),template_id:command.templateId,game_id:game.id,template_revision:placed[0].template_revision}});
        }else if(!movingId){
          if(await tx.bingo_rounds.count({where:{game_id:game.id}})>=MAX_BINGO_ROUNDS)throw new BingoPreparationError('Höchstens zehn Runden pro Bingoabend.');
          const template=await instantiateRoundTemplate(tx,userId,game.id,command.templateId,game.eventreihe_id);
          const max=(await tx.bingo_rounds.aggregate({where:{game_id:game.id},_max:{position:true}}))._max.position??0;
          movingId=randomUUID();
          await tx.bingo_rounds.create({data:{id:movingId,game_id:game.id,position:max+1,label:template.label,planned_draws:template.target}});
          await attachCentralContent(tx,userId,game.id,movingId,command.templateId);
        }
        const rounds=await tx.bingo_rounds.findMany({where:{game_id:game.id},orderBy:{position:'asc'}});
        const ids=rounds.map(r=>r.id).filter(id=>id!==movingId||command.position===null);
        if(command.position!==null)ids.splice(Math.min(command.position-1,ids.length),0,movingId!);
        const wildcard=await tx.bingo_wildcard_series.findFirst({where:{game_id:game.id,scope:'FINAL'}});
        if(wildcard&&ids.at(-1)!==wildcard.round_id)throw new BingoPreparationError('Die Runde mit den Wildcards muss die letzte Runde bleiben.');
        const max=Math.max(0,...rounds.map(r=>r.position));
        for(const [index,id] of ids.entries())await tx.bingo_rounds.update({where:{id},data:{position:max+index+1}});
        for(const [index,id] of ids.entries())await tx.bingo_rounds.update({where:{id},data:{position:index+1}});
        break;
      }
      case 'generateEvening': {
        const rounds=await tx.bingo_rounds.findMany({where:{game_id:game.id},orderBy:{position:'asc'},include:{series:{select:{series_id:true,series:{select:{id:true,code:true,card_count:true,origin_round_id:true}}}}}});
        if(!rounds.length)throw new BingoPreparationError('Bitte zuerst Runden konfigurieren.');
        const [active]=await tx.$queryRaw<{n:number}[]>`SELECT count(*)::int n FROM pubquiz.bingo_live_runs WHERE game_id=${game.id}::uuid AND status IN ('RUNNING','PAUSED')`;
        if(active.n)throw new BingoPreparationError('Während eines laufenden oder pausierten Abends keine Sammelerzeugung. Bestehende Karten bleiben erhalten.');
        if(rounds.some(r=>r.strategy!=='NEW'))throw new BingoPreparationError('Für Sammelerzeugung müssen alle Runden ausdrücklich „Neue Karten je Runde“ verwenden. Vorhandene Zuordnungen bleiben erhalten.');
        await tx.$executeRaw`INSERT INTO pubquiz.bingo_print_jobs(id,game_id,request_hash,cards_per_round,created_by) VALUES(${command.requestId}::uuid,${game.id}::uuid,${requestHash},${command.count},${userId})`;
        for(const r of rounds) {
          const key=sha256(command.requestId+':'+r.id),requestId=`${key.slice(0,8)}-${key.slice(8,12)}-4${key.slice(13,16)}-a${key.slice(17,20)}-${key.slice(20,32)}`;
          const c={...command,operation:'generate' as const,roundId:r.id,requestId};
          const generated=await generateRound(tx,userId,game,series,r,c,sha256(canonical(c)));
          void generated;
          // All chunks share the root command hash; select by origin/hash, not timestamps.
          const chunks=await tx.bingo_card_series.findMany({where:{game_id:game.id,origin_round_id:r.id,request_hash:sha256(canonical(c))},select:{id:true},orderBy:{code:'asc'}});
          for(const chunk of chunks)await tx.$executeRaw`INSERT INTO pubquiz.bingo_print_job_items(job_id,game_id,round_id,series_id,round_position,round_label) VALUES(${command.requestId}::uuid,${game.id}::uuid,${r.id}::uuid,${chunk.id}::uuid,${r.position},${r.label})`;
        }
        result={jobId:command.requestId};break;
      }
      case "createRound": {
        if(await tx.bingo_wildcard_series.count({where:{game_id:game.id,scope:'FINAL'}}))throw new BingoPreparationError('Wildcards wurden bereits für die letzte Runde angelegt. Diese bleibt die letzte Runde; keine neue Runde dahinter anlegen.');
        if(await tx.bingo_rounds.count({where:{game_id:game.id}})>=MAX_BINGO_ROUNDS)throw new BingoPreparationError("Höchstens zehn Runden pro Bingoabend.");
        const max = (await tx.bingo_rounds.aggregate({ where: { game_id: game.id }, _max: { position: true } }))._max.position ?? 0;
        const template=command.templateId?await instantiateRoundTemplate(tx,userId,game.id,command.templateId,game.eventreihe_id):null;
        const newRoundId=randomUUID();
        await tx.bingo_rounds.create({ data: { id:newRoundId, game_id: game.id, position: max + 1, label: template?.label??`Runde ${max + 1}`, planned_draws:template?.target??30 } });
        if(template)await attachCentralContent(tx,userId,game.id,newRoundId,template.templateId);
        break;
      }
      case 'applyTemplate': {
        if(round!.series.length||round!.issued_count!==null||await tx.bingo_card_series.count({where:{origin_round_id:round!.id}})||await tx.bingo_issuance_changes.count({where:{round_id:round!.id}}))throw new BingoPreparationError('Diese Runde hat bereits Karten oder Ausgabehistorie. Zum Wechseln des Inhalts eine neue Runde anlegen.');
        if(await tx.bingo_content_assignments.count({where:{round_id:round!.id}}))throw new BingoPreparationError('Zentrale Zuordnung bitte im Content bearbeiten oder ausdrücklich entfernen.');
        const template=command.templateId?await instantiateRoundTemplate(tx,userId,game.id,command.templateId,game.eventreihe_id):null;
        const label=template?.label??round!.label,target=template?.target??round!.planned_draws;
        await tx.$executeRaw`UPDATE pubquiz.bingo_rounds SET label=${label},planned_draws=${target},term_snapshot=${template?.config?JSON.stringify(template.config):null}::jsonb WHERE id=${round!.id}::uuid AND game_id=${game.id}::uuid`;
        if(template)await attachCentralContent(tx,userId,game.id,round!.id,template.templateId);
        result={roundLabel:label,roundTarget:target};break;
      }
      case "saveRound": {
        if (command.strategy === "NEW" && round!.series.some(s => s.series.origin_round_id !== round!.id)) throw new BingoPreparationError("Für neue Karten zuerst die ausdrücklich zugeordneten fremden Serien entfernen.", "strategy");
        const count = round!.series.reduce((n, s) => n + countFor(s.series), 0);
        if (command.issued !== null && command.issued > count) throw new BingoPreparationError(`Es sind nur ${count} unterschiedliche Karten zugeordnet.`, "issued");
        await tx.bingo_rounds.update({ where: { id: round!.id }, data: { label: command.label, planned_draws: command.target, strategy: command.strategy, issued_count: command.issued, ...(command.color===undefined?{}:{presentation_color:command.color}) } });
        if (round!.issued_count !== command.issued) await tx.bingo_issuance_changes.create({ data: { id: randomUUID(), round_id: round!.id, actor_id: userId, previous_count: round!.issued_count, new_count: command.issued } });
        break;
      }
      case 'reorderRounds': {
        const rounds=await tx.bingo_rounds.findMany({where:{game_id:game.id},orderBy:{position:'asc'}});
        if(rounds.length!==command.roundIds.length||rounds.some(r=>!command.roundIds.includes(r.id)))throw denied();
        const wildcard=await tx.bingo_wildcard_series.findFirst({where:{game_id:game.id,scope:'FINAL'}});
        if(wildcard&&command.roundIds.at(-1)!==wildcard.round_id)throw new BingoPreparationError('Die Runde mit den Wildcards muss die letzte Runde bleiben.');
        const available=(await tx.$queryRaw<{present:string|null}[]>`SELECT to_regclass('pubquiz.bingo_live_runs')::text present`)[0].present;
        const active=available?(await tx.$queryRaw<{n:number}[]>`SELECT count(*)::int n FROM pubquiz.bingo_live_runs WHERE game_id=${game.id}::uuid AND status IN ('RUNNING','PAUSED')`)[0]:{n:0};
        if(active.n)throw new BingoPreparationError('Reihenfolge eines laufenden Abends bleibt unverändert.');
        const max=Math.max(...rounds.map(r=>r.position));
        for(const [index,id] of command.roundIds.entries())await tx.bingo_rounds.update({where:{id},data:{position:max+index+1}});
        for(const [index,id] of command.roundIds.entries())await tx.bingo_rounds.update({where:{id},data:{position:index+1}});
        break;
      }
      case "moveRound": {
        const adjacent = await tx.bingo_rounds.findFirst({ where: { game_id: game.id, position: command.direction === -1 ? { lt: round!.position } : { gt: round!.position } }, orderBy: { position: command.direction === -1 ? "desc" : "asc" } });
        if (!adjacent) throw new BingoPreparationError("Die Runde kann nicht weiter verschoben werden.");
        const wildcard=await tx.bingo_wildcard_series.findFirst({where:{game_id:game.id,scope:'FINAL'}});
        if(wildcard&&(wildcard.round_id===round!.id||wildcard.round_id===adjacent.id))throw new BingoPreparationError('Die Runde mit den Wildcards muss die letzte Runde bleiben.');
        const max = (await tx.bingo_rounds.aggregate({ where: { game_id: game.id }, _max: { position: true } }))._max.position!;
        await tx.bingo_rounds.update({ where: { id: round!.id }, data: { position: max + 1 } });
        await tx.bingo_rounds.update({ where: { id: adjacent.id }, data: { position: round!.position } });
        await tx.bingo_rounds.update({ where: { id: round!.id }, data: { position: adjacent.position } }); break;
      }
      case "removeRound": {
        const hasEvents=(await tx.$queryRaw<{present:string|null}[]>`SELECT to_regclass('pubquiz.bingo_event_round_plan')::text present`)[0].present;
        const references=hasEvents?(await tx.$queryRaw<{n:number}[]>`SELECT ((SELECT count(*) FROM pubquiz.bingo_event_round_plan WHERE round_id=${round!.id}::uuid)+(SELECT count(*) FROM pubquiz.bingo_live_runs WHERE round_id=${round!.id}::uuid))::int AS n`)[0].n:0;
        if(references)throw new BingoPreparationError('Die Runde ist in einem Durchlauf oder seiner Planung referenziert. Historie bleibt erhalten; Entfernen ist gesperrt.');
        if (round!.series.length || round!.issued_count !== null || await tx.bingo_card_series.count({ where: { origin_round_id: round!.id } }) || await tx.bingo_issuance_changes.count({ where: { round_id: round!.id } })) throw new BingoPreparationError("Runden mit Karten, Ausgabeangaben oder Historie können nicht gelöscht werden.");
        // Only an unused round reaches this branch. Retain the placement trace
        // without keeping a dangling reference to the deliberately removed slot.
        await tx.bingo_content_assignments.updateMany({where:{round_id:round!.id},data:{round_id:null,detached_at:new Date(),revision:{increment:1}}});
        await tx.bingo_rounds.delete({ where: { id: round!.id } }); break;
      }
      case "attach": case "detach": {
        const selected = await tx.bingo_card_series.findFirst({ where: { id: command.seriesId, game:{eventreihe_id:game.eventreihe_id,eventart:'BINGO'} } });
        if (!selected) throw denied();
        if (command.operation === "attach") {
          const selectedPrint=parsePrintSnapshot(selected.print_snapshot);
          if(!samePrintedCardTerms(round!.term_snapshot,(selectedPrint.version===3||selectedPrint.version===4)?selectedPrint.terms:null))throw new BingoPreparationError('Karten und Runde müssen dieselbe eingefrorene Begriffszuordnung verwenden.');
          if (round!.strategy === "NEW" && selected.origin_round_id !== round!.id) throw new BingoPreparationError("Bitte zuerst „Vorhandene Karten verwenden“ auswählen.");
          if(selected.game_id!==game.id&&await tx.bingo_wildcard_series.count({where:{series_id:selected.id}}))throw denied();
          if(command.from!==undefined&&command.to!==undefined){
            const [range]=await tx.$queryRaw<{n:number}[]>`SELECT count(*)::int n FROM pubquiz.bingo_cards WHERE series_id=${selected.id}::uuid AND coalesce(right(public_code,3)::int,ordinal) BETWEEN ${command.from} AND ${command.to}`;
            if(range.n!==command.to-command.from+1)throw new BingoPreparationError('Der Bereich liegt außerhalb des Kartensatzes oder enthält fehlende Kennungen.');
          }
          const existing=round!.series.find(s=>s.series_id===selected.id);
          if(existing){if((range(existing.series_id)?.active_from??null)!==(command.from??null)||(range(existing.series_id)?.active_to??null)!==(command.to??null))throw new BingoPreparationError('Die bestehende Zuordnung zunächst entfernen.');}
          else await tx.bingo_round_series.create({data:{round_id:round!.id,series_id:selected.id,game_id:game.id,...(command.from!==undefined?{active_from:command.from,active_to:command.to}:{})},select:{series_id:true}});
        } else {
          const remaining = round!.series.filter(s => s.series_id !== selected.id).reduce((n, s) => n + countFor(s.series), 0);
          if (round!.issued_count !== null && round!.issued_count > remaining) throw new BingoPreparationError("Die ausgegebene Gesamtmenge ist höher als die verbleibende Kartenmenge. Bitte zuerst die Ausgabeangabe korrigieren.");
          await tx.bingo_round_series.delete({ where: { round_id_series_id: { round_id: round!.id, series_id: selected.id } },select:{series_id:true} });
        } break;
      }
      case "generate": {
        result=await generateRound(tx,userId,game,series,round!,command,requestHash);break;
      }
    }
    await tx.bingo_preparations.update({ where: { game_id: game.id }, data: { revision: { increment: 1 } } });
    return result;
  }, { timeout: 30000 });
}


export async function generateRound(tx:Prisma.TransactionClient,userId:number,game:Prisma.game_draftsGetPayload<object>,series:Prisma.eventreihenGetPayload<object>,round:Prisma.bingo_roundsGetPayload<{include:{series:{select:{series_id:true;series:{select:{id:true;code:true;card_count:true;origin_round_id:true}}}}}}>,command:Extract<import('./policy').BingoCommand,{operation:'generate'}>,requestHash:string,wildcard=false,numericWildcard=false) {
        if (round.strategy !== "NEW") throw new BingoPreparationError("Diese Runde verwendet vorhandene Karten. Bitte eine Serie ausdrücklich zuordnen.");
        const snapshot=await generationSnapshot(tx,game,series,round,command.printLayout,wildcard,numericWildcard);
        const publicCodes=await allocateCardCodes(tx,game,round,command.count,wildcard);
        // Game lock serializes generation. Include existing game layouts, not just this request.
        const hashes=new Set((await tx.bingo_cards.findMany({where:{series:{game_id:game.id}},select:{layout_hash:true}})).map(card=>card.layout_hash));
        let firstSeriesId:string|undefined;
        for(let offset=0;offset<command.count;offset+=500){
          const count=Math.min(500,command.count-offset),seriesId=randomUUID(),code=`BG-${randomBytes(6).toString('hex').toUpperCase()}`;
          const cards:Prisma.bingo_cardsCreateManyInput[]=[];
          for(let attempt=0;cards.length<count&&attempt<count*20;attempt++){
            const card=generateCard(randomUUID(),()=>randomInt(0x100000000)/0x100000000),hash=sha256(canonical(card.cells));
            if(hashes.has(hash))continue;hashes.add(hash);const ordinal=cards.length+1;
            cards.push({id:card.id,series_id:seriesId,ordinal,public_code:publicCodes[offset+ordinal-1],printed_code:`${code}-${String(ordinal).padStart(4,'0')}`,cells:card.cells as Prisma.InputJsonValue,layout_hash:hash});
          }
          if(cards.length!==count)throw new BingoPreparationError('Es konnten nicht genug unterschiedliche Karten erzeugt werden. Es wurde keine Teilserie gespeichert.');
          // Root request is sufficient for atomic idempotence; derived IDs never escape this transaction.
          const suffix=sha256(command.requestId+':'+offset);
          const requestId=offset===0?command.requestId:`${suffix.slice(0,8)}-${suffix.slice(8,12)}-4${suffix.slice(13,16)}-a${suffix.slice(17,20)}-${suffix.slice(20,32)}`;
          await tx.bingo_card_series.create({data:{id:seriesId,game_id:game.id,origin_round_id:round.id,code,card_count:count,request_id:requestId,request_hash:requestHash,print_snapshot:snapshot as unknown as Prisma.InputJsonValue,created_by:userId}});
          await tx.bingo_cards.createMany({data:cards});
          if(!numericWildcard)await tx.bingo_round_series.create({data:{game_id:game.id,round_id:round.id,series_id:seriesId},select:{series_id:true}});
          firstSeriesId??=seriesId;
        }
        return {seriesId:firstSeriesId!,repeated:false};
}

export async function generationSnapshot(tx:Prisma.TransactionClient,game:Prisma.game_draftsGetPayload<object>,series:Prisma.eventreihenGetPayload<object>,round:Prisma.bingo_roundsGetPayload<object>,printLayout?:import('./printFormats').PrintLayout,wildcard=false,numericWildcard=false) {
        const terms=!numericWildcard&&round.term_snapshot!==null?parseTermSet(round.term_snapshot):null;
        if(terms?.version===2&&terms.special){const missing=terms.entries.find(e=>e.number<=75&&e.keepNumber);if(missing)throw new BingoPreparationError(`Kugel ${missing.number}: Kartenbegriff fehlt. Alle 75 Kartenbegriffe vor dem Druck festlegen; Medien können später ergänzt werden.`);}
        const design = (await resolveSharedDesign(tx, game.shared_design_template_id, series)).design;
        const settings=await resolveSelectedPrint(tx,design,series.bingo_print_config,game.bingo_print_config);
        if(printLayout)settings.layout={version:settings.layout?.version??3,textFont:settings.layout?.textFont??'ARIMO',...(settings.layout?.compactTerms?{compactTerms:true}:{}),...printLayout};
        const roundNumber=await tx.bingo_rounds.count({where:{game_id:game.id,position:{lte:round.position}}});
        const theme=roundColor(roundNumber,wildcard?WILDCARD_COLOR:round.presentation_color);
        settings.colors={...settings.colors,back:theme.background};
        settings.backLogos=['/branding/bingo-print/lovd-small-creme.png','/branding/bingo-print/phil-gud.png'];
        let snapshot = await captureNewPrintSnapshot(design, game.titel, round.label,settings,await selectedPrintSource(tx,game.bingo_print_config??series.bingo_print_config),roundNumber,theme.background);
        if(wildcard&&(snapshot.version===3||snapshot.version===4))snapshot=parsePrintSnapshot({...snapshot,wildcardHeading:'Wildcard'});
        if(terms){if(snapshot.version!==3&&snapshot.version!==4)throw new BingoPreparationError('Für Textkarten bitte ein neues V3-Druckformat auswählen.');snapshot=parsePrintSnapshot({...snapshot,terms});}
        validateModernTerms(snapshot);validateReferenceTerms(snapshot);
        return snapshot;
}
