import * as XLSX from 'xlsx';
import {readNamedTables} from '@/app/fragen/import/excel/readWorkbook';
import {mediaKindRules} from '@/app/fragen/editor/mediaSlots';
import {headers,sheetKinds,answerNames,mediaMime,maxImportBytes,type AnswerType,type BingoImportRow,type FileDescriptor,type ImportIssue,type ImportMedia,type ImportSheet,type Preview} from './model';
const sheets=Object.keys(sheetKinds) as ImportSheet[];
const columns=Object.fromEntries(sheets.map(s=>[s,headers])) as Record<string,readonly string[]>;
const limits=Object.fromEntries(sheets.map(s=>[s,75])) as Record<string,number>;
const numberOf=(name:string)=>name.match(/^0*(\d{1,2})(?:-(original|stufe[123]))?\.[a-z0-9]+$/i);
const safeText=(v:string,max:number)=>v.length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
function defaultQuestion(sheet:ImportSheet,type:AnswerType){return sheet==='Erklärung'?'Welcher Begriff wird beschrieben?':`Gesucht: ${answerNames[type]}`;}

export function parseBingoWorkbook(bytes:Buffer,files:FileDescriptor[]):Preview {
 const errors:ImportIssue[]=[],warnings:ImportIssue[]=[],rows:BingoImportRow[]=[];
 const issue=(row:BingoImportRow,field:string,message:string)=>errors.push({sheet:row.sheet,row:row.row,field,message});
 if(files.length>400||new Set(files.map(f=>f.id)).size!==files.length||files.some(f=>!/^\d{1,4}$/.test(f.id)||typeof f.name!=='string'||f.name.length>255||!Number.isSafeInteger(f.size)||f.size<=0||!/^\w{0,32}\/[\w.+-]{1,60}$|^$/.test(f.type)||! /^[a-f0-9]{64}$/.test(f.sha256)))return {rows,errors:[{sheet:'Medienordner',field:'Dateien',message:'Ungültige Dateiliste.'}],warnings};
 const read=readNamedTables(bytes,columns,limits,true);
 errors.push(...read.errors);
 for(const sheet of sheets){
  const table=read.tables.get(sheet);if(!table)continue;
  const config=sheetKinds[sheet];
  for(const entry of table.rows){
   const cell=(field:typeof headers[number])=>entry.cells.get(table.columns.get(field)??-1);
   const get=(field:typeof headers[number])=>cell(field)?.value.trim()??'';
   for(const field of headers){const value=cell(field);if(value?.error&&!(field===headers[0]&&/^\d+$/.test(value.value)&&value.error.startsWith('Bitte die Zelle')))errors.push({sheet,row:entry.number,field,message:value.error});}
   const raw=get(headers[0]),answerType=(Object.keys(answerNames) as AnswerType[]).find(key=>answerNames[key].toLocaleLowerCase('de-DE')===get(headers[4]).toLocaleLowerCase('de-DE'));
   const row:BingoImportRow={sheet,row:entry.number,number:Number(raw),term:get(headers[1]),question:get(headers[2]),solution:get(headers[3]),answerType:answerType??'FILM',category:get(headers[5]),hint:get(headers[6]),notes:get(headers[7]),media:[]};
   if(!/^\d{1,3}$/.test(raw)||!Number.isInteger(row.number)||row.number<1||row.number>75)issue(row,headers[0],'Bingo-Zahl 1–75 erforderlich.');
   if(!row.term||!safeText(row.term,120))issue(row,headers[1],'Kartenbegriff erforderlich (max. 120 Zeichen).');
   if(!row.solution||!safeText(row.solution,500))issue(row,headers[3],'Lösung erforderlich (max. 500 Zeichen).');
   if(!answerType||!(config.answerTypes as readonly string[]).includes(answerType))issue(row,headers[4],`Zulässig: ${config.answerTypes.map(t=>answerNames[t]).join(', ')}.`);
   if(sheet==='Erklärung'&&!row.question)issue(row,headers[2],'Erklärung zum Vorlesen erforderlich.');
   row.question ||=defaultQuestion(sheet,row.answerType);
   for(const [field,value,max] of [[headers[2],row.question,2000],[headers[5],row.category,120],[headers[6],row.hint,1000],[headers[7],row.notes,2000]] as const)if(!safeText(value,max))issue(row,field,`Maximal ${max} Zeichen, keine Steuerzeichen.`);
   if(row.term.trim().toLocaleLowerCase('de-DE')!==row.solution.trim().toLocaleLowerCase('de-DE'))warnings.push({sheet,row:entry.number,field:headers[1],message:'Kartenbegriff weicht von der Lösung ab. Bitte prüfen.'});
   const candidates=files.filter(f=>Number(numberOf(f.name)?.[1])===row.number);
   const used=new Set<string>();
   for(const file of candidates){
    const suffix=numberOf(file.name)?.[2]?.toLowerCase();
    let slot:ImportMedia['slot']=config.slot;
    if(suffix==='original'&&['Musik rückwärts','8-Bit-Musik'].includes(sheet))slot='music_original_audio';
    else if(sheet==='Pixelgrafik'&&suffix==='original')slot='pixel_original_image';
    else if(sheet==='Pixelgrafik'&&suffix?.startsWith('stufe'))slot=`pixel_stage_${suffix.at(-1)}_image` as ImportMedia['slot'];
    else if(suffix){issue(row,'Medien',`Dateiname ${file.name} gehört zu keinem unterstützten Slot.`);continue;}
    const kind=config.kind,mime=mediaMime(file.name,kind);
    if(!mime||file.type&&!mediaKindRules[kind].mimeTypes.includes(file.type)||file.size>mediaKindRules[kind].maximumSizeInBytes){issue(row,'Medien',`Dateiformat oder Größe für ${file.name} unzulässig.`);continue;}
    if(used.has(slot)){issue(row,'Medien',`Mehrdeutige Zuordnung für ${slot}.`);continue;}used.add(slot);
    row.media.push({file,slot,kind});
   }
   if(!used.has(config.slot)&&sheet!=='Erklärung')issue(row,'Medien','Passende Mediendatei fehlt.');
   if(['Musik rückwärts','8-Bit-Musik'].includes(sheet)&&!used.has('music_original_audio'))warnings.push({sheet,row:entry.number,field:'Medien',message:'Originalaufnahme fehlt; die vorbereitete Version bleibt spielbar.'});
   if(sheet==='Pixelgrafik'&&['pixel_stage_1_image','pixel_stage_3_image','pixel_original_image'].some(slot=>!used.has(slot)))warnings.push({sheet,row:entry.number,field:'Medien',message:'Weitere Pixelstufen oder Original fehlen. Vorhandene Stufen bleiben unverändert.'});
   rows.push(row);
  }
 }
 if(!rows.length)errors.push({sheet:'Datei',field:'Runde',message:'Keine Fragen vorhanden.'});
 const byNumber=new Map<number,BingoImportRow>(),byTerm=new Map<string,BingoImportRow>();
 for(const row of rows){const term=row.term.toLocaleLowerCase('de-DE').replace(/\s+/g,' ');if(byNumber.has(row.number))issue(row,headers[0],'Doppelte Bingo-Zahl.');else byNumber.set(row.number,row);
  if(byTerm.has(term))issue(row,headers[1],`Doppelter Kartenbegriff wie Kugel ${byTerm.get(term)!.number}.`);else byTerm.set(term,row);}
 const missing=Array.from({length:75},(_,i)=>i+1).filter(n=>!byNumber.has(n));
 if(missing.length)errors.push({sheet:'Datei',field:'Vollständigkeit',message:`Es fehlen ${missing.length} Bingo-Zahlen: ${missing.join(', ')}.`});
 const used=new Set(rows.flatMap(r=>r.media.map(m=>m.file.id)));
 if(files.some(f=>!used.has(f.id)))warnings.push({sheet:'Medienordner',field:'Dateien',message:`${files.filter(f=>!used.has(f.id)).length} nicht zugeordnete Dateien werden ignoriert.`});
 if(rows.flatMap(r=>r.media).reduce((sum,m)=>sum+m.file.size,0)>maxImportBytes)errors.push({sheet:'Medienordner',field:'Größe',message:'Die Auswahl überschreitet das bestehende Speicherbudget von 200 MB für eine Runde.'});
 return {rows:rows.sort((a,b)=>a.number-b.number),errors,warnings};
}
export function writeBingoWorkbook(example=false):Buffer {
 const book=XLSX.utils.book_new();
 const guide=XLSX.utils.aoa_to_sheet([['Bingo-Import','Format 1'],['Pflichtfelder','Mit * gekennzeichnet. Bei Erklärung ist auch die Fragestellung Pflicht.'],['Bingo-Zahl','1 bis 75 genau einmal über alle Tabellenblätter.'],['Dateien','1.mp3, 01.mp3, 001.mp3 sind gleichwertig. Nur eine Datei pro Slot.'],['Musik rückwärts / 8-Bit','Hauptdatei ist bereits vorbereitet; optional 016-original.mp3.'],['Pixelgrafik','046.png = Stufe 2; 046-stufe1.png, 046-stufe3.png, 046-original.png optional.'],['Video','061.mp4 oder 061.webm. Gesamtes Video mit Ton.'],['Erklärung','Fragestellung wird vorgelesen, optional vorbereitete Audiodatei.'],['Antworttyp','Interpret, Songtitel, Person oder Figur, Filmtitel je nach Template.'],['Kategorie','Optional, vorhandener aktiver Kategoriename.'],['Hinweistext','Wird nur durch Moderation veröffentlicht. Moderationsnotizen bleiben privat.'],['Medien','Vorbereitete Dateien. Es findet keine inhaltliche Medienbearbeitung statt.'],['Import','Leere Zielrunde auswählen, Excel und Medienordner prüfen, dann bestätigen.'],['Beispiel','Die 75 Beispielzeilen verwenden synthetische Begriffe und erwartete Dateinamen.']]);guide['!cols']=[{wch:28},{wch:105}];XLSX.utils.book_append_sheet(book,guide,'Anleitung');
 for(const sheet of sheets){
  const values:string[][]=[];
  if(example)for(let n=1;n<=75;n++){const expected=n<=15?'Musik vorwärts':n<=30?'Musik rückwärts':n<=45?'8-Bit-Musik':n<=60?'Pixelgrafik':'Video';if(sheet!==expected)continue;const type=sheet==='Pixelgrafik'?'PERSON':sheet==='Video'?'FILM':'SONG';const answer=`Beispiel ${String(n).padStart(3,'0')}`;values.push([String(n),answer,defaultQuestion(sheet,type),answer,answerNames[type],'','','']);}
  const table=XLSX.utils.aoa_to_sheet([[...headers],...values]);
  for(let row=1;row<=75;row++)for(let col=0;col<headers.length;col++){const cell=XLSX.utils.encode_cell({r:row,c:col});table[cell]={...(table[cell]??{t:'s',v:''}),z:'@'};}
  table['!ref']=XLSX.utils.encode_range({r:0,c:0},{r:75,c:headers.length-1});
  table['!cols']=[14,27,64,28,26,24,44,55].map(wch=>({wch}));
  table['!autofilter']={ref:XLSX.utils.encode_range({r:0,c:0},{r:values.length,c:headers.length-1})};
  XLSX.utils.book_append_sheet(book,table,sheet);
 }
 return XLSX.write(book,{type:'buffer',bookType:'xlsx',compression:true});
}
