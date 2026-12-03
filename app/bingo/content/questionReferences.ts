import type {TermSet} from '../preparation/termSet';
function references(set:TermSet|null):{questionId:number;revision:string}[]{
 return set?.version===2?set.entries.flatMap<{questionId:number;revision:string}>(e=>e.presentation.kind==='SPEECH'?[e.presentation.source]:e.presentation.kind==='MEDIA'&&e.presentation.source?[e.presentation.source]:[]):[];
}
/** An already retained question ID never authorizes a different source revision. */
export function newContentQuestionIds(config:TermSet|null,previous:TermSet|null){
 const key=(s:{questionId:number;revision:string})=>`${s.questionId}:${s.revision}`;
 const retained=new Set(references(previous).map(key));
 return [...new Set(references(config).filter(s=>!retained.has(key(s))).map(s=>s.questionId))];
}
export function plannedContentQuestionIds(config:TermSet|null){
 return config?.version===2?[...new Set(config.entries.flatMap(e=>e.plannedQuestion?[e.plannedQuestion.questionId]:[]))]:[];
}
