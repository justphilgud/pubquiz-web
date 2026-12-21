import type {MediaSlotKey, QuestionMediaType} from '@/app/fragen/editor/types';
import {mediaKindRules} from '@/app/fragen/editor/mediaSlots';
import type {MatchingEntry} from '../preparation/matching';

export const sheetKinds={
 'Musik vorwärts':{template:'musik',slot:'question_audio',kind:'AUDIO',answerTypes:['ARTIST','SONG']},
 'Musik rückwärts':{template:'musik_rueckwaerts',slot:'music_reverse_audio',kind:'AUDIO',answerTypes:['ARTIST','SONG']},
 '8-Bit-Musik':{template:'eight_bit',slot:'music_bitcrush_audio',kind:'AUDIO',answerTypes:['SONG']},
 'Erklärung':{template:'uebersetzt_vorgelesen',slot:'lyrics_tts_audio',kind:'AUDIO',answerTypes:['SONG','FILM']},
 'Pixelgrafik':{template:'pixelbild',slot:'pixel_stage_2_image',kind:'IMAGE',answerTypes:['PERSON']},
 'Video':{template:'video',slot:'question_video',kind:'VIDEO',answerTypes:['FILM','PERSON','SONG','ARTIST']},
 'Bild':{template:null,slot:'question_image',kind:'IMAGE',answerTypes:['PERSON']},
 'Audio':{template:null,slot:'question_audio',kind:'AUDIO',answerTypes:['SONG','FILM','PERSON','ARTIST']},
} as const;
export type ImportSheet=keyof typeof sheetKinds;
export type AnswerType=NonNullable<MatchingEntry['answerType']>;
export const answerNames:Record<AnswerType,string>={ARTIST:'Interpret',SONG:'Songtitel',PERSON:'Person oder Figur',FILM:'Filmtitel'};
export const headers=['Bingo-Zahl *','Kartenbegriff *','Fragestellung','Lösung *','Gesuchter Antworttyp *','Kategorie','Hinweistext','Moderationsnotizen'] as const;
export type FileDescriptor={id:string;name:string;size:number;type:string;sha256:string};
export type ImportMedia={file:FileDescriptor;slot:MediaSlotKey;kind:QuestionMediaType};
export type BingoImportRow={sheet:ImportSheet;row:number;number:number;term:string;question:string;solution:string;answerType:AnswerType;category:string;hint:string;notes:string;media:ImportMedia[]};
export type ImportIssue={sheet:string;row?:number;field:string;message:string};
export type UploadGrant={id:string;slot:MediaSlotKey;kind:QuestionMediaType;pathname:string;token:string};
export type Preview={rows:BingoImportRow[];errors:ImportIssue[];warnings:ImportIssue[];token?:string;grants?:UploadGrant[]};
export type Receipt={number:number;id:number;term:string}[];
export type Confirm={ok:true;questions:Receipt}|{ok:false;message:string};
export const maxImportBytes=200*1024*1024;
export const importSlots=new Set<MediaSlotKey>(['question_audio','music_original_audio','music_reverse_audio','music_bitcrush_audio','lyrics_tts_audio','pixel_original_image','pixel_stage_1_image','pixel_stage_2_image','pixel_stage_3_image','question_video','question_image']);

export function mediaMime(name:string,kind:QuestionMediaType) {
 const ext=name.split('.').at(-1)?.toLowerCase();
 if(!ext||!mediaKindRules[kind].extensions.includes(ext))return null;
 const types:Record<string,string>={mp3:'audio/mpeg',m4a:'audio/mp4',wav:'audio/wav',ogg:'audio/ogg',mp4:kind==='VIDEO'?'video/mp4':'audio/mp4',webm:'video/webm',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp'};
 return types[ext]??null;
}
