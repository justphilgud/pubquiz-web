import {createHash} from 'node:crypto';
import type {MediaSlotKey,QuestionMediaType} from '@/app/fragen/editor/types';
export function grantDigest(gameId:string,roundId:string,pathname:string,slot:MediaSlotKey,kind:QuestionMediaType){
 return createHash('sha256').update(JSON.stringify(['BINGO_IMPORT_UPLOAD_1',gameId,roundId,pathname,slot,kind])).digest('hex');
}
