import {contrastRatio} from '@/app/rendering/presentationTemplates/presentationTemplate';
import {isRoundColor} from '../roundColors';
import { createHash } from "node:crypto";
import { parseSharedDesign, type SharedDesign } from "@/app/rendering/sharedDesign/sharedDesign";
import { BingoPreparationError } from "./policy";
import { parseBingoPrint, type BingoPrint } from "@/app/bingo/preparation/bingoPrint";

export type EmbeddedAsset = { name: string; bytes: string; sha256: string };
type LegacyPrintSnapshot = { version: 1; title: string; roundLabel: string; design: SharedDesign; designHash: string; display: EmbeddedAsset; body: EmbeddedAsset; logo: EmbeddedAsset | null };
import { parseTermSet, type TermSet } from './termSet';
type SquareSnapshot = Omit<LegacyPrintSnapshot,"version"|"logo"> & {roundNumber?:number;roundInk?:string;version:2;settings:BingoPrint;logo:EmbeddedAsset;backLogos:EmbeddedAsset[]};
export type ModernPrintSnapshot = Omit<SquareSnapshot,'version'> & {version:3;text:EmbeddedAsset;terms:TermSet|null;codeFont?:EmbeddedAsset;wildcardHeading?:'Wildcard'};
export type ReferencePrintSnapshot = Omit<ModernPrintSnapshot,"version"> & {version:4;codeFont:EmbeddedAsset;templateSource?:{id:string;name:string}};
export type PrintSnapshot = LegacyPrintSnapshot | SquareSnapshot | ModernPrintSnapshot | ReferencePrintSnapshot;
export const sha256 = (bytes: Uint8Array | string) => createHash("sha256").update(bytes).digest("hex");
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") return `{${Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new Error("PRINT_VALUE_INVALID");
  return encoded;
}
export const designHash = (design: SharedDesign) => sha256(canonical(design));
export function asset(name: string, bytes: Uint8Array): EmbeddedAsset {
  return { name, bytes: Buffer.from(bytes).toString("base64"), sha256: sha256(bytes) };
}
function keys(value: unknown, expected: string): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value) && Object.keys(value).sort().join(",") === expected.split(",").sort().join(",");
}
function decodeAsset(value: unknown, kind: "font" | "logo"): EmbeddedAsset {
  if (!keys(value, "name,bytes,sha256") || typeof value.name !== "string" || !value.name || value.name.length > 150 || typeof value.bytes !== "string" || value.bytes.length > 4_000_000 || value.bytes.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(value.bytes) || typeof value.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(value.sha256)) throw new Error("PRINT_ASSET_INVALID");
  const bytes = Buffer.from(value.bytes, "base64");
  if (!bytes.length || bytes.toString("base64") !== value.bytes || sha256(bytes) !== value.sha256) throw new Error("PRINT_ASSET_CHECKSUM");
  if (kind === "logo" ? !bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) : !["00010000", "4f54544f", "774f4646", "774f4632"].includes(bytes.subarray(0, 4).toString("hex"))) throw new Error("PRINT_ASSET_FORMAT");
  return { name: value.name, bytes: value.bytes, sha256: value.sha256 };
}
export function parsePrintSnapshot(value: unknown): PrintSnapshot {
  try {
    const v4=!!value&&typeof value==='object'&&'version'in value&&value.version===4;
    const partner=!!value&&typeof value==='object'&&'version'in value&&value.version===3&&'settings'in value&&!!value.settings&&typeof value.settings==='object'&&'partnerBack'in value.settings&&value.settings.partnerBack===1;
    const hasSource=v4&&!!value&&typeof value==='object'&&Object.hasOwn(value,'templateSource');
    if(hasSource){const source=(value as Record<string,unknown>).templateSource;if(!keys(source,'id,name')||typeof source.id!=='string'||!/^[a-z0-9-]{1,64}$/.test(source.id)||typeof source.name!=='string'||!source.name.trim()||source.name.length>200)throw Error('PRINT_SOURCE');}
    const v3=v4||!!value&&typeof value==='object'&&'version'in value&&value.version===3;
    const v2=v3||!!value&&typeof value==='object'&&'version'in value&&value.version===2;
    const hasWildcardHeading=v3&&!!value&&typeof value==='object'&&Object.hasOwn(value,'wildcardHeading');
    if(hasWildcardHeading&&(value as Record<string,unknown>).wildcardHeading!=='Wildcard')throw Error('PRINT_WILDCARD_HEADING');
    const hasRound=v3&&!!value&&typeof value==='object'&&Object.hasOwn(value,'roundNumber');
    const roundNumber=hasRound?(value as Record<string,unknown>).roundNumber:undefined;
    const hasInk=hasRound&&Object.hasOwn(value as object,'roundInk');
    const roundInk=hasInk?(value as Record<string,unknown>).roundInk:undefined;
    if(hasInk&&!isRoundColor(roundInk))throw Error('PRINT_ROUND_INK');
    if(hasRound&&(!Number.isInteger(roundNumber)||Number(roundNumber)<1||Number(roundNumber)>10))throw Error('PRINT_ROUND');
    if (!keys(value, (v4?"version,title,roundLabel,design,designHash,display,body,logo,settings,backLogos,text,terms,codeFont"+(hasSource?",templateSource":""):v3?"version,title,roundLabel,design,designHash,display,body,logo,settings,backLogos,text,terms"+(partner?",codeFont":""):v2?"version,title,roundLabel,design,designHash,display,body,logo,settings,backLogos":"version,title,roundLabel,design,designHash,display,body,logo")+(hasRound?",roundNumber":"")+(hasInk?",roundInk":"")+(hasWildcardHeading?",wildcardHeading":"")) || (!v2&&value.version !== 1) || typeof value.title !== "string" || !value.title || value.title.length > 150 || typeof value.roundLabel !== "string" || !value.roundLabel || value.roundLabel.length > 80) throw new Error("PRINT_STRUCTURE");
    const design = parseSharedDesign(value.design);
    if (!design || value.designHash !== designHash(design)) throw new Error("PRINT_DESIGN");
    if (!v2 && (design.config.tokens.assets.logo === null) !== (value.logo === null)) throw new Error("PRINT_LOGO_REQUIRED");
    const common={...(hasInk?{roundInk:String(roundInk)}:{}),...(hasRound?{roundNumber:Number(roundNumber)}:{}),title:value.title,roundLabel:value.roundLabel,design,designHash:designHash(design),display:decodeAsset(value.display,'font'),body:decodeAsset(value.body,'font')};
    if(v2){const settings=parseBingoPrint(value.settings);if(!settings||canonical(settings)!==canonical(design.config.bingoPrint)||!Array.isArray(value.backLogos)||value.backLogos.length!==settings.backLogos.length)throw Error('PRINT_SETTINGS');if(hasInk&&contrastRatio(String(roundInk),settings.colors.back)<4.5)throw Error('PRINT_ROUND_CONTRAST');const square={...common,settings,logo:decodeAsset(value.logo,'logo'),backLogos:value.backLogos.map(v=>decodeAsset(v,'logo'))};if(v3){if(!settings.layout||settings.layout.version!==(v4?4:3))throw Error('PRINT_LAYOUT');const modern={...square,...(hasWildcardHeading?{wildcardHeading:'Wildcard' as const}:{}),text:decodeAsset(value.text,'font'),terms:value.terms===null?null:parseTermSet(value.terms),...(partner?{codeFont:decodeAsset(value.codeFont,'font')}:{})};return v4?{...modern,version:4,codeFont:decodeAsset(value.codeFont,'font'),...(hasSource?{templateSource:structuredClone(value.templateSource) as {id:string;name:string}}:{})}:{...modern,version:3};}if(settings.layout)throw Error('PRINT_LAYOUT_VERSION');return {...square,version:2};}
    return { ...common,version:1,logo:value.logo===null?null:decodeAsset(value.logo,'logo') };
  } catch { throw new BingoPreparationError("Das gespeicherte Druckdesign ist ungültig. Bitte die Administration informieren."); }
}
