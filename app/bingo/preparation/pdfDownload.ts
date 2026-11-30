/** Stream an already completed, validated PDF. No partial renderer output escapes. */
export function pdfDownload(bytes:Uint8Array,setId:string){
 if(!/^[a-f0-9-]{36}$/i.test(setId)||bytes.byteLength>20*1024*1024||new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')throw Error('INVALID_PDF_DOWNLOAD');
 let offset=0;
 const stream=new ReadableStream<Uint8Array>({
  pull(controller){if(offset===bytes.byteLength){controller.close();return;}const end=Math.min(offset+64*1024,bytes.byteLength);controller.enqueue(bytes.subarray(offset,end));offset=end;},
 });
 return new Response(stream,{headers:{'Content-Type':'application/pdf','Content-Disposition':`inline; filename="bingo-kartensatz-${setId}.pdf"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
