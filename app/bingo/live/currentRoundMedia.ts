import {matchingEntrySources,pixelSource,printedMatchingText,type MatchingEntry} from '../preparation/matching';
import {specialEntryError} from '../preparation/specialBingo';
import type {EventCommand} from './eventRun';

export function currentRoundMedia(frozen:MatchingEntry,current:MatchingEntry|null,special:boolean):MatchingEntry {
 if(!current||current.number!==frozen.number||current.keepNumber||frozen.keepNumber||
    printedMatchingText(current)!==printedMatchingText(frozen)||current.plannedQuestion||
    current.presentation.kind==='TEXT'||current.presentation.kind==='MEDIA'&&
    (!current.presentation.source||matchingEntrySources(current).some(source=>!source.assetId))||
    special&&specialEntryError(current))return frozen;
 return {...frozen,presentation:current.presentation,answerType:current.answerType,hintText:current.hintText??frozen.hintText,
  pixelSources:current.pixelSources,initialPixelStage:current.initialPixelStage};
}

export function assertRoundPlayback(entry:MatchingEntry,command:Extract<EventCommand,{kind:'playback'}>,special:boolean){
 const source=entry.presentation.kind==='MEDIA'?entry.presentation.source:null;
 if(entry.keepNumber||(!source&&entry.presentation.kind!=='SPEECH')||source?.kind==='IMAGE'&&!special&&!command.pixelStage)throw Error('MEDIA_NOT_PLAYABLE');
 if(command.pixelStage&&!pixelSource(entry,command.pixelStage)?.assetId)throw Error('PIXEL_STAGE_UNAVAILABLE');
 if(command.direction&&!['music_original_audio','music_reverse_audio'].includes(source?.variant??''))throw Error('AUDIO_DIRECTION_UNAVAILABLE');
}
