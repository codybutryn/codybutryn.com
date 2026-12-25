import { deck, shuffle, range, R, S, V, face, need, own, drop, bySuit, groups, next, log, restock, sum } from '../core.js';

const pip = c => R(c) === 'A' ? 11 : Math.min(V(c), 10);
export const worth = h => h.length === 3 && h.every(c => R(c) === R(h[0])) ? 30.5 : Math.max(...Object.values(groups(h, S)).map(g => sum(g.map(pip))));
const inPlay = (s, i) => s.lives[i] > 0;
const alive = s => range(s.n).filter(i => inPlay(s, i));

function deal(s) {
  s.round++;
  s.dealer = next(s.n, s.dealer, 1, i => inPlay(s, i));
  s.draw = shuffle(deck());
  s.hands = range(s.n).map(i => inPlay(s, i) ? s.draw.splice(0, 3) : []);
  s.disc = [s.draw.pop()];
  Object.assign(s, { phase: 'draw', turn: next(s.n, s.dealer, 1, i => inPlay(s, i)), knock: -1, took: null, by: -1 });
  log(s, `Hand ${s.round} dealt`);
  const hit = alive(s).find(i => worth(s.hands[i]) === 31);
  if (hit !== undefined) reveal(s, hit);
}
function reveal(s, hit = -1) {
  const live = alive(s), val = s.hands.map(h => h.length ? worth(h) : 0);
  const low = Math.min(...live.map(i => val[i]));
  let hurt = hit >= 0 ? live.filter(i => i !== hit) : live.filter(i => val[i] === low);
  if (hurt.length === live.length) hurt = [];           // everyone tied
  const lost = i => !hurt.includes(i) ? 0 : hit < 0 && i === s.knock ? 2 : 1;
  const was = [...s.lives];
  s.lives = s.lives.map((v, i) => Math.max(0, v - lost(i)));
  const left = alive(s);
  const order = [...live].sort((a, b) => val[b] - val[a]);
  s.sum = {
    title: hit >= 0 ? `{${hit}} has 31` : `{${s.knock}} knocked`,
    note: hurt.length ? null : 'Everyone tied. No lives lost.',
    heads: ['Hand', 'Lost', 'Lives'],
    rows: order.map(i => [i, val[i], was[i] - s.lives[i] || '', s.lives[i]]),
    cards: Object.fromEntries(order.map(i => [i, bySuit(s.hands[i])])),
  };
  for (const i of live) if (!inPlay(s, i)) log(s, `{${i}} is out of lives`);
  if (left.length < 2) { s.over = { win: left }; return; }
  s.phase = 'sum';
  s.pause = 12000;
}

export default {
  id: 'scat', name: 'Thirty-One', min: 2, max: 12,
  blurb: 'Three cards, one suit, as close to 31 as you dare.',
  opt: { label: 'Lives', of: [[1, '1 life'], [2, '2 lives'], [3, '3 lives']], def: 2 },
  rules: [
    'Everyone gets three cards. Add up your cards in one suit: aces 11, face cards 10, the rest face value. Three of a kind counts as 30½.',
    'On your turn, draw from the pile or take the top discard, then throw one card away.',
    'Think you’re not the lowest? Knock instead of drawing. Everyone else gets one more turn, then all hands are shown.',
    'The lowest hand loses a life. If the knocker is lowest, they lose two.',
    'Hit exactly 31 and the hand stops right there. Everyone else loses a life.',
    'Last player with a life left wins.',
  ],
  setup(n, opt) {
    const s = { n, opt, round: 0, dealer: n - 1, lives: Array(n).fill(opt), log: [] };
    deal(s);
    return s;
  },
  active: s => s.over || s.phase === 'sum' ? [] : [s.turn],
  step(s) { s.sum = null; deal(s); },
  act(s, me, a) {
    need(me === s.turn && s.phase !== 'sum', 'It’s not your turn.');
    const h = s.hands[me], go = () => {
      s.turn = next(s.n, me, 1, i => inPlay(s, i));
      s.phase = 'draw';
      s.took = null;
      if (s.turn === s.knock) reveal(s);
    };
    if (s.phase === 'draw') {
      if (a.a === 'knock') {
        need(s.knock < 0, 'Someone already knocked.');
        s.knock = me;
        log(s, `{${me}} knocks`);
        return go();
      }
      if (a.a === 'take') {
        need(s.disc.length, 'There’s nothing to take.');
        s.took = s.disc.pop();
        h.push(s.took);
        log(s, `{${me}} takes the ${face(s.took)}`);
      } else {
        need(a.a === 'draw', 'Draw, take or knock.');
        restock(s);
        need(s.draw.length, 'No cards left. Knock, or take the discard.');
        h.push(s.draw.pop());
        log(s, `{${me}} draws`);
      }
      s.phase = 'throw';
      return;
    }
    need(a.a === 'discard', 'Throw a card away.');
    const [c] = own(h, a.cards);
    need(c !== s.took, 'You can’t throw back the card you just took.');
    drop(h, [c]);
    s.disc.push(c);
    s.by = me;
    log(s, `{${me}} throws ${face(c)}`);
    if (worth(h) === 31) { log(s, `{${me}} has 31`); return reveal(s, me); }
    go();
  },
  view(s, me) {
    const mine = me === s.turn && 'draw throw'.includes(s.phase) && !s.over, d = mine && s.phase === 'draw';
    const h = me < 0 ? [] : s.hands[me];
    return {
      status: d ? (s.knock >= 0 ? `Last turn. {${s.knock}} knocked` : 'Your turn') : mine ? 'Throw one away' : `{${s.turn}} is up`,
      seats: s.hands.map((x, i) => ({ n: x.length, note: s.lives[i] ? `${s.lives[i]} ${s.lives[i] > 1 ? 'lives' : 'life'}` : 'Out', dim: !s.lives[i], tag: i === s.knock ? 'Knocked' : null })),
      zones: [
        { k: 'draw', label: 'Draw pile', n: s.draw.length, back: true, act: d ? 'draw' : null },
        { k: 'disc', label: 'Discards', cards: s.disc.slice(-1), pile: true, from: s.by, act: d && s.disc.length ? 'take' : null },
      ],
      say: h.length ? `You’re holding ${h.length === 3 ? worth(h) : Math.max(...h.filter(c => c !== s.took).map(c => worth(h.filter(x => x !== c))))}` : null,
      hand: { cards: bySuit(h) },
      buttons: d ? [{ a: 'draw', label: 'Draw from the pile', main: true }, ...(s.disc.length ? [{ a: 'take', label: `Take the ${face(s.disc.at(-1))}` }] : []), ...(s.knock < 0 ? [{ a: 'knock', label: 'Knock' }] : [])]
        : mine ? [{ a: 'discard', label: 'Discard', min: 1, max: 1, ok: h.filter(c => c !== s.took), main: true }] : [],
    };
  },
  bot(s, me) {
    const h = s.hands[me], keep = (x, not) => x.filter(c => c !== not).map(c => [worth(x.filter(y => y !== c)), c]).sort((a, b) => b[0] - a[0])[0];
    if (s.phase === 'throw') return { a: 'discard', cards: [keep(h, s.took)[1]] };
    const now = worth(h), top = s.disc.at(-1);
    if (s.knock < 0 && now >= (s.n > 6 ? 24 : 26) - Math.min(4, Math.floor(s.disc.length / s.n))) return { a: 'knock' };
    if (top && keep([...h, top], top)[0] > now + 2) return { a: 'take' };
    if (!s.draw.length && s.disc.length < 2) return { a: top ? 'take' : 'knock' };
    return { a: 'draw' };
  },
};
