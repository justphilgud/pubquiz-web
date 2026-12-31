'use server';
import {requireActor} from '@/app/lib/permissions';
import {writeCeremony,type CeremonyCommand} from './ceremonyRepository.server';

const errorMessages:Record<string,string>={
 WINNER_ORDER:'Bitte Platzierungen in der Reihenfolge 3, 2, 1 auslosen. Nur gepflegte Preise sind verfügbar.',
 WINNER_NUMBER_USED:'Diese Kugel wurde bereits gezogen.',
 WINNER_ALREADY_PUBLISHED:'Für diesen Platz wurde bereits ein Gewinner veröffentlicht.',
 WINNER_DISABLED:'Gewinnerrunde ist deaktiviert oder es fehlen Preise.',
 WINNER_REVIEW_REQUIRED:'Ein veröffentlichter Gewinner benötigt eine ausdrückliche Korrektur.',
 WINNER_PRIZE_MISSING:'Für diese Platzierung fehlt der Preis.',
 INVALID_WINNER_NAME:'Der Name darf höchstens 80 Zeichen lang sein und keine Steuer- oder HTML-Zeichen enthalten.',
 WINNER_CORRECTION_LIMIT:'Korrekturgrenze erreicht. Bitte den dokumentierten Verlauf prüfen.',
 OUTRO_NOT_READY:'Das Outro folgt erst nach allen Runden oder dem ausdrücklichen Eventabschluss.',
 REVISION_CONFLICT:'Ein anderes Fenster hat den Stand geändert. Bitte neu laden.',
 RAFFLE_OVER_CAPACITY:'Es gibt mehr gültige Lose als Kugeln. Für die Ziehung jedes Los gleich berücksichtigen, etwa mit einzelnen Loszetteln.',
 RAFFLE_EMPTY:'Es sind keine Lose mehr verfügbar. Der Hauptpreis bleibt offen.',
 RAFFLE_POOL_CHANGED:'Die bestätigten Lose stimmen nicht mehr mit der gespeicherten Zuordnung überein.',
 INVALID_RAFFLE_BALL_COUNT:'Bitte einen Kugelsatz mit 75 oder 90 Kugeln auswählen.',
 INVALID_RAFFLE_NUMBER:'Diese Nummer ist keinem gültigen verfügbaren Los zugeordnet.',
 RAFFLE_REVIEW_REQUIRED:'Gewinne müssen vor der Abschlussverlosung nachgeprüft werden.',
 RAFFLE_NOT_READY:'Bitte erst den Abend abschließen und den Preisplatz öffnen.',
};

export async function saveCeremony(gameId:string,revision:number,command:CeremonyCommand){
 const {actor}=await requireActor();
 try{return {success:true as const,state:await writeCeremony(actor.userId,gameId,revision,command)};}
 catch(error){
  const message=error instanceof Error?errorMessages[error.message]:undefined;
  return {success:false as const,message:message??'Nicht gespeichert. Bitte Angaben, Rechte und Datenbankmigration prüfen.'};
 }
}
