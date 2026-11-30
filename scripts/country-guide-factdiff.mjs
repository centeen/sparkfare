#!/usr/bin/env node
// Fact-diff for a rewrite of a country guide (Hub condition A2, 2026-11-29). Run it after a humanizer pass:
//   node scripts/country-guide-factdiff.mjs before.json after.json
// Exits 1 if (1) anything other than `intro` and section `prose` changed (facts, links, dates, omissions, sections), or (2) the rewritten
// text contains a sentence its facts do not carry (see unsupportedClaims in country-guide-lint.mjs). The humanizer may change wording,
// never add a claim.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { unsupportedClaims } from './country-guide-lint.mjs';

const strip = (g) => {
  const c = JSON.parse(JSON.stringify(g));
  delete c.intro;
  for (const s of Object.values(c.sections || {})) delete s.prose;
  return c;
};

export function factDiff(before, after) {
  const problems = [];
  const b = strip(before); const a = strip(after);
  const keys = new Set([...Object.keys(b), ...Object.keys(a)]);
  for (const k of keys) {
    if (k === 'sections') continue;
    if (JSON.stringify(b[k]) !== JSON.stringify(a[k])) problems.push({ kind: 'changed', where: k });
  }
  for (const id of new Set([...Object.keys(b.sections || {}), ...Object.keys(a.sections || {})])) {
    if (JSON.stringify(b.sections?.[id]) !== JSON.stringify(a.sections?.[id])) problems.push({ kind: 'changed', where: `sections.${id}` });
  }
  for (const u of unsupportedClaims(after)) problems.push({ kind: 'unsupported', where: u.where, sentence: u.sentence, support: u.ratio });
  return problems;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [bf, af] = process.argv.slice(2);
  const problems = factDiff(JSON.parse(fs.readFileSync(bf, 'utf8')), JSON.parse(fs.readFileSync(af, 'utf8')));
  for (const p of problems) console.error(p.kind === 'changed' ? `CHANGED ${p.where}` : `NO FACT FOR ${p.where}: "${p.sentence}" (support ${p.support})`);
  console.log(problems.length ? `${problems.length} problems` : 'facts unchanged, every sentence carried by a fact');
  process.exit(problems.length ? 1 : 0);
}
