// D-199 PR 1: GetRentacar.com and GetTransfer.com are staged dark (status 'pending') with the owner's links stored exactly as supplied.
// Nothing may show them, link to them or send a visitor to them until a separate flip PR. Petcube keeps the row it already has.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import worker from '../src/index.js';
import { makeSqliteD1 } from './helpers/sqliteD1.js';
import { AWAY_MODE_PARTNERS } from '../src/email.js';
import { PARTNER_REGISTRY } from '../src/meters.js';

const ROOT = path.resolve(process.cwd());
const MIGRATIONS = fs.readdirSync(path.join(ROOT, 'migrations')).filter((f) => f.endsWith('.sql')).sort().map((f) => `migrations/${f}`);
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const ROWS = {
  getrentacar: { name: 'GetRentacar.com', link: 'https://getrentacar.tpo.lu/41LEDrYk', blurb: 'Compare car rental options at your destination.', cat: 'car_rental' },
  gettransfer: { name: 'GetTransfer.com', link: 'https://gettransfer.tpo.lu/UcwP3o4F', blurb: 'A private ride from the airport at the other end.', cat: 'transfers' },
};
const NEW = Object.keys(ROWS);
const PETCUBE_LINK = 'https://www.awin1.com/cread.php?awinmid=33889&awinaffid=3086775&ued=https%3A%2F%2Fpetcube.com%2Fstore%2Fcategory%2Fcameras%2F';

test('migration 0051 adds both rows hidden, with the owner links verbatim, the proposed blurbs and a leave-meter registry entry', () => {
  const DB = makeSqliteD1(MIGRATIONS);
  for (const slug of NEW) {
    const r = DB.raw.prepare('SELECT * FROM partners WHERE slug = ?').get(slug);
    assert.equal(r.status, 'pending', slug);
    assert.equal(r.name, ROWS[slug].name);
    assert.equal(r.url_template, ROWS[slug].link, 'stored exactly as supplied');
    assert.equal(r.commission_note, ROWS[slug].blurb);
    assert.deepEqual([r.meter, r.category_slug, r.attribution], ['leave', ROWS[slug].cat, 'none']);
    assert.deepEqual(PARTNER_REGISTRY[slug], { meter: 'leave', category_slug: ROWS[slug].cat, attribution: 'none' });
  }
});

test('the live partner list is unchanged by 0051 and Petcube keeps its row and link', () => {
  const DB = makeSqliteD1(MIGRATIONS);
  const live = DB.raw.prepare("SELECT slug FROM partners WHERE status = 'live'").all().map((r) => r.slug);
  assert.equal(live.length, 13);
  for (const slug of [...NEW, 'petcube']) assert.ok(!live.includes(slug), slug);
  const pc = DB.raw.prepare("SELECT status, url_template FROM partners WHERE slug = 'petcube'").get();
  assert.equal(pc.status, 'pending');
  assert.equal(pc.url_template, PETCUBE_LINK);
});

test('the migration is idempotent (a second run changes nothing) and never sets a status other than pending', () => {
  const sql = read('migrations/0051_getrentacar_gettransfer_hidden.sql');
  const DB = makeSqliteD1(MIGRATIONS);
  DB.raw.exec(sql);
  assert.equal(DB.raw.prepare("SELECT COUNT(*) AS n FROM partners WHERE slug IN ('getrentacar','gettransfer')").get().n, 2);
  assert.ok(!/'live'/.test(sql.replace(/--.*$/gm, '')), 'no live status in the statements');
});

test('no in-code partner list, static page, blog post, generator or email template names the new partners', () => {
  for (const slug of NEW) assert.ok(!AWAY_MODE_PARTNERS.some((p) => p.slug === slug), `${slug} must not be in AWAY_MODE_PARTNERS`);
  const files = ['disclosure.html', 'away-mode.html', 'about.html', 'plan.html', 'src/data/planSteps.js', 'src/email.js', 'src/leaveReady.js', 'src/longLeave.js']
    .concat(fs.readdirSync(path.join(ROOT, 'blog')).filter((f) => f.endsWith('.html')).map((f) => `blog/${f}`));
  for (const f of files) {
    const t = read(f);
    for (const needle of ['getrentacar', 'gettransfer', 'GetRentacar', 'GetTransfer']) assert.ok(!t.includes(needle), `${f} must not mention ${needle}`);
  }
});

// D-202 PR 2 puts both slugs in the planner's partner list on purpose. A slug in that list resolves to a link only when the partner is live, so while
// the rows are pending the planner shows nothing for them.
test('the planner lists the new slugs but resolves no link for them while they are not live', async () => {
  const { resolveLink, PLANNER_PARTNERS } = await import('../src/data/planLinks.js');
  for (const slug of NEW) {
    assert.ok(PLANNER_PARTNERS.includes(slug), slug);
    assert.equal(resolveLink({ type: 'partner', target: slug }, { livePartners: [] }), null, slug);
  }
});

test('/api/partners lists neither new partner while pending', async () => {
  const DB = makeSqliteD1(MIGRATIONS);
  const res = await worker.fetch(new Request('https://sparkfare.com/api/partners'), { DB }, { waitUntil() {} });
  const slugs = (await res.json()).partners.map((p) => p.slug);
  for (const slug of NEW) assert.ok(!slugs.includes(slug), slug);
});

test('/out/<slug> for a pending new partner answers 403, never redirects and logs no click', async () => {
  const DB = makeSqliteD1(MIGRATIONS);
  for (const slug of NEW) {
    const res = await worker.fetch(new Request(`https://sparkfare.com/out/${slug}?src=away_mode`), { DB }, { waitUntil() {} });
    assert.equal(res.status, 403, slug);
    assert.equal(res.headers.get('Location'), null);
    let n = 0;
    try { n = DB.raw.prepare("SELECT COUNT(*) AS n FROM events WHERE event_type = 'outbound_click' AND partner = ?").get(slug).n; } catch { n = 0; }
    assert.equal(n, 0, `${slug} logs no click`);
  }
});

test('no new link appears anywhere except the migration and its test', () => {
  const hits = [];
  const walk = (d) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) {
    if (['node_modules', '.git', '.claude', 'scratch'].includes(e.name)) continue;
    const p = d ? `${d}/${e.name}` : e.name;
    if (e.isDirectory()) walk(p);
    else if (/\.(js|html|json|sql)$/.test(e.name) && !/^(tests|data|blog)\//.test(p)) { const t = read(p); if (/getrentacar\.tpo\.lu|gettransfer\.tpo\.lu/.test(t)) hits.push(p); }
  } };
  walk('');
  assert.deepEqual(hits.sort(), ['migrations/0051_getrentacar_gettransfer_hidden.sql']);
});
