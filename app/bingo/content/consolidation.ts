import {parseMatchingSet,printedMatchingText,MatchingError} from '../preparation/matching';
import {canonical,sha256} from '../preparation/printSnapshot';
/** The groups are a check for this import only, never a permanent DnD restriction. */
export function inspectFilmMusicConsolidation(content:unknown,round:unknown){
 const before=parseMatchingSet(content),actual=parseMatchingSet(round);
 const conflicts=actual.entries.filter(e=>e.number<=75&&printedMatchingText(e)!==printedMatchingText(before.entries[e.number-1])).map(e=>({number:e.number,before:printedMatchingText(before.entries[e.number-1]),printed:printedMatchingText(e)}));
 for(const e of actual.entries.filter(e=>e.number<=75)){
  const n=e.number,p=e.presentation;
  const correct=n<=10?p.kind==='MEDIA'&&p.source?.kind==='AUDIO'&&p.source.variant==='music_original_audio':n<=20?p.kind==='MEDIA'&&p.source?.kind==='AUDIO'&&p.source.variant==='music_reverse_audio':n<=30?p.kind==='MEDIA'&&p.source?.kind==='AUDIO'&&p.source.variant==='question_audio':n<=45?p.kind==='SPEECH':n<=60?p.kind==='MEDIA'&&p.source?.kind==='IMAGE'&&p.source.variant==='pixel_stage_2_image':p.kind==='SPEECH';
  if(!correct||e.keepNumber)throw new MatchingError(`Kugel ${n}: Ausgangsquelle entspricht nicht dem geprüften Film-und-Musik-Plan.`);
 }
 return {before,actual,conflicts,beforeHash:sha256(canonical(before)),roundHash:sha256(canonical(actual)),groups:{original:10,reverse:10,eightBit:10,songSpeech:15,pixelStage2:15,filmSpeech:15}};
}
export function assertApprovedFilmConflict(conflicts:ReturnType<typeof inspectFilmMusicConsolidation>['conflicts'],approvedPrinted38:boolean){
 for(const c of conflicts)if(!approvedPrinted38||c.number!==38||c.before!=='I Wanna Dance with Somebody (Who Loves Me)'||c.printed!=='I Wanna Dance with Somebody')throw new MatchingError(`Kugel ${c.number}: Kartenbegriff-Konflikt benötigt eine ausdrückliche Entscheidung. Nichts überschrieben.`);
}
