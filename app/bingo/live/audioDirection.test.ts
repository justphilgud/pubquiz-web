import assert from 'node:assert/strict';
import test from 'node:test';
import {needsAudioReversal,reversedWav} from './audioDirection';
test('configured direction stays unchanged until explicitly overridden',()=>{
 for(const variant of ['music_original_audio','music_reverse_audio','music_bitcrush_audio'])assert.equal(needsAudioReversal(variant),false);
 assert.equal(needsAudioReversal('music_reverse_audio','FORWARD'),true);
 assert.equal(needsAudioReversal('music_reverse_audio','REVERSE'),false);
 assert.equal(needsAudioReversal('music_original_audio','REVERSE'),true);
 assert.equal(needsAudioReversal('music_original_audio','FORWARD'),false);
});
test('reverse preserves stereo channels, duration, and source buffers',()=>{
 const left=new Float32Array([-1,0,1]),right=new Float32Array([1,0,-1]);
 const data=new DataView(reversedWav([left,right],48000));
 assert.equal(data.getUint16(22,true),2);assert.equal(data.getUint32(24,true),48000);assert.equal(data.getUint32(40,true),12);
 assert.deepEqual(Array.from({length:6},(_,i)=>data.getInt16(44+i*2,true)),[32767,-32768,0,0,-32768,32767]);
 assert.deepEqual([...left],[-1,0,1]);assert.deepEqual([...right],[1,0,-1]);
 assert.throws(()=>reversedWav([left,new Float32Array(2)],48000));
});
