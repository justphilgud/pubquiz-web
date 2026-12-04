import type {AudioDirection} from './eventRun';

/** Reverse the actual selected excerpt, never substitute another recording. */
export function needsAudioReversal(variant:string,direction?:AudioDirection):boolean {
  return direction!==undefined&&((variant==='music_reverse_audio')!==(direction==='REVERSE'));
}

/** Browser-decoded PCM to interleaved little-endian WAV, keeping channels separate. */
export function reversedWav(channels:readonly Float32Array[],sampleRate:number):ArrayBuffer {
  const frames=channels[0]?.length??0;
  if(!channels.length||channels.length>8||!frames||channels.some(c=>c.length!==frames)||!Number.isInteger(sampleRate)||sampleRate<8000||sampleRate>192000||frames*channels.length>32_000_000)throw Error('AUDIO_FORMAT_UNSUPPORTED');
  const bytes=new ArrayBuffer(44+frames*channels.length*2),view=new DataView(bytes);
  const ascii=(offset:number,s:string)=>{for(let i=0;i<s.length;i++)view.setUint8(offset+i,s.charCodeAt(i));};
  ascii(0,'RIFF');view.setUint32(4,bytes.byteLength-8,true);ascii(8,'WAVE');ascii(12,'fmt ');view.setUint32(16,16,true);
  view.setUint16(20,1,true);view.setUint16(22,channels.length,true);view.setUint32(24,sampleRate,true);view.setUint32(28,sampleRate*channels.length*2,true);view.setUint16(32,channels.length*2,true);view.setUint16(34,16,true);ascii(36,'data');view.setUint32(40,bytes.byteLength-44,true);
  let offset=44;
  for(let frame=frames-1;frame>=0;frame--)for(const channel of channels){const sample=Math.max(-1,Math.min(1,channel[frame]));view.setInt16(offset,sample<0?sample*32768:sample*32767,true);offset+=2;}
  return bytes;
}
