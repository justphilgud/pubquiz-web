import type {MatchingEntry,SourceAnswer} from './matching';
export type SpecialBingo = {motto:string;delaySeconds:number;imageSeconds:number};
export function parseSpecialBingo(value:unknown):SpecialBingo {
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Sonderbingo-Einstellungen fehlen.');
  const v=value as Record<string,unknown>;
  if(Object.keys(v).sort().join()!=='delaySeconds,imageSeconds,motto'||typeof v.motto!=='string'||!v.motto.trim()||v.motto.length>80||/[\u0000-\u001f]/.test(v.motto)||!Number.isInteger(v.delaySeconds)||Number(v.delaySeconds)<0||Number(v.delaySeconds)>30||!Number.isInteger(v.imageSeconds)||Number(v.imageSeconds)<1||Number(v.imageSeconds)>300)throw Error('Sonderbingo: Motto, Startverzögerung (0–30 s) und Bilddauer (1–300 s) prüfen.');
  return {motto:v.motto.trim(),delaySeconds:Number(v.delaySeconds),imageSeconds:Number(v.imageSeconds)};
}
/** Answers remain on the frozen card; only a safe answer-type prompt is public. */
export function specialPrompt(entry:MatchingEntry):string {
  if(entry.answerType)return {ARTIST:'Gesucht: Künstler oder Band',SONG:'Gesucht: Songtitel',PERSON:'Gesucht: Person oder Figur',FILM:'Gesucht: Filmtitel'}[entry.answerType];
  if(entry.presentation.kind!=='MEDIA')return 'Gesucht: passender Begriff auf eurer Karte';
  const variant=entry.presentation.source?.variant;
  if(entry.presentation.source?.kind==='VIDEO')return 'Gesucht: passender Begriff auf eurer Karte';
  if(variant==='music_original_audio'||variant==='music_reverse_audio')return 'Gesucht: Künstler oder Band';
  if(variant==='music_bitcrush_audio'||variant==='lyrics_tts_audio')return 'Gesucht: Songtitel';
  if(entry.presentation.source?.kind==='IMAGE')return 'Gesucht: Person oder Figur';
  return 'Gesucht: Filmtitel';
}
export function specialEntryError(entry:MatchingEntry):string|null {
  if(!entry.keepNumber&&entry.presentation.kind==='SPEECH')return entry.answerType&&!['SONG','FILM'].includes(entry.answerType)?'Vorlesen: Songtitel oder Filmtitel wählen.':null;
  if(entry.keepNumber||entry.presentation.kind!=='MEDIA'||!entry.presentation.source)return 'Ein Rätselmedium und ein Kartenbegriff sind erforderlich.';
  if(entry.presentation.source.kind==='VIDEO')return entry.presentation.source.variant==='question_video'?null:'Bitte ein Video aus dem Video-Slot wählen.';
  const variant=entry.presentation.source.variant,kind=entry.presentation.source.kind;
  if(entry.answerType){
    if(['music_original_audio','music_reverse_audio'].includes(variant)&&!['ARTIST','SONG'].includes(entry.answerType))return 'Musik vorwärts/rückwärts: Künstler/Band oder Songtitel ausdrücklich auswählen.';
    if(variant==='music_bitcrush_audio'&&entry.answerType!=='SONG')return '8-Bit-Musik sucht den Songtitel.';
    if(kind==='IMAGE'&&entry.answerType!=='PERSON')return 'Pixelbilder suchen Person oder Figur.';
    if(variant==='lyrics_tts_audio'&&!['SONG','FILM'].includes(entry.answerType))return 'Vorleseaufnahme: Songtitel oder Filmtitel wählen.';
  }
  if(['music_original_audio','music_reverse_audio','music_bitcrush_audio','lyrics_tts_audio','question_audio'].includes(variant)&&kind!=='AUDIO')return 'Diese Rätselvariante benötigt eine Audioaufnahme.';
  if(['pixel_result_image','pixel_stage_3_image','pixel_stage_2_image','pixel_stage_1_image','question_image'].includes(variant)&&kind!=='IMAGE')return 'Diese Rätselvariante benötigt ein Bild.';
  if(!['music_original_audio','music_reverse_audio','music_bitcrush_audio','lyrics_tts_audio','question_audio','pixel_result_image','pixel_stage_3_image','pixel_stage_2_image','pixel_stage_1_image','question_image'].includes(variant))return 'Bitte eine fertige Rätseldatei wählen; Pixel-Originale sind keine Publikumsrätsel.';
  return null;
}
export function specialAnswerError(entry:MatchingEntry,answers:readonly SourceAnswer[]):string|null {
  if(entry.answerKey==='custom')return null; // Explicit editorial choice, never guessed.
  const answer=answers.find(a=>a.key===entry.answerKey);if(!answer)return 'Kartenantwort fehlt in der Quellfassung.';
  const label=answer.label.toLocaleLowerCase('de-DE');
  const prompt=specialPrompt(entry);
  if(prompt.includes('Künstler')&&!/interpret|künstler|artist|band/.test(label)&&/titel|title/.test(label))return 'Für diese Musikvariante wird Künstler/Band gesucht, nicht der Songtitel.';
  if(prompt.includes('Songtitel')&&!/titel|title/.test(label)&&/interpret|künstler|artist|band/.test(label))return 'Für diese Musikvariante wird der Songtitel gesucht, nicht Künstler/Band.';
  if(answer.key.startsWith('combine:'))return 'Bitte den einzelnen gesuchten Antworttyp auswählen, keine Kombination.';
  return null;
}
