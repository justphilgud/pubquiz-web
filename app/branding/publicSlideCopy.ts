export const PUBLIC_CALENDAR_HINT='Ein Kalender für alle öffentlichen Quizabende von philgud.events.';
/** Read adapter for the former generated default, never a rewrite of editorial copy. */
export function publicCalendarHint(value?:string){
 return value==='Ein Kalender für alle öffentlichen ungegoogelt Quizabende.'||value===undefined?PUBLIC_CALENDAR_HINT:value;
}
