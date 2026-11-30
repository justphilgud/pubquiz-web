import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {pdfDownload} from './pdfDownload';
test('completed PDFs larger than the buffered host response limit stream byte-for-byte with private headers',async()=>{
 const bytes=new Uint8Array(17*1024*1024);bytes.set(new TextEncoder().encode('%PDF-1.7\n'));bytes[bytes.length-1]=37;
 const response=pdfDownload(bytes,'00000000-0000-4000-8000-000000000001');
 assert.equal(response.headers.get('content-type'),'application/pdf');assert.equal(response.headers.get('cache-control'),'private, no-store');assert.equal(response.headers.get('content-length'),null);
 const reader=response.body!.getReader(),hash=createHash('sha256');let length=0,chunks=0;
 while(true){const {value,done}=await reader.read();if(done)break;assert.ok(value.length<=64*1024);length+=value.length;chunks++;hash.update(value);}
 assert.equal(length,bytes.length);assert.ok(chunks>1);assert.equal(hash.digest('hex'),createHash('sha256').update(bytes).digest('hex'));
 assert.throws(()=>pdfDownload(bytes,'bad\r\nheader'));assert.throws(()=>pdfDownload(new Uint8Array(21*1024*1024),'00000000-0000-4000-8000-000000000001'));
 assert.throws(()=>pdfDownload(bytes,'00000000-0000-4000-8000-000000000001','bad\r\nSet-Cookie: x.pdf'));
 assert.match(pdfDownload(bytes,'00000000-0000-4000-8000-000000000001','bingo-runden-1-6-plus-120-wildcards-840-karten.pdf').headers.get('content-disposition')!,/filename="bingo-runden-1-6-plus-120-wildcards-840-karten.pdf"/);
});
