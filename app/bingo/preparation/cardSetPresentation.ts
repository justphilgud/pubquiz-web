import {editablePlan,planFormat,wildcardCount,type PrintPlan} from './cardSet';
import {sheetCapacity,type CardSetFormat} from './cardSetGeometry';
import type {CardSetManifest} from './cardSetManifest';

/** A visible proposal only. Stored plans and frozen print sets are never rewritten. */
export function wholeSheetPlan(config:PrintPlan){
 const plan=editablePlan(config);
 return plan.version===3?{...plan,wildcards:Math.ceil(plan.wildcards/sheetCapacity(plan.format))*sheetCapacity(plan.format)}:plan;
}
export function changeCardSetFormat(config:ReturnType<typeof wholeSheetPlan>,format:CardSetFormat){
 return config.version===3?{...config,format,wildcards:config.wildcards/sheetCapacity(config.format)*sheetCapacity(format)}:{...config,format};
}
/** Describe the frozen contents, not today's possibly renamed/reordered rounds. */
export function cardSetContents(manifest:CardSetManifest){
 return manifest.sections.map(s=>({label:s.label,cards:s.cardIds.length,wildcard:s.wildcard}));
}
export function cardSetFilename(manifest:CardSetManifest,setId:string){
 const slug=manifest.title.toLowerCase().replaceAll('ä','ae').replaceAll('ö','oe').replaceAll('ü','ue').replaceAll('ß','ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,60)||'abend';
 const rounds=manifest.sections.filter(s=>!s.wildcard).map(s=>/^Runde (\d+):/.exec(s.label)?.[1]??(s.snapshot.version>=3&&'roundNumber'in s.snapshot?s.snapshot.roundNumber:undefined)).filter(n=>n!==undefined);
 const wildcardCards=manifest.sections.filter(s=>s.wildcard).reduce((sum,s)=>sum+s.cardIds.length,0);
 const cards=manifest.sections.reduce((sum,s)=>sum+s.cardIds.length,0);
 const format=manifest.version===1?'SRA3':manifest.format;
 return `bingo-${slug}${rounds.length?`-runden-${rounds.join('-')}`:''}${wildcardCards?`-plus-${wildcardCards}-wildcards`:''}-${cards}-karten-${format.toLowerCase()}-${setId.slice(0,8).toLowerCase()}.pdf`;
}


/** A single frozen themed side and a numeric side, with complete pairs of cards. */
export function cardSetDuplexSections(sections: CardSetManifest['sections']) {
 const [first, second] = sections;
 if (sections.length !== 2 || first.roundId === second.roundId ||
     first.cardIds.length !== second.cardIds.length || first.cardIds.length < 2 || first.cardIds.length % 2 ||
     sections.some(s => s.wildcard || (s.snapshot.version !== 3 && s.snapshot.version !== 4))) return null;
 const front = sections.findIndex(s => 'terms' in s.snapshot && s.snapshot.terms != null);
 const back = sections.findIndex(s => 'terms' in s.snapshot && s.snapshot.terms == null);
 return front < 0 || back < 0 ? null : {front, back};
}

export const wildcardSheets=(config:PrintPlan)=>wildcardCount(config)/sheetCapacity(planFormat(config));
