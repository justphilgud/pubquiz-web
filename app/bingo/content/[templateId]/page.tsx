import ContentAssignments from '../ContentAssignments';
import {readContentAssignments} from '../links.server';
import {notFound} from 'next/navigation';
import AppHeader from '@/app/components/AppHeader';
import {requireActor} from '@/app/lib/permissions';
import MatchingEditor from '../../matching/MatchingEditor';
import {readContentMatching} from '../repository.server';
export default async function Page({params}:{params:Promise<{templateId:string}>}) {
  const {actor}=await requireActor(),{templateId}=await params;
  const data=await readContentMatching(actor.userId,templateId).catch(()=>notFound());
  const assignments=await readContentAssignments(actor.userId,templateId).catch(()=>notFound());
  return <><AppHeader/><main className="mx-auto max-w-7xl px-4 py-8"><h1>Bingo-Content · {data.title}</h1><p>Dies ist die zentrale Definition. Zugeordnete, noch nicht gestartete Runden verwenden ihre aktuelle kartensichere Fassung; historische Durchläufe und gedruckte Begriffe bleiben fest. Gemeinsam referenzierte Quizfragen und Medien werden hier nicht dupliziert.</p><ContentAssignments data={assignments}/><MatchingEditor data={data}/></main></>;
}
