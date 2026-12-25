import { deck, shuffle, range, R, rankName, need, own, drop, byRank, next, log, pick, random } from '../core.js';

const ORDER = 'A23456789TJQK';
const claim = s => ORDER[s.at % 13];
const nameOf = (r, k) => `${k} ${rankName(r, k > 1)}`;

function moveOn(s) {
  if (!s.hands[s.by].length) {
    const order = range(s.n).sort((a, b) => s.hands[a].length - s.hands[b].length);
    s.phase = 'done';
    s.over = { win: [s.by] };
    s.sum = { title: 'Out of cards', heads: ['Cards left'], rows: order.map(i => [i, s.hands[i].length]) };
    return;
  }
  s.at++;
  s.turn = next(s.n, s.by);
  s.phase = 'play';
  s.pause = 0;
}

export default {
  id: 'bs', name: 'BS', min: 3, max: 12,
  blurb: 'Lie about your cards. Call out anyone who’s lying about theirs.',
  rules: [
    'The whole deck is dealt out. Eight or more players use two decks.',
    'Going around, each player puts down one to four cards face down and claims a rank. The rank isn’t your choice: aces first, then twos, and up through kings, then around again.',
    'You don’t have to have the cards. Put down whatever you like and keep a straight face.',
    'After each play there are a few seconds to call BS. The first call counts.',
    'If it was a lie, the liar picks up the whole pile. If it was true, the caller does.',
    'First player to get rid of every card, and survive the last call, wins.',
  ],
  setup(n) {
    const s = { n, hands: range(n).map(() => []), at: 0, turn: 0, by: -1, pile: [], down: [], phase: 'play', log: [] };
    shuffle(deck(n < 8 ? 1 : 2)).forEach((c, i) => s.hands[i % n].push(c));
    s.turn = s.hands.findIndex(h => h.includes('AS0'));
    return s;
  },
  active: s => s.over || s.phase === 'show' ? [] : s.phase === 'call' ? range(s.n).filter(i => i !== s.by && !s.quiet[i]) : [s.turn],
  step(s) {
    if (s.phase === 'show') {
      s.hands[s.show.gets].push(...s.pile);
      s.pile = [];
      s.show = null;
    }
    moveOn(s);
  },
  act(s, me, a) {
    if (s.phase === 'call') {
      need(me !== s.by && !s.quiet[me], 'You already decided.');
      if (a.a === 'let') {
        s.quiet[me] = true;
        if (s.quiet.every((q, i) => q || i === s.by)) moveOn(s);
        return;
      }
      need(a.a === 'bs', 'You can’t do that now.');
      const lie = s.down.some(c => R(c) !== claim(s));
      s.show = { me, lie, cards: s.down, gets: lie ? s.by : me };
      s.phase = 'show';
      s.pause = 3600;
      return log(s, `{${me}} calls BS. ${lie ? 'It was' : 'It was true'}. {${s.show.gets}} picks up ${s.pile.length}`);
    }
    need(s.phase === 'play' && me === s.turn, 'It’s not your turn.');
    need(a.a === 'play', 'You can’t do that now.');
    s.down = [...own(s.hands[me], a.cards, 1, 4)];
    drop(s.hands[me], s.down);
    s.pile.push(...s.down);
    Object.assign(s, { by: me, phase: 'call', pause: 7000, quiet: Array(s.n).fill(false) });
    log(s, `{${me}} says ${nameOf(claim(s), s.down.length)}`);
  },
  view(s, me) {
    const mine = s.phase === 'play' && me === s.turn && !s.over, r = claim(s);
    const canCall = s.phase === 'call' && me >= 0 && me !== s.by && !s.quiet[me];
    const says = `{${s.by}} says ${nameOf(r, s.down.length)}`;
    return {
      status: s.phase === 'show' ? (s.show.lie ? `BS! {${s.by}} was lying` : `It was true. {${s.show.me}} picks up`)
        : s.phase === 'call' ? (me === s.by ? 'Will they buy it?' : says)
        : mine ? `Your turn. Put down 1 to 4 cards as ${rankName(r, true)}` : `{${s.turn}} owes ${rankName(r, true)}`,
      seats: s.hands.map((h, i) => ({ n: h.length, note: s.phase === 'call' && i === s.by ? `Says ${nameOf(r, s.down.length)}` : null })),
      zones: [
        { k: 'pile', label: 'Pile', n: s.pile.length, back: true },
        ...(s.show ? [{ k: 'show', trick: true, cards: s.show.cards, by: [s.by] }]
          : s.phase === 'call' ? [{ k: 'down', label: `As ${nameOf(r, s.down.length)}`, cards: s.down.map((_, i) => '?' + s.at + '.' + i), from: s.by }] : []),
      ],
      hand: { cards: me < 0 ? [] : byRank(s.hands[me]), hint: mine ? s.hands[me].filter(c => R(c) === r) : [] },
      buttons: mine ? [{ a: 'play', label: `Say they’re ${rankName(r, true)}`, min: 1, max: 4, main: true }]
        : canCall ? [{ a: 'bs', label: 'Call BS', main: true }, { a: 'let', label: 'Let it go' }] : [],
    };
  },
  bot(s, me) {
    const r = claim(s), h = s.hands[me], mine = h.filter(c => R(c) === r);
    if (s.phase === 'call') {
      const total = s.n < 8 ? 4 : 8, sure = mine.length + s.down.length > total;
      const odds = sure ? 1 : s.hands[s.by].length === 0 ? 0.55 : (0.03 + 0.05 * s.down.length + 0.12 * (mine.length / total) + (s.pile.length < 5 ? 0.03 : 0)) * 4 / s.n;
      return { a: random() < odds ? 'bs' : 'let' };
    }
    if (mine.length) return { a: 'play', cards: mine.slice(0, 4) };
    // get rid of what comes up last
    const wait = c => (ORDER.indexOf(R(c)) - s.at % 13 + 13) % 13;
    const far = [...h].sort((a, b) => wait(b) - wait(a));
    return { a: 'play', cards: far.slice(0, Math.min(h.length, pick([1, 1, 1, 2]))) };
  },
};
