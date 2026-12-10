// S5 (D-190): the resume bar, dark behind ENABLE_PLAN_RESUME_BAR.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import worker from '../src/index.js';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8').replace(/\r\n/g, '\n');

test('the flag is off in the config, and the status route follows it', async () => {
  assert.match(read('../wrangler.jsonc'), /"ENABLE_PLAN_RESUME_BAR": "false"/);
  const st = async (env) => (await (await worker.fetch(new Request('https://sparkfare.com/api/planner/status'), { ENABLE_PLANNER_START: 'true', ...env }, { waitUntil() {} })).json()).resumeBar;
  assert.equal(await st({}), false);
  assert.equal(await st({ ENABLE_PLAN_RESUME_BAR: 'true' }), true);
});

test('the approved words, a clear control that goes through the confirm-and-undo start over, and nothing about other devices', () => {
  const main = read('../planner/main.js');
  const from = main.indexOf('if (resumeBarOn()');
  const bar = main.slice(from, main.indexOf('return;', from));
  assert.ok(from > 0);
  assert.match(bar, /'Continue your ' \+ esc\(cap1\(wl\(\)\)\) \+ ' plan'/);
  assert.match(bar, /data-action="start-over">Not you\? Clear</);
  assert.doesNotMatch(bar.replace(/\/\/.*$/m, ''), /device|sync|anywhere/i);
  assert.match(read('../planner/save.js'), /resumeBar: false/);
});
