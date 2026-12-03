import assert from 'node:assert/strict';
import test from 'node:test';
import {projectProgramme,programmeCalendar,programmeQuery,programmeSubscribe,parsePublicSettings,type PublicBingoSource} from './programme';
import {programmeResponse} from './programmeHttp';
const now=new Date('2030-01-01T10:00:00Z'),options=programmeQuery(new URLSearchParams()),base:PublicBingoSource={gameId:'00000000-0000-4000-8000-000000000001',seriesId:10,seriesPublic:true,seriesArchived:false,productEnabled:true,gameArchived:false,workspace:false,visible:true,title:'Bingo; Kultur, Musik',date:'2030-07-01',time:'19:00',description:'Zeile 1\nZeile 2',venue:'Kulturhaus',publicUrl:'https://example.invalid/bingo',endsAt:'2030-07-01T20:00:00Z',cancelled:false,revision:4,updatedAt:'2029-12-01T12:00:00Z'};
test('public programme strictly excludes private, archived, disabled, undated and workspace records',()=>{
 for(const field of ['visible','seriesPublic','productEnabled'] as const)assert.equal(projectProgramme([],[{...base,[field]:false}],options,now).events.length,0);
 for(const field of ['seriesArchived','gameArchived','workspace'] as const)assert.equal(projectProgramme([],[{...base,[field]:true}],options,now).events.length,0);
 assert.equal(projectProgramme([],[{...base,date:null}],options,now).events.length,0);
 const privateSource={...base,internalNote:'DO NOT PUBLISH',cards:['PRIVATE']};
 const result=projectProgramme([],[privateSource],options,now);assert.equal(result.events.length,1);assert.doesNotMatch(JSON.stringify(result),/PRIVATE|DO NOT PUBLISH|internalNote|cards/);
 assert.equal(projectProgramme([],[base],{...options,seriesIds:[99]},now).events.length,0);
 assert.equal(projectProgramme([],[base],{...options,format:'QUIZ'},now).events.length,0);
});
test('persistent feeds retain identifiers across changes/cancellation and Berlin DST; deduplicate',()=>{
 const first=projectProgramme([],[base,base],options,now).events;assert.equal(first.length,1);assert.match(first[0].startsAt!,/\+02:00$/);
 const updated=projectProgramme([],[{...base,cancelled:true,title:'Updated',revision:5,updatedAt:'2029-12-02T12:00:00Z'}],options,now).events;assert.equal(first[0].uid,updated[0].uid);
 const ics=programmeCalendar(updated,'ALL',now);assert.match(ics,/STATUS:CANCELLED/);assert.match(ics,/SEQUENCE:5/);assert.match(ics,/LAST-MODIFIED:20291202T120000Z/);assert.match(ics,/TZID:Europe\/Berlin/);
 assert.match(programmeCalendar(first,'BINGO',now),/SUMMARY:Bingo\\; Kultur\\, Musik/);assert.match(programmeCalendar(first,'BINGO',now),/DESCRIPTION:Zeile 1\\nZeile 2/);
 assert.equal(programmeSubscribe('https://preview.example','BINGO'),'webcal://preview.example/calendar/bingo.ics');assert.equal(programmeSubscribe('https://quiz.example','ALL'),'webcal://quiz.example/calendar/all.ics');assert.equal(programmeSubscribe('https://quiz.example','QUIZ'),'webcal://quiz.example/calendar/public.ics');
 assert.throws(()=>programmeQuery(new URLSearchParams('format=POWERPOINT_KARAOKE')));
 const gap={...base,date:'2030-03-31',time:'02:30'};assert.equal(projectProgramme([],[gap],options,now).events.length,0);
 for(const line of ics.split('\r\n'))assert.ok(Buffer.byteLength(line)<=75);
});
test('public settings reject credentials, nonexistent Berlin times and excessive data',()=>{
 const value={visible:true,title:'Bingo',description:'',venue:'',url:'',end:'2030-07-01T22:00',cancelled:false};assert.equal(parsePublicSettings(value).ends_at?.toISOString(),'2030-07-01T20:00:00.000Z');
 assert.throws(()=>parsePublicSettings({...value,url:'https://user:secret@example.invalid/'}));assert.throws(()=>parsePublicSettings({...value,end:'2030-03-31T02:30'}));assert.throws(()=>parsePublicSettings({...value,description:'x'.repeat(2001)}));
});
test('JSON revalidates visibility before 304, handles HEAD, format errors and read failures safely',async()=>{
 let source=[base],reads=0;const read=async(o:ReturnType<typeof programmeQuery>)=>{reads++;return projectProgramme([],source,o,now);};
 const first=await programmeResponse(new Request('https://example.invalid/api/public/events?format=BINGO'),read),etag=first.headers.get('ETag')!;assert.equal(first.status,200);assert.equal(first.headers.get('Access-Control-Allow-Origin'),'*');
 const unchanged=await programmeResponse(new Request('https://example.invalid/api/public/events?format=BINGO',{headers:{'If-None-Match':etag}}),read);assert.equal(unchanged.status,304);assert.equal(reads,2);
 source=[{...base,visible:false}];const hidden=await programmeResponse(new Request('https://example.invalid/api/public/events?format=BINGO',{headers:{'If-None-Match':etag}}),read);assert.equal(hidden.status,200);assert.deepEqual((await hidden.json()).events,[]);
 assert.equal((await programmeResponse(new Request('https://example.invalid/?format=BAD'),read)).status,400);
 assert.equal((await programmeResponse(new Request('https://example.invalid/',{method:'HEAD'}),read)).body,null);
 const failed=await programmeResponse(new Request('https://example.invalid/'),async()=>{throw Error('SECRET');});assert.equal(failed.status,503);assert.doesNotMatch(await failed.text(),/SECRET/);assert.equal(failed.headers.get('Cache-Control'),'no-store');
});
