import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { unsplashVariant as ref } from '../scripts/apply-image-pipeline.mjs';
import { unsplashVariant, setPhotos, photoFor, photoImgHTML, creditsHTML } from '../planner/photos.js';

const images = JSON.parse(fs.readFileSync('sparkfare_images.json', 'utf8'));
const dests = Object.keys(JSON.parse(fs.readFileSync('sparkfare_destinations.json', 'utf8')));
const main = fs.readFileSync('planner/main.js', 'utf8');
setPhotos(images);

test('photo URLs are edited exactly like the site pipeline does', () => {
  for (const p of Object.values(images)) for (const w of [480, 720]) assert.equal(unsplashVariant(p.image_url, w), ref(p.image_url, w));
  assert.equal(unsplashVariant('https://example.com/x.jpg?w=5', 480), 'https://example.com/x.jpg?w=5');
});
test('every destination has a photo, and the card markup carries it and its credit', () => {
  for (const d of dests) assert.ok(photoFor(d), 'no photo for ' + d);
  const img = photoImgHTML('Tulum, Mexico');
  assert.match(img, /^<img class="fph" src="https:\/\/images\.unsplash\.com\/[^"]*fm=webp[^"]*w=480/);
  assert.match(img, /alt="" loading="lazy"/);
  const c = creditsHTML(['Tulum, Mexico']);
  assert.match(c, /^Photo: <a href="[^"]+" target="_blank" rel="noopener noreferrer">[^<]+<\/a> on <a href="[^"]+"[^>]*>Unsplash<\/a>$/);
});
test('the one credit line names each photographer once, each with their own link, and Unsplash once', () => {
  const one = (name) => ({ image_url: 'https://images.unsplash.com/' + name, photographer_name: name, photographer_link: 'https://unsplash.com/@' + name, unsplash_link: 'https://unsplash.com/' });
  setPhotos({ A: one('ann'), B: one('bo'), C: one('ann') });
  const line = creditsHTML(['A', 'B', 'C', 'Nowhere']);
  assert.equal(line.replace(/<[^>]+>/g, ''), 'Photos: ann, bo on Unsplash');
  assert.equal((line.match(/<a /g) || []).length, 3);
  setPhotos(images);
});
test('an unknown place or a non-Unsplash URL gets no photo and no credit', () => {
  assert.equal(photoImgHTML('Nowhere, Atlantis'), ''); assert.equal(creditsHTML(['Nowhere, Atlantis']), '');
  setPhotos({ X: { image_url: 'https://evil.example/x.jpg', photographer_name: 'a', photographer_link: 'b', unsplash_link: 'c' } });
  assert.equal(photoFor('X'), null);
  setPhotos(images);
});
test('the card keeps its drawn art under the photo, the credit sits outside the button, and a failed photo is dropped', () => {
  assert.match(main, /<div class="th">' \+ fareArt\(d\.city\) \+ photoImgHTML\(d\.display\)/);
  assert.doesNotMatch(main, /<\/button>' \+ credit/);
  assert.match(main, /renderCredits\(\);/);
  assert.match(fs.readFileSync('start.html', 'utf8'), /id="fgrid"><\/div>\s*<p class="fcr" id="dealsCredits">/);
  assert.match(main, /classList\.contains\('fph'\)\) \{ e\.target\.remove\(\); renderCredits\(\); \}/);
  assert.match(main, /onPhotosReady\(\(\) => renderDeals\(\)\)/);
  assert.doesNotMatch(fs.readFileSync('planner/photos.js', 'utf8'), /onerror|onload/);
});

test('picking a fare card writes "Flying from <origin> to <city>." in the ask box and replaces an earlier pick', () => {
  assert.match(main, /data-action="deal-pick" data-city="' \+ esc\(d\.city\) \+ '" data-from="' \+ esc\(city\) \+ '"/);
  assert.match(main, /'Flying from ' \+ from \+ ' to ' \+ c \+ '\. '/);
  assert.match(main, /Flying from \[\^\.\]\+\? to \[\^\.\]\+\?\|Thinking about/);
  const rx = /(?:Flying from [^.]+? to [^.]+?|Thinking about [^.]+?)\.\s*/g;
  assert.equal('Flying from Boston to Bogota. '.replace(rx, ''), '');
  assert.equal('Lisbon in April. Flying from Boston to Bogota. '.replace(rx, '').trim(), 'Lisbon in April.');
});
test('fare cards share one height at every width: equal grid rows, no reserved empty space', () => {
  const css = fs.readFileSync('planner/planner.css', 'utf8');
  assert.match(css, /\.fgrid\{align-items:stretch;grid-auto-rows:1fr\}/);
  assert.match(css, /\.fcw \.fc \.in\{flex:1\}/);
  assert.doesNotMatch(css, /subgrid|\.fcr a\{[^}]*min-height/);
});
