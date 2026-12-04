import 'server-only';
import type {Prisma} from '@/app/generated/prisma/client';
/** Following is allowed only after an explicit reset, within the same evening. */
export async function resetSuccessor(tx:Prisma.TransactionClient,row:{id:string;game_id:string;status:string;started_at:Date}):Promise<string|null>{
 if(row.status!=='ENDED')return null;
 const [next]=await tx.$queryRaw<{id:string}[]>`
 SELECT r.id FROM pubquiz.bingo_live_runs r JOIN pubquiz.bingo_event_runs e ON e.run_id=r.id
 WHERE r.game_id=${row.game_id}::uuid AND r.started_at>${row.started_at}
 AND (SELECT command#>>'{input,command,kind}' FROM pubquiz.bingo_live_events WHERE run_id=${row.id}::uuid ORDER BY revision DESC LIMIT 1)='reset'
 ORDER BY r.started_at DESC,r.id DESC LIMIT 1`;
 return next?.id??null;
}
