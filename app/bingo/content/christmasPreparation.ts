import {printedMatchingText,type MatchingSet} from '../preparation/matching';

/** Working numbers from the explicitly approved Auftrag, not question IDs or ball positions. */
export const CHRISTMAS_MUSIC_CHANGES = [27,28,29,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45] as const;
export type ChristmasSourceRow={ball:number;workingNumber:number;questionId:number;solution:string};
/** Read-only plan: the writer must first create/reuse independent draft questions through normal editorial validation. */
export function planChristmasQuestions(current:MatchingSet,source:readonly ChristmasSourceRow[]){
 if(source.length!==75||new Set(source.map(r=>r.ball)).size!==75||new Set(source.map(r=>r.workingNumber)).size!==75)throw Error('75 eindeutige Kugel- und Arbeitsnummern erforderlich.');
 if(source.some(r=>!Number.isInteger(r.ball)||r.ball<1||r.ball>75||!Number.isInteger(r.workingNumber)||r.workingNumber<1||r.workingNumber>75||!Number.isSafeInteger(r.questionId)||r.questionId<1||!r.solution.trim()))throw Error('Quellenzeile ungültig.');
 return CHRISTMAS_MUSIC_CHANGES.map(workingNumber=>{
  const row=source.find(r=>r.workingNumber===workingNumber)!;
  const entry=current.entries.find(e=>e.number===row.ball);if(!entry||entry.keepNumber)throw Error(`Kugel ${row.ball}: Gedruckter Kartenbegriff fehlt.`);
  const reverse=workingNumber===33;
  return {...row,printed:printedMatchingText(entry),previousQuestionId:row.questionId,templateCode:reverse?'musik_rueckwaerts':'musik',variant:reverse?'music_reverse_audio':'music_original_audio',questionText:reverse?'Wie heißt dieser rückwärts abgespielte Weihnachtssong?':'Wie heißt dieser Weihnachtssong?',answerType:'SONG' as const,requiresIndependentQuestion:true as const,mediaStatus:'AWAITING_USER_UPLOAD' as const};
 });
}
