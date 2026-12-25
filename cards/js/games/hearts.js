import { deck, shuffle, range, R, S, V, face, pipOf, need, own, drop, bySuit, groups, next, log, mustFollow, score, sum } from '../core.js';

const pts = c => S(c) === 'H' ? 1 : R(c) + S(c) === 'QS' ? 13 : 0;
const danger = c => R(c) + S(c) === 'QS' ? 99 : S(c) === 'S' && V(c) > 12 ? 40 + V(c) : S(c) === 'H' ? 15 + V(c) : V(c);

function deal(s) {
  s.round++;
  const d = shuffle(deck(s.n < 7 ? 1 : 2));
  // drop low cards, never hearts, until the deck divides evenly
  for (let extra = d.length % s.n, v = 2; extra; v++) for (const suit of 'CDS') for (const k of '01') {
    const at = d.findIndex(c => V(c) === v && S(c) === suit && c[2] === k);
    if (extra && at >= 0) { d.splice(at, 1); extra--; }
  }
  const each = d.length / s.n;
  s.hands = range(s.n).map(() => d.splice(0, each));
  const shift = s.n === 3 ? [1, -1, 0] : [1, -1, Math.floor(s.n / 2), 0];
  s.give = shift[(s.round - 1) % shift.length];
  Object.assign(s, { phase: s.give ? 'pass' : 'play', sent: Array(s.n).fill(null), taken: Array(s.n).fill(0), trick: [], kitty: [], broken: false, first: true });
  log(s, `Hand ${s.round} dealt`);
  if (!s.give) lead(s);
}
function lead(s) {
  const clubs = s.hands.flat().filter(c => S(c) === 'C').sort((a, b) => V(a) - V(b) || (a < b ? -1 : 1));
  s.low = clubs[0];
  s.turn = s.leader = s.hands.findIndex(h => h.includes(s.low));
}
function legal(s, me) {
  const h = s.hands[me], led = s.trick.length ? S(s.trick[0].c) : null;
  if (!led) {
    if (s.first) return [s.low];
    const safe = h.filter(c => S(c) !== 'H');
    return s.broken || !safe.length ? h : safe;
  }
  const f = mustFollow(h, led);
  if (s.first && f === h) {
    const clean = f.filter(c => S(c) === led || !pts(c));
    if (clean.length) return clean;
  }
  return f;
}
// Highest card of the suit led. With two decks, twins cancel each other.
function winner(trick) {
  const led = trick.filter(t => S(t.c) === S(trick[0].c));
  const same = groups(led.map(t => t.c));
  const live = led.filter(t => same[R(t.c)].length === 1).sort((a, b) => V(b.c) - V(a.c));
  return live.length ? live[0].i : -1;
}

export default {
  id: 'hearts', name: 'Hearts', min: 3, max: 12,
  blurb: 'Dodge hearts and the queen of spades, or take them all.',
  opt: { label: 'Play to', of: [[26, '26 points'], [50, '50 points'], [100, '100 points']], def: 50 },
  rules: [
    'Each hand, pass three cards: to the left, then right, then across, then no pass.',
    'The lowest club leads. Follow the suit that was led if you can. The highest card in that suit takes the trick.',
    'Each heart you take is 1 point and the queen of spades is 13. You don’t want points.',
    'You can’t lead hearts until one has been thrown. No point cards on the first trick.',
    'Take every point in the hand and you shoot the moon: you get zero and everyone else gets the lot.',
    'Seven or more players use two decks. When both copies of a card land in one trick they cancel out. If the whole suit cancels, the cards stay down for the next trick (or go to whoever led, on the last one).',
    'The game ends when someone passes the target. Lowest score wins.',
  ],
  setup(n, opt) {
    const s = { n, opt, round: 0, scores: Array(n).fill(0), log: [] };
    deal(s);
    return s;
  },
  active: s => s.over || s.phase === 'sum' || s.phase === 'trick' ? []
    : s.phase === 'pass' ? range(s.n).filter(i => !s.sent[i]) : [s.turn],
  step(s) {
    if (s.phase === 'sum') return deal(s);
    let w = winner(s.trick);
    s.kitty.push(...s.trick.map(t => t.c));
    s.trick = [];
    s.first = false;
    s.phase = 'play';
    const done = !s.hands[0].length;
    if (w < 0) {
      log(s, 'Everything cancelled. The cards stay down');
      w = s.leader;
      if (!done) { s.turn = w; return; }
    }
    const p = sum(s.kitty.map(pts));
    s.taken[w] += p;
    s.kitty = [];
    log(s, `{${w}} takes the trick${p ? ` and ${p} point${p > 1 ? 's' : ''}` : ''}`);
    s.turn = s.leader = w;
    if (!done) return;
    const all = sum(s.taken), moon = s.taken.indexOf(all);
    const add = moon < 0 ? s.taken : s.taken.map((_, i) => i === moon ? 0 : all);
    const last = Math.max(...s.scores.map((v, i) => v + add[i])) >= s.opt;
    score(s, add, { last, note: moon < 0 ? null : `{${moon}} shot the moon` });
  },
  act(s, me, a) {
    if (s.phase === 'pass') {
      need(a.a === 'pass' && !s.sent[me], 'Waiting for the others to pass.');
      s.sent[me] = [...own(s.hands[me], a.cards, 3)];
      drop(s.hands[me], s.sent[me]);
      if (s.sent.some(x => !x)) return;
      s.got = range(s.n).map(i => s.sent[(((i - s.give) % s.n) + s.n) % s.n]);
      s.got.forEach((g, i) => s.hands[i].push(...g));
      s.phase = 'play';
      return lead(s);
    }
    need(s.phase === 'play' && me === s.turn, 'It’s not your turn.');
    need(a.a === 'play', 'You can’t do that now.');
    const [c] = own(s.hands[me], a.cards);
    need(legal(s, me).includes(c), !s.trick.length ? (s.first ? `Lead the ${face(s.low)}.` : 'Hearts haven’t been broken yet.')
      : S(c) !== S(s.trick[0].c) && s.hands[me].some(x => S(x) === S(s.trick[0].c)) ? `Follow suit: ${pipOf(S(s.trick[0].c))}.` : 'No point cards on the first trick.');
    drop(s.hands[me], [c]);
    s.trick.push({ i: me, c });
    if (S(c) === 'H') s.broken = true;
    log(s, `{${me}} plays ${face(c)}`);
    if (s.trick.length === s.n) { s.phase = 'trick'; s.pause = 1900; } else s.turn = next(s.n, me);
  },
  view(s, me) {
    const passing = s.phase === 'pass', mine = s.phase === 'play' && me === s.turn && !s.over;
    const to = me < 0 ? 0 : (((me + s.give) % s.n) + s.n) % s.n;
    const led = s.trick.length ? S(s.trick[0].c) : null;
    const w = s.trick.length ? winner(s.trick) : -1;
    return {
      status: passing ? (me < 0 || s.sent[me] ? 'Waiting for everyone to pass' : `Pick three cards to pass to {${to}}`)
        : s.phase === 'trick' ? (w < 0 ? 'Everything cancelled' : `{${w}} takes it`)
        : mine ? (led ? `Your turn. ${pipOf(led)} was led` : 'Your lead') : `{${s.turn}} is up`,
      seats: s.hands.map((h, i) => ({ n: h.length, note: `Took ${s.taken[i]}`, score: s.scores[i] })),
      zones: [
        { k: 'trick', trick: true, cards: s.trick.map(t => t.c), by: s.trick.map(t => t.i), win: w },
        ...(s.kitty.length ? [{ k: 'kitty', label: 'Carried over', cards: [...s.kitty], small: true }] : []),
      ],
      hand: { cards: me < 0 ? [] : bySuit(s.hands[me]), fresh: !passing && s.first && s.give && me >= 0 && s.got ? s.got[me] : [] },
      buttons: passing && me >= 0 && !s.sent[me] ? [{ a: 'pass', label: 'Pass these three', min: 3, max: 3, main: true }]
        : mine ? [{ a: 'play', label: 'Play', min: 1, max: 1, ok: legal(s, me), main: true }] : [],
    };
  },
  bot(s, me) {
    const h = s.hands[me];
    if (s.phase === 'pass') return { a: 'pass', cards: [...h].sort((a, b) => danger(b) - danger(a)).slice(0, 3) };
    const ok = [...legal(s, me)].sort((a, b) => V(a) - V(b));
    if (!s.trick.length) return { a: 'play', cards: [ok.find(c => S(c) !== 'S' || V(c) < 12) || ok[0]] };
    const led = S(s.trick[0].c);
    if (S(ok[0]) !== led) return { a: 'play', cards: [ok.sort((a, b) => danger(b) - danger(a))[0]] };
    const top = Math.max(...s.trick.filter(t => S(t.c) === led).map(t => V(t.c)));
    const under = ok.filter(c => V(c) < top).sort((a, b) => danger(b) - danger(a));
    const last = s.trick.length === s.n - 1, points = sum(s.trick.map(t => pts(t.c)));
    if (last && !points) { const hi = ok.filter(c => !pts(c)); if (hi.length) return { a: 'play', cards: [hi.at(-1)] }; }
    if (under.length) return { a: 'play', cards: [under[0]] };
    const safe = ok.filter(c => !pts(c) || S(c) === 'H');
    return { a: 'play', cards: [(safe.length ? safe : ok)[last ? (safe.length || 1) - 1 : 0]] };
  },
};
