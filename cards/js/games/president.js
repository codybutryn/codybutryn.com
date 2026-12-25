import { deck, shuffle, range, R, V, face, rankName, need, own, drop, groups, next, log, score } from '../core.js';

// threes are low, twos are high
const W = c => R(c) === '2' ? 15 : V(c);
const order = a => [...a].sort((x, y) => W(x) - W(y) || (x[1] + x[2] < y[1] + y[2] ? -1 : 1));
const titles = n => n < 4 ? ['President', ...Array(n - 2).fill(null), 'Scum'] : ['President', 'Vice', ...Array(n - 4).fill(null), 'Vice scum', 'Scum'];

function deal(s) {
  s.round++;
  const d = shuffle(deck(s.n < 8 ? 1 : 2));
  s.hands = range(s.n).map(() => []);
  d.forEach((c, i) => s.hands[(i + s.round) % s.n].push(c));
  s.rank = s.out || null;                       // last hand's finishing order
  s.out = [];
  s.swaps = [];
  if (s.rank) {
    const swap = (hi, lo, k) => {
      const up = order(s.hands[lo]).slice(-k), down = order(s.hands[hi]).slice(0, k);
      drop(s.hands[lo], up); drop(s.hands[hi], down);
      s.hands[hi].push(...up); s.hands[lo].push(...down);
      s.swaps[hi] = up; s.swaps[lo] = down;
    };
    const o = s.rank;
    swap(o[0], o.at(-1), s.n < 4 ? 1 : 2);
    if (s.n > 3) swap(o[1], o.at(-2), 1);
    s.turn = o[0];
  } else {
    s.turn = s.hands.findIndex(h => h.includes('3C0'));
  }
  Object.assign(s, { phase: 'play', pile: [], by: -1, passed: Array(s.n).fill(false) });
  log(s, `Hand ${s.round} dealt`);
}
const inPlay = (s, i) => s.hands[i].length > 0;
function advance(s) {
  const t = next(s.n, s.turn, 1, i => inPlay(s, i) && !s.passed[i] && i !== s.by);
  if (t >= 0) { s.turn = t; return; }
  // nobody can answer, so the last player to play leads again
  log(s, `{${s.by}} wins the pile`);
  s.turn = inPlay(s, s.by) ? s.by : next(s.n, s.by, 1, i => inPlay(s, i));
  s.pile = [];
  s.by = -1;
  s.passed.fill(false);
}
const beats = (s, set) => {
  const top = s.pile.at(-1);
  return !top || set.length === top.length && W(set[0]) > W(top[0]);
};
const playable = (s, me) => {
  const top = s.pile.at(-1);
  return Object.values(groups(s.hands[me])).filter(g => !top || g.length >= top.length && W(g[0]) > W(top[0]));
};

export default {
  id: 'president', name: 'President', min: 3, max: 12,
  blurb: 'Shed your cards first and rule the table. Finish last and pay for it.',
  opt: { label: 'Hands', of: [[1, '1 hand'], [3, '3 hands'], [5, '5 hands']], def: 3 },
  rules: [
    'The whole deck is dealt out. Eight or more players use two decks.',
    'Threes are low, then up through kings and aces. Twos are highest.',
    'The leader plays one card, or a set of matching ranks. Everyone after must play the same number of cards, higher.',
    'Can’t or don’t want to? Pass. Once you pass you’re out until the pile is cleared.',
    'When nobody answers, the last player to play clears the pile and leads anything.',
    'First out is President, then Vice. Last is Scum. Next hand, the Scum gives the President their two best cards and gets the two worst back. The Vices swap one.',
    'The three of clubs’ holder leads the first hand. After that, the President leads. You score a point for each player you finish ahead of.',
  ],
  setup(n, opt) {
    const s = { n, opt, round: 0, scores: Array(n).fill(0), log: [] };
    deal(s);
    return s;
  },
  active: s => s.over || s.phase === 'sum' ? [] : [s.turn],
  step: deal,
  act(s, me, a) {
    need(me === s.turn && s.phase === 'play', 'It’s not your turn.');
    if (a.a === 'pass') {
      need(s.pile.length, 'You’re leading, so you have to play something.');
      s.passed[me] = true;
      log(s, `{${me}} passes`);
      return advance(s);
    }
    need(a.a === 'play', 'You can’t do that now.');
    const set = [...own(s.hands[me], a.cards, 1, 8)], top = s.pile.at(-1);
    need(set.every(c => R(c) === R(set[0])), 'Every card has to be the same rank.');
    need(!top || set.length === top.length, `Play exactly ${top && top.length} card${top && top.length > 1 ? 's' : ''}.`);
    need(beats(s, set), `You have to beat ${top && rankName(R(top[0]), true)}.`);
    drop(s.hands[me], set);
    s.pile.push(set);
    s.by = me;
    log(s, `{${me}} plays ${set.map(face).join(' ')}`);
    if (!s.hands[me].length) {
      s.out.push(me);
      log(s, `{${me}} is out of cards`);
      const left = range(s.n).filter(i => inPlay(s, i));
      if (left.length === 1) {
        s.out.push(left[0]);
        const add = range(s.n).map(i => s.n - 1 - s.out.indexOf(i));
        return score(s, add, { high: true, last: s.round >= s.opt, note: `{${s.out[0]}} is President. {${left[0]}} is Scum.` });
      }
    }
    advance(s);
  },
  view(s, me) {
    const mine = me === s.turn && s.phase === 'play' && !s.over, top = s.pile.at(-1), t = titles(s.n);
    const open = mine ? playable(s, me).flat() : [];
    return {
      status: !mine ? `{${s.turn}} is up` : !top ? 'Your lead. Play one card or a matching set'
        : open.length ? `Your turn. Beat ${top.length > 1 ? top.length + ' ' + rankName(R(top[0]), true) : 'the ' + rankName(R(top[0]))}` : 'Nothing you can beat that with',
      seats: s.hands.map((h, i) => ({ n: h.length, score: s.scores[i], tag: s.rank ? t[s.rank.indexOf(i)] : null, note: s.out.includes(i) ? `Out ${['first', 'second', 'third'][s.out.indexOf(i)] || '#' + (s.out.indexOf(i) + 1)}` : s.passed[i] ? 'Passed' : null, dim: s.passed[i] || s.out.includes(i) })),
      zones: [{ k: 'pile', label: top ? null : 'Clear. Anything goes', cards: top || [], by: top ? [s.by] : [], trick: true }],
      hand: { cards: me < 0 ? [] : order(s.hands[me]), fresh: s.pile.length < 1 && me >= 0 && s.swaps[me] || [] },
      buttons: mine ? [{ a: 'play', label: 'Play', min: top ? top.length : 1, max: top ? top.length : 8, ok: open, main: true }, ...(top ? [{ a: 'pass', label: 'Pass' }] : [])] : [],
    };
  },
  bot(s, me) {
    const top = s.pile.at(-1), g = playable(s, me).sort((a, b) => W(a[0]) - W(b[0]));
    if (!g.length) return { a: 'pass' };
    if (!top) return { a: 'play', cards: g[0] };
    const exact = g.find(x => x.length === top.length) || g[0];
    if (W(exact[0]) > 13 && s.hands[me].length > 5 && W(top[0]) < 11) return { a: 'pass' };
    return { a: 'play', cards: exact.slice(0, top.length) };
  },
};
