import {specialPrompt,type SpecialBingo} from '../preparation/specialBingo';
import {pixelSource,type MatchingEntry} from '../preparation/matching';
import type {BingoPlayback} from './eventRun';
import {needsAudioReversal} from './audioDirection';
import {audioPresentationKind,type AudioPresentationKind} from './audioPresentation';
import {bingoLetter} from './numberDisplay';
export type SpecialAudience = SpecialBingo & {count:number;column?:string;audioKind?:AudioPresentationKind;cue?:BingoPlayback;media?:{kind:'AUDIO'|'IMAGE'|'VIDEO';url:string;prompt:string;reverse?:boolean;persistUntilNextDraw?:true}|{kind:'SPEECH';speech:import('../preparation/speech').BingoSpeech;prompt:string}};
/** Deliberately omits answers, question title, original filenames and ball numbers. */
export function specialAudience(settings:SpecialBingo,count:number,entry:MatchingEntry|null,gameId:string,cue?:BingoPlayback):SpecialAudience {
  const metadata=entry?{column:bingoLetter(entry.number),audioKind:audioPresentationKind(entry,cue?.direction)}:{};
  const primary=entry?.presentation.kind==='MEDIA'?entry.presentation.source:null;
  const source=entry&&primary?.variant.startsWith('pixel_stage_')?(cue?.pixelStage?pixelSource(entry,cue.pixelStage):null)??pixelSource(entry):primary;
  if(entry?.presentation.kind==='SPEECH')return {...settings,count,...metadata,...(cue?{cue}:{}),media:{kind:'SPEECH',speech:entry.presentation.source.speech,prompt:specialPrompt(entry)}};
  return {...settings,count,...metadata,...(cue?{cue}:{}),...(source?.assetId&&(source.kind==='AUDIO'||source.kind==='IMAGE'||source.kind==='VIDEO')?{media:{kind:source.kind,url:`/api/bingo/matching/${gameId}/assets/${source.assetId}`,prompt:specialPrompt(entry!),...(source.kind==='AUDIO'?{reverse:needsAudioReversal(source.variant,cue?.direction)}:primary?.variant.startsWith('pixel_')?{persistUntilNextDraw:true as const}:{})}}:{})};
}
