// D-200 PR 1: the shared calendar builder (src/calendar/ics.js). No visible change: nothing imports it yet.
// The parser below is a strict RFC 5545 reader written for this test (unfold, split name / params / value, unescape, block nesting);
// a package parser (ical.js) was not added because adding a dependency was not allowed in this session.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildPlanIcs, eventUid, foldLine, icsEscape, nextDay, planFileName, ICS } from '../src/calendar/ics.js';

const NOW = new Date('2026-12-12T08:30:15.123Z');

function parse(ics) {
  assert.ok(ics.endsWith('\r\n'), 'ends with CRLF');
  assert.ok(!/(^|[^\r])\n/.test(ics), 'no bare LF');
  const raw = ics.slice(0, -2).split('\r\n');
  const lines = [];
  for (const l of raw) { if (l.startsWith(' ')) lines[lines.length - 1] += l.slice(1); else lines.push(l); }
  const root = { name: 'ROOT', props: [], children: [] };
  const stack = [root];
  for (const l of lines) {
    const colon = l.indexOf(':');
    assert.ok(colon > 0, `property line has a colon: ${l}`);
    const head = l.slice(0, colon); const value = l.slice(colon + 1);
    const [name, ...params] = head.split(';');
    if (name === 'BEGIN') { const n = { name: value, props: [], children: [] }; stack[stack.length - 1].children.push(n); stack.push(n); }
    else if (name === 'END') { assert.equal(stack[stack.length - 1].name, value, 'blocks nest'); stack.pop(); }
    else stack[stack.length - 1].props.push({ name, params, value });
  }
  assert.equal(stack.length, 1, 'every BEGIN has an END');
  return root.children[0];
}
const prop = (n, name) => n.props.find((p) => p.name === name);
const unescape = (v) => v.replace(/\\(.)/g, (m, c) => (c === 'n' ? '\n' : c));
const events = (cal) => cal.children.filter((c) => c.name === 'VEVENT');

const STEP = (over = {}) => ({ stepId: 'passport-check', date: '2027-04-01', title: 'Check your passport · Sparkfare', description: 'Valid for six months, official info', url: 'https://sparkfare.com/p/abc', ...over });
const build = (o = {}) => buildPlanIcs({ planKey: 'k7Hq2x9Z', events: [STEP()], trip: { leave: '2027-05-01', back: '2027-05-09', title: 'Away: Lisbon' }, calName: 'Sparkfare · Lisbon trip', now: NOW, ...o });

test('the calendar header and properties follow the spec', () => {
  const cal = parse(build());
  assert.equal(cal.name, 'VCALENDAR');
  assert.equal(prop(cal, 'VERSION').value, '2.0');
  assert.equal(prop(cal, 'PRODID').value, '-//Sparkfare//Away Plan//EN');
  assert.equal(prop(cal, 'CALSCALE').value, 'GREGORIAN');
  assert.equal(prop(cal, 'METHOD').value, 'PUBLISH');
  assert.equal(unescape(prop(cal, 'X-WR-CALNAME').value), 'Sparkfare · Lisbon trip');
});

test('all-day events use DTSTART and an exclusive DTEND as VALUE=DATE, and DTSTAMP is UTC', () => {
  const [trip, step] = events(parse(build()));
  assert.deepEqual(prop(step, 'DTSTART').params, ['VALUE=DATE']);
  assert.equal(prop(step, 'DTSTART').value, '20270401');
  assert.equal(prop(step, 'DTEND').value, '20270402');
  assert.equal(prop(trip, 'DTSTART').value, '20270501');
  assert.equal(prop(trip, 'DTEND').value, '20270510', 'the day after the return date');
  assert.equal(prop(step, 'DTSTAMP').value, '20261212T083015Z');
});

test('month and year ends: the exclusive end rolls over correctly', () => {
  assert.equal(nextDay('2027-12-31'), '2028-01-01');
  assert.equal(nextDay('2028-02-28'), '2028-02-29');
  assert.equal(nextDay('2027-02-28'), '2027-03-01');
});

test('no line is longer than 75 octets, and no multi-byte character is split by folding', () => {
  const long = 'São Paulo, Brasil: ' + 'café ñandú 日本語 '.repeat(30);
  const ics = build({ events: [STEP({ title: long, description: long })] });
  for (const l of ics.slice(0, -2).split('\r\n')) assert.ok(new TextEncoder().encode(l).length <= 75, `line too long: ${l.length}`);
  const step = events(parse(ics))[1];
  assert.equal(unescape(prop(step, 'SUMMARY').value), long, 'unfolding gives back the exact text');
  assert.ok(!ics.includes('�'));
});

test('commas, semicolons, backslashes and newlines in titles survive', () => {
  const t = 'Pack: socks, shoes; and a \\ slash\nsecond line';
  const step = events(parse(build({ events: [STEP({ title: t, description: t })] })))[1];
  assert.equal(unescape(prop(step, 'SUMMARY').value), t);
  assert.equal(unescape(prop(step, 'DESCRIPTION').value), t);
  assert.equal(icsEscape('a,b;c\\d\r\ne'), 'a\\,b\\;c\\\\d\\ne');
});

test('a non-ASCII destination in the calendar name folds and unfolds intact', () => {
  const name = 'Sparkfare · São Paulo trip';
  assert.equal(unescape(prop(parse(build({ calName: name })), 'X-WR-CALNAME').value), name);
});

test('UIDs are <step>-<plan key>@sparkfare.com and identical across two builds of the same plan', () => {
  const a = build(); const b = build({ now: new Date('2027-01-01T00:00:00Z') });
  const uids = (ics) => events(parse(ics)).map((e) => prop(e, 'UID').value);
  assert.deepEqual(uids(a), uids(b));
  assert.deepEqual(uids(a), ['trip-k7Hq2x9Z@sparkfare.com', 'passport-check-k7Hq2x9Z@sparkfare.com']);
  assert.notDeepEqual(uids(a), uids(build({ planKey: 'other-key' })), 'a different plan gets different UIDs');
  assert.equal(eventUid('s', 'p'), 's-p@sparkfare.com');
});

test('a moved date keeps the same UID, so an importing app updates the event', () => {
  const a = events(parse(build()))[1]; const b = events(parse(build({ events: [STEP({ date: '2027-04-03' })] })))[1];
  assert.equal(prop(a, 'UID').value, prop(b, 'UID').value);
  assert.notEqual(prop(a, 'DTSTART').value, prop(b, 'DTSTART').value);
});

test('a step id or plan key that is not plain letters, digits, - and _ is refused (no UID or line injection)', () => {
  for (const bad of ['a b', 'a@b', 'x\r\nBEGIN:VEVENT', '', 'a;b', 'é']) {
    assert.throws(() => eventUid(bad, 'k'), /bad step id/);
    assert.throws(() => eventUid('s', bad), /bad plan key/);
    assert.throws(() => buildPlanIcs({ planKey: bad, events: [] }), /bad plan key/);
  }
  assert.throws(() => buildPlanIcs({ planKey: 'k', events: [STEP({ stepId: 'bad id' })] }), /bad step id/);
});

test('a title with a line break cannot start a new property', () => {
  const ics = build({ events: [STEP({ title: 'Hello\r\nATTENDEE:mailto:x@y.z', url: 'https://sparkfare.com/x\r\nATTENDEE:mailto:x@y.z' })] });
  assert.ok(!/^ATTENDEE/m.test(ics.replace(/\r\n /g, '')));
});

test('the alarm is optional: 9 am display alarm on step events only, with the title as its text', () => {
  const off = events(parse(build({ alarm: false })));
  assert.ok(off.every((e) => e.children.length === 0));
  const [trip, step] = events(parse(build({ alarm: true })));
  assert.equal(trip.children.length, 0, 'no alarm on the trip event');
  const al = step.children[0];
  assert.equal(al.name, 'VALARM');
  assert.equal(prop(al, 'ACTION').value, 'DISPLAY');
  assert.deepEqual(prop(al, 'TRIGGER').params, ['RELATED=START']);
  assert.equal(prop(al, 'TRIGGER').value, 'PT9H');
  assert.equal(prop(al, 'DESCRIPTION').value, prop(step, 'SUMMARY').value);
});

test('events with an impossible date are skipped, a bad trip is left out, and nothing half-formed is written', () => {
  const ics = build({ events: [STEP({ date: '2027-02-30' }), STEP({ stepId: 'ok', date: 'soon' }), STEP({ stepId: 'good' })], trip: { leave: '2027-05-09', back: '2027-05-01' } });
  const cal = parse(ics);
  assert.deepEqual(events(cal).map((e) => prop(e, 'UID').value), ['good-k7Hq2x9Z@sparkfare.com']);
});

test('an empty plan is still a valid calendar', () => {
  const cal = parse(buildPlanIcs({ planKey: 'k', events: [], now: NOW }));
  assert.equal(events(cal).length, 0);
});

test('the file name is ASCII, has no dates, and falls back when there is no destination', () => {
  assert.equal(planFileName('São Paulo, Brasil'), 'sparkfare-sao-paulo-brasil-plan.ics');
  assert.equal(planFileName(''), 'sparkfare-trip-plan.ics');
  assert.equal(planFileName('日本'), 'sparkfare-trip-plan.ics');
  assert.equal(planFileName('Lisbon'), 'sparkfare-lisbon-plan.ics', 'the builder adds no date to the name');
});

test('foldLine leaves short lines alone and the module has no imports (it can run in the browser)', () => {
  assert.equal(foldLine('SUMMARY:short'), 'SUMMARY:short');
  assert.ok(!/^\s*import\s/m.test(fs.readFileSync('src/calendar/ics.js', 'utf8')));
  assert.equal(ICS.PRODID, '-//Sparkfare//Away Plan//EN');
});

test('nothing in the app imports the builder yet (no visible change in PR 1)', () => {
  const hits = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (['node_modules', '.git', '.claude', 'scratch', 'tests'].includes(e.name)) continue;
    const p = `${d}/${e.name}`;
    if (e.isDirectory()) walk(p); else if (/\.(js|html)$/.test(e.name) && /calendar\/ics\.js/.test(fs.readFileSync(p, 'utf8'))) hits.push(p);
  } };
  walk('.');
  assert.deepEqual(hits, []);
});
