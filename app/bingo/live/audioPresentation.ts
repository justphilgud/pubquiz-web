import type {AudioDirection} from './eventRun';
import type {MatchingEntry} from '../preparation/matching';
export type AudioPresentationKind='FORWARD'|'REVERSE'|'EIGHT_BIT'|'SPEECH'|'AUDIO';
export function audioPresentationKind(entry:MatchingEntry,direction?:AudioDirection):AudioPresentationKind|undefined {
  if(entry.presentation.kind==='SPEECH')return 'SPEECH';
  const source=entry.presentation.kind==='MEDIA'?entry.presentation.source:null;
  if(source?.kind!=='AUDIO')return undefined;
  if(source.variant==='music_original_audio'||source.variant==='music_reverse_audio')return direction??(source.variant==='music_reverse_audio'?'REVERSE':'FORWARD');
  if(source.variant==='music_bitcrush_audio')return 'EIGHT_BIT';
  if(source.variant==='lyrics_tts_audio')return 'SPEECH';
  return 'AUDIO';
}
