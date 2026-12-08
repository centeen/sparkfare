import { S, esc, ic } from './state.js';
import { wById } from './topics.js';
import { tcard, datesCard } from './render-checklist.js';

export function renderNextToDecide(dec) {
  if (!dec || !dec.length) return '';
  const d0 = dec[0];
  return '<section class="ntd" id="ntd" aria-labelledby="ntdH"><div class="ntdh"><h2 id="ntdH" tabindex="-1">Next to decide</h2><span class="ntdc">'
    + (dec.length > 1 ? '1 of ' + dec.length : 'Last one')
    + '</span></div><div class="ntdb">' + (d0 === 'dates' ? datesCard() : tcard(d0)) + '</div>'
    + (dec.length > 1 ? '<button class="link ntdl" data-action="dec-later" data-id="' + d0 + '">Decide later</button>' : '')
    + '</section>';
}

export function renderAnythingElse(lat) {
  if (!lat || !lat.length) return '';
  return '<details class="amp"><summary><span><b>Anything else to sort?</b><small>'
    + esc(lat.map((i) => (i === 'flights' ? 'Flights' : wById(i).l)).slice(0, 4).join(', ') + (lat.length > 4 ? ' and more' : ''))
    + '</small></span><span class="ampc">' + lat.length + '</span></summary>'
    + '<p class="gsub">Add only what fits this trip. Each one adds its own dated steps.</p>'
    + '<div class="ampr">' + lat.map((i) => {
      const w = i === 'flights' ? { l: 'Flights', ic: 'plane' } : wById(i);
      return '<button class="ampb" data-action="add-topic" data-id="' + i + '">' + ic(w.ic) + '<span>' + esc(w.l) + '</span><span aria-hidden="true">+</span></button>';
    }).join('') + '</div></details>';
}

export function decLater(id) {
  S.decLater = (S.decLater || []).filter((x) => x !== id).concat([id]);
  if (S.decFirst === id) S.decFirst = null;
}

export function addTopic(id) {
  S.added = S.added || {};
  S.added[id] = 1;
  if (S.decLater) S.decLater = S.decLater.filter((x) => x !== id);
  S.decFirst = id;
}
