import type {CSSProperties} from 'react';
export function PresentationAudioWaveform() {
  return <div className="presentation-audio-waveform flex h-24 w-full items-center justify-center gap-2" aria-hidden="true">
    {Array.from({ length: 24 }, (_, index) => <span key={index} style={{ "--wave-index": index } as CSSProperties} />)}
  </div>;
}

