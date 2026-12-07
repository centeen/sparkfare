import { S, sh, esc, cap1, trip, petN, hasX, coldHome, mailPage } from './state.js';
import { COLD } from './places.js';
import { EXOTIC, FARM } from './reader.js';

export function noteSecs(id) {
  const pet = id === 'pet';
  const k = S.pet.kind;
  let s;
  const ex = EXOTIC.indexOf(k) >= 0;
  const fm = FARM.indexOf(k) >= 0;
  if (pet) {
    s = [[
      S.pet.diet ? 'Food and special diet' : 'Food',
      S.pet.diet ? 'What, how much, when. The special diet and any meds' : "How much, when, and where it's kept",
    ]];
    if (k === 'cat') s.push(['Litter', 'Where it is and how often to scoop']);
    else if (k === 'dog') s.push(['Walks', 'Times, the usual route, leash quirks']);
    else if (ex) s.push([k === 'fish' ? 'Tank' : 'Tank, cage or habitat', k === 'fish' ? 'Water checks, filter, light timer' : 'Heat lamp or light, water, cleaning']);
    else if (fm) s.push(['Pen and water', 'Gate, water trough, shelter']);
    s.push(
      ['Vet', ex ? "An exotic-pet vet's name and number" : fm ? "A farm or large-animal vet's number" : 'Name, number, and the nearest 24-hour clinic'],
      ['Little things', k === 'cat' ? 'Hiding spots, favorite toy' : 'Fears, habits, favorite toy']
    );
  } else {
    s = [['Visits', 'Which days to look in']];
    if (S.renter) s.push(['Building', 'Front desk or landlord number, where packages go']);
    else s.push(['Trash', 'Pickup day and where the bins go'], ['If something breaks', "Water shutoff, breaker box, a plumber's number"]);
    if (hasX('sump')) s.push(['Sump pump', 'Where it is and what to check after heavy rain']);
    if (hasX('pipes') || coldHome(COLD)) s.push(['Heat and water', 'Keep the heat on low; where the water shutoff is']);
    if (hasX('pool')) s.push(['Pool service', 'Who comes, which days, their number']);
    if (S.ch.plants === 'grab') s.push(['Plants' + (S.lawn ? ' and yard' : ''), S.lawn ? 'What to water, when to mow' : 'What to water and how often']);
  }
  if (mailPage() === id) s.push(['Mail and packages', 'What to bring in and where to put it']);
  return s;
}

export function noteCard(id) {
  const who = S.helper[id] || (S.ch[id] === 'paid' ? 'the sitter' : S.ch[id] === 'usual' ? 'your sitter' : 'your helper');
  const t = trip();
  const pet = id === 'pet';
  return '<div class="nc"><div class="ncp"><div class="nch"><small>For ' + esc(cap1(who.replace(/^your /, ''))) + '</small><b>'
    + (pet ? esc(cap1(petN())) + "'s care notes" : S.renter ? 'Home notes' : 'House notes')
    + '</b><span>' + (t.leave ? sh(t.leave) + ' to ' + sh(t.back) : 'Dates to come') + '</span></div>'
    + noteSecs(id).map((s) => '<div class="ncs"><b>' + s[0] + '</b><span>' + s[1] + '</span></div>').join('')
    + '<div class="ncs em2"><b>If you can\'t reach us</b><span>A backup contact nearby</span></div></div>'
    + '<div class="row" style="margin-top:10px">'
    + '<button class="b1" data-action="toast" data-msg="Opens the notes to fill in (prototype)">Fill it in</button>'
    + '<button class="sv" data-action="need-acct" data-msg="Private link copied (prototype)">Copy private link</button>'
    + '</div><p class="tiny" style="margin:6px 0 0">Leave out door and alarm codes. Tell them in person.</p></div>';
}
