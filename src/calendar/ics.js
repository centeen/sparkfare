// The shared calendar builder for the Away plan (D-200, PR 1). Pure: no imports, no clock, no network, so the Worker and the
// browser can use the same file (the browser copy is made by a sync script in a later PR, like leave-by-rules.js).
//
// RFC 5545: CRLF line ends, lines folded at 75 octets without splitting a character, text escaped, DTSTAMP in UTC, all-day events as
// DTSTART;VALUE=DATE with an exclusive DTEND;VALUE=DATE.
//
// UIDs are `<stepId>-<planKey>@sparkfare.com`. planKey is a random id made once per plan and kept with the plan; it is never derived from
// dates, names or an email address, so importing the same plan again updates the events instead of adding copies. The builder refuses a
// stepId or planKey with anything but letters, digits, hyphen and underscore, so neither can inject a line or a second UID.
//
// This module writes only what it is given. It does not know about partners, helpers, pets or addresses; whoever builds the events decides
// what goes in them (PR 2 holds the forbidden-field rules).

const ID = /^[A-Za-z0-9_-]{1,64}$/;
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export const ICS = { PRODID: '-//Sparkfare//Away Plan//EN', DOMAIN: 'sparkfare.com', ALARM_TRIGGER: 'PT9H' };

/** Escape text values: backslash, semicolon, comma and newlines. */
export function icsEscape(text) {
  return String(text == null ? '' : text)
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r\n|\r|\n/g, '\\n');
}

const encoder = new TextEncoder();

/** Fold one content line at 75 octets (continuation lines start with one space, so they hold 74). Never splits a character. */
export function foldLine(line) {
  if (encoder.encode(line).length <= 75) return line;
  const parts = [];
  let cur = '';
  let size = 0;
  let limit = 75;
  for (const ch of line) {
    const n = encoder.encode(ch).length;
    if (size + n > limit) { parts.push(cur); cur = ''; size = 0; limit = 74; }
    cur += ch;
    size += n;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

function validIso(s) {
  if (typeof s !== 'string' || !ISO.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}

/** The day after an ISO date, as an ISO date (UTC, so daylight time never moves it). */
export function nextDay(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

const compact = (iso) => iso.replace(/-/g, '');
const stampUtc = (now) => now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

/** UID for one event. Same step and plan give the same UID on every build. */
export function eventUid(stepId, planKey) {
  if (!ID.test(String(stepId))) throw new Error('Calendar: bad step id');
  if (!ID.test(String(planKey))) throw new Error('Calendar: bad plan key');
  return `${stepId}-${planKey}@${ICS.DOMAIN}`;
}

/** A text-property line with a single-line value (SUMMARY and the like). */
const text = (name, value) => `${name}:${icsEscape(value)}`;

function vevent({ uid, date, endDate, summary, description, url, alarm, stamp }) {
  const lines = [
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(date)}`,
    `DTEND;VALUE=DATE:${compact(endDate)}`,
    text('SUMMARY', summary),
  ];
  if (description) lines.push(text('DESCRIPTION', description));
  if (url) lines.push(`URL:${String(url).replace(/[\r\n]/g, '')}`);
  lines.push('TRANSP:TRANSPARENT');
  if (alarm) {
    lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `TRIGGER;RELATED=START:${ICS.ALARM_TRIGGER}`, text('DESCRIPTION', summary), 'END:VALARM');
  }
  lines.push('END:VEVENT');
  return lines;
}

/**
 * Build a calendar file.
 *   events   [{ stepId, date: 'YYYY-MM-DD', title, description?, url? }]   one all-day event each, on `date`
 *   trip     { leave, back, title } optional all-day event from leave to the day after back
 *   planKey  the plan's random id (letters, digits, - and _)
 *   calName  optional X-WR-CALNAME
 *   alarm    true: a display alarm at 9 am on each step's day (not on the trip event)
 *   now      Date used for DTSTAMP (UTC); the caller passes it so the output is testable
 * Events whose date is not a real ISO date are skipped, never written half-formed.
 */
export function buildPlanIcs({ events = [], trip = null, planKey, calName = '', alarm = false, now = new Date() } = {}) {
  if (!ID.test(String(planKey))) throw new Error('Calendar: bad plan key');
  const stamp = stampUtc(now);
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:${ICS.PRODID}`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  if (calName) lines.push(text('X-WR-CALNAME', calName));

  if (trip && validIso(trip.leave) && validIso(trip.back) && trip.back >= trip.leave) {
    lines.push(...vevent({
      uid: eventUid('trip', planKey), date: trip.leave, endDate: nextDay(trip.back),
      summary: trip.title || 'Away: your trip', stamp, alarm: false,
    }));
  }
  for (const e of events || []) {
    if (!e || !validIso(e.date)) continue;
    lines.push(...vevent({
      uid: eventUid(e.stepId, planKey), date: e.date, endDate: nextDay(e.date),
      summary: e.title, description: e.description, url: e.url, stamp, alarm: !!alarm,
    }));
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/** A short ASCII file name with no dates: sparkfare-<destination-slug>-plan.ics. */
export function planFileName(destination) {
  const slug = String(destination || '')
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `sparkfare-${slug || 'trip'}-plan.ics`;
}
