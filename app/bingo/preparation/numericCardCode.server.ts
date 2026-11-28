import 'server-only';
import type {Prisma} from '@/app/generated/prisma/client';
import {BingoPreparationError} from './policy';
import {numericCardCode} from './numericCardCode';
/** Caller holds the existing game write lock. Monthly allocation is serialized across games. */
export async function allocateCardCodes(tx:Prisma.TransactionClient,game:{id:string;datum:Date|null},round:{id:string;position:number},count:number,wildcard:boolean){
 if(!game.datum)throw new BingoPreparationError('Bitte zuerst das Datum des Bingo-Abends speichern. Neue Kartencodes benötigen Jahr und Monat.');
 const year=game.datum.getUTCFullYear(),month=game.datum.getUTCMonth()+1;
 if(year<2000||year>2099)throw new BingoPreparationError('Kartencodes unterstützen Abenddaten von 2000 bis 2099.');
 await tx.$queryRaw`SELECT pg_advisory_xact_lock(860014,${year*100+month})::text`;
 let [scope]=await tx.$queryRaw<{year:number;month:number;evening:number}[]>`SELECT year,month,evening FROM pubquiz.bingo_code_evenings WHERE game_id=${game.id}::uuid`;
 if(scope&&(scope.year!==year||scope.month!==month))throw new BingoPreparationError('Für diesen Abend sind bereits Codes vergeben. Monat und Jahr müssen zum gedruckten Kartensatz passen; bitte Datum zurücksetzen oder einen neuen Abend anlegen.');
 if(!scope){
  const used=await tx.$queryRaw<{evening:number}[]>`SELECT evening FROM pubquiz.bingo_code_evenings WHERE year=${year} AND month=${month}`;
  const evening=Array.from({length:9},(_,i)=>i+1).find(n=>!used.some(u=>u.evening===n));
  if(!evening)throw new BingoPreparationError('Alle neun Abendnummern dieses Monats sind vergeben. Bitte einen anderen Monat wählen oder den Codebereich vor weiteren Abenden erweitern lassen. Bestehende Codes bleiben erhalten.');
  await tx.$executeRaw`INSERT INTO pubquiz.bingo_code_evenings(game_id,year,month,evening) VALUES(${game.id}::uuid,${year},${month},${evening})`;scope={year,month,evening};
 }
 const scopes=await tx.$queryRaw<{round_id:string;round_number:number}[]>`SELECT round_id,round_number FROM pubquiz.bingo_code_rounds WHERE game_id=${game.id}::uuid`;
 let number=wildcard?0:scopes.find(s=>s.round_id===round.id&&s.round_number>0)?.round_number;
 if(number===undefined){number=round.position;if(number>99||scopes.some(s=>s.round_number===number))number=Array.from({length:99},(_,i)=>i+1).find(n=>!scopes.some(s=>s.round_number===n));}
 if(number===undefined)throw new BingoPreparationError('Alle 99 Rundencodes sind vergeben. Bitte einen neuen Abend anlegen.');
 if(!scopes.some(s=>s.round_number===number))await tx.$executeRaw`INSERT INTO pubquiz.bingo_code_rounds(game_id,round_id,round_number) VALUES(${game.id}::uuid,${round.id}::uuid,${number})`;
 if(scopes.some(s=>s.round_number===number&&s.round_id!==round.id))throw new BingoPreparationError('Die letzte Runde wurde nach Vergabe der Wildcard-Codes geändert. Bitte den ursprünglichen Rundenzuschnitt erhalten.');
 const prefix=numericCardCode(year,month,scope.evening,number,1).slice(0,-3);
 const [row]=await tx.$queryRaw<{n:number}[]>`SELECT coalesce(max(right(public_code,3)::int),0)::int n FROM pubquiz.bingo_cards WHERE public_code LIKE ${prefix+'%'}`;
 if(row.n+count>999)throw new BingoPreparationError('Höchstens 999 neue Karten pro Runde beziehungsweise Wildcard-Bestand. Bitte weniger Zusatzbögen wählen.');
 return Array.from({length:count},(_,i)=>prefix+String(row.n+i+1).padStart(3,'0'));
}
