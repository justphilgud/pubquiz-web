import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {writeBingoWorkbook,parseBingoWorkbook} from './workbook';
import type {FileDescriptor} from './model';
const file=(n:number,name?:string):FileDescriptor=>({id:String(n),name:name??String(n).padStart(3,'0')+(n<=45?'.mp3':n<=60?'.png':'.mp4'),size:100,type:n<=45?'audio/mpeg':n<=60?'image/png':'video/mp4',sha256:'a'.repeat(64)});
const files=Array.from({length:75},(_,i)=>file(i+1));
const example=writeBingoWorkbook(true);
test('full example plans exactly 75 unique prepared media without processing',()=>{
 const mixed=files.map((f,i)=>i===0?{...f,name:'1.mp3'}:i===1?{...f,name:'02.mp3'}:f);
 const preview=parseBingoWorkbook(example,mixed);
 assert.deepEqual(preview.errors,[]);
 assert.equal(preview.rows.length,75);
 assert.deepEqual(preview.rows.map(r=>r.number),Array.from({length:75},(_,i)=>i+1));
 assert.equal(preview.rows[15].media[0].slot,'music_reverse_audio');
 assert.equal(preview.rows[30].media[0].slot,'music_bitcrush_audio');
 assert.equal(preview.rows[45].media[0].slot,'pixel_stage_2_image');
 assert.equal(preview.rows[60].media[0].slot,'question_video');
 assert.ok(preview.warnings.length>0);
});
test('ambiguity, missing files, bad format and unknown workbook sheets block confirmation',()=>{
 assert.ok(parseBingoWorkbook(example,[...files,{...file(76,'01.mp3'),type:'audio/mpeg'}]).errors.some(e=>/Mehrdeutige/.test(e.message)));
 assert.ok(parseBingoWorkbook(example,files.slice(1)).errors.some(e=>/fehlt/.test(e.message)));
 assert.ok(parseBingoWorkbook(example,files.map((f,i)=>i===60?{...f,name:'061.avi'}:f)).errors.some(e=>/unzulässig/.test(e.message)));
 const book=XLSX.read(example,{type:'buffer'});
 XLSX.utils.book_append_sheet(book,XLSX.utils.aoa_to_sheet([['unbekannt']]),'Unbekannt');
 assert.ok(parseBingoWorkbook(XLSX.write(book,{type:'buffer',bookType:'xlsx'}),files).errors.some(e=>/Unbekannter Template/.test(e.message)));
});
test('prepared originals and pixel stages are separate slots without replacing primary media',()=>{
 const extra=[{...file(76,'016-original.mp3'),type:'audio/mpeg'},{...file(77,'046-stufe1.png'),type:'image/png'},{...file(78,'046-stufe3.png'),type:'image/png'},{...file(79,'046-original.png'),type:'image/png'}];
 const p=parseBingoWorkbook(example,[...files,...extra]);assert.deepEqual(p.errors,[]);
 assert.equal(p.rows[15].media.length,2);assert.equal(p.rows[45].media.length,4);
 assert.ok(p.rows[45].media.some(m=>m.slot==='pixel_original_image'));
});
test('empty downloadable template, duplicate balls and a formula are diagnosed',()=>{
 assert.ok(parseBingoWorkbook(writeBingoWorkbook(),[]).errors.some(e=>/fehlen/.test(e.message)));
 const book=XLSX.read(example,{type:'buffer'}),sheet=book.Sheets['Musik vorwärts'];
 sheet.A3={t:'s',v:'1'};sheet.D4={t:'n',v:9,f:'3*3'};
 const errors=parseBingoWorkbook(XLSX.write(book,{type:'buffer',bookType:'xlsx'}),files).errors;
 assert.ok(errors.some(e=>/Doppelte Bingo-Zahl/.test(e.message)));assert.ok(errors.some(e=>/Formeln/.test(e.message)));
});
