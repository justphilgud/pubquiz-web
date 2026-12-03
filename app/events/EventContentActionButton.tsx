import type {ButtonHTMLAttributes} from 'react';
import {DocumentDuplicateIcon,PencilSquareIcon} from '@heroicons/react/24/outline';
/** Same sizes/tones as the existing Quiz prepare/copy actions. */
export function EventContentActionButton({kind,label,className='',...props}:ButtonHTMLAttributes<HTMLButtonElement>&{kind:'edit'|'copy';label:string}){
 const Icon=kind==='edit'?PencilSquareIcon:DocumentDuplicateIcon;
 return <button type="button" title={label} aria-label={label} className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl ${kind==='edit'?'bg-slate-900 p-2 text-white':'border border-slate-300 bg-white p-2 text-slate-700 shadow-sm transition hover:bg-slate-50'} disabled:cursor-not-allowed disabled:opacity-50 ${className}`} {...props}><Icon aria-hidden="true" className="h-5 w-5"/></button>;
}
