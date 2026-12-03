import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
import {createRequire} from 'node:module';
import {initialMatchingEntries,type MatchingSet} from '../preparation/matching';
import {canonical} from '../preparation/printSnapshot';

test('thirty speech sources and forty-five retained media use bounded reads, retaining all identity checks',async()=>{
 const draft:MatchingSet={version:2,name:'QA',publication:'HIDDEN',entries:initialMatchingEntries().map(e=>({...e,text:'QA '+e.number,keepNumber:false,sameText:false}))};
 const speech={text:'  Exact\nText ',language:'de',voiceId:'default',speed:1};
 const asset={id:'00000000-0000-4000-8000-0000000000ab',questionId:90,mediaId:99,revision:'a'.repeat(64),variant:'pixel_stage_2_image',kind:'IMAGE',answers:[]};
 for(const e of draft.entries.filter(e=>e.number<=75))e.presentation=e.number<=30?{kind:'SPEECH',source:{questionId:e.number,revision:'b'.repeat(64),speech}}:{kind:'MEDIA',source:{questionId:90,mediaId:99,revision:asset.revision,kind:'IMAGE',variant:asset.variant,assetId:asset.id}};
 const calls:{ids?:readonly number[];assetReads:number;retainedReads:number;authorizations:number}={assetReads:0,retainedReads:0,authorizations:0};
 let denied=false;
 const fixture={sources:async(ids:readonly number[])=>{calls.authorizations++;calls.ids=ids;if(denied)throw Error('fresh permission denied');return new Map(ids.map(id=>[id,{view:{revision:'b'.repeat(64),speech,answers:[]}}]));}};
 const mocks:Record<string,string>={'server-only':'','./source.server':'export const authorizedPlannedSources=async()=>new Map();export const authorizedSources=async(tx,user,series,ids)=>fixture.sources(ids);'};
 const bundle=await build({entryPoints:['app/bingo/matching/validation.server.ts'],bundle:true,write:false,platform:'node',format:'cjs',packages:'external',plugins:[{name:'validation-fixture',setup(api){api.onResolve({filter:/.*/},a=>Object.hasOwn(mocks,a.path)?{path:a.path,namespace:'fixture'}:undefined);api.onLoad({filter:/.*/,namespace:'fixture'},a=>({contents:mocks[a.path],loader:'js'}));}}]});
 const runtime={exports:{}};new Function('require','module','exports','fixture',bundle.outputFiles[0].text)(createRequire(import.meta.url),runtime,runtime.exports,fixture);
 const api=runtime.exports as typeof import('./validation.server');
 const tx={$queryRaw:async(strings:TemplateStringsArray)=>{if(strings.join().includes('bingo_matching_assets')){calls.assetReads++;return [asset];}calls.retainedReads++;return [];}} as unknown as Parameters<typeof api.prepareMatchingValidation>[0];
 const validated=await api.prepareMatchingValidation(tx,1,'game',10,draft);
 assert.deepEqual(calls,{assetReads:1,retainedReads:1,authorizations:1,ids:Array.from({length:30},(_,i)=>i+1)});
 for(const e of draft.entries)api.validateMatchingEntry(e,false,validated);
 const uppercase=structuredClone(draft.entries[30]);if(uppercase.presentation.kind==='MEDIA'&&uppercase.presentation.source)uppercase.presentation.source.assetId=asset.id.toUpperCase();api.validateMatchingEntry(uppercase,false,validated);
 const forged=structuredClone(draft.entries[0]);if(forged.presentation.kind==='SPEECH')forged.presentation.source.speech.text='Forged';assert.throws(()=>api.validateMatchingEntry(forged,false,validated),/Vorlesequelle/);
 for(const key of ['questionId','mediaId','revision','variant','kind','assetId'] as const){const wrong=structuredClone(draft.entries[30]);if(wrong.presentation.kind==='MEDIA'&&wrong.presentation.source)Object.assign(wrong.presentation.source,{[key]:key.endsWith('Id')&&key!=='assetId'?999:'wrong'});assert.throws(()=>api.validateMatchingEntry(wrong,false,validated),/nicht berechtigt/);}
 denied=true;await assert.rejects(api.prepareMatchingValidation(tx,1,'game',10,draft),/fresh permission denied/);
 assert.equal(calls.authorizations,2,'a fresh transaction must never reuse the previous authorization');
 validated.retainedSpeech.add(canonical(draft.entries[0].presentation));validated.sources.delete(1);api.validateMatchingEntry(draft.entries[0],false,validated);
});
