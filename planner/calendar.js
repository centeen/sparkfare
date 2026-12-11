// The plan's dated steps as a calendar file, built on this device (S4). Nothing is sent anywhere. The file carries step titles and, where a
// step has one, its official page: no partner links, helper or pet names, addresses or codes.
import { S, add, iso, getToday, trip } from './state.js';
import { stepsOut, resolveStepLink } from './steps.js';
import { icsEscape, foldLine } from './pto-calendar.js';

const compact = (d) => iso(d).replace(/-/g, '');

// Only steps with a day, still open. A step whose day has passed goes on today, as the list shows it ("Now").
export function calendarEntries() {
  const t = trip();
  if (!t.leave) return [];
  const today = getToday();
  const done = new Set(Array.isArray(S.done) ? S.done : []);
  return stepsOut({ helpers: {}, pet: { ...(S.pet || {}), name: '' } })
    .map((x, i) => ({ x, key: x.id || ('o' + i + x.t.length) }))
    .filter(({ x, key }) => x.off != null && !done.has(key) && !(S.done2 || {})[key])
    .map(({ x, key }) => {
      const day = add(t.leave, x.off);
      const link = x.link ? resolveStepLink(x.link, x) : null;
      return { id: key, title: x.t, date: x.off < 0 && day < today ? today : day, url: (link && link.kind === 'official' ? link.href : null) || x.officialUrl };
    });
}

export function planIcs(entries = calendarEntries(), now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sparkfare//Trip plan//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Sparkfare trip plan'];
  for (const e of entries) {
    lines.push('BEGIN:VEVENT', 'UID:' + e.id + '-' + compact(e.date) + '@sparkfare.com', 'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + compact(e.date), 'DTEND;VALUE=DATE:' + compact(add(e.date, 1)), 'SUMMARY:' + icsEscape(e.title));
    if (e.url) lines.push('DESCRIPTION:' + icsEscape('Official page: ' + e.url), 'URL:' + e.url);
    lines.push('TRANSP:TRANSPARENT', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

export function downloadPlanIcs(doc = document) {
  const entries = calendarEntries();
  if (!entries.length) return;
  const url = URL.createObjectURL(new Blob([planIcs(entries)], { type: 'text/calendar;charset=utf-8' }));
  const a = doc.createElement('a');
  a.href = url;
  a.download = 'sparkfare-plan.ics';
  doc.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function calendarButtonHTML() {
  return calendarEntries().length ? '<p><button class="link" type="button" data-action="save-ics">Add these dates to your calendar</button></p>' : '';
}
