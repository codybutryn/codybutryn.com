import { deck, shuffle, range, R, S, V, need, next, log, sum, random, rankName } from '../core.js';

const STACK = 1000;
const word = v => rankName('??23456789TJQKA'[v], false), words = v => word(v) + 's';

// Best five from up to seven cards, as one comparable number plus a name.
export function rate(cards) {
  const vs = cards.map(V).sort((a, b) => b - a), n = {};
  for (const v of vs) n[v] = (n[v] || 0) + 1;
  const run = list => {
    const u = [...new Set(list)];
    if (u[0] === 14) u.push(1);
    for (let i = 0; i + 4 < u.length; i++) if (u[i] - u[i + 4] === 4) return u[i];
    return 0;
  };
  const pack = (k, list) => list.slice(0, 5).concat(0, 0, 0, 0, 0).slice(0, 5).reduce((a, v) => a * 15 + v, k);
  const suit = [...'SHDC'].find(x => cards.filter(c => S(c) === x).length > 4);
  const fl = suit && cards.filter(c => S(c) === suit).map(V).sort((a, b) => b - a);
  const by = Object.keys(n).map(Number).sort((a, b) => n[b] - n[a] || b - a), rest = (...x) => vs.filter(v => !x.includes(v));
  const sf = fl && run(fl);
  if (sf) return { v: pack(8, [sf]), name: sf === 14 ? 'Royal flush' : `Straight flush, ${word(sf)} high` };
  if (n[by[0]] === 4) return { v: pack(7, [by[0], rest(by[0])[0]]), name: `Four ${words(by[0])}` };
  const pair2 = by.slice(1).filter(v => n[v] > 1).sort((a, b) => b - a)[0];
  if (n[by[0]] === 3 && pair2) return { v: pack(6, [by[0], pair2]), name: `Full house, ${words(by[0])} over ${words(pair2)}` };
  if (fl) return { v: pack(5, fl), name: `Flush, ${word(fl[0])} high` };
  const st = run(vs);
  if (st) return { v: pack(4, [st]), name: `Straight, ${word(st)} high` };
  if (n[by[0]] === 3) return { v: pack(3, [by[0], ...rest(by[0]).slice(0, 2)]), name: `Three ${words(by[0])}` };
  if (n[by[0]] === 2 && pair2) return { v: pack(2, [by[0], pair2, rest(by[0], pair2)[0]]), name: `Two pair, ${words(by[0])} and ${words(pair2)}` };
  if (n[by[0]] === 2) return { v: pack(1, [by[0], ...rest(by[0]).slice(0, 3)]), name: `Pair of ${words(by[0])}` };
  return { v: pack(0, vs), name: `${word(vs[0])[0].toUpperCase() + word(vs[0]).slice(1)} high` };
}

const inHand = p => p.cards.length > 0 && !p.fold;
const canBet = p => inHand(p) && p.chips > 0;
const pot = s => sum(s.p.map(p => p.put));

function deal(s) {
  s.round++;
  const alive = i => s.p[i].chips > 0, live = s.p.filter(p => p.chips > 0).length;
  const level = Math.floor((s.round - 1) / Math.max(6, live));
  s.big = Math.min(STACK, s.opt * 2 ** level);
  s.deck = shuffle(deck());
  s.board = [];
  for (const p of s.p) Object.assign(p, { cards: p.chips > 0 ? s.deck.splice(0, 2) : [], fold: false, bet: 0, put: 0, acted: false, did: null, show: false });
  s.dealer = next(s.n, s.dealer, 1, alive);
  const sb = live === 2 ? s.dealer : next(s.n, s.dealer, 1, alive), bb = next(s.n, sb, 1, alive);
  pay(s, sb, s.big / 2); pay(s, bb, s.big);
  s.p[sb].did = 'Small blind'; s.p[bb].did = 'Big blind';
  Object.assign(s, { sb, bb, cur: s.big, raise: s.big, phase: 'bet', turn: bb });
  log(s, `Hand ${s.round}. Blinds ${s.big / 2} and ${s.big}`);
  move(s);
}
function pay(s, i, n) {
  const p = s.p[i], x = Math.min(n, p.chips);
  p.chips -= x; p.bet += x; p.put += x;
}
function move(s) {
  if (s.p.filter(inHand).length === 1) return settle(s);
  const owes = i => canBet(s.p[i]) && (!s.p[i].acted || s.p[i].bet < s.cur);
  const t = next(s.n, s.turn, 1, owes);
  // one player with chips and nothing to call has nobody left to bet against
  const alone = s.p.filter(canBet).length < 2 && (t < 0 || s.p[t].bet >= s.cur);
  if (t >= 0 && !alone) { s.turn = t; return; }
  s.phase = 'street';
  s.pause = 900;
}
function street(s) {
  if (s.board.length === 5) return settle(s);
  s.board.push(...s.deck.splice(0, s.board.length ? 1 : 3));
  for (const p of s.p) { p.bet = 0; p.acted = false; if (canBet(p)) p.did = null; }
  s.cur = 0;
  s.raise = s.big;
  s.phase = 'bet';
  s.turn = s.dealer;
  if (s.p.filter(canBet).length < 2) {
    for (const p of s.p) if (inHand(p)) p.show = true;
    s.phase = 'street';
    s.pause = 1700;
    return;
  }
  move(s);
}
function settle(s) {
  const was = s.p.map(p => p.chips + p.put), live = range(s.n).filter(i => inHand(s.p[i])), contest = live.length > 1;
  const val = s.p.map((p, i) => live.includes(i) && contest ? rate([...p.cards, ...s.board]) : null);
  // peel off side pots from the smallest stake up
  const left = s.p.map(p => p.put), won = s.p.map(() => 0);
  while (left.some(v => v > 0)) {
    const cut = Math.min(...left.filter(v => v > 0));
    const inn = range(s.n).filter(i => left[i] > 0), size = cut * inn.length;
    for (const i of inn) left[i] -= cut;
    let can = inn.filter(i => live.includes(i));
    if (!can.length) can = live;
    const top = contest ? Math.max(...can.map(i => val[i].v)) : 0;
    const win = can.filter(i => !contest || val[i].v === top);
    // odd chips go to the first winner after the dealer
    win.sort((a, b) => (a - s.dealer - 1 + s.n) % s.n - (b - s.dealer - 1 + s.n) % s.n);
    win.forEach((i, k) => { won[i] += Math.floor(size / win.length) + (k < size % win.length ? 1 : 0); });
  }
  s.p.forEach((p, i) => { p.chips += won[i]; p.put = p.bet = 0; p.show = contest && live.includes(i); if (won[i]) p.did = 'Wins'; });
  const played = range(s.n).filter(i => s.p[i].cards.length), net = i => s.p[i].chips - was[i];
  const order = played.sort((a, b) => net(b) - net(a) || s.p[b].chips - s.p[a].chips);
  const w = contest ? live.reduce((a, b) => val[b].v > val[a].v ? b : a) : live[0];
  log(s, contest ? `{${w}} wins with ${val[w].name.toLowerCase()}` : `{${w}} wins, everyone else folded`);
  const alive = range(s.n).filter(i => s.p[i].chips > 0);
  s.sum = {
    title: alive.length < 2 ? `{${alive[0]}} has every chip` : contest ? `{${w}} wins with ${val[w].name.toLowerCase()}` : `{${w}} takes it. Everyone else folded`,
    heads: ['This hand', 'Chips'], rows: order.filter(i => net(i) || live.includes(i)).map(i => [i, net(i) > 0 ? '+' + net(i) : net(i), s.p[i].chips]),
    cards: contest ? Object.fromEntries(live.map(i => [i, s.p[i].cards])) : null, board: contest ? [...s.board] : null,
  };
  for (const i of played) if (!s.p[i].chips) log(s, `{${i}} is out`);
  if (alive.length < 2) { s.over = { win: alive }; return; }
  s.phase = 'sum';
  s.pause = contest ? 9000 : 4000;
}
const minRaise = (s, p) => Math.min(p.bet + p.chips, s.cur + s.raise);
const mayRaise = (s, p) => !p.acted && p.bet + p.chips > s.cur && s.p.some(q => q !== p && canBet(q));

export default {
  id: 'holdem', name: 'Texas Hold’em', min: 2, max: 12,
  blurb: 'No-limit poker with play chips. Last stack standing.',
  opt: { label: 'Blinds start at', of: [[10, '5 and 10: long game'], [20, '10 and 20: regular'], [50, '25 and 50: quick game']], def: 20 },
  rules: [
    'Everyone starts with 1,000 chips. They’re only for keeping score.',
    'You get two cards of your own. Five more are turned up in the middle: three, then one, then one, with a round of betting before and after each.',
    'Check, bet, call, raise or fold. Any bet can be all your chips.',
    'Best five cards out of your two and the five on the table wins the pot.',
    'If you’re all in for less than the others, you can only win your share. The rest goes to a side pot.',
    'Blinds double every time around the table. Lose your last chip and you’re out. Last player with chips wins.',
  ],
  setup(n, opt) {
    const s = { n, opt, round: 0, dealer: n - 1, p: range(n).map(() => ({ chips: STACK })), log: [] };
    deal(s);
    return s;
  },
  active: s => !s.over && s.phase === 'bet' ? [s.turn] : [],
  step(s) { if (s.phase === 'sum') { s.sum = null; deal(s); } else street(s); },
  act(s, me, a) {
    need(s.phase === 'bet' && me === s.turn, 'It’s not your turn.');
    const p = s.p[me], owe = s.cur - p.bet;
    if (a.a === 'fold') { p.fold = true; p.did = 'Folded'; log(s, `{${me}} folds`); }
    else if (a.a === 'call') {
      pay(s, me, owe);
      p.did = !p.chips ? 'All in' : owe ? 'Called' : 'Checked';
      log(s, `{${me}} ${!p.chips ? 'is all in' : owe ? `calls ${owe}` : 'checks'}`);
    } else {
      need(a.a === 'raise' && mayRaise(s, p), 'You can’t raise now.');
      need(Number.isInteger(a.n) && a.n >= minRaise(s, p) && a.n <= p.bet + p.chips, `Raise to between ${minRaise(s, p)} and ${p.bet + p.chips}.`);
      const by = a.n - s.cur, was = s.cur;
      pay(s, me, a.n - p.bet);
      s.cur = a.n;
      // an all-in for less than a full raise doesn't reopen the betting
      if (by >= s.raise) { s.raise = by; for (const q of s.p) q.acted = false; }
      p.did = !p.chips ? 'All in' : was ? `Raised to ${a.n}` : `Bet ${a.n}`;
      log(s, `{${me}} ${!p.chips ? `is all in for ${a.n}` : was ? `raises to ${a.n}` : `bets ${a.n}`}`);
    }
    p.acted = true;
    move(s);
  },
  view(s, me) {
    const p = s.p[me], mine = s.phase === 'bet' && me === s.turn && !s.over, owe = p ? Math.min(s.cur - p.bet, p.chips) : 0;
    const lo = mine ? minRaise(s, p) : 0, hi = mine ? p.bet + p.chips : 0, total = pot(s);
    const to = f => Math.min(hi, Math.max(lo, Math.round((s.cur + (total + owe) * f) / 5) * 5));
    const seen = p && p.cards.length && !p.fold ? rate([...p.cards, ...s.board]).name : null;
    return {
      status: mine ? (owe ? `${owe} to call` : 'Your turn') : s.phase === 'bet' ? `{${s.turn}} is up` : s.board.length < 5 ? 'Next card coming' : 'Showdown',
      seats: s.p.map((q, i) => ({
        hands: q.cards.length && !q.fold ? [q.show || i === me ? q.cards : ['?' + i + 'a', '?' + i + 'b']] : [],
        note: !q.cards.length ? 'Out' : q.did || (q.bet ? `In for ${q.bet}` : 'Waiting'), score: q.chips, dim: q.fold || !q.cards.length,
        tag: i === s.dealer && q.cards.length ? 'Dealer' : null, bet: q.bet || null,
      })),
      scoreName: 'chips',
      zones: [
        { k: 'pot', flat: true, big: String(total), label: `Pot. Blinds ${s.big / 2}/${s.big}` },
        { k: 'board', label: null, cards: s.board, slots: 5 },
      ],
      say: seen ? `You have: ${seen[0].toLowerCase() + seen.slice(1)}` : null,
      hand: { look: true, cards: p ? p.cards : [], dim: p && p.fold },
      num: mine && mayRaise(s, p) ? {
        a: 'raise', label: s.cur ? 'Raise to' : 'Bet', min: lo, max: hi, step: 5, v: lo,
        quick: [[lo, 'Minimum'], [to(0.5), 'Half pot'], [to(1), 'Pot'], [hi, 'All in']].filter((q, i, l) => i === l.findIndex(x => x[0] === q[0]) || q[1] === 'All in'),
      } : null,
      buttons: mine ? [{ a: 'call', label: owe ? (owe === p.chips ? `Call all in, ${owe}` : `Call ${owe}`) : 'Check', main: true }, ...(owe ? [{ a: 'fold', label: 'Fold' }] : [])] : [],
    };
  },
  bot(s, me) {
    const p = s.p[me], owe = Math.min(s.cur - p.bet, p.chips), total = pot(s);
    // deal out the rest of the hand a few dozen times and see how often we win
    const foes = Math.min(4, s.p.filter(inHand).length - 1), known = [...p.cards, ...s.board];
    const rest = deck().filter(c => !known.includes(c));
    let wins = 0;
    const tries = 60;
    for (let k = 0; k < tries; k++) {
      const need = 5 - s.board.length + foes * 2, d = [];
      for (let j = 0; j < need; j++) { const r = j + Math.floor(random() * (rest.length - j)); [rest[j], rest[r]] = [rest[r], rest[j]]; d.push(rest[j]); }
      const board = [...s.board, ...d.splice(0, 5 - s.board.length)], my = rate([...p.cards, ...board]).v;
      let best = 0;
      for (let f = 0; f < foes; f++) best = Math.max(best, rate([...d.splice(0, 2), ...board]).v);
      wins += my > best ? 1 : my === best ? 0.5 : 0;
    }
    const eq = wins / tries, fair = 1 / (foes + 1), odds = owe / (total + owe), mood = random();
    if (mayRaise(s, p) && (eq > fair * 1.55 && mood < 0.6 || eq > 0.8 || !owe && mood < 0.08)) {
      const lo = minRaise(s, p), hi = p.bet + p.chips;
      const want = Math.round((s.cur + (total + owe) * (0.4 + random() * 0.4)) / 5) * 5;
      if (eq > 0.6 || want < hi / 3) return { a: 'raise', n: Math.min(hi, Math.max(lo, want)) };
    }
    if (!owe || eq > odds + 0.04 + (owe > p.chips / 3 ? 0.12 : 0) || owe <= s.big && eq > fair * 0.85) return { a: 'call' };
    return { a: 'fold' };
  },
};
