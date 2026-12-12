// Canonical 13-topic and answer-id table (Addendum T, T1.4 as amended by Amendment 1 §4–§5).
// Pure data and pure validation functions. Zero I/O, zero network, zero imports.
// Mirrored byte-for-byte to planner/plan-answers.js by scripts/sync-plan-answers.js.

export const TOPIC_GROUPS = [
  ['Getting there', ['flights', 'getting']],
  ['Papers, money and phone', ['papers', 'visa', 'money', 'phone']],
  ['At home', ['pet', 'house', 'security', 'mail', 'plants', 'pool', 'car']],
];

export const TOPICS = [
  { id: 'pet', l: 'Pets', ic: 'paw', group: 'At home', abroadOnly: false },
  { id: 'house', l: 'The house', ic: 'home', group: 'At home', abroadOnly: false },
  { id: 'mail', l: 'Mail & packages', ic: 'mail', group: 'At home', abroadOnly: false },
  { id: 'plants', l: 'Plants & garden', ic: 'plant', group: 'At home', abroadOnly: false },
  { id: 'money', l: 'Money', ic: 'card', group: 'Papers, money and phone', abroadOnly: false },
  { id: 'getting', l: 'Getting there', ic: 'car', group: 'Getting there', abroadOnly: false },
  { id: 'papers', l: 'Passports', ic: 'pass', group: 'Papers, money and phone', abroadOnly: true },
  { id: 'phone', l: 'Phone abroad', ic: 'sim', group: 'Papers, money and phone', abroadOnly: true },
  { id: 'visa', l: 'Visa & entry', ic: 'globe', group: 'Papers, money and phone', abroadOnly: true },
  { id: 'security', l: 'Home security', ic: 'shield', group: 'At home', abroadOnly: false },
  { id: 'pool', l: 'Pool or hot tub', ic: 'pool', group: 'At home', abroadOnly: false },
  { id: 'car', l: 'Car at home', ic: 'key', group: 'At home', abroadOnly: false },
  { id: 'flights', l: 'Flights', ic: 'plane', group: 'Getting there', abroadOnly: false },
];

export const CANONICAL_TOPIC_IDS = TOPIC_GROUPS.flatMap(([, ids]) => ids);

export const ABROAD_ONLY_TOPICS = ['papers', 'visa', 'phone'];

export const ANSWER_TABLE = {
  pet: ['known', 'usual', 'paid', 'board', 'with'],
  house: ['police', 'known', 'find', 'check', 'paid', 'nobody'],
  mail: ['hold', 'grab', 'scan'],
  plants: ['grab', 'self'],
  money: ['wise', 'usual', 'bills', 'set'],
  getting: ['m:plane', 'm:car', 'm:bus', 'm:boat', 'park', 'ride', 'drop', 'pick', 'ok', 'chk', 'need'],
  papers: ['ok', 'renew', 'unsure', 'kid'],
  phone: ['esim', 'carrier', 'wifi'],
  flights: ['search', 'have'],
  visa: ['need', 'checked', 'applied'],
  security: ['alarm', 'lights', 'basic'],
  pool: ['service', 'someone', 'self'],
  car: ['drive', 'garage', 'airport', 'rent'],
};

const TOPIC_ID_SET = new Set(CANONICAL_TOPIC_IDS);
const ABROAD_ONLY_SET = new Set(ABROAD_ONLY_TOPICS);

export function isValidTopicId(topicId) {
  return typeof topicId === 'string' && TOPIC_ID_SET.has(topicId);
}

export function allowedAnswerIds(topicId, context = null) {
  if (!isValidTopicId(topicId)) return [];
  const base = ANSWER_TABLE[topicId];
  if (!context) return base.slice();

  const { abroad = null, nights = null, mode = null } = context;
  if (abroad === false && ABROAD_ONLY_SET.has(topicId)) return [];

  if (topicId === 'mail') {
    if (typeof nights === 'number' && nights < 14) { // D-202: scan is offered from 14 nights
      return base.filter((k) => k !== 'scan');
    }
    return base.slice();
  }

  if (topicId === 'car') {
    return mode === 'plane' ? base.slice() : base.filter((k) => k !== 'rent'); // renting when we land only makes sense when flying (D-202)
  }

  if (topicId === 'money') {
    if (abroad === false) return ['bills', 'set'];
    if (abroad === true) return ['wise', 'usual'];
    return base.slice();
  }

  if (topicId === 'papers') {
    if (abroad === true) return ['ok', 'renew', 'unsure'];
    return base.slice();
  }

  if (topicId === 'getting') {
    if (!mode) return base.slice();
    if (mode === 'car') return ['ok', 'chk'];
    if (mode === 'bus') return ['ok', 'need'];
    if (mode === 'boat') return ['park', 'ride'];
    if (mode === 'plane') {
      return abroad === false ? ['park', 'ride', 'drop'] : ['park', 'ride', 'drop', 'pick'];
    }
    return base.slice();
  }

  return base.slice();
}

export function isValidAnswerId(topicId, answerId, context = null) {
  return typeof answerId === 'string' && allowedAnswerIds(topicId, context).includes(answerId);
}

function isPlainObject(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

export function validateAnswers(answers, context = null) {
  const errors = [];
  if (!isPlainObject(answers)) {
    return { ok: false, errors: ['answers must be a plain object'] };
  }
  for (const [topicId, answerId] of Object.entries(answers)) {
    if (!isValidTopicId(topicId)) {
      errors.push(`unknown topic id: ${topicId}`);
      continue;
    }
    if (typeof answerId !== 'string') {
      errors.push(`answer for ${topicId} must be a string`);
      continue;
    }
    if (!isValidAnswerId(topicId, answerId, context)) {
      errors.push(`invalid answer '${answerId}' for topic '${topicId}'`);
    }
  }
  return { ok: errors.length === 0, errors };
}

export function validateTopicState({ said, added, decLater } = {}) {
  const errors = [];
  for (const [label, val] of [['said', said], ['added', added]]) {
    if (val === undefined || val === null) continue;
    if (Array.isArray(val)) {
      for (const id of val) {
        if (!isValidTopicId(id)) errors.push(`${label} contains unknown topic id: ${String(id)}`);
      }
    } else if (isPlainObject(val)) {
      for (const id of Object.keys(val)) {
        if (!isValidTopicId(id)) errors.push(`${label} contains unknown topic id: ${id}`);
      }
    } else {
      errors.push(`${label} must be an array or plain object`);
    }
  }
  if (decLater !== undefined && decLater !== null) {
    if (!Array.isArray(decLater)) {
      errors.push('decLater must be an array');
    } else {
      for (const id of decLater) {
        if (id !== 'dates' && !isValidTopicId(id)) {
          errors.push(`decLater contains unknown id: ${String(id)}`);
        }
      }
    }
  }
  return { ok: errors.length === 0, errors };
}
