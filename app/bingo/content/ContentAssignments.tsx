import EveningAssignments from './EveningAssignments';
import type {readContentAssignments} from './links.server';

export default function ContentAssignments({data}:{data:Awaited<ReturnType<typeof readContentAssignments>>}){
 return <section aria-label="Bingo-Zuordnungen" className="my-6 space-y-4 rounded-xl border bg-white p-5">
  <h2>In Bingoabenden verwenden</h2>
  <p>Abende auswählen. Der Content erscheint dort unter dem Outro in „Nicht im Ablauf“. Erst das bewusste Einordnen macht ihn zur Runde; gedruckte Karten und Historie bleiben geschützt.</p>
  <EveningAssignments templateId={data.templateId} templateRevision={data.templateRevision} games={data.games} links={data.links}/>
 </section>;
}
