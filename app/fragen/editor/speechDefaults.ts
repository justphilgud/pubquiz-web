export const DEFAULT_SPEECH_VOICE = 'auto:nl-NL';
export const DEFAULT_SPEECH_SPEED = 1.2;

/** Device-independent preference, resolved only on the playback device. */
export function preferredDutchVoice<T extends {lang:string}>(voices:readonly T[]):T|null {
  return voices.find(voice=>voice.lang.toLowerCase()==='nl-nl') ??
    voices.find(voice=>voice.lang.toLowerCase().startsWith('nl-')||voice.lang.toLowerCase()==='nl') ?? null;
}
