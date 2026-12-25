import { deck, shuffle, range, R, S, V, face, need, own, drop, bySuit, groups, next, log, restock, score, sum } from '../core.js';

const cost = c => R(c) === 'A' ? 1 : Math.min(V(c), 10);
const isSet = a => a.every(c => R(c) === R(a[0]));
const line = (a, low) => a.map(c => low && R(c) === 'A' ? 1 : V(c)).sort((x, y) => x - y);
const isRun = a => a.every(c => S(c) === S(a[0])) && [true, false].some(low => line(a, low).every((v, i, l) => !i || v === l[i - 1] + 1));
export const isMeld = a => a.length > 2 && (isSet(a) || isRun(a));
const tidy = a => {
  if (isSet(a)) return a;
  const low = line(a, true).every((v, i, l) => !i || v === l[i - 1] + 1), w = c => low && R(c) === 'A' ? 1 : V(c);
  return [...a].sort((x, y) => w(x) - w(y));
};
export function findMeld(hand) {
  for (const g of Object.values(groups(hand))) if (g.length > 2) return g;
  for (const g of Object.values(groups(hand, S))) {
    const at = {};
    for (const c of g) { at[V(c)] = c; if (R(c) === 'A') at[1] = c; }
    for (let v = 1; v < 13; v++) {
      const run = [];
      for (let k = v; at[k] && !run.includes(at[k]); k++) run.push(at[k]);
      if (run.length > 2) return run;
    }
  }
  return null;
}

function deal(s) {
  s.round++;
  s.dealer = next(s.n, s.dealer);
  s.draw = shuffle(deck(s.n < 5 ? 1 : s.n < 9 ? 2 : 3));
  s.hands = range(s.n).map(() => s.draw.splice(0, s.n === 2 ? 10 : s.n < 5 ? 7 : 6));
  s.disc = [s.draw.pop()];
  Object.assign(s, { melds: [], phase: 'draw', turn: next(s.n, s.dealer), took: null, by: -1, churn: 0 });
  log(s, `Hand ${s.round} dealt`);
}
function finish(s, note) {
  s.took = null;
  score(s, s.hands.map(h => sum(h.map(cost))), { last: s.round >= s.opt, note });
}

export default {
  id: 'rummy', name: 'Rummy', min: 2, max: 12,
  blurb: 'Build sets and runs, lay them down, go out first.',
  opt: { label: 'Hands', of: [[1, '1 hand'], [3, '3 hands'], [5, '5 hands']], def: 3 },
  rules: [
    'Two players get 10 cards, three or four get 7, bigger tables get 6. Big tables use two or three decks.',
    'Start your turn by drawing: the top of the draw pile or the top discard.',
    'Then lay down any melds: three or more of a rank, or three or more in a row in one suit. Aces can be low or high.',
    'You can also add cards to any meld on the table, whoever made it. Select the cards, then tap the meld.',
    'End your turn by discarding one card. You can’t throw back the discard you just took.',
    'Get rid of every card and the hand is over. Everyone else counts what they’re holding: face cards 10, aces 1. Lowest total wins.',
  ],
  setup(n, opt) {
    const s = { n, opt, round: 0, dealer: n - 1, scores: Array(n).fill(0), log: [] };
    deal(s);
    return s;
  },
  active: s => s.over || s.phase === 'sum' ? [] : [s.turn],
  step: deal,
  act(s, me, a) {
    need(me === s.turn && s.phase !== 'sum', 'It’s not your turn.');
    const h = s.hands[me];
    if (s.phase === 'draw') {
      if (a.a === 'take') {
        need(s.disc.length, 'There’s nothing to take.');
        s.took = s.disc.pop();
        h.push(s.took);
        log(s, `{${me}} takes the ${face(s.took)}`);
      } else {
        need(a.a === 'draw', 'Draw a card first.');
        if (!s.draw.length && (s.churn++ > 1 || !restock(s))) return finish(s, 'The cards ran out, so the hand is a draw.');
        h.push(s.draw.pop());
        s.took = null;
        log(s, `{${me}} draws`);
      }
      s.phase = 'play';
      return;
    }
    if (a.a === 'meld') {
      const m = [...own(h, a.cards, 3, 14)];
      need(isMeld(m), 'That isn’t a meld. You need three of a rank, or three in a row in one suit.');
      drop(h, m);
      s.melds.push({ i: me, cards: tidy(m) });
      log(s, `{${me}} lays down ${tidy(m).map(face).join(' ')}`);
    } else if (a.a === 'lay') {
      const m = s.melds[a.v], add = own(h, a.cards, 1, 14);
      need(m, 'Pick a meld on the table.');
      need(isMeld([...m.cards, ...add]), 'That doesn’t fit there.');
      log(s, `{${me}} adds ${add.map(face).join(' ')}`);
      m.cards = tidy([...m.cards, ...add]);
      drop(h, [...add]);
    } else {
      need(a.a === 'discard', 'Meld or discard.');
      const [c] = own(h, a.cards);
      need(c !== s.took || h.length === 1, 'You can’t throw back the card you just took.');
      drop(h, [c]);
      s.disc.push(c);
      s.by = me;
      log(s, `{${me}} throws ${face(c)}`);
      if (h.length) { s.turn = next(s.n, me); s.phase = 'draw'; s.took = null; }
    }
    if (!h.length) { log(s, `{${me}} goes out`); finish(s, `{${me}} went out.`); }
  },
  view(s, me) {
    const mine = me === s.turn && s.phase !== 'sum' && !s.over, d = mine && s.phase === 'draw', p = mine && s.phase === 'play';
    return {
      status: d ? 'Your turn. Draw a card' : p ? 'Meld if you can, then discard' : `{${s.turn}} is up`,
      seats: s.hands.map((h, i) => ({ n: h.length, score: s.scores[i] })),
      zones: [
        { k: 'draw', label: 'Draw pile', n: s.draw.length, back: true, act: d ? 'draw' : null },
        { k: 'disc', label: 'Discards', cards: s.disc.slice(-1), pile: true, from: s.by, act: d && s.disc.length ? 'take' : null },
        ...s.melds.map((m, i) => ({ k: 'm' + i, meld: true, label: `{${m.i}}`, cards: m.cards, act: p ? 'lay' : null, v: i, min: 1, max: 14 })),
      ],
      hand: { cards: me < 0 ? [] : bySuit(s.hands[me]), sort: true, fresh: mine && s.took ? [s.took] : [] },
      buttons: d ? [{ a: 'draw', label: 'Draw from the pile', main: true }, ...(s.disc.length ? [{ a: 'take', label: `Take the ${face(s.disc.at(-1))}` }] : [])]
        : p ? [{ a: 'discard', label: 'Discard', min: 1, max: 1, main: true }, { a: 'meld', label: 'Lay down a meld', min: 3, max: 14 }] : [],
    };
  },
  bot(s, me) {
    const h = s.hands[me], fits = c => s.melds.findIndex(m => isMeld([...m.cards, c]));
    if (s.phase === 'draw') {
      const top = s.disc.at(-1);
      if (top && (fits(top) >= 0 || (findMeld([...h, top]) || []).includes(top))) return { a: 'take' };
      return { a: 'draw' };
    }
    const m = findMeld(h);
    if (m) return { a: 'meld', cards: m };
    for (const c of h) if (fits(c) >= 0) return { a: 'lay', v: fits(c), cards: [c] };
    const near = c => h.filter(x => x !== c && (R(x) === R(c) || S(x) === S(c) && Math.abs(V(x) - V(c)) < 3)).length;
    const can = h.filter(c => c !== s.took || h.length === 1).sort((a, b) => near(a) * 6 - cost(a) - near(b) * 6 + cost(b));
    return { a: 'discard', cards: [can[0]] };
  },
};
