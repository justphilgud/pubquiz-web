import {resolveBingoParams} from '../../routeId.server';
import {requireActor} from '@/app/lib/permissions';
import {readMatchingEditor} from '../../matching/repository.server';
import {notFound} from 'next/navigation';
import AppHeader from '@/app/components/AppHeader';
import Link from '../../BingoLink';
import RoundImport from '../../import/RoundImport';
export const maxDuration=300;
export default async function Page({params,searchParams}:{params:Promise<{gameId:string}>;searchParams:Promise<{round?:string}>}){
 const {actor}=await requireActor(),{gameId}=await resolveBingoParams(params),{round}=await searchParams;
 if(!round)notFound();
 const data=await readMatchingEditor(actor.userId,gameId,round).catch(()=>notFound());
 return <><AppHeader/><main className="mx-auto max-w-7xl space-y-5 px-4 py-8">
  <Link href={`/bingo/${gameId}/vorbereitung`} className="text-sm underline">← Runden vorbereiten</Link>
  <h1 className="text-3xl font-semibold">Excel-Import für Bingo</h1>
  <p>{data.title} · {data.label}</p>
  {data.locked||data.printed||data.current?<p role="alert">Diese Runde enthält bereits Zuordnungen, Karten oder einen gesperrten Stand. Bitte eine neue leere Runde in der Vorbereitung anlegen.</p>:<RoundImport gameId={gameId} roundId={round}/>}
 </main></>;
}
