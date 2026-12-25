// Shared card helpers. Everything here is plain data in, plain data out.
//
// A card is a three-character string: rank, suit, deck number. "TH0" is the ten
// of hearts from the first deck, "XR0" a red joker. The deck number keeps cards
// unique when a big table needs two or three decks.
//
// A game is an object with:
//   setup(n, opt)      -> state (plain JSON, so it can be saved and restored)
//   act(s, seat, a)    -> change the state, or throw Oops with a reason
//   step(s)            -> continue after a pause (state sets s.pause in ms)
//   active(s)          -> seats that may act right now
//   view(s, seat)      -> what that seat is allowed to see (-1 = watching)
//   bot(s, seat)       -> an action for a house player
// Seat names appear in text as {0}, {1}, ... and are filled in on screen.

export const RANKS = '23456789TJQKA';
export const SUITS = 'CDSH';
const PIP = { S: '♠', H: '♥', D: '♦', C: '♣' };

let source = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
export const setRandom = f => { source = f; };
export const random = () => source();
export const rint = n => Math.floor(source() * n);
export const pick = a => a[rint(a.length)];
export const range = n => Array.from({ length: n }, (_, i) => i);
export const sum = a => a.reduce((x, y) => x + y, 0);

export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = rint(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function deck(decks = 1, jokers = false) {
  const out = [];
  for (let d = 0; d < decks; d++) {
    for (const s of SUITS) for (const r of RANKS) out.push(r + s + d);
    if (jokers) out.push('XB' + d, 'XR' + d);
  }
  return out;
}

export const R = c => c[0];
export const S = c => c[1];
export const V = c => RANKS.indexOf(c[0]) + 2;            // 2..14, ace high
export const face = c => c[0] === 'X' ? 'Joker' : (c[0] === 'T' ? '10' : c[0]) + PIP[c[1]];
export const pipOf = s => PIP[s];
export const rankName = (r, many) => {
  const w = { T: '10', J: 'jack', Q: 'queen', K: 'king', A: 'ace' }[r] || r;
  return many ? w + 's' : w;
};

export class Oops extends Error {}
export const need = (ok, why) => { if (!ok) throw new Oops(why); };

// The cards a player sent, checked to really be in the hand, each only once.
export function own(hand, cards, min = 1, max = min) {
  need(Array.isArray(cards) && cards.length >= min && cards.length <= max,
    min === max ? `Pick ${min} card${min > 1 ? 's' : ''}.` : `Pick ${min} to ${max} cards.`);
  need(new Set(cards).size === cards.length && cards.every(c => hand.includes(c)), 'That card is not in your hand.');
  return cards;
}
export const drop = (hand, cards) => { for (const c of cards) hand.splice(hand.indexOf(c), 1); };

const suitAt = { S: 0, H: 1, C: 2, D: 3, B: 4, R: 5 };
export const bySuit = a => [...a].sort((x, y) => suitAt[S(x)] - suitAt[S(y)] || V(x) - V(y) || (x < y ? -1 : 1));
export const byRank = a => [...a].sort((x, y) => V(x) - V(y) || suitAt[S(x)] - suitAt[S(y)] || (x < y ? -1 : 1));
export const groups = (a, key = R) => {
  const m = {};
  for (const c of a) (m[key(c)] ||= []).push(c);
  return m;
};

export function next(n, i, dir = 1, ok = () => true) {
  for (let k = 1; k <= n; k++) {
    const j = (((i + dir * k) % n) + n) % n;
    if (ok(j)) return j;
  }
  return -1;
}

export const log = (s, text) => {
  s.log.push(text);
  if (s.log.length > 40) s.log.shift();
};

// Turn the discards back into a draw pile, leaving the top card showing.
export function restock(s) {
  if (s.draw.length || s.disc.length < 2) return s.draw.length > 0;
  const top = s.disc.pop();
  s.draw = shuffle(s.disc);
  s.disc = [top];
  log(s, 'Discards shuffled back in');
  return true;
}

// Trick taking, shared by Hearts and Oh Hell.
export const mustFollow = (hand, led) => {
  const f = led ? hand.filter(c => S(c) === led) : [];
  return f.length ? f : hand;
};

// Score a finished hand. Low total wins unless high is set.
export function score(s, add, { high = false, note = null, last = false, heads = ['This hand', 'Total'] } = {}) {
  s.scores = s.scores.map((v, i) => v + add[i]);
  const order = range(s.n).sort((a, b) => high ? s.scores[b] - s.scores[a] : s.scores[a] - s.scores[b]);
  s.sum = {
    title: last ? 'Final score' : `Hand ${s.round} is done`,
    note, heads,
    rows: order.map(i => [i, add[i] > 0 && high ? '+' + add[i] : add[i], s.scores[i]]),
  };
  if (last) {
    const best = s.scores[order[0]];
    s.over = { win: order.filter(i => s.scores[i] === best) };
  } else {
    s.phase = 'sum';
    s.pause = 12000;
  }
}
