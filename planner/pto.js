// Dates and vacation days (T1.7). Holidays, bridges and the best set of breaks come from planner/pto-calendar.js,
// the browser copy of src/ptoCalendar.js, so the planner and /time-off can never disagree about a holiday.
// Dates in, dates out are 'YYYY-MM-DD' strings; the Date objects the rest of the planner uses are converted at the edge.
import {
  COMMON_HOLIDAY_SET, HOLIDAY_NAMES, holidaysInRange, bridgeOpportunities, optimize, isWeekend, addDays, daysBetweenInclusive,
} from './pto-calendar.js';

const FIRST_START_DAYS = 14;  // never suggest a break that starts in the next two weeks
const LOOKAHEAD_DAYS = 330;
const MAX_PTO_PER_BREAK = 10; // the calendar's own cap is 5; a two-week break needs up to 10
const MAX_BREAK_DAYS = 23;
const MIN_BREAK_DAYS = 4;

const nameOf = (h) => (h.observed !== h.date ? HOLIDAY_NAMES[h.key] + ' (observed)' : HOLIDAY_NAMES[h.key]);

// { 'YYYY-MM-DD': 'Memorial Day' } for every holiday day off between two dates, observed dates, common employer set.
export function holidayMap(from, to) {
  const out = {};
  holidaysInRange({ from, to, keys: COMMON_HOLIDAY_SET }).forEach((h) => { out[h.observed] = nameOf(h); });
  return out;
}

// Every whole run of days off from two weeks out to about eleven months out that needs 1 to 10 vacation days.
// Holiday runs of up to 5 days come from the calendar's bridgeOpportunities; longer runs and plain weekend runs are
// found with the same rule (weekends and holidays are free, a run never stops short of an adjacent day off).
export function candidateBreaks(today) {
  const from = addDays(today, FIRST_START_DAYS);
  const to = addDays(today, LOOKAHEAD_DAYS);
  const reachEnd = addDays(to, 10);
  const holidays = holidaysInRange({ from, to: reachEnd, keys: COMMON_HOLIDAY_SET });
  const off = new Set(holidays.map((h) => h.observed));
  const isOff = (d) => isWeekend(d) || off.has(d);
  const byId = new Map();
  const label = (start, end) => holidays.filter((h) => h.observed >= start && h.observed <= end).map(nameOf);
  const add = (start, end, ptoUsed, ptoDates) => {
    const id = start + ':' + end;
    if (byId.has(id)) return;
    const len = daysBetweenInclusive(start, end);
    byId.set(id, { start, end, len, ptoUsed, ptoDates, holidays: label(start, end), ratio: ptoUsed ? len / ptoUsed : Infinity });
  };
  bridgeOpportunities({ from, to, holidays, earliest: from }).forEach((b) => {
    if (b.ptoUsed > 0 && b.daysOff >= MIN_BREAK_DAYS) add(b.start, b.end, b.ptoUsed, b.ptoDates);
  });
  for (let s = from; s <= to; s = addDays(s, 1)) {
    if (!isOff(s) || isOff(addDays(s, -1))) continue;
    for (let len = MIN_BREAK_DAYS; len <= MAX_BREAK_DAYS; len += 1) {
      const e = addDays(s, len - 1);
      if (e > reachEnd) break;
      if (!isOff(e) || isOff(addDays(e, 1))) continue;
      const ptoDates = [];
      for (let d = s; d <= e; d = addDays(d, 1)) if (!isOff(d)) ptoDates.push(d);
      if (ptoDates.length > 0 && ptoDates.length <= MAX_PTO_PER_BREAK) add(s, e, ptoDates.length, ptoDates);
    }
  }
  return [...byId.values()].sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.end < b.end ? -1 : 1));
}

const asBlock = (w) => ({ start: w.start, end: w.end, ptoDates: w.ptoDates, ptoUsed: w.ptoUsed, daysOff: w.len, holidayKeys: [] });
const noOverlap = (a, b) => a.end < addDays(b.start, -10) || a.start > addDays(b.end, 10);

// Up to three breaks that give the most days away for the vacation days the visitor has. Exact (never over budget,
// never overlapping), then the three best by days away per vacation day, in date order.
export function suggestBreaks(today, budget) {
  const all = candidateBreaks(today);
  const best = optimize({ budget, blocks: all.map(asBlock), minDaysOff: 5 }).plan;
  const ids = new Set(best.map((b) => b.start + ':' + b.end));
  const chosen = all.filter((w) => ids.has(w.start + ':' + w.end));
  chosen.sort((a, b) => b.ratio - a.ratio || b.len - a.len);
  return chosen.slice(0, 3).sort((a, b) => (a.start < b.start ? -1 : 1));
}

// Breaks that start in a month (or any month when null), at least as long as the trip wants, within the budget.
export function breaksIn(today, month, budget, wantDays) {
  const min = Math.min(Math.max(wantDays, MIN_BREAK_DAYS), 9);
  const out = candidateBreaks(today)
    .filter((w) => w.ptoUsed <= budget && w.len >= min && (month == null || Number(w.start.slice(5, 7)) - 1 === month));
  out.sort((a, b) => b.ratio - a.ratio || a.ptoUsed - b.ptoUsed);
  const pick = [];
  out.forEach((w) => { if (pick.length < 3 && !pick.some((p) => !noOverlap(w, p))) pick.push(w); });
  return pick.sort((a, b) => (a.start < b.start ? -1 : 1));
}

export function breakName(w) {
  if (w.holidays.length) return w.holidays.slice(0, 2).join(' & ');
  const mid = new Date((Date.parse(w.start) + Date.parse(w.end)) / 2).getUTCMonth();
  return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][mid] + ' getaway';
}
