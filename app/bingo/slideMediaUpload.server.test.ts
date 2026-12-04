import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import ts from 'typescript';
import {isGameId} from '@/app/games/gameDraft';
import * as bingoMedia from './slideMediaUpload';
import * as quizMedia from '@/app/quiz/slideMediaUpload';

/** Execute the actual signed-token route; only external services are synthetic. */
function fixture(){
 const gameId='00000000-0000-4000-8000-000000000001';let signed=0,access=0,denied=false,active=true,mustChange=false,authenticated=true;
 const tokens:Record<string,unknown>[]=[];
 const mocks:Record<string,unknown>={
  '@/app/games/gameDraft':{isGameId},'@/app/bingo/slideMediaUpload':bingoMedia,'@/app/quiz/slideMediaUpload':quizMedia,
  '@/app/bingo/preparation/access.server':{preparationContext:async(_tx:unknown,user:number,id:string,write:boolean)=>{assert.equal(user,3);assert.equal(id,gameId);assert.equal(write,true);access++;if(denied)throw Error('Denied');}},
  '@/auth':{auth:async()=>authenticated?{user:{id:'3'}}:null},
  '@/app/lib/prisma':{prisma:{users:{findUnique:async()=>({is_active:active,must_change_password:mustChange})},$transaction:async(fn:(tx:unknown)=>unknown)=>fn({})}},
  'next/server':{NextResponse:{json:(body:unknown,init?:ResponseInit)=>Response.json(body,init)}},
  '@/app/fragen/editor/mediaUploadEnvironment':{getMediaUploadServerConfig:()=>({environmentPrefix:'preview',blobAuthentication:{token:'synthetic'}}),logMediaUploadFailure:()=>{},getMediaUploadFailureDetails:()=>({code:'DENIED',publicMessage:'Upload abgewiesen.'})},
  '@vercel/blob':{issueSignedToken:async(options:Record<string,unknown>)=>{signed++;tokens.push(options);return 'synthetic-signed-token';}},
  '@vercel/blob/client':{handleUploadPresigned:async({body,getSignedToken}:{body:{path:string;context:object};getSignedToken:(path:string,payload:string)=>unknown})=>getSignedToken(body.path,JSON.stringify(body.context))},
 };
 const exports:{POST?:(request:Request)=>Promise<Response>}={};
 const source=ts.transpileModule(readFileSync('app/api/question-media-upload/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 runInNewContext(source,{exports,Date,JSON,Reflect,Number,Error,require:(id:string)=>mocks[id]??{}});
 const send=(context:object={target:'BINGO_SLIDE',gameId,slot:'INTRO_AUDIO'},path=bingoMedia.buildBingoSlideMediaPath('preview',gameId,'INTRO_AUDIO','clip.mp3'))=>exports.POST!(new Request('https://example.invalid/api/question-media-upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({context,path})}));
 return {send,tokens,gameId,signed:()=>signed,access:()=>access,deny:()=>{denied=true;},inactive:()=>{active=false;},mustChange:()=>{mustChange=true;},anonymous:()=>{authenticated=false;}};
}
test('Bingo slide token retains active-session, fresh game permissions, slot limits and expiry',async()=>{
 const f=fixture(),before=Date.now();assert.equal((await f.send()).status,200);assert.equal(f.access(),1);assert.equal(f.signed(),1);
 assert.deepEqual(Array.from(f.tokens[0].allowedContentTypes as string[]),['audio/mpeg','audio/mp3']);assert.equal(f.tokens[0].maximumSizeInBytes,25*1024*1024);assert.ok(Number(f.tokens[0].validUntil)>=before+599000&&Number(f.tokens[0].validUntil)<=Date.now()+600000);
});
test('denied, inactive, password-change and anonymous users receive no signed token',async()=>{
 for(const change of ['deny','inactive','mustChange','anonymous'] as const){const f=fixture();f[change]();assert.ok((await f.send()).status>=400);assert.equal(f.signed(),0);}
});
test('cross-game, cross-environment, cross-slot and forged target contexts are rejected before signing',async()=>{
 for(const path of [bingoMedia.buildBingoSlideMediaPath('prod','00000000-0000-4000-8000-000000000001','INTRO_AUDIO','clip.mp3'),bingoMedia.buildBingoSlideMediaPath('preview','00000000-0000-4000-8000-000000000002','INTRO_AUDIO','clip.mp3'),quizMedia.buildSlideMediaUploadPathname('preview','INTRO_AUDIO','clip.mp3')]){const f=fixture();assert.ok((await f.send(undefined,path)).status>=400);assert.equal(f.signed(),0);}
 const f=fixture();assert.ok((await f.send({target:'BINGO_SLIDE',gameId:f.gameId,slot:'INTRO_AUDIO',quizId:5})).status>=400);assert.equal(f.signed(),0);
});
