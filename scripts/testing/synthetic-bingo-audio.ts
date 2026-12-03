/** Audible, deterministic test tones; never recordings from the music catalogue. */
export function syntheticBingoAudio(mode:'original'|'reverse'|'eight-bit'):Buffer{
 const rate=16000,length=rate*3,notes=[440,554.37,659.25,880];
 const samples=new Int16Array(length);
 for(let i=0;i<length;i++){
  const beat=Math.floor(i/(rate*.75)),local=i%(rate*.75);
  const envelope=Math.min(1,local/(rate*.02),(rate*.75-local)/(rate*.05));
  const wave=Math.sin(2*Math.PI*notes[beat]*i/rate);
  samples[i]=Math.round((mode==='eight-bit'?(wave>=0?.22:-.22):wave*.3)*envelope*32767);
 }
 if(mode==='reverse')samples.reverse();
 const wav=Buffer.alloc(44+length*2);
 wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8);
 wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);
 wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);
 wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(length*2,40);
 for(let i=0;i<length;i++)wav.writeInt16LE(samples[i],44+i*2);
 return wav;
}
