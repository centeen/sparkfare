#!/usr/bin/env node
// Writes the "Country travel guides" section of blog/index.html from the guide registry (G179). Only approved guides are listed, matching what
// the route serves, so the index cannot link to a dark guide. Idempotent.
//   node scripts/apply-guide-index.mjs          write
//   node scripts/apply-guide-index.mjs --check  exit 1 if the file differs (used by tests)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { COUNTRY_GUIDES } from '../src/data/countryGuides.js';
import { guidePath, isPublished } from '../src/countryGuides.js';

const START = '<!-- country-guides:start -->';
const END = '<!-- country-guides:end -->';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function guideIndexBlock(guides = COUNTRY_GUIDES) {
  const cards = Object.entries(guides).filter(([, g]) => isPublished(g)).sort((a, b) => a[1].country.localeCompare(b[1].country)).map(([slug, g]) => `      <li class="post-card">
        <div class="card-content">
          <p class="post-meta">Country guide</p>
          <a class="post-title" href="${guidePath(slug)}">${esc(g.country)} travel guide for U.S. travelers</a>
          <p class="post-excerpt">${esc(g.description)}</p>
        </div>
      </li>`).join('\n');
  return `${START}
    <h2>Country travel guides</h2>
    <p class="intro">Practical answers for U.S. travelers, each fact linked to its official source and dated.</p>
    <ul class="post-grid">
${cards}
    </ul>
    ${END}
`;
}

export function applyGuideIndex(html, guides = COUNTRY_GUIDES) {
  const block = guideIndexBlock(guides);
  if (html.includes(START)) return html.replace(new RegExp(`${START}[\\s\\S]*?${END}\\n?`), block);
  const anchor = '    <ul class="post-grid">';
  const i = html.indexOf(anchor);
  if (i < 0) throw new Error('post-grid anchor not found in blog/index.html');
  return html.slice(0, i) + block + '\n    <h2>Destination and methodology posts</h2>\n' + html.slice(i);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const file = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'blog', 'index.html');
  const before = fs.readFileSync(file, 'utf8');
  const after = applyGuideIndex(before);
  if (process.argv.includes('--check')) process.exit(before === after ? 0 : 1);
  if (before !== after) fs.writeFileSync(file, after);
  console.log(before === after ? 'blog/index.html already current' : 'blog/index.html updated');
}
