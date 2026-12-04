 'use client';
import {useState,useTransition} from 'react';
import {useBingoRouter as useRouter} from '@/app/bingo/BingoLink';
import {Button} from '@/components/ui';
import {archiveBingo} from './actions';
export default function ArchiveGameButton({gameId,updatedAt,archived}:{gameId:string;updatedAt:string;archived:boolean}){
 const router=useRouter(),[pending,start]=useTransition(),[message,setMessage]=useState('');
 return <div><Button variant="secondary" disabled={pending} onClick={()=>{
  if(!window.confirm(archived?'Diesen Bingoabend wiederherstellen?':'Diesen Bingoabend archivieren? Karten und Historie bleiben erhalten. Öffentliche zukünftige Termine verschwinden wie bei PubQuiz aus den Kalenderfeeds; die öffentliche Freigabe selbst bleibt gespeichert.'))return;
  start(async()=>{try{const result=await archiveBingo({gameId,updatedAt,archived:!archived});if(!result.success)setMessage(result.message);else router.refresh();}catch{setMessage('Archivierung nicht bestätigt. Bitte neu laden.');}});
 }}>{archived?'Wiederherstellen':'Archivieren'}</Button>{message&&<p role="alert">{message}</p>}</div>;
}
