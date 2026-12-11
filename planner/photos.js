// Destination photos for the fare cards. The photo list is the site's own sparkfare_images.json (the same Unsplash photos and
// credits the deal board uses). The cards keep their drawn gradient underneath, so a missing or slow photo never leaves a hole.
import { esc } from './state.js';

const HOST = 'https://images.unsplash.com/';
const STRIP = ['fm', 'q', 'w', 'h', 'fit', 'crop'];
const QUALITY = { 480: 70, 720: 60 };
export const CARD_SIZES = '(max-width: 340px) calc(100vw - 32px), (max-width: 759px) 46vw, 240px';

let photos = null;
let started = false;
const listeners = [];

// Same edit as index.html's unsplashVariant(): the query is changed as text so the signed parts of the stored URL stay as stored.
export function unsplashVariant(url, w) {
  if (!url || !url.startsWith(HOST)) return url;
  const i = url.indexOf('?');
  const base = i < 0 ? url : url.slice(0, i);
  const query = i < 0 ? '' : url.slice(i + 1);
  const keep = query.split('&').filter((p) => p && !STRIP.includes(p.split('=')[0]));
  keep.push('fm=webp', 'q=' + QUALITY[w], 'w=' + w, 'h=' + Math.round((w * 3) / 4), 'fit=crop', 'crop=entropy');
  return base + '?' + keep.join('&');
}

export function onPhotosReady(fn) { listeners.push(fn); }

export function ensurePhotos() {
  if (started || typeof fetch !== 'function') return;
  started = true;
  fetch('/sparkfare_images.json')
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('photos ' + r.status))))
    .then((d) => { photos = d; listeners.forEach((f) => f()); })
    .catch(() => { photos = {}; });
}

export function setPhotos(d) { photos = d; }

export function photoFor(display) {
  const p = photos && photos[display];
  return p && typeof p.image_url === 'string' && p.image_url.startsWith(HOST) ? p : null;
}

// The photo, laid over the drawn art inside .th. Decorative (the card's text names the place), so alt is empty.
export function photoImgHTML(display) {
  const p = photoFor(display);
  if (!p) return '';
  return '<img class="fph" src="' + esc(unsplashVariant(p.image_url, 480)) + '" srcset="' + esc(unsplashVariant(p.image_url, 480)) + ' 480w, '
    + esc(unsplashVariant(p.image_url, 720)) + ' 720w" sizes="' + CARD_SIZES + '" width="480" height="360" alt="" loading="lazy" decoding="async">';
}

// One credit line under the whole grid (the Unsplash rules require the credit): each photographer once, with their own link, for the
// photos shown. It sits outside the cards: a card is one button, and a link cannot live inside a button.
export function creditsHTML(displays) {
  const link = (href, text) => '<a href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' + esc(text) + '</a>';
  const seen = new Map();
  let site = '';
  displays.forEach((d) => {
    const p = photoFor(d);
    if (!p || !p.photographer_name || !p.photographer_link || !p.unsplash_link) return;
    site = site || p.unsplash_link;
    if (!seen.has(p.photographer_link)) seen.set(p.photographer_link, link(p.photographer_link, p.photographer_name));
  });
  if (!seen.size) return '';
  return (seen.size > 1 ? 'Photos: ' : 'Photo: ') + [...seen.values()].join(', ') + ' on ' + link(site, 'Unsplash');
}
