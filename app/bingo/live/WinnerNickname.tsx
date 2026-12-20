'use client';
import {useRef,useState} from 'react';
import styles from './EventModerationPanel.module.css';
export default function WinnerNickname({name,onSave,disabled}:{name:string;onSave:(name:string)=>Promise<string|null>;disabled:boolean}){
 const inflight=useRef(false);
 const [draft,setDraft]=useState<string|null>(null),[pending,setPending]=useState(false),[error,setError]=useState('');
 return <form className={styles.nicknameForm} aria-label="Gewinnername" onSubmit={async e=>{e.preventDefault();if(inflight.current||pending||disabled||draft===null||draft===name)return;inflight.current=true;setPending(true);try{const message=await onSave(draft??name);setError(message??'');if(!message)setDraft(null);}catch{setError('Name nicht bestätigt gespeichert. Bitte erneut laden.');}finally{inflight.current=false;setPending(false);}}}><label>Name<input maxLength={80} value={draft??name} disabled={disabled||pending} onChange={e=>setDraft(e.target.value)}/></label><button disabled={disabled||pending||draft===null||draft===name} aria-label="Name speichern">Speichern</button>{error&&<p role="alert">{error}</p>}</form>;
}
