// Plays every game thousands of times with no browser: node cards/test.mjs [rounds] [game id]
// Checks that games finish, no card is lost or duplicated, nobody can see a
// hidden card, bots only make legal moves, and every button the screen offers works.
import { GAMES } from './js/games/index.js';
import { rate } from './js/games/holdem.js';
import { isMeld } from './js/games/rummy.js';
import { worth } from './js/games/scat.js';
import { total } from './js/games/golf.js';
import { count } from './js/games/blackjack.js';
import { Oops, setRandom, rint, pick, shuffle, range } from './js/core.js';

let seed = 1;
setRandom(() => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32; });
let checks = 0;
const ok = (v, why) => { checks++; if (!v) throw new Error(why); };

ok(rate(['AS0', 'KS0', 'QS0', 'JS0', 'TS0', '2D0', '3D0']).name === 'Royal flush', 'royal');
ok(rate(['AS0', '2D0', '3S0', '4C0', '5S0', 'KD0', 'KH0']).name === 'Straight, 5 high', 'wheel');
ok(rate(['AS0', 'AD0', 'KS0', 'KC0', 'QS0', 'QD0', '2H0']).name === 'Two pair, aces and kings', 'three pair');
ok(rate(['9S0', '9D0', '9H0', 'KC0', 'KS0', 'KD0', '2H0']).name === 'Full house, kings over 9s', 'two trips');
ok(rate(['2S0', '5S0', '9S0', 'JS0', 'KS0', 'AD0', 'AH0']).v > rate(['5S0', '6D0', '7S0', '8S0', '9C0', 'AD0', 'AH0']).v, 'flush beats straight');
ok(rate(['AS0', 'AD0', 'KS0', '9C0', '4S0', '3D0', '2H0']).v > rate(['AC0', 'AH0', 'QS0', 'JC0', '4D0', '3C0', '2D0']).v, 'kicker');
ok(isMeld(['QS0', 'KS0', 'AS0']) && isMeld(['AS0', '2S0', '3S0']) && !isMeld(['KS0', 'AS0', '2S0']) && !isMeld(['3S0', '3S1', '4S0']), 'melds');
ok(worth(['AS0', 'KS0', 'QS0']) === 31 && worth(['7S0', '7D0', '7H0']) === 30.5 && worth(['7S0', 'KD0', '4D0']) === 14, 'thirty-one');
ok(total(['KS0', '5D0', '2H0', '9S0', '5C0', 'AH0']) === 8, 'golf columns');
ok(count(['AS0', 'AD0', '9H0']).t === 21 && !count(['AS0', 'KD0', '9H0', 'AC0']).soft, 'aces');

const CARD = /^[2-9TJQKAX][SHDCBR]\d$/;
const all = x => typeof x === 'string' ? (CARD.test(x) ? [x] : []) : x && typeof x === 'object' ? Object.values(x).flatMap(all) : [];
const PILES = {
  blackjack: s => [s.shoe, s.dealer, s.p.map(p => p.hands)], holdem: s => [s.deck, s.board, s.p.map(p => p.cards)],
  hearts: s => [s.hands, s.trick, s.kitty, s.phase === 'pass' ? s.sent : []], president: s => [s.hands, s.pile], bs: s => [s.hands, s.pile],
  rummy: s => [s.draw, s.disc, s.hands, s.melds], golf: s => [s.draw, s.disc, s.grid, s.held], open: s => [s.deck, s.hands, s.table, s.trash],
  ohhell: s => [s.hands, s.trick],
};
const piles = (g, s) => all((PILES[g.id] || (s => [s.draw, s.disc, s.hands]))(s));
const FULL = { crazy8: n => n < 6 ? 52 : 104, rummy: n => n < 5 ? 52 : n < 9 ? 104 : 156, golf: n => n < 5 ? 52 : n < 9 ? 104 : 156, scat: () => 52, ninetynine: n => n < 7 ? 52 : 104, open: (n, s) => (s.opt[0] === '2' ? 2 : 1) * (s.opt.endsWith('j') ? 54 : 52) };
// cards a seat must not see: other hands, face-down cards, the draw pile
function hidden(g, s, me) {
  const others = f => range(s.n).filter(i => i !== me).flatMap(f);
  if (g.id === 'blackjack') return [...s.shoe.map(c => c), ...(s.phase === 'play' ? [s.dealer[1]] : [])];
  if (g.id === 'holdem') return [...s.deck, ...others(i => s.p[i].show || s.sum ? [] : s.p[i].cards)];
  if (g.id === 'golf') return [...s.draw, ...range(s.n).flatMap(i => s.grid[i].filter((_, k) => !s.up[i][k])), ...(s.phase === 'keep' && me !== s.turn ? [s.held] : [])];
  if (g.id === 'open') return [...s.deck, ...s.trash, ...others(i => s.hands[i]), ...s.table.filter(t => !t.up).map(t => t.c)];
  if (g.id === 'bs') return [...others(i => s.hands[i]), ...(s.show ? s.pile.filter(c => !s.show.cards.includes(c)) : s.pile)];
  const seen = s.sum && (g.id === 'scat' || g.id === 'ninetynine');
  return [...(s.draw || []), ...(seen ? [] : others(i => s.hands[i])), ...(g.id === 'hearts' && s.phase === 'pass' ? others(i => s.sent[i] || []) : [])];
}
function inspect(g, s, from) {
  const c = piles(g, s);
  ok(new Set(c).size === c.length || g.id === 'blackjack', `${g.id}: duplicate card`);
  if (FULL[g.id]) ok(c.length === FULL[g.id](s.n, s), `${g.id}: ${c.length} cards on the table`);
  for (const me of from) {
    const v = g.view(s, me), txt = JSON.stringify(v), see = new Set(all(v)), no = hidden(g, s, me).filter(x => g.id !== 'blackjack' || !piles(g, { ...s, shoe: [], dealer: s.dealer.slice(0, 1) }).includes(x));
    ok(!no.some(x => see.has(x)), `${g.id}: seat ${me} can see a hidden card`);
    ok(!txt.includes('undefined') && !txt.includes('NaN') && !txt.includes('{-1}') && !txt.includes('{null}'), `${g.id}: bad text ${txt.match(/.{40}(undefined|NaN|\{-1\}).{20}/)}`);
    ok(txt.length < 40000, `${g.id}: view is ${txt.length} bytes`);
    ok(v.seats.length === s.n, `${g.id}: seats`);
  }
}
// Someone tapping whatever the screen lets them tap.
function tapper(v) {
  const o = [], hand = v.hand ? v.hand.cards : [];
  for (const b of v.buttons) if (!b.off && !(b.min && (b.ok || hand).length < b.min)) o.push(() => ({ sure: !b.min || b.ok && b.min === 1 && g1(b), a: b.a, v: b.v, cards: b.min ? shuffle([...(b.ok || hand)]).slice(0, b.min + (rint(3) ? 0 : rint(Math.min(4, b.max) - b.min + 1))) : undefined }));
  for (const z of v.zones) if (z.act && !z.min) o.push(() => ({ sure: true, a: z.act, v: z.v }));
  if (v.mine && v.mine.act) o.push(() => { const c = v.mine.cards.map((_, i) => i).filter(i => !v.mine.only || v.mine.cards[i][0] === '?'); return { sure: true, a: v.mine.act, v: pick(c) }; });
  if (v.seatAct) o.push(() => ({ sure: true, a: v.seatAct.a, to: pick(v.seatAct.to), cards: [pick(v.seatAct.only || hand)] }));
  if (v.num) o.push(() => ({ sure: true, a: v.num.a, n: pick([v.num.min, v.num.v, ...v.num.quick.map(q => q[0])]) }));
  return o.length ? pick(o)() : null;
}
const g1 = b => b.max === 1;

const rounds = Number(process.argv[2] || 12);
for (const g of GAMES.filter(g => !process.argv[3] || g.id === process.argv[3])) {
  let moves = 0, games = 0, most = 0;
  for (let n = g.min; n <= g.max; n++) for (const opt of g.opt ? g.opt.of.map(o => o[0]) : [undefined]) for (let r = 0; r < (opt === undefined || g.opt.of.length < 3 ? rounds : Math.ceil(rounds / 2)); r++) {
    const from = seed, human = r % 2 ? range(n).filter(() => rint(2)) : [];
    let s = g.setup(n, opt), k = 0;
    try {
      while (!s.over) {
        if (g.free && k > 300) break;
        ok(k++ < 60000, 'never finishes');
        inspect(g, s, k % 7 ? [pick(range(n))] : [-1, ...range(n)]);
        s = JSON.parse(JSON.stringify(s));                 // must survive save and restore
        const act = g.free ? [rint(n)] : g.active(s);
        if (!act.length || s.pause && !rint(4)) { ok(s.pause > 0, 'stuck with nobody to act'); s.pause = 0; g.step(s); continue; }
        const me = pick(act), mark = JSON.stringify(s);
        if (human.includes(me) || g.free) {
          const a = tapper(g.view(s, me));
          ok(a || g.free, 'active seat has nothing to tap');
          try { if (s.phase !== 'call') s.pause = 0; g.act(s, me, a); moves++; continue; } catch (e) {
            if (!(e instanceof Oops) || a.sure) throw new Error(`offered ${JSON.stringify(a)} but got: ${e.stack}`);
            s = JSON.parse(mark);
            if (g.free) continue;
          }
        }
        // garbage and out-of-turn messages must be turned away
        for (const [i, a] of [[(me + 1) % n, { a: 'play', cards: ['AS0'] }], [me, { a: '??' }], [me, { a: 'play', cards: 'x' }], [me, { a: 'slot', v: -1 }], [me, { a: 'raise', n: 1.5 }], [me, { a: 'lay', v: 99, cards: ['AS0'] }]]) {
          const t = JSON.parse(mark);
          try { g.act(t, i, a); } catch (e) { ok(e instanceof Oops, `${JSON.stringify(a)} crashed: ${e.stack}`); }
        }
        if (g.free) continue;
        const a = g.bot(s, me);
        if (s.phase !== 'call') s.pause = 0;
        try { g.act(s, me, a); } catch (e) { throw new Error(`bot tried ${JSON.stringify(a)}: ${e.stack}`); }
        moves++;
      }
      if (s.over) {
        ok(s.over.win.length && s.over.win.every(i => i >= 0 && i < n), 'nobody won');
        ok(s.sum && s.sum.rows.length, 'no final summary');
        inspect(g, s, [-1, ...range(n)]);
        if (g.id === 'holdem') ok(s.p.reduce((t, p) => t + p.chips, 0) === n * 1000, 'chips leaked');
      }
    } catch (e) { console.error(`FAIL ${g.name}, ${n} players, option ${opt}, seed ${from}, move ${k}\n${e.stack}`); process.exit(1); }
    games++; most = Math.max(most, k);
  }
  console.log(`ok  ${g.name.padEnd(16)} ${String(games).padStart(4)} games  ${String(moves).padStart(7)} moves  longest ${most}`);
}
console.log(`${checks} checks passed`);
