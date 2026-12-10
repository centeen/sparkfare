// S4: a calendar file for the dated steps, built entirely in the browser from the plan on screen. Nothing is sent anywhere, no account is
// needed, and the file carries only step titles and a short reason: no partner or booking links, no helper or pet names, no addresses or codes.
import { buildLeaveByIcs } from '../leave-by-rules.js';
import { looksLikeSecret } from './secret-check.js';

const esc = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// `names` are words to keep out of the file (pet and helper names the person typed); each is replaced by a neutral word.
export function scrubText(text, names = []) {
  let t = String(text == null ? '' : text).replace(/https?:\/\/\S+/gi, '').replace(/\s{2,}/g, ' ').trim();
  for (const n of names.filter((x) => typeof x === 'string' && x.trim().length > 1)) t = t.replace(new RegExp('\\b' + esc(n.trim()) + "(?:'s)?\\b", 'gi'), 'your helper');
  return t;
}

export function calendarItems(steps, { done = {}, names = [] } = {}) {
  return (steps || [])
    .filter((s) => s && s.actByDate && /^\d{4}-\d{2}-\d{2}$/.test(s.actByDate) && s.status !== 'held' && s.status !== 'not_yet_required' && !done[s.id || s.key])
    .map((s) => ({ id: String(s.id || s.key), actByDate: s.actByDate, title: scrubText(s.t, names), why: scrubText(s.why, names) }))
    .filter((s) => s.title && !looksLikeSecret(s.title) && !looksLikeSecret(s.why));
}

export function calendarFile(steps, opts = {}) {
  const items = calendarItems(steps, opts);
  return items.length ? buildLeaveByIcs(items, { title: 'Sparkfare trip plan', uidPrefix: 'sparkfare-plan', stamp: opts.stamp || null }) : null;
}
