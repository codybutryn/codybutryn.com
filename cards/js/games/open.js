import { deck, shuffle, range, face, need, own, drop, log } from '../core.js';

const LIMIT = 120;
function gather(s) {
  s.deck = shuffle(deck(s.opt[0] === '2' ? 2 : 1, s.opt.endsWith('j')));
  s.hands = range(s.n).map(() => []);
  s.table = [];
  s.trash = [];
}
const key = t => t.up ? t.c : '?' + t.k;
const find = (s, x) => s.table.find(t => key(t) === x);

export default {
  id: 'open', name: 'Open table', min: 1, max: 12, free: true,
  blurb: 'Just a deck and a table. Play whatever you want, by your own rules.',
  opt: { label: 'Deck', of: [['1', 'One deck'], ['1j', 'One deck with jokers'], ['2', 'Two decks'], ['2j', 'Two decks with jokers']], def: '1' },
  rules: [
    'There are no rules here and no turns. The table does what you tell it.',
    'Deal a number of cards to everyone, or draw your own one at a time.',
    'Select cards in your hand, then play them face up or face down. Tap a player to slide the cards to them instead.',
    'Select cards on the table to pick them up, flip them, or clear them away.',
    'Gather everything back up and shuffle whenever you want a fresh start.',
  ],
  setup(n, opt) {
    const s = { n, opt, k: 0, log: [] };
    gather(s);
    return s;
  },
  active: () => [],
  step() {},
  act(s, me, a) {
    const h = s.hands[me], cards = Array.isArray(a.cards) ? a.cards : [];
    const table = () => {
      const t = cards.map(x => find(s, x));
      need(t.length && t.every(Boolean) && new Set(t).size === t.length, 'Select cards on the table.');
      return t;
    };
    const lift = t => { s.table = s.table.filter(x => !t.includes(x)); };
    const n = k => `${k} card${k > 1 ? 's' : ''}`;
    if (a.a === 'deal') {
      need(Number.isInteger(a.n) && a.n > 0, 'How many cards each?');
      need(a.n * s.n <= s.deck.length, `Only ${s.deck.length} cards left in the deck.`);
      for (let k = 0; k < a.n; k++) for (const x of s.hands) x.push(s.deck.pop());
      log(s, `{${me}} deals ${n(a.n)} each`);
    } else if (a.a === 'draw' || a.a === 'turn') {
      need(s.deck.length, 'The deck is empty.');
      const c = s.deck.pop();
      if (a.a === 'draw') { h.push(c); log(s, `{${me}} draws`); }
      else { need(s.table.length < LIMIT, 'The table is full.'); s.table.push({ c, up: true, i: me, k: ++s.k }); log(s, `{${me}} turns up ${face(c)}`); }
    } else if (a.a === 'up' || a.a === 'down') {
      const set = [...own(h, cards, 1, 60)];
      need(s.table.length + set.length <= LIMIT, 'The table is full.');
      drop(h, set);
      for (const c of set) s.table.push({ c, up: a.a === 'up', i: me, k: ++s.k });
      log(s, a.a === 'up' ? `{${me}} plays ${set.map(face).join(' ')}` : `{${me}} plays ${n(set.length)} face down`);
    } else if (a.a === 'give') {
      need(Number.isInteger(a.to) && a.to >= 0 && a.to < s.n && a.to !== me, 'Pick another player.');
      const set = [...own(h, cards, 1, 60)];
      drop(h, set);
      s.hands[a.to].push(...set);
      log(s, `{${me}} gives {${a.to}} ${n(set.length)}`);
    } else if (a.a === 'take') {
      const t = table(); lift(t); h.push(...t.map(x => x.c)); log(s, `{${me}} picks up ${n(t.length)}`);
    } else if (a.a === 'flip') {
      const t = table(); for (const x of t) { x.up = !x.up; x.k = ++s.k; } log(s, `{${me}} flips ${n(t.length)}`);
    } else if (a.a === 'clear') {
      const t = table(); lift(t); s.trash.push(...t.map(x => x.c)); log(s, `{${me}} clears ${n(t.length)}`);
    } else if (a.a === 'gather') {
      gather(s); log(s, `{${me}} gathers the cards and shuffles`);
    } else need(false, 'You can’t do that here.');
  },
  view(s, me) {
    const table = s.table.map(key), h = me < 0 ? [] : s.hands[me];
    return {
      status: me < 0 ? 'Watching' : h.length || table.length ? 'Select cards to use them' : 'Deal or draw to get going',
      seats: s.hands.map(x => ({ n: x.length })),
      zones: [
        { k: 'draw', label: 'Deck', n: s.deck.length, back: true, act: me >= 0 && s.deck.length ? 'draw' : null },
        { k: 'table', label: table.length ? null : 'Nothing on the table yet', cards: table, by: s.table.map(t => t.i), sel: me >= 0, wide: true },
      ],
      hand: { cards: [...h], sort: true, any: true },
      seatAct: me >= 0 && h.length && s.n > 1 ? { a: 'give', to: range(s.n).filter(i => i !== me), min: 1, label: 'Give', only: h } : null,
      num: me >= 0 && s.deck.length >= s.n ? { a: 'deal', label: 'Deal each player', min: 1, max: Math.floor(s.deck.length / s.n), step: 1, v: Math.min(5, Math.floor(s.deck.length / s.n)), quick: [] } : null,
      buttons: me < 0 ? [] : [
        { a: 'up', label: 'Play face up', min: 1, max: 60, ok: h, main: true }, { a: 'down', label: 'Play face down', min: 1, max: 60, ok: h },
        { a: 'take', label: 'Pick up', min: 1, max: LIMIT, ok: table }, { a: 'flip', label: 'Flip', min: 1, max: LIMIT, ok: table }, { a: 'clear', label: 'Clear away', min: 1, max: LIMIT, ok: table },
        { a: 'turn', label: 'Turn up the top card', off: !s.deck.length }, { a: 'gather', label: 'Gather and shuffle', sure: true },
      ],
    };
  },
  bot: () => null,
};
