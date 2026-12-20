"use server";
import {MatchingError} from '../preparation/matching';
import { requireActor } from "@/app/lib/permissions";
import { startLive, commandLive } from "./repository.server";
import type { LiveCommand } from "./live";

const messages: Record<string, string> = {
  ROUND_NOT_STARTED: "Bitte zuerst die Runde über Runde starten beginnen.",
  INVALID_PRESENTATION_TRANSITION: "Der Ablauf wurde zwischenzeitlich geändert. Bitte aktuellen Stand laden.",
  WILDCARD_CONTENT_CONFLICT: "Diese Wildcard passt nicht zum Inhalt dieser Runde. Zahlen- und Themenkarten benötigen dieselbe eingefrorene Zuordnung.",
  WRONG_ROUND: "Diese Karte gehört zu einer anderen Bingorunde. Bitte Rundennummer und Kartenkennung prüfen.",
  ROUND_LIMIT: "Höchstens zehn Runden pro Bingoabend.",
  ALREADY_CONFIRMED: "Diese Gewinnstufe wurde für diese Karte bereits bestätigt. Es werden keine doppelten Lose vergeben.",
  OLD_CARD: "Alte Bingokarte – gehört nicht zum aktuellen Bingo-Abend",
  CARD_NOT_ACTIVE: "Diese Karte liegt außerhalb der aktiven Kartenauswahl dieser Runde.",
  CARD_NOT_FOUND: "Karte im aktuellen Bingo-Abend nicht gefunden",
  AMBIGUOUS_CARD: "Kartenkennung ist nicht eindeutig. Bitte die vollständige Kennung verwenden.",
  INVALID_NUMBER: "Bitte eine ganze Zahl von 1 bis 75 eingeben.",
  DUPLICATE_DRAW_NUMBER: "Diese Zahl wurde bereits veröffentlicht.",
  REVISION_CONFLICT: "Ein anderes Fenster hat den Stand geändert. Bitte aktuellen Stand laden; deine Eingaben bleiben erhalten.",
  REQUEST_REUSED: "Diese Anfrage wurde bereits mit anderen Angaben verwendet.",
  ACTIVE_RUN_EXISTS: "Es gibt bereits einen laufenden oder pausierten Durchlauf.",
  PREPARATION_CHANGED: "Die Vorbereitung wurde geändert. Bitte neu laden.",
  INVALID_NEXT_ROUND: "Die ausgewählte Runde ist im aktuellen Ablauf nicht verfügbar.",
  INVALID_FROZEN_CARDS: "Der Runde sind keine verwendbaren Karten zugeordnet oder die erfasste Ausgabe übersteigt den verfügbaren Kartensatz.",
  NO_ASSIGNED_CARDS: "Bitte zuerst vorhandene Kartenserien ausdrücklich dieser Runde zuordnen.",
  RUN_ENDED: "Dieser Durchlauf ist beendet und kann nicht verändert werden.",
  RUN_NOT_RUNNING: "Zahlen und neue Rufe sind nur bei laufendem Spiel möglich.",
  CLAIM_NOT_COVERED: "Die gerufene Gewinnstufe war zum Rufzeitpunkt nicht erfüllt.",
  CARD_OR_CALL_NOT_FOUND: "Karte oder Ruf nicht gefunden. Nur zugeordnete Karten dieses Durchlaufs sind erlaubt.",
  TARGET_BELOW_DRAW_COUNT: "Das Ziel darf nicht unter der Zahl veröffentlichter Ziehungen liegen.",
  REASON_REQUIRED: "Bitte eine Begründung mit 1 bis 1000 Zeichen eingeben.",
};
export async function saveLive(input:
  | { operation: "start"; gameId: string; roundId: string; requestId: string; expectedSeriesId: number; preparationRevision: number }
  | { operation: "command"; gameId: string; runId: string; requestId: string; revision: number; command: LiveCommand }) {
  const { actor } = await requireActor();
  try {
    if (input.operation === "start") return { success: true as const, ...await startLive(actor.userId, input) };
    if (input.operation !== "command") throw Error("INVALID_COMMAND");
    return { success: true as const, ...await commandLive(actor.userId, input) };
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    return { success: false as const, message: messages[code] ?? "Nicht gespeichert. Bitte Rechte, Produktfreischaltung und aktuellen Stand prüfen. Deine Eingaben bleiben erhalten." };
  }
}

export async function saveEventRun(input:
 |{operation:"start";gameId:string;requestId:string;expectedSeriesId:number;preparationRevision:number}
 |{operation:"command";gameId:string;runId:string;requestId:string;revision:number;command:import("./eventRun").EventCommand}){
 const {actor}=await requireActor();
 try{if(input.operation!=="start"&&input.operation!=="command")throw Error("INVALID_COMMAND");const api=await import("./eventRepository.server");return {success:true as const,...(input.operation==="start"?await api.startEventRun(actor.userId,input,{automaticPresentation:true}):await api.commandEventRun(actor.userId,input))};}
 catch(error){const code=error instanceof Error?error.message:"";return {success:false as const,code,message:error instanceof MatchingError?error.message:code==="MATCHING_CARDS_CONFLICT"?"Karten und Rundenzuordnung stimmen nicht überein. Bitte die gespeicherten Fassungen in der Vorbereitung prüfen.":code==="CALL_CONTEXT_CONFLICT"?"Der Ziehungsstand hat sich geändert. Der Ruf wurde nicht umgedeutet. Bitte den aktuellen Stand prüfen und den Konflikt klären.":code==="OPEN_CLAIMS"?"Bitte erforderliche Nachprüfungen gespeicherter Kartenentscheidungen zuerst klären.":code==="ROUND_NOT_OPEN"?"Diese Runde ist geschlossen und kann nicht verändert werden.":messages[code]??"Nicht gespeichert. Bitte aktuellen Stand, Rechte und Karten prüfen. Deine Eingaben bleiben erhalten."};}
}

export async function resolveCardCode(gameId:string,code:string,scope?:{runId:string;ordinal?:number;wildcard?:boolean}) {
 const {actor}=await requireActor();
 try {const {resolveEveningCard}=await import('./eventRepository.server');return {success:true as const,cardId:await resolveEveningCard(actor.userId,gameId,code,scope)};}
 catch(error){return {success:false as const,message:messages[error instanceof Error?error.message:'']??'Karte nicht gefunden oder kein Zugriff.'};}
}
