export type SpeechSelection={speechSource?:'ORIGINAL'|'TRANSLATION';originalText:string;translation:string;sourceLanguage:string;targetLanguage:string};
/** Old saved questions keep translation playback. Never fall back to another text. */
export function selectedSpeech(data:SpeechSelection){
 return data.speechSource==='ORIGINAL'?{text:data.originalText,language:data.sourceLanguage}:{text:data.translation,language:data.targetLanguage};
}
