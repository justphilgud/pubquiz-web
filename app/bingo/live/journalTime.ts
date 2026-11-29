/** Event timestamps use the venue timezone, independent of SSR/browser timezone. */
const dateTime = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', year: 'numeric', month: 'numeric', day: 'numeric',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
});
const time = new Intl.DateTimeFormat('de-DE', {
  timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit', second: '2-digit',
});
export function journalDateTime(at: number | string) { return dateTime.format(typeof at === 'string' ? new Date(at) : at); }
export function journalTime(at: number) { return time.format(at); }
