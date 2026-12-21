import {resolveBingoParams} from '@/app/bingo/routeId.server';
import Link from '@/app/bingo/BingoLink';
import {ArrowLeftIcon} from '@heroicons/react/24/outline';
import styles from '../../matching/MatchingEditor.module.css';
import {redirect,notFound} from 'next/navigation';
import AppHeader from '@/app/components/AppHeader';
import {requireActor} from '@/app/lib/permissions';
import {readMatchingEditor} from '../../matching/repository.server';
import MatchingEditor from '../../matching/MatchingEditor';
export default async function Page({params,searchParams}:{params:Promise<{gameId:string}>;searchParams:Promise<{round?:string}>}){
 const {actor}=await requireActor(),{gameId}=await resolveBingoParams(params),{round}=await searchParams;if(!round)notFound();
 const data=await readMatchingEditor(actor.userId,gameId,round).catch(()=>notFound());
 if(data.centralTemplateId&&data.centralAccess)redirect(`/bingo/content/${data.centralTemplateId}`);
 return <><AppHeader/><main className="mx-auto max-w-7xl space-y-5 px-4 py-8"><header className={styles.pageHeader}><Link href={`/bingo/${gameId}/vorbereitung`}><ArrowLeftIcon aria-hidden="true"/>Runden vorbereiten</Link><h1>Matching-Tabelle</h1><p>{data.title} · {data.label}</p></header>{!data.current&&!data.locked&&!data.printed&&<Link href={`/bingo/${gameId}/import?round=${round}`} className="inline-block rounded-lg border px-4 py-3 font-medium">Excel-Datei und Medienordner importieren</Link>}<MatchingEditor data={data}/></main></>;
}
