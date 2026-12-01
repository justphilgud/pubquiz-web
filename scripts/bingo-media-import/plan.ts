export type LocalFile = {name:string;sha256:string;bytes:number;valid:boolean};
export type Target = {number:number;questionId:number;printed:string;existingMedia:boolean};
export function planMediaImport(targets:Target[],files:LocalFile[]) {
  if(targets.length!==75||new Set(targets.map(t=>t.number)).size!==75||
    targets.some(t=>!Number.isInteger(t.number)||t.number<1||t.number>75||!t.printed.trim()||!Number.isSafeInteger(t.questionId)||t.questionId<1)||
    new Set(targets.map(t=>t.questionId)).size!==75) throw Error('75 eindeutige nummerierte Zielzuordnungen erforderlich.');
  return [...targets].sort((a,b)=>a.number-b.number).map(target=>{
    const type=target.number<=30?'AUDIO':target.number>=46&&target.number<=60?'IMAGE':'TEXT';
    const matches=files.filter(file=>{
      const m=/^(\d{3})\.(mp3|wav|ogg|jpg|jpeg|png|webp)$/i.exec(file.name);
      return m&&Number(m[1])===target.number;
    });
    const file=matches.length===1?matches[0]:null;
    const expected=type==='AUDIO'?/\.(mp3|wav|ogg)$/i:/\.(jpg|jpeg|png|webp)$/i;
    const status=type==='TEXT'?'READ_ONLY':matches.length>1?'AMBIGUOUS':!file?'MISSING':!file.valid||!expected.test(file.name)?'INVALID':target.existingMedia?'REVIEW_EXISTING':'READY_LOCAL';
    return {...target,type,file:file?.name??null,sha256:file?.sha256??null,status};
  });
}
