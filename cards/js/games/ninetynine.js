import { deck, shuffle, range, R, V, face, need, own, drop, byRank, next, log, restock } from '../core.js';

const inPlay = (s, i) => s.lives[i] > 0;
// what the count becomes, or null if the card can't be played
const after = (s, c, high) => {
  const r = R(c), n = r === '4' || r === '9' ? s.count : r === 'T' ? Math.max(0, s.count - 10) : r === 'K' ? 99 : s.count + (r === 'A' ? (high ? 11 : 1) : Math.min(V(c), 10));
  return n > 99 ? null : n;
};
const legal = (s, i, high) => s.hands[i].filter(c => after(s, c, high) !== null && (!high || R(c) === 'A'));

function deal(s) {
  s.round++;
  s.draw = shuffle(deck(s.n < 7 ? 1 : 2));
  s.hands = range(s.n).map(i => inPlay(s, i) ? s.draw.splice(0, 3) : []);
  Object.assign(s, { disc: [], count: 0, dir: 1, phase: 'play', by: -1 });
  s.turn = next(s.n, s.lost ?? s.n - 1, 1, i => inPlay(s, i));
  log(s, `Hand ${s.round} dealt. Count is 0`);
}
function check(s) {
  if (legal(s, s.turn).length) return;
  const i = s.lost = s.turn;
  s.lives[i]--;
  log(s, `{${i}} can’t play and loses a life`);
  const left = range(s.n).filter(k => inPlay(s, k));
  const rows = range(s.n).sort((a, b) => s.lives[b] - s.lives[a]).map(k => [k, s.lives[k]]);
  s.sum = { title: left.length < 2 ? 'Last one standing' : `{${i}} busts at ${s.count}`, heads: ['Lives'], rows, cards: { [i]: byRank(s.hands[i]) } };
  if (left.length < 2) { s.over = { win: left }; return; }
  s.phase = 'sum';
  s.pause = 7000;
}

export default {
  id: 'ninetynine', name: 'Ninety-Nine', min: 2, max: 12,
  blurb: 'Keep the count at 99 or under. Leave the mess for the next player.',
  opt: { label: 'Lives', of: [[1, '1 life'], [2, '2 lives'], [3, '3 lives']], def: 2 },
  rules: [
    'Everyone holds three cards. There’s one running count, and it starts at zero.',
    'Play a card and add it to the count. You’ll draw a new one automatically.',
    'Ten takes 10 off. Four adds nothing and reverses direction. Nine adds nothing. King jumps the count straight to 99. Ace is 1 or 11, your choice. Jacks and queens are 10.',
    'If every card you hold would push the count past 99, you lose a life and a new hand is dealt.',
    'Last player with a life left wins.',
  ],
  setup(n, opt) {
    const s = { n, opt, round: 0, lives: Array(n).fill(opt), log: [] };
    deal(s);
    return s;
  },
  active: s => s.over || s.phase === 'sum' ? [] : [s.turn],
  step(s) { s.sum = null; deal(s); },
  act(s, me, a) {
    need(me === s.turn && s.phase === 'play', 'It’s not your turn.');
    need(a.a === 'play' || a.a === 'high', 'You can’t do that now.');
    const [c] = own(s.hands[me], a.cards), high = a.a === 'high';
    need(!high || R(c) === 'A', 'Only an ace can count as 11.');
    const to = after(s, c, high);
    need(to !== null, 'That goes over 99.');
    drop(s.hands[me], [c]);
    s.disc.push(c);
    s.count = to;
    s.by = me;
    log(s, `{${me}} plays ${face(c)}. Count is ${to}`);
    if (R(c) === '4') s.dir *= -1;
    if (restock(s)) s.hands[me].push(s.draw.pop());
    s.turn = next(s.n, me, s.dir, i => inPlay(s, i));
    check(s);
  },
  view(s, me) {
    const mine = me === s.turn && s.phase === 'play' && !s.over, aces = mine ? legal(s, me, true) : [];
    return {
      status: mine ? `Your turn. ${99 - s.count} to spare` : `{${s.turn}} is up`,
      seats: s.hands.map((h, i) => ({ n: h.length, note: s.lives[i] ? `${s.lives[i]} ${s.lives[i] > 1 ? 'lives' : 'life'}` : 'Out', dim: !s.lives[i] })),
      zones: [
        { k: 'count', big: String(s.count), label: `Next: {${next(s.n, s.turn, s.dir, i => inPlay(s, i))}}` },
        { k: 'disc', label: null, cards: s.disc.slice(-1), pile: true, by: s.disc.length ? [s.by] : [] },
      ],
      hand: { cards: me < 0 ? [] : byRank(s.hands[me]) },
      buttons: mine ? [{ a: 'play', label: 'Play', min: 1, max: 1, ok: legal(s, me), main: true }, ...(aces.length ? [{ a: 'high', label: 'Play ace as 11', min: 1, max: 1, ok: aces }] : [])] : [],
    };
  },
  bot(s, me) {
    const ok = legal(s, me), save = c => ({ 4: 30, 9: 30, T: 28, K: 26, A: 20 })[R(c)] || 0;
    // spend plain cards while there's room, biggest first
    const best = [...ok].sort((a, b) => save(a) - save(b) || V(b) - V(a))[0];
    return { a: 'play', cards: [best] };
  },
};
