import { parseTermSet } from './termSet';
import "server-only";
import { prisma } from "@/app/lib/prisma";
import { isGameId } from "@/app/games/gameDraft";
import { resolveSharedDesign } from "@/app/rendering/sharedDesign/sharedDesignRepository.server";
import { preparationContext as context } from "./access.server";
import { storedCard } from "./readExport.server";
import { designHash, parsePrintSnapshot } from "./printSnapshot";
import { CARD_PAGE_SIZE, ROUND_PAGE_SIZE, denied, type PreparationView } from "./policy";
import { shortCardCode } from "@/app/bingo/preparation/bingoPrint";
import { resolveSelectedPrint } from "./printTemplateRepository.server";

export async function readPreparation(userId: number, gameId: string, page = 1, seriesPage = 1, moderation = false): Promise<PreparationView> {
  return prisma.$transaction(async tx => {
    const { game, series } = await context(tx, userId, gameId);
    const prep = await tx.bingo_preparations.findUnique({ where: { game_id: gameId } });
    const rounds = await tx.bingo_rounds.findMany({ where: { game_id: gameId }, orderBy: { position: "asc" }, skip: (page - 1) * ROUND_PAGE_SIZE, take: ROUND_PAGE_SIZE,
      select: {id:true,position:true,presentation_color:true,label:true,planned_draws:true,strategy:true,issued_count:true,term_snapshot:!moderation,series: { select: {series_id:true,series: { select: { id: true, code: true, card_count: true, origin_round_id: true,game_id:true,print_snapshot:false } } } }, issuance_changes: { orderBy: [{ created_at: "desc" }, { id: "desc" }], take: 20, include: { actor: { select: { name: true } } } } } });
    const ranges=await tx.$queryRaw<{round_id:string;series_id:string;active_from:number|null;active_to:number|null}[]>`SELECT round_id,series_id,(to_jsonb(rs)->>'active_from')::int active_from,(to_jsonb(rs)->>'active_to')::int active_to FROM pubquiz.bingo_round_series rs WHERE game_id=${gameId}::uuid`;
    const range=(roundId:string,seriesId:string)=>ranges.find(r=>r.round_id===roundId&&r.series_id===seriesId);
    const count=(roundId:string,s:{id:string;card_count:number})=>{const r=range(roundId,s.id);return r?.active_from!=null&&r.active_to!=null?r.active_to-r.active_from+1:s.card_count;};
    const available = await tx.bingo_card_series.findMany({ where: { game_id: gameId }, orderBy: [{ created_at: "desc" }, { id: "asc" }], skip: (seriesPage - 1) * ROUND_PAGE_SIZE, take: ROUND_PAGE_SIZE,select:{id:true,code:true,card_count:true,origin_round_id:true,created_at:true} });
    const reusable=moderation?[]:await tx.bingo_card_series.findMany({where:{game_id:{not:gameId},game:{eventreihe_id:game.eventreihe_id,eventart:'BINGO'},wildcard:null},orderBy:[{created_at:"desc"},{id:"asc"}],select:{id:true,code:true,card_count:true,origin_round_id:true,created_at:true,game_id:true,game:{select:{titel:true}}}});
    const frozen=(await tx.$queryRaw<{present:string|null}[]>`SELECT to_regclass('pubquiz.bingo_event_rounds')::text present`)[0].present?await tx.$queryRaw<{round_id:string}[]>`SELECT f.round_id FROM pubquiz.bingo_event_rounds f JOIN pubquiz.bingo_live_runs r ON r.id=f.run_id WHERE f.game_id=${gameId}::uuid AND r.status IN ('RUNNING','PAUSED')`:[];
    const legacyTerms=moderation&&rounds.length?await tx.$queryRaw<{id:string;terms:unknown}[]>`SELECT id,CASE WHEN term_snapshot->>'version'='1' THEN term_snapshot ELSE NULL END AS terms FROM pubquiz.bingo_rounds WHERE game_id=${gameId}::uuid AND id=ANY(${rounds.map(r=>r.id)}::uuid[])`:[];
    // Project metadata in PostgreSQL: frozen font/image bytes never cross this read boundary.
    const ids=[...new Set([...available.map(s=>s.id),...reusable.map(s=>s.id),...rounds.flatMap(r=>r.series.map(s=>s.series.id))])];
    const printRows=ids.length?await tx.$queryRaw<{id:string;version:number;name:string;design_hash:string}[]>`
      SELECT id,(print_snapshot->>'version')::int AS version,
        coalesce(print_snapshot->'templateSource'->>'name',print_snapshot->'design'->>'name') AS name,
        print_snapshot->>'designHash' AS design_hash
      FROM pubquiz.bingo_card_series WHERE id=ANY(${ids}::uuid[])`:[];
    if(!moderation && ids.length) {
      // Preparation/export entry keeps its existing complete snapshot validation.
      const originals=await tx.$queryRaw<{print_snapshot:unknown}[]>`SELECT print_snapshot FROM pubquiz.bingo_card_series WHERE id=ANY(${ids}::uuid[])`;
      originals.forEach(s=>parsePrintSnapshot(s.print_snapshot));
    }
    const printMetadata=(id:string)=>{const value=printRows.find(s=>s.id===id);if(!value||![1,2,3,4].includes(value.version)||typeof value.name!=="string"||typeof value.design_hash!=="string")throw denied();return value;};
    let currentHash: string | null = null;
    let printLayout: PreparationView['printLayout'];
    try {const d=(await resolveSharedDesign(tx,game.shared_design_template_id,series)).design;d.config.bingoPrint=await resolveSelectedPrint(tx,d,series.bingo_print_config,game.bingo_print_config);currentHash=designHash(d);const l=d.config.bingoPrint.layout;if(l)printLayout={format:l.format,...(l.cardProfile?{cardProfile:l.cardProfile}:{})};} catch { /* Old exports remain usable independently of the current template. */ }
    const contentLinks=await tx.bingo_content_assignments.findMany({where:{game_id:gameId,detached_at:null},select:{round_id:true,template_id:true,template:{select:{name:true}}}});
    const templates=moderation?[]:await tx.$queryRaw<{id:string;name:string;target:number;special:boolean}[]>`SELECT id,name,planned_draws AS target,config IS NOT NULL AS special FROM pubquiz.bingo_round_templates WHERE eventreihe_id=${game.eventreihe_id} ORDER BY name,id`;
    return { contentReferences:moderation?[]:contentLinks.filter(l=>l.round_id===null&&!contentLinks.some(p=>p.template_id===l.template_id&&p.round_id!==null)).map(l=>({id:l.template_id,name:l.template.name})),templates,printLayout,termSets:moderation?[]:(await tx.bingo_term_sets.findMany({where:{game_id:gameId},select:{id:true,config:true,created_at:true},orderBy:{created_at:'desc'}})).map(s=>({id:s.id,config:parseTermSet(s.config),createdAt:s.created_at.toISOString()})),gameId, title: game.titel, seriesId: game.eventreihe_id, revision: prep?.revision ?? 0, archived: series.ist_archiviert||!!game.archived_at,
      page, seriesPage, roundCount: await tx.bingo_rounds.count({ where: { game_id: gameId } }), seriesCount: await tx.bingo_card_series.count({ where: { game_id: gameId } }),
      rounds: rounds.map(r => ({contentTemplateId:contentLinks.find(l=>l.round_id===r.id)?.template_id,contentName:contentLinks.find(l=>l.round_id===r.id)?.template.name,color:r.presentation_color, terms:moderation?(legacyTerms.find(t=>t.id===r.id)?.terms?parseTermSet(legacyTerms.find(t=>t.id===r.id)!.terms):null):r.term_snapshot==null?null:parseTermSet(r.term_snapshot),locked:frozen.some(f=>f.round_id===r.id), id: r.id, position: r.position, label: r.label, target: r.planned_draws, strategy: r.strategy as "NEW" | "EXISTING", issued: r.issued_count,
        cardCount: r.series.reduce((n,s)=>n+(count(r.id,s.series)),0), series:r.series.map(s=>({id:s.series_id,code:s.series.code,gameId:s.series.game_id,stockCount:s.series.card_count,count:count(r.id,s.series),from:range(r.id,s.series_id)?.active_from??undefined,to:range(r.id,s.series_id)?.active_to??undefined,duplex:printMetadata(s.series.id).version!==1})),
        history: r.issuance_changes.map(h => ({ actor: h.actor.name ?? "Benutzer", at: h.created_at.toISOString(), before: h.previous_count, after: h.new_count })) })),
      reusable:reusable.map(s=>{const snapshot=printMetadata(s.id);return {id:s.id,code:s.code,count:s.card_count,originRoundId:s.origin_round_id,createdAt:s.created_at.toISOString(),designName:snapshot.name,olderDesign:snapshot.design_hash!==currentHash,gameId:s.game_id,originTitle:s.game.titel};}),
      available: available.map(s => { const snapshot = printMetadata(s.id); return { id: s.id, code: s.code, count: s.card_count, originRoundId: s.origin_round_id, createdAt: s.created_at.toISOString(), designName: snapshot.name, olderDesign: snapshot.design_hash !== currentHash }; }) };
  }, { isolationLevel: "RepeatableRead" });
}

export async function readCards(userId: number, gameId: string, seriesId: string, page = 1, search = "", version=1) {
  if (!isGameId(seriesId)) throw denied();
  return prisma.$transaction(async tx => {
    await context(tx, userId, gameId);
    const series = await tx.bingo_card_series.findFirst({ where: { id: seriesId, game_id: gameId },include:{wildcard:true,short_label:true,print_versions:{orderBy:{version:'desc'},select:{version:true,created_at:true,actor:{select:{name:true}}}}} });
    if (!series) throw denied();
    const ordinals=series.short_label?Array.from({length:series.card_count},(_,i)=>i+1).filter(n=>shortCardCode(series.short_label!.prefix,n,Boolean(series.wildcard)).toLowerCase().includes(search.toLowerCase())):[];
    const where = { series_id: series.id,OR:[{public_code:{contains:search,mode:'insensitive' as const}},{printed_code:{contains:search,mode:'insensitive' as const}},{ordinal:{in:ordinals}}] };
    const rows = await tx.bingo_cards.findMany({ where, orderBy: { ordinal: "asc" }, skip: (page - 1) * CARD_PAGE_SIZE, take: CARD_PAGE_SIZE });
    if(!Number.isSafeInteger(version)||version<1)throw denied();const historical=version===1?null:await tx.bingo_print_versions.findUnique({where:{series_id_version:{series_id:series.id,version}},select:{snapshot:true}});if(version!==1&&!historical)throw denied();
    return {wildcard:Boolean(series.wildcard),code:series.code,count:await tx.bingo_cards.count({where}),total:series.card_count,version,versions:[{version:1,at:series.created_at.toISOString(),actor:'Ursprüngliche Erzeugung'},...series.print_versions.map(v=>({version:v.version,at:v.created_at.toISOString(),actor:v.actor.name??'Benutzer'}))],snapshot:parsePrintSnapshot(historical?.snapshot??series.print_snapshot),cards:rows.map(r=>({...storedCard(r),shortCode:series.short_label?shortCardCode(series.short_label.prefix,r.ordinal,Boolean(series.wildcard),r.public_code):undefined}))};
  }, { isolationLevel: "RepeatableRead" });
}
