import { deck, shuffle, range, R, S, V, face, pipOf, rankName, need, own, drop, bySuit, next, log, restock, score, pick, sum, SUITS } from '../core.js';

const cost = c => R(c) === '8' ? 50 : R(c) === 'A' ? 1 : Math.min(V(c), 10);
const fits = (s, c) => R(c) === '8' || S(c) === s.suit || R(c) === R(s.disc.at(-1));

function deal(s) {
  s.round++;
  s.dealer = (s.dealer + 1) % s.n;
  s.draw = shuffle(deck(s.n < 6 ? 1 : 2));
  s.hands = range(s.n).map(() => s.draw.splice(0, s.n === 2 ? 7 : 5));
  const up = s.draw.findIndex(c => !'8AQ2'.includes(R(c)));
  s.disc = s.draw.splice(up, 1);
  s.suit = S(s.disc[0]);
  Object.assign(s, { turn: next(s.n, s.dealer), dir: 1, drew: 0, stuck: 0, phase: 'play', by: -1 });
  log(s, `Hand ${s.round}: ${face(s.disc[0])} turned up`);
}
const pass = (s, hop = 1) => {
  for (let k = 0; k < hop; k++) s.turn = next(s.n, s.turn, s.dir);
  s.drew = 0;
  s.phase = 'play';
};
const canDraw = s => s.drew < 3 && (s.draw.length > 0 || s.disc.length > 1);
function finish(s) {
  score(s, s.hands.map(h => sum(h.map(cost))), { last: s.round >= s.opt, note: 'Cards left in your hand count against you. Low total wins.' });
}

export default {
  id: 'crazy8', name: 'Crazy Eights', min: 2, max: 12,
  blurb: 'Match the suit or the rank. Eights are wild.',
  opt: { label: 'Hands', of: [[1, '1 hand'], [3, '3 hands'], [5, '5 hands']], def: 3 },
  rules: [
    'Everyone gets 5 cards (7 with two players). Tables of six or more use two decks.',
    'On your turn, play a card that matches the top card by suit or by rank.',
    'Eights are wild. Play one on anything, then name the suit.',
    'Queen skips the next player. Ace reverses direction. Two makes the next player draw two and lose their turn.',
    'If you can’t play, or don’t want to, draw up to three cards. After three you may pass.',
    'First player out of cards ends the hand. Cards left over count against you: eights 50, face cards 10, aces 1, the rest face value. Lowest total wins.',
  ],
  setup(n, opt) {
    const s = { n, opt, round: 0, dealer: n - 1, scores: Array(n).fill(0), log: [] };
    deal(s);
    return s;
  },
  active: s => s.over || s.phase === 'sum' ? [] : [s.turn],
  step: deal,
  act(s, me, a) {
    need(me === s.turn, 'It’s not your turn.');
    const hand = s.hands[me];
    if (s.phase === 'suit') {
      need(a.a === 'suit' && SUITS.includes(a.v) && a.v.length === 1, 'Name a suit first.');
      s.suit = a.v;
      log(s, `{${me}} calls ${pipOf(a.v)}`);
      return pass(s);
    }
    if (a.a === 'draw') {
      need(s.drew < 3, 'Three is the most you can draw. Play or pass.');
      need(restock(s), 'No cards left to draw. Play or pass.');
      hand.push(s.draw.pop());
      s.drew++;
      s.stuck = 0;
      return log(s, `{${me}} draws`);
    }
    if (a.a === 'pass') {
      need(!canDraw(s), 'Draw first. You can pass after three cards.');
      log(s, `{${me}} passes`);
      if (++s.stuck >= s.n) return finish(s);
      return pass(s);
    }
    need(a.a === 'play', 'You can’t do that now.');
    const [c] = own(hand, a.cards);
    need(fits(s, c), `Match ${pipOf(s.suit)} or a ${rankName(R(s.disc.at(-1)))}, or play an eight.`);
    drop(hand, [c]);
    s.disc.push(c);
    s.suit = S(c);
    s.stuck = 0;
    s.by = me;
    log(s, `{${me}} plays ${face(c)}`);
    if (!hand.length) return finish(s);
    if (R(c) === '8') { s.phase = 'suit'; return; }
    if (R(c) === 'A') { s.dir *= -1; return pass(s, s.n === 2 ? 2 : 1); }
    if (R(c) === 'Q') { log(s, `{${next(s.n, me, s.dir)}} is skipped`); return pass(s, 2); }
    if (R(c) === '2') {
      const t = next(s.n, me, s.dir);
      for (let k = 0; k < 2 && restock(s); k++) s.hands[t].push(s.draw.pop());
      log(s, `{${t}} draws two`);
      return pass(s, 2);
    }
    pass(s);
  },
  view(s, me) {
    const mine = me === s.turn && s.phase !== 'sum' && !s.over;
    const hand = me < 0 ? [] : bySuit(s.hands[me]);
    const ok = mine && s.phase === 'play' ? hand.filter(c => fits(s, c)) : [];
    return {
      status: s.phase === 'suit' ? (mine ? 'Name a suit' : `{${s.turn}} is naming a suit`)
        : mine ? `Your turn. Match ${pipOf(s.suit)} or a ${rankName(R(s.disc.at(-1)))}` : `{${s.turn}} is up`,
      seats: s.hands.map((h, i) => ({ n: h.length, score: s.scores[i] })),
      zones: [
        { k: 'draw', label: 'Draw pile', n: s.draw.length, back: true, act: mine && s.phase === 'play' && canDraw(s) ? 'draw' : null },
        { k: 'disc', label: `Next: {${next(s.n, s.turn, s.dir)}}`, cards: s.disc.slice(-1), by: [s.by], pile: true, suit: R(s.disc.at(-1)) === '8' ? s.suit : null },
      ],
      hand: { cards: hand },
      buttons: !mine ? [] : s.phase === 'suit'
        ? [...SUITS].map(v => ({ a: 'suit', v, label: pipOf(v), suit: v }))
        : [{ a: 'play', label: 'Play', min: 1, max: 1, ok, main: true },
          canDraw(s) ? { a: 'draw', label: s.drew ? `Draw again (${3 - s.drew} left)` : 'Draw a card' } : { a: 'pass', label: 'Pass' }],
    };
  },
  bot(s, me) {
    const hand = s.hands[me];
    if (s.phase === 'suit') {
      const n = v => hand.filter(c => S(c) === v && R(c) !== '8').length;
      return { a: 'suit', v: [...SUITS].sort((a, b) => n(b) - n(a))[0] };
    }
    const ok = hand.filter(c => fits(s, c)), plain = ok.filter(c => R(c) !== '8');
    if (plain.length) return { a: 'play', cards: [plain.sort((a, b) => cost(b) - cost(a))[pick([0, 0, plain.length - 1])]] };
    if (ok.length) return { a: 'play', cards: [ok[0]] };
    return { a: canDraw(s) ? 'draw' : 'pass' };
  },
};
