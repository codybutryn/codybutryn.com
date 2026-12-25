import { deck, shuffle, range, R, S, V, face, pipOf, need, own, drop, bySuit, next, log, mustFollow, score, sum, pick } from '../core.js';

const best = (trick, trump) => {
  const w = t => (S(t.c) === trump ? 100 : S(t.c) === S(trick[0].c) ? 50 : 0) + V(t.c);
  return trick.reduce((a, b) => w(b) > w(a) ? b : a).i;
};
function deal(s) {
  const size = s.plan[s.round++];
  const d = shuffle(deck());
  s.dealer = next(s.n, s.dealer);
  s.hands = range(s.n).map(() => d.splice(0, size));
  s.up = d[0];
  Object.assign(s, { size, trump: S(s.up), bids: Array(s.n).fill(null), won: Array(s.n).fill(0), trick: [], phase: 'bid', turn: next(s.n, s.dealer) });
  log(s, `Hand ${s.round}: ${size} card${size > 1 ? 's' : ''} each, ${pipOf(s.trump)} is trump`);
}
// the dealer bids last and can't make the bids add up
const barred = s => s.turn === s.dealer ? s.size - sum(s.bids.map(b => b || 0)) : -1;

export default {
  id: 'ohhell', name: 'Oh Hell', min: 3, max: 12,
  blurb: 'Call exactly how many tricks you’ll take. Exactly.',
  opt: { label: 'Length', of: [['down', 'Short: hands shrink to 1'], ['both', 'Full: down and back up']], def: 'down' },
  rules: [
    'Hands start large and shrink by a card each time. The biggest hand is 7 cards, or fewer at a big table.',
    'One card is turned up. Its suit is trump and beats every other suit.',
    'Going around, everyone bids how many tricks they’ll take. The dealer bids last and can’t bid the number that would make everyone right.',
    'Follow the suit led if you can. Otherwise play anything, trump included. Highest trump wins, or the highest card in the suit led.',
    'Hit your bid exactly: 10 points plus your tricks. Miss either way: nothing.',
    'Highest score after the last hand wins.',
  ],
  setup(n, opt) {
    const top = Math.min(7, Math.floor(51 / n)), down = range(top).map(i => top - i);
    const s = { n, opt, plan: opt === 'both' ? [...down, ...down.slice(0, -1).reverse()] : down, round: 0, dealer: n - 1, scores: Array(n).fill(0), log: [] };
    deal(s);
    return s;
  },
  active: s => s.over || s.phase === 'sum' || s.phase === 'trick' ? [] : [s.turn],
  step(s) {
    if (s.phase === 'sum') return deal(s);
    const w = best(s.trick, s.trump);
    s.won[w]++;
    s.trick = [];
    s.turn = w;
    s.phase = 'play';
    log(s, `{${w}} takes the trick`);
    if (s.hands[0].length) return;
    score(s, s.bids.map((b, i) => b === s.won[i] ? 10 + b : 0), { high: true, last: s.round >= s.plan.length });
  },
  act(s, me, a) {
    need(me === s.turn && 'bid play'.includes(s.phase), 'It’s not your turn.');
    if (s.phase === 'bid') {
      need(a.a === 'bid' && Number.isInteger(a.v) && a.v >= 0 && a.v <= s.size, 'Make a bid.');
      need(a.v !== barred(s), `The dealer can’t bid ${a.v}. Someone has to be wrong.`);
      s.bids[me] = a.v;
      log(s, `{${me}} bids ${a.v}`);
      if (me === s.dealer) s.phase = 'play';
      s.turn = next(s.n, me);
      return;
    }
    need(a.a === 'play', 'You can’t do that now.');
    const [c] = own(s.hands[me], a.cards), led = s.trick.length ? S(s.trick[0].c) : null;
    need(mustFollow(s.hands[me], led).includes(c), `Follow suit: ${led && pipOf(led)}.`);
    drop(s.hands[me], [c]);
    s.trick.push({ i: me, c });
    log(s, `{${me}} plays ${face(c)}`);
    if (s.trick.length === s.n) { s.phase = 'trick'; s.pause = 1900; } else s.turn = next(s.n, me);
  },
  view(s, me) {
    const mine = me === s.turn && 'bid play'.includes(s.phase) && !s.over;
    const led = s.trick.length ? S(s.trick[0].c) : null, no = barred(s), total = sum(s.bids.map(b => b || 0));
    return {
      status: s.phase === 'trick' ? `{${best(s.trick, s.trump)}} takes it`
        : s.phase === 'bid' ? (mine ? 'How many tricks will you take?' : `{${s.turn}} is bidding`)
        : mine ? (led ? `Your turn. ${pipOf(led)} was led` : 'Your lead') : `{${s.turn}} is up`,
      seats: s.hands.map((h, i) => ({ n: h.length, note: s.bids[i] === null ? 'No bid yet' : `Won ${s.won[i]} of ${s.bids[i]}`, score: s.scores[i], tag: i === s.dealer ? 'Dealer' : null })),
      zones: [
        { k: 'up', small: true, flat: true, label: `Trump: ${pipOf(s.trump)}`, cards: [s.up] },
        { k: 'trick', trick: true, cards: s.trick.map(t => t.c), by: s.trick.map(t => t.i), win: s.trick.length ? best(s.trick, s.trump) : -1 },
      ],
      say: s.phase === 'bid' ? `${total} bid so far, ${s.size} trick${s.size > 1 ? 's' : ''} to win` : `${total} bid for ${s.size} trick${s.size > 1 ? 's' : ''}`,
      hand: { cards: me < 0 ? [] : bySuit(s.hands[me]) },
      buttons: !mine ? [] : s.phase === 'bid'
        ? range(s.size + 1).map(v => ({ a: 'bid', v, label: String(v), off: v === no }))
        : [{ a: 'play', label: 'Play', min: 1, max: 1, ok: mustFollow(s.hands[me], led), main: true }],
    };
  },
  bot(s, me) {
    const h = s.hands[me];
    if (s.phase === 'bid') {
      const guess = sum(h.map(c => S(c) === s.trump ? 0.35 + V(c) / 22 : R(c) === 'A' ? 0.65 : R(c) === 'K' ? 0.35 : 0)) * (s.n > 7 ? 0.8 : 1);
      let v = Math.min(s.size, Math.round(guess));
      if (v === barred(s)) v += v < s.size && (v === 0 || pick([0, 1])) ? 1 : -1;
      return { a: 'bid', v };
    }
    const led = s.trick.length ? S(s.trick[0].c) : null;
    const pow = c => V(c) + (S(c) === s.trump ? 20 : 0);
    const ok = [...mustFollow(h, led)].sort((a, b) => pow(a) - pow(b)), want = s.won[me] < s.bids[me];
    if (!led) return { a: 'play', cards: [want ? ok.at(-1) : ok[0]] };
    const wins = ok.filter(c => best([...s.trick, { i: me, c }], s.trump) === me), loses = ok.filter(c => !wins.includes(c));
    const c = want ? (wins.length ? (s.trick.length === s.n - 1 ? wins[0] : wins.at(-1)) : ok[0]) : (loses.length ? loses.at(-1) : ok.at(-1));
    return { a: 'play', cards: [c] };
  },
};
