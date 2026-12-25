import { deck, shuffle, range, R, rankName, need, own, byRank, groups, next, log, pick } from '../core.js';

const books = (s, i) => {
  for (const [r, g] of Object.entries(groups(s.hands[i]))) if (g.length >= 4) {
    const four = g.slice(0, 4);
    s.hands[i] = s.hands[i].filter(c => !four.includes(c));
    s.books[i].push(r);
    log(s, `{${i}} lays down a book of ${rankName(r, true)}`);
  }
};
const refill = (s, i) => {
  if (s.hands[i].length || !s.draw.length) return;
  s.hands[i] = s.draw.splice(0, 5);
  log(s, `{${i}} ran out and takes a new hand`);
  books(s, i);
  refill(s, i);
};
const targets = (s, me) => range(s.n).filter(i => i !== me && s.hands[i].length);
function settle(s) {
  for (let i = 0; i < s.n; i++) refill(s, i);
  if (s.hands.every(h => !h.length)) {
    const top = Math.max(...s.books.map(b => b.length));
    const order = range(s.n).sort((a, b) => s.books[b].length - s.books[a].length);
    s.over = { win: order.filter(i => s.books[i].length === top) };
    s.sum = { title: 'The pond is empty', heads: ['Books'], rows: order.map(i => [i, s.books[i].length]) };
    return;
  }
  if (!s.hands[s.turn].length || !targets(s, s.turn).length) {
    s.turn = next(s.n, s.turn, 1, i => s.hands[i].length && targets(s, i).length);
  }
}

export default {
  id: 'gofish', name: 'Go Fish', min: 2, max: 12,
  blurb: 'Ask around for matches. Collect the most sets of four.',
  rules: [
    'Everyone gets 5 cards (7 with two or three players). Seven or more players use two decks.',
    'On your turn, pick a card in your hand, then pick a player. You’re asking them for every card of that rank.',
    'If they have any, you take them all and go again.',
    'If not, you go fish: draw from the pond. Draw the rank you asked for and you go again.',
    'Four of a kind is a book. It’s laid down for you automatically.',
    'When all the cards are in books, the player with the most books wins.',
  ],
  setup(n) {
    const s = { n, draw: shuffle(deck(n < 7 ? 1 : 2)), books: range(n).map(() => []), turn: 0, asked: [], log: [], last: null };
    s.hands = range(n).map(() => s.draw.splice(0, n < 4 ? 7 : 5));
    for (let i = 0; i < n; i++) books(s, i);
    settle(s);
    return s;
  },
  active: s => s.over ? [] : [s.turn],
  act(s, me, a) {
    need(me === s.turn, 'It’s not your turn.');
    need(a.a === 'ask', 'You can’t do that now.');
    const r = R(own(s.hands[me], a.cards)[0]);
    need(targets(s, me).includes(a.to), 'Pick someone who still has cards.');
    const got = s.hands[a.to].filter(c => R(c) === r);
    s.asked = [...s.asked.filter(x => !(x[0] === me && x[1] === r) && !(x[0] === a.to && x[1] === r)), [me, r]].slice(-30);
    let again = got.length > 0;
    if (got.length) {
      s.hands[a.to] = s.hands[a.to].filter(c => R(c) !== r);
      s.hands[me].push(...got);
      log(s, `{${me}} asks {${a.to}} for ${rankName(r, true)} and gets ${got.length}`);
      s.last = { me, to: a.to, r, n: got.length };
    } else {
      const c = s.draw.pop();
      s.last = { me, to: a.to, r, n: 0 };
      log(s, `{${me}} asks {${a.to}} for ${rankName(r, true)}. Go fish`);
      if (c) {
        s.hands[me].push(c);
        if (R(c) === r) { again = true; log(s, `{${me}} fished a ${rankName(r)} and goes again`); }
      }
    }
    books(s, me);
    if (!again) s.turn = next(s.n, me);
    settle(s);
  },
  view(s, me) {
    const mine = me === s.turn && !s.over, l = s.last;
    return {
      status: mine ? 'Your turn. Pick a card, then pick who to ask' : `{${s.turn}} is asking`,
      seats: s.hands.map((h, i) => ({ n: h.length, note: s.books[i].length ? 'Books: ' + s.books[i].map(r => r === 'T' ? '10' : r).join(' ') : null, score: s.books[i].length })),
      zones: [{ k: 'draw', label: 'The pond', n: s.draw.length, back: true }],
      say: l ? `{${l.me}} asked {${l.to}} for ${rankName(l.r, true)}: ${l.n ? 'got ' + l.n : 'go fish'}` : null,
      hand: { cards: me < 0 ? [] : byRank(s.hands[me]) },
      seatAct: mine ? { a: 'ask', to: targets(s, me), min: 1, label: 'Ask' } : null,
      buttons: [],
    };
  },
  bot(s, me) {
    const mine = Object.keys(groups(s.hands[me])), to = targets(s, me);
    const known = s.asked.filter(([i, r]) => to.includes(i) && mine.includes(r));
    const [i, r] = known.length && pick([1, 1, 1, 0]) ? pick(known) : [pick(to), pick(mine)];
    return { a: 'ask', to: i, cards: [s.hands[me].find(c => R(c) === r)] };
  },
};
