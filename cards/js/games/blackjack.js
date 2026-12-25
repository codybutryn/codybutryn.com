import { deck, shuffle, range, R, V, need, log } from '../core.js';

const STACK = 1000, MIN = 10;
export const count = cards => {
  let t = 0, aces = 0;
  for (const c of cards) { t += R(c) === 'A' ? 11 : Math.min(V(c), 10); if (R(c) === 'A') aces++; }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { t, soft: aces > 0 };
};
const natural = h => h.cards.length === 2 && !h.split && count(h.cards).t === 21;
const cur = p => p.hands.find(h => !h.done);
const say = h => { const { t, soft } = count(h.cards); return natural(h) ? 'Blackjack' : t > 21 ? `Bust, ${t}` : (soft && t < 21 ? 'Soft ' : '') + t; };

function bets(s) {
  s.round++;
  if (s.shoe.length < s.n * 6 + 20) { s.shoe = shuffle(deck(6)); log(s, 'New shoe'); }
  for (const p of s.p) { p.hands = []; p.bet = p.chips >= MIN ? null : 0; }
  s.dealer = [];
  s.phase = 'bet';
}
function deal(s) {
  const live = s.p.filter(p => p.bet > 0);
  if (!live.length) { s.phase = 'dealer'; return settle(s); }
  for (const p of live) p.hands = [{ cards: [s.shoe.pop(), s.shoe.pop()], bet: p.bet, done: false }];
  s.dealer = [s.shoe.pop(), s.shoe.pop()];
  s.phase = 'play';
  for (const p of live) if (natural(p.hands[0])) p.hands[0].done = true;
  if (count(s.dealer).t === 21) { for (const p of live) p.hands[0].done = true; log(s, 'Dealer has blackjack'); }
  check(s);
}
function check(s) {
  if (s.p.some(p => cur(p))) return;
  s.phase = 'dealer';
  s.pause = 1100;
}
function settle(s) {
  const d = count(s.dealer).t, dj = s.dealer.length === 2 && d === 21, net = s.p.map(() => 0);
  s.p.forEach((p, i) => {
    for (const h of p.hands) {
      const t = count(h.cards).t;
      const win = t > 21 ? 0 : natural(h) ? (dj ? 1 : 2.5) : dj ? 0 : d > 21 || t > d ? 2 : t === d ? 1 : 0;
      p.chips += Math.floor(h.bet * win);
      net[i] += Math.floor(h.bet * win) - h.bet;
      h.say = win > 1 ? 'Wins' : win === 1 ? 'Push' : 'Loses';
    }
  });
  const order = range(s.n).sort((a, b) => s.p[b].chips - s.p[a].chips);
  const last = s.round >= s.opt || s.p.every(p => p.chips < MIN);
  s.sum = {
    title: last ? 'Cashing out' : !s.dealer.length ? 'Nobody bet' : d > 21 ? `Dealer busts with ${d}` : dj ? 'Dealer has blackjack' : `Dealer has ${d}`,
    heads: ['This hand', 'Chips'], rows: order.map(i => [i, net[i] > 0 ? '+' + net[i] : net[i], s.p[i].chips]),
  };
  if (last) s.over = { win: order.filter(i => s.p[i].chips === s.p[order[0]].chips) };
  else { s.phase = 'sum'; s.pause = 9000; }
}

export default {
  id: 'blackjack', name: 'Blackjack', min: 1, max: 12,
  blurb: 'Everyone against the dealer. Most chips at the end wins.',
  opt: { label: 'Hands', of: [[5, '5 hands'], [10, '10 hands'], [20, '20 hands']], def: 10 },
  rules: [
    'Everyone starts with 1,000 chips. They’re only for keeping score.',
    'Place a bet, then get two cards. The dealer shows one of theirs.',
    'Hit to take a card, stand to stop. Go over 21 and you lose the bet. Everyone plays at the same time.',
    'Double: double your bet, take exactly one more card. Split: turn a pair into two hands, once per round.',
    'Face cards are 10, aces are 1 or 11. The dealer draws to 16 and stands on every 17.',
    'Beat the dealer and win your bet. An ace and a ten on the deal is blackjack and pays 3 to 2. Ties give your bet back.',
  ],
  setup(n, opt) {
    const s = { n, opt, round: 0, shoe: [], p: range(n).map(() => ({ chips: STACK })), log: [] };
    bets(s);
    return s;
  },
  active: s => s.over ? [] : s.phase === 'bet' ? range(s.n).filter(i => s.p[i].bet === null) : s.phase === 'play' ? range(s.n).filter(i => cur(s.p[i])) : [],
  step(s) {
    if (s.phase === 'sum') { s.sum = null; return bets(s); }
    const need17 = s.p.some(p => p.hands.some(h => count(h.cards).t <= 21 && !natural(h)));
    if (need17 && count(s.dealer).t < 17) { s.dealer.push(s.shoe.pop()); s.pause = 1100; return; }
    settle(s);
  },
  act(s, me, a) {
    const p = s.p[me];
    if (s.phase === 'bet') {
      need(p.bet === null, 'Your bet is in.');
      if (a.a === 'sit') { p.bet = 0; } else {
        need(a.a === 'bet' && Number.isInteger(a.n) && a.n >= MIN && a.n <= p.chips, `Bet between ${MIN} and ${p.chips}.`);
        p.bet = a.n;
        p.last = a.n;
        p.chips -= a.n;
        log(s, `{${me}} bets ${a.n}`);
      }
      if (s.p.every(q => q.bet !== null)) deal(s);
      return;
    }
    const h = s.phase === 'play' && cur(p);
    need(h, 'You’re done for this hand.');
    if (a.a === 'stand') h.done = true;
    else if (a.a === 'hit' || a.a === 'double') {
      if (a.a === 'double') {
        need(h.cards.length === 2 && p.chips >= h.bet, 'You can’t double now.');
        p.chips -= h.bet;
        h.bet *= 2;
        h.done = true;
      }
      h.cards.push(s.shoe.pop());
      if (count(h.cards).t >= 21) h.done = true;
    } else {
      need(a.a === 'split' && p.hands.length === 1 && h.cards.length === 2 && count([h.cards[0]]).t === count([h.cards[1]]).t && p.chips >= h.bet, 'You can’t split that.');
      p.chips -= h.bet;
      p.hands = h.cards.map(c => ({ cards: [c, s.shoe.pop()], bet: h.bet, split: true, done: false }));
      for (const x of p.hands) if (count(x.cards).t === 21) x.done = true;
    }
    log(s, `{${me}} ${{ stand: 'stands', hit: 'hits', double: 'doubles', split: 'splits' }[a.a]}`);
    check(s);
  },
  view(s, me) {
    const p = s.p[me], betting = s.phase === 'bet' && p && p.bet === null, h = s.phase === 'play' && p && cur(p);
    const open = s.phase !== 'play' && s.phase !== 'bet';
    const d = s.dealer.length ? open ? s.dealer : [s.dealer[0], '?d'] : [];
    const max = p ? p.chips : 0;
    return {
      status: betting ? 'Place your bet' : s.phase === 'bet' ? 'Waiting for bets' : h ? `You have ${say(h).toLowerCase()}${p.hands.length > 1 ? ` on hand ${p.hands.indexOf(h) + 1}` : ''}` : s.phase === 'play' ? 'Waiting for the others' : 'Dealer’s turn',
      seats: s.p.map(q => ({ hands: q.hands.map(x => x.cards), note: q.hands.length ? q.hands.map(x => x.say || say(x)).join(' / ') : q.bet ? `Bet ${q.bet}` : q.chips < MIN && !q.bet ? 'Out of chips' : q.bet === 0 ? 'Sitting out' : 'Betting', score: q.chips, dim: q.bet === 0 })),
      scoreName: 'chips',
      zones: [
        ...(d.length ? [{ k: 'dealer', keep: true, label: `Dealer${open ? `: ${count(s.dealer).t}` : ''}`, cards: d }] : [{ k: 'shoe', label: `Hand ${s.round} of ${s.opt}`, n: s.shoe.length, back: true }]),
        ...(p ? p.hands.map((x, i) => ({ k: 'my' + i, keep: true, label: `${p.hands.length > 1 ? `Hand ${i + 1}` : 'You'}: ${say(x)}. Bet ${x.bet}`, cards: x.cards, hot: x === h })) : []),
      ],
      hand: null,
      num: betting ? { a: 'bet', label: 'Bet', min: MIN, max, step: 10, v: Math.min(p.last || 50, max), quick: [[25, '25'], [50, '50'], [100, '100'], [max, 'All in']].filter(q => q[0] <= max) } : null,
      buttons: betting ? [{ a: 'sit', label: 'Sit this one out' }] : h ? [
        { a: 'hit', label: 'Hit', main: true }, { a: 'stand', label: 'Stand' },
        ...(h.cards.length === 2 && p.chips >= h.bet ? [{ a: 'double', label: 'Double' }] : []),
        ...(p.hands.length === 1 && h.cards.length === 2 && p.chips >= h.bet && count([h.cards[0]]).t === count([h.cards[1]]).t ? [{ a: 'split', label: 'Split' }] : []),
      ] : [],
    };
  },
  bot(s, me) {
    const p = s.p[me];
    if (s.phase === 'bet') return { a: 'bet', n: Math.max(MIN, Math.min(p.chips, Math.round(p.chips * (0.04 + (me % 4) * 0.03) / 10) * 10)) };
    const h = cur(p), { t, soft } = count(h.cards), up = count([s.dealer[0]]).t, two = h.cards.length === 2 && p.chips >= h.bet;
    if (two && p.hands.length === 1 && R(h.cards[0]) === R(h.cards[1]) && 'A8'.includes(R(h.cards[0]))) return { a: 'split' };
    if (two && !soft && (t === 11 || t === 10 && up < 10)) return { a: 'double' };
    if (soft) return { a: t < 18 || t === 18 && up > 8 ? 'hit' : 'stand' };
    return { a: t < 12 || t < 17 && up > 6 ? 'hit' : 'stand' };
  },
};
