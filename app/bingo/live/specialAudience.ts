import {specialPrompt,type SpecialBingo} from '../preparation/specialBingo';
import type {MatchingEntry} from '../preparation/matching';
import type {BingoPlayback} from './eventRun';
export type SpecialAudience = SpecialBingo & {count:number;cue?:BingoPlayback;media?:{kind:'AUDIO'|'IMAGE';url:string;prompt:string}};
/** Deliberately omits answers, question title, original filenames and ball numbers. */
export function specialAudience(settings:SpecialBingo,count:number,entry:MatchingEntry|null,gameId:string,cue?:BingoPlayback):SpecialAudience {
  const source=entry?.presentation.kind==='MEDIA'?entry.presentation.source:null;
  return {...settings,count,...(cue?{cue}:{}),...(source?.assetId&&(source.kind==='AUDIO'||source.kind==='IMAGE')?{media:{kind:source.kind,url:`/api/bingo/matching/${gameId}/assets/${source.assetId}`,prompt:specialPrompt(entry!)}}:{})};
}
