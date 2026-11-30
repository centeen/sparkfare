#!/usr/bin/env node
// Turns the "Valid passport requirements" text copied from a State Department country page into a PASSPORT_RULES entry (proposal only).
//   node scripts/passport-record-from-quote.mjs content/country_guides/passport_records_input.csv
// Reads CSV rows `iso,country,priority,page_date,quote` and prints entries to paste into src/data/leaveByRules.js after review. It never
// edits that file, and a row it cannot classify becomes kind 'check' (the page is then only linked, never quoted as a rule). The classifier
// is tested against every record already in PASSPORT_RULES.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const toNum = (w) => (/^\d+$/.test(w) ? Number(w) : NUM[String(w).toLowerCase()] ?? null);
const AMOUNT = '(\\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve)';

export function classifyQuote(quote) {
  const q = String(quote || '').replace(/[‘’]/g, "'").replace(/\s+/g, ' ').trim();
  const out = { kind: 'check' };
  const rec = q.match(new RegExp(`(?:recommend(?:s|ed)?\\s+${AMOUNT}[- ]months?|${AMOUNT}[- ]months?(?:'s)?\\s+(?:of\\s+)?validity\\s+is\\s+recommended)`, 'i'));
  if (rec) out.recommendMonths = toNum(rec[1] || rec[2]);
  const amt = q.match(new RegExp(`${AMOUNT}[- ]months?(?:'s?)?\\s+(?:of\\s+)?validity\\s+(?!is recommended)([^.]*)`, 'i'));
  const days = q.match(new RegExp(`(?:valid\\s+for\\s+|validity\\s+of\\s+)?(\\d+)\\s+days\\s+(?:after|beyond)\\s+([^.]*)`, 'i'));
  const monthsFirst = q.match(new RegExp(`(?:valid\\s+for\\s+(?:at\\s+least\\s+)?${AMOUNT}\\s+months?)\\s+(?:after|beyond)\\s+([^.]*)`, 'i'));
  const mm = amt ? { n: toNum(amt[1]), tail: amt[2] } : monthsFirst ? { n: toNum(monthsFirst[1]), tail: monthsFirst[2] } : null;
  const atEntryAmount = q.match(new RegExp(`valid\\s+for\\s+(?:at\\s+least\\s+)?${AMOUNT}\\s+months?\\s+at\\s+the\\s+time\\s+of\\s+entry`, 'i'));
  if (!mm && !days && atEntryAmount && toNum(atEntryAmount[1])) return { ...out, kind: 'entry', months: toNum(atEntryAmount[1]) };
  const tailText = mm ? mm.tail : days ? days[2] : '';
  const isDeparture = /departure|exit|leave|leaving/i.test(tailText);
  const isEntry = /arrival|entry|arrive|enter/i.test(tailText);
  if (mm && mm.n && isDeparture) return { ...out, kind: 'departure', months: mm.n };
  if (mm && mm.n && isEntry) return { ...out, kind: 'entry', months: mm.n };
  if (days && isDeparture) return { ...out, kind: 'departure', days: Number(days[1]) };
  if (days && isEntry) return { ...out, kind: 'entry', days: Number(days[1]) };
  if (/(entire|whole) stay|duration of (your|the) stay|period of (your |the )?stay|through (your|the) (intended )?stay/i.test(q)) return { ...out, kind: 'stay' };
  if (/valid at the time of entry|valid at time of entry|valid on (the day of )?entry/i.test(q) && !rec) return { ...out, kind: 'at_entry' };
  if (/valid at the time of entry/i.test(q)) return { ...out, kind: 'at_entry' };
  return out;
}

export function toRuleEntry({ iso, page_date, quote }, asOf) {
  const c = classifyQuote(quote);
  const parts = [`id: 'passport-${iso}'`, `country: '${iso}'`, `kind: '${c.kind}'`];
  if (c.months != null) parts.push(`months: ${c.months}`);
  if (c.days != null) parts.push(`days: ${c.days}`);
  if (c.recommendMonths != null) parts.push(`recommendMonths: ${c.recommendMonths}`);
  parts.push(`quote: ${JSON.stringify(String(quote).trim())}`, `pageDate: '${page_date}'`, `asOf: '${asOf}'`, `status: '${c.kind === 'check' ? 'held' : 'active'}'`);
  return `  { ${parts.join(', ')} },`;
}

export function parseCsv(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), (r[i] || '').trim()])));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = process.argv[2];
  const today = new Date().toISOString().slice(0, 10);
  const rows = parseCsv(fs.readFileSync(file, 'utf8')).filter((r) => r.quote && r.page_date);
  console.error(`${rows.length} rows with a quote and a page date`);
  for (const r of rows) console.log(toRuleEntry(r, today));
}
