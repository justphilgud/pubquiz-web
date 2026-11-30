'use client';
import styles from './EventModerationPanel.module.css';
export type NumericCodeContext={year:number;month:number;evening:number;round_number:number};
export function numericCheckCode(context:NumericCodeContext,number:string,wildcard:boolean){return [String(context.year%100).padStart(2,'0'),String(context.month).padStart(2,'0'),context.evening,wildcard?'00':String(context.round_number).padStart(2,'0'),number].join('-');}
export default function CardCodeFields({context,wildcard,disabled}:{context:NumericCodeContext;wildcard:boolean;disabled:boolean}){
 const fields=[['Jahr',String(context.year%100).padStart(2,'0')],['Monat',String(context.month).padStart(2,'0')],['Abend',String(context.evening)],['Runde',wildcard?'00':String(context.round_number).padStart(2,'0')]];
 return <span className={styles.codeContext}>{fields.map(([label,value])=><label key={label} className="!flex-none !w-auto"><span className="text-xs">{label}</span><input aria-label={label} readOnly disabled={disabled} value={value} className="!w-14 !min-w-0"/></label>)}</span>;
}
