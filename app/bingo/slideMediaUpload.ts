import {buildBlobPath,isSafeBlobPathSegment,type BlobEnvironmentPrefix} from '@/app/lib/blobPath';
import {isGameId} from '@/app/games/gameDraft';
import {slideMediaUploadDefinitions,type SlideMediaUploadSlot} from '@/app/quiz/slideMediaUpload';
export function buildBingoSlideMediaPath(environment:BlobEnvironmentPrefix,gameId:string,slot:SlideMediaUploadSlot,fileName:string){
 if(!isGameId(gameId)||!isSafeBlobPathSegment(fileName))throw Error('Ungültiger Bingo-Medienpfad.');
 return buildBlobPath(environment,'media',['bingo',gameId,...slideMediaUploadDefinitions[slot].directory,fileName]);
}
export function isAllowedBingoSlideMediaPath(path:string,environment:BlobEnvironmentPrefix,gameId:string,slot:SlideMediaUploadSlot){
 if(!isGameId(gameId))return false;
 const name=path.split('/').at(-1)??'';
 return isSafeBlobPathSegment(name)&&slideMediaUploadDefinitions[slot].extensions.includes(name.split('.').at(-1)?.toLowerCase()??'')&&path===buildBingoSlideMediaPath(environment,gameId,slot,name);
}
