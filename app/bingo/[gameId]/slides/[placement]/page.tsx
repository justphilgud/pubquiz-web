import {getMediaUploadEnvironmentPrefix} from '@/app/fragen/editor/mediaUploadEnvironment';
import {resolveBingoParams} from '@/app/bingo/routeId.server';
import {notFound} from 'next/navigation';
import {requireActor} from '@/app/lib/permissions';
import {prisma} from '@/app/lib/prisma';
import {readPreparation} from '@/app/bingo/preparation/readPreparation.server';
import {readCeremony} from '@/app/bingo/ceremonyRepository.server';
import CeremonyEditor from '@/app/bingo/CeremonyEditor';

export default async function Page({params,searchParams}:{params:Promise<{gameId:string;placement:string}>;searchParams:Promise<{slide?:string}>}){
 const {gameId,placement}=await resolveBingoParams(params);
 if(placement!=='intro'&&placement!=='outro')notFound();
 const {actor}=await requireActor();
 const data=await readPreparation(actor.userId,gameId);
 const state=await readCeremony(prisma,gameId);
 const search=await searchParams;
 return <CeremonyEditor gameId={gameId} initial={state} placement={placement==='outro'?'outro':undefined} label={`${placement==='intro'?'Intro':'Outro'} · ${data.title}`} readOnly={data.archived} eventTitle={data.title} initialSlide={search.slide} environmentPrefix={getMediaUploadEnvironmentPrefix()}/>;
}
