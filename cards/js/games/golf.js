import { deck, shuffle, range, R, V, face, need, next, log, restock, score, sum, rint } from '../core.js';

const cost = c => ({ A: 1, 2: -2, K: 0 })[R(c)] ?? Math.min(V(c), 10);
// six cards in two rows of three; matching ranks in a column cancel
export const total = g => sum(range(3).map(k => R(g[k]) === R(g[k + 3]) ? 0 : cost(g[k]) + cost(g[k + 3])));
const shown = (s, i) => {
  const g = s.grid[i], u = s.up[i];
  return sum(range(3).map(k => u[k] && u[k + 3] && R(g[k]) === R(g[k + 3]) ? 0 : (u[k] ? cost(g[k]) : 0) + (u[k + 3] ? cost(g[k + 3]) : 0)));
};

function deal(s) {
  s.round++;
  s.dealer = next(s.n, s.dealer);
  s.draw = shuffle(deck(s.n < 5 ? 1 : s.n < 9 ? 2 : 3));
  s.grid = range(s.n).map(() => s.draw.splice(0, 6));
  s.up = range(s.n).map(() => Array(6).fill(false));
  s.disc = [s.draw.pop()];
  Object.assign(s, { phase: 'peek', turn: next(s.n, s.dealer), held: null, closer: -1 });
  log(s, `Hole ${s.round}`);
}
const peeked = (s, i) => s.up[i].filter(Boolean).length > 1;
function done(s, me) {
  s.held = null;
  if (s.closer < 0 && s.up[me].every(Boolean)) {
    s.closer = me;
    log(s, `{${me}} is all face up. One more turn for everyone else`);
  }
  s.turn = next(s.n, me);
  s.phase = 'draw';
  if (s.turn !== s.closer) return;
  s.up.forEach(u => u.fill(true));
  score(s, s.grid.map(total), { last: s.round >= s.opt, heads: ['This hole', 'Total'] });
}

export default {
  id: 'golf', name: 'Golf', min: 2, max: 12,
  blurb: 'Swap your way to the lowest six cards on the course.',
  opt: { label: 'Holes', of: [[1, '1 hole'], [3, '3 holes'], [6, '6 holes'], [9, '9 holes']], def: 3 },
  rules: [
    'Everyone gets six cards face down in two rows of three. Turn any two face up.',
    'On your turn, draw from the pile or take the top discard.',
    'Swap it for any of your six cards, face up or down. The card you replace is discarded.',
    'If you drew from the pile and don’t want it, throw it away and turn over one of your cards instead.',
    'When someone has all six face up, everyone else gets one last turn.',
    'Aces 1, twos minus 2, kings 0, jacks and queens 10, the rest face value. Two of a rank in the same column count zero. Lowest total wins.',
  ],
  setup(n, opt) {
    const s = { n, opt, round: 0, dealer: n - 1, scores: Array(n).fill(0), log: [] };
    deal(s);
    return s;
  },
  active: s => s.over || s.phase === 'sum' ? [] : s.phase === 'peek' ? range(s.n).filter(i => !peeked(s, i)) : [s.turn],
  step: deal,
  act(s, me, a) {
    const g = s.grid[me], u = s.up[me], slot = Number.isInteger(a.v) && a.v >= 0 && a.v < 6;
    if (s.phase === 'peek') {
      need(!peeked(s, me), 'Waiting for the others.');
      need(a.a === 'slot' && slot && !u[a.v], 'Turn over two of your cards.');
      u[a.v] = true;
      if (range(s.n).every(i => peeked(s, i))) s.phase = 'draw';
      return;
    }
    need(me === s.turn && s.phase !== 'sum', 'It’s not your turn.');
    if (s.phase === 'draw') {
      if (a.a === 'take') {
        need(s.disc.length, 'There’s nothing to take.');
        s.held = s.disc.pop();
        s.phase = 'swap';
        return log(s, `{${me}} takes the ${face(s.held)}`);
      }
      need(a.a === 'draw', 'Draw a card first.');
      restock(s);
      s.held = s.draw.pop();
      s.phase = 'keep';
      return log(s, `{${me}} draws`);
    }
    if (s.phase === 'flip') {
      need(a.a === 'slot' && slot && !u[a.v], 'Turn over one of your face-down cards.');
      u[a.v] = true;
      log(s, `{${me}} turns over ${face(g[a.v])}`);
      return done(s, me);
    }
    if (a.a === 'toss') {
      need(s.phase === 'keep', 'You took that one, so you have to use it.');
      s.disc.push(s.held);
      log(s, `{${me}} throws ${face(s.held)}`);
      s.held = null;
      s.phase = 'flip';
      return;
    }
    need(a.a === 'slot' && slot, 'Tap the card you want to replace.');
    const old = g[a.v];
    g[a.v] = s.held;
    u[a.v] = true;
    s.disc.push(old);
    log(s, `{${me}} swaps in ${face(s.held)} for ${face(old)}`);
    done(s, me);
  },
  view(s, me) {
    const mine = me === s.turn && 'draw keep swap flip'.includes(s.phase) && !s.over, d = mine && s.phase === 'draw';
    const peek = s.phase === 'peek' && me >= 0 && !peeked(s, me), hold = mine && s.held;
    const lay = i => s.grid[i].map((c, k) => s.up[i][k] ? c : `?${i}.${k}`);
    return {
      status: peek ? 'Turn over two of your cards' : s.phase === 'peek' ? 'Waiting for everyone to turn two cards'
        : d ? 'Your turn. Draw, or take the discard' : hold ? `Swap the ${face(s.held)} for one of your cards` : mine ? 'Turn over one of your cards' : `{${s.turn}} is up`,
      seats: range(s.n).map(i => ({ grid: lay(i), note: `Showing ${shown(s, i)}`, score: s.scores[i], tag: i === s.closer ? 'Closed' : null })),
      zones: [
        { k: 'draw', label: 'Draw pile', n: s.draw.length, back: true, act: d ? 'draw' : null },
        ...(s.held ? [{ k: 'held', label: mine ? 'You drew' : `{${s.turn}} drew`, cards: [mine || s.phase === 'swap' ? s.held : '?held'] }] : []),
        { k: 'disc', label: 'Discards', cards: s.disc.slice(-1), pile: true, act: d && s.disc.length ? 'take' : null },
      ],
      mine: me < 0 ? null : { cards: lay(me), act: peek || hold || mine && s.phase === 'flip' ? 'slot' : null, only: peek || !hold ? 'down' : null },
      hand: null,
      buttons: d ? [{ a: 'draw', label: 'Draw from the pile', main: true }, ...(s.disc.length ? [{ a: 'take', label: `Take the ${face(s.disc.at(-1))}` }] : [])]
        : mine && s.phase === 'keep' ? [{ a: 'toss', label: 'Throw it away' }] : [],
    };
  },
  bot(s, me) {
    const g = s.grid[me], u = s.up[me], down = range(6).filter(k => !u[k]);
    if (s.phase === 'peek' || s.phase === 'flip') return { a: 'slot', v: down[rint(down.length)] };
    const mate = k => (k + 3) % 6;
    // what would swapping card c into slot k save?
    const gain = (c, k) => {
      const val = (x, j) => u[j] || x ? cost(x || g[j]) : 5;
      const col = (x) => (x || u[k]) && u[mate(k)] && R(x || g[k]) === R(g[mate(k)]) ? 0 : val(x, k) + val(null, mate(k));
      return col(null) - col(c);
    };
    const best = c => range(6).map(k => [gain(c, k), k]).sort((a, b) => b[0] - a[0])[0];
    if (s.phase === 'draw') return { a: s.disc.length && best(s.disc.at(-1))[0] >= 4 ? 'take' : 'draw' };
    const [v, k] = best(s.held);
    if (s.phase === 'keep' && v < 1 && down.length) return { a: 'toss' };
    return { a: 'slot', v: k };
  },
};
