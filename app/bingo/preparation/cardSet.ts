import {isGameId} from '@/app/games/gameDraft';
import {BingoPreparationError} from './policy';
import {CARD_SET_FORMATS,sheetCapacity,type CardSetFormat} from './cardSetGeometry';
export const CARD_SET_LIMIT=1000;
export const WILDCARD_COLOR='#062C3D';
export type CardSetConfig={version:1;defaultCount:number;rounds:{id:string;selected:boolean;count:number|null}[];wildcards:number};
export type SheetConfig={version:2;format:CardSetFormat;defaultSheets:number;rounds:{id:string;selected:boolean;sheets:number|null}[];wildcardSheets:number};
export type NumericWildcardConfig=Omit<SheetConfig,'version'|'wildcardSheets'>&{version:3;wildcards:number};
export type PrintPlan=CardSetConfig|SheetConfig|NumericWildcardConfig;
export function cardQuantity(value:unknown,zero=false):number{
 if(!Number.isSafeInteger(value)||Number(value)<(zero?0:1)||Number(value)>CARD_SET_LIMIT)throw new BingoPreparationError(`Bitte ${zero?'0':'1'} bis ${CARD_SET_LIMIT} Karten angeben.`);
 return Number(value);
}
export function sheetQuantity(value:unknown,format:CardSetFormat,zero=false):number{
 const max=Math.floor(999/sheetCapacity(format));
 if(!Number.isSafeInteger(value)||Number(value)<(zero?0:1)||Number(value)>max)throw new BingoPreparationError(`Bitte ${zero?'0':'1'} bis ${max} ganze Druckbögen angeben (höchstens 999 Karten).`);
 return Number(value);
}
export function parseCardSetConfig(value:unknown):PrintPlan{
 if(!value||typeof value!=='object'||Array.isArray(value))throw new BingoPreparationError('Ungültiger Kartensatz.');
 const r=value as Record<string,unknown>,v2=r.version===2||r.version===3;
 if(Object.keys(r).sort().join()!==(r.version===3?'defaultSheets,format,rounds,version,wildcards':v2?'defaultSheets,format,rounds,version,wildcardSheets':'defaultCount,rounds,version,wildcards')||(!v2&&r.version!==1)||!Array.isArray(r.rounds)||r.rounds.length>10)throw new BingoPreparationError('Ungültige Rundenauswahl.');
 if(v2&&(!Object.hasOwn(CARD_SET_FORMATS,String(r.format))))throw new BingoPreparationError('Bitte SRA3 oder DIN A4 auswählen.');
 const format=r.format as CardSetFormat,ids=new Set<string>();
 if(r.version===3&&r.wildcards===1000)throw new BingoPreparationError('Höchstens 999 Wildcards pro Abend.');
 const rounds=r.rounds.map(entry=>{
  if(!entry||typeof entry!=='object'||Array.isArray(entry))throw new BingoPreparationError('Ungültige Runde.');
  const e=entry as Record<string,unknown>;
  if(Object.keys(e).sort().join()!==(v2?'id,selected,sheets':'count,id,selected')||!isGameId(e.id)||ids.has(e.id)||typeof e.selected!=='boolean')throw new BingoPreparationError('Runden bitte genau einmal auswählen.');
  ids.add(e.id);const n=v2?e.sheets:e.count;
  return {id:e.id,selected:e.selected,count:n===null?null:v2?sheetQuantity(n,format):cardQuantity(n)};
 });
 const sheets={format,defaultSheets:v2?sheetQuantity(r.defaultSheets,format):1,rounds:rounds.map(({count,...rest})=>({...rest,sheets:count}))};
 return r.version===3?{version:3,...sheets,wildcards:cardQuantity(r.wildcards,true)}:v2?{version:2,...sheets,wildcardSheets:sheetQuantity(r.wildcardSheets,format,true)}:{version:1,defaultCount:cardQuantity(r.defaultCount),rounds,wildcards:cardQuantity(r.wildcards,true)};
}
export function planFormat(config:PrintPlan):CardSetFormat{return config.version!==1?config.format:'SRA3';}
export function wildcardCount(config:PrintPlan){return config.version===2?config.wildcardSheets*sheetCapacity(config.format):config.wildcards;}
/** Legacy plans stay untouched. This is an explicitly displayed proposal, saved only by user action. */
export function sheetProposal(config:CardSetConfig|SheetConfig):SheetConfig{
 if(config.version===2)return config;
 return {version:2,format:'SRA3',defaultSheets:Math.min(83,Math.ceil(config.defaultCount/12)),rounds:config.rounds.map(r=>({id:r.id,selected:r.selected,sheets:r.count===null?null:Math.min(83,Math.ceil(r.count/12))})),wildcardSheets:Math.min(83,Math.ceil(config.wildcards/12))};
}
/** Explicit new scope; legacy plans with existing wildcard quantities keep their meaning. */
export function editablePlan(config:PrintPlan):SheetConfig|NumericWildcardConfig{
 if(config.version===3)return config;
 const sheets=sheetProposal(config);if(wildcardCount(config))return sheets;
 const {wildcardSheets:_,...rest}=sheets;void _;
 return {...rest,version:3,wildcards:0};
}
export function cardSetSummary(config:PrintPlan){
 const sections=config.rounds.filter(r=>r.selected).map(r=>({id:r.id,count:config.version===1?(r as CardSetConfig['rounds'][number]).count??config.defaultCount:((r as SheetConfig['rounds'][number]).sheets??config.defaultSheets)*sheetCapacity(config.format)}));
 const wildcards=wildcardCount(config),capacity=sheetCapacity(planFormat(config));
 return {sections,cards:sections.reduce((sum,s)=>sum+s.count,wildcards),pages:sections.reduce((sum,s)=>sum+2*Math.ceil(s.count/capacity),wildcards?2*Math.ceil(wildcards/capacity):0)};
}
