// The five games. Each is a script the host reads top to bottom: put something
// on the TV, ask the phones, wait, score it.
import { clean, shuffle } from './host.js';
import { FACTS } from './facts.js';
import { DUELS, FINALS, HOUSE_LINES, SKETCHES, FALSE_TITLES, LIKELY, TITLES_FOR } from './prompts.js';
import { TRIVIA } from './trivia.js';
import { folk } from './folks.js';
import { esc, num, blank } from './text.js';

const any = a => a[Math.floor(Math.random() * a.length)];

// ---------- telling a lie from the truth ----------
export function norm(s) {
  const low = String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[-–—/]/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
  return low.replace(/\b(a|an|the|its|his|her|their|some)\b/g, '').replace(/\s+/g, ' ').trim() || low || String(s).trim();
}
function apart(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}
export function same(a, b) {
  a = norm(a); b = norm(b);
  if (a === b || a.replace(/ /g, '') === b.replace(/ /g, '')) return true;
  if (/\d/.test(a + b)) return false;
  const n = Math.min(a.length, b.length);
  return n >= 5 && apart(a, b) <= (n >= 9 ? 2 : 1);
}
export const isTruth = (v, fact) => [fact[2], ...fact[3]].some(t => same(v, t));

// ---------- pieces of TV ----------
const chip = p => `<span class="chip">${folk(p.folk)}<b>${esc(p.name)}</b></span>`;
const slips = (opts, cls = '') => `<div class="slips n${opts.length} ${cls}">${opts.map((o, i) => `<div class="slip" data-i="${i}" style="--i:${i}"><p>${esc(o.text)}</p><div class="by"></div><div class="fans"></div></div>`).join('')}</div>`;

// ---------- Last Word ----------
async function lastWord(h, { short }) {
  for (let round = 1; round <= (short ? 1 : 2); round++) {
    const ring = shuffle(h.here), n = ring.length;
    if (round > 1) await h.tv.card('Round two', 'Everything is worth double.');
    const bouts = h.deal('duels', DUELS, n).map((q, i) => ({ q, a: [ring[i], ring[(i + 1) % n]].map(p => ({ p, text: '', house: false, votes: [] })) }));
    const mine = p => bouts.flatMap(b => b.a.filter(x => x.p === p).map(x => ({ q: b.q, x })));
    h.tv.scene('writing', `<h2 class="big">Check your phone</h2><p class="sub">Two prompts each. Be funny, or be fast.</p>`);
    h.tv.say('Check your phone. Two prompts each.');
    await h.ask({
      who: ring, secs: 90,
      view: p => { const m = mine(p), k = m.findIndex(j => !j.x.text); return { kind: 'text', sub: k, top: `${k + 1} of ${m.length}`, q: m[k].q, max: 60, hint: 'Your answer', help: 'Use a house line for half points' }; },
      take: (p, v) => {
        const m = mine(p), slot = m.find(j => !j.x.text)?.x;
        if (!slot) return true;
        if (v?.help) { slot.text = any(HOUSE_LINES.filter(l => !bouts.some(b => b.a.some(x => x.text === l)))); slot.house = true; } else {
          const t = clean(v?.text, 60);
          if (!t) return 'Type something first.';
          slot.text = t;
        }
        return m.every(j => j.x.text);
      },
    });
    for (const b of shuffle(bouts)) {
      const [x, y] = b.a;
      if (!x.text && !y.text) continue;
      h.tell({ title: 'Eyes on the TV' });
      const opts = [{ ...x, text: x.text || '(left it blank)' }, { ...y, text: y.text || '(left it blank)' }];
      h.tv.scene('duel', `<h2 class="q">${blank(b.q)}</h2>${slips(opts, 'duel')}`);
      h.tv.say(`${b.q}. ${x.text || 'Blank'}. Or: ${y.text || 'Blank'}.`);
      await h.sleep(h.set.aloud ? 4500 : 2600);
      const worth = 1000 * round;
      if (!x.text || !y.text) {
        const w = x.text ? 0 : 1;
        h.tv.slip(w).classList.add('win');
        h.tv.by(0, chip(x.p)); h.tv.by(1, chip(y.p));
        h.tv.stamp(w, 'By default');
        h.award(b.a[w].p, worth / 2);
      } else if (same(x.text, y.text)) {
        h.tv.by(0, chip(x.p)); h.tv.by(1, chip(y.p));
        h.tv.stamp(0, 'Jinx!'); h.tv.stamp(1, 'Jinx!');
      } else {
        const voters = h.here.filter(p => p !== x.p && p !== y.p);
        await h.ask({
          who: voters, secs: 20,
          view: () => ({ kind: 'pick', q: b.q, note: 'Which is better?', options: [{ id: 0, label: x.text }, { id: 1, label: y.text }] }),
          take: (p, v) => { if (v !== 0 && v !== 1) return 'Pick one.'; b.a[v].votes.push(p); return true; },
          idle: p => p === x.p || p === y.p ? { title: 'This one is yours', text: 'Act natural.' } : {},
        });
        const total = x.votes.length + y.votes.length;
        for (const i of [0, 1]) { h.tv.fans(i, b.a[i].votes); }
        await h.sleep(Math.min(2200, 500 + total * 260));
        h.tv.by(0, chip(x.p)); h.tv.by(1, chip(y.p));
        if (total) {
          b.a.forEach((s, i) => {
            const share = s.votes.length / total, sweep = share === 1 && total > 1, pts = (share * worth + (sweep ? worth / 4 : 0)) * (s.house ? 0.5 : 1);
            h.award(s.p, pts);
            h.tv.points(i, pts);
            if (sweep) h.tv.stamp(i, 'Clean plate!');
          });
          const w = x.votes.length === y.votes.length ? -1 : x.votes.length > y.votes.length ? 0 : 1;
          if (w >= 0) { h.tv.slip(w).classList.add('win'); if (!b.a[w].house) h.album.push({ kind: 'line', q: b.q, text: b.a[w].text, by: b.a[w].p.name, score: b.a[w].votes.length / total + total / 20 }); }
          h.tv.sting(w < 0 ? 'soft' : 'hit');
        }
      }
      h.gains();
      await h.sleep(4800);
    }
    await h.board(short ? 'Before the last call' : `After round ${round === 1 ? 'one' : 'two'}`);
  }
  // everyone, same prompt
  let q = h.deal('finals', FINALS, 1)[0];
  const letters = q[0] === '#' ? q.slice(1) : '';
  await h.tv.card('Last call', letters ? 'One set of letters. Make it stand for something.' : 'One prompt. Everybody answers it.');
  const entries = h.here.map(p => ({ p, text: '', by: [p.id], votes: 0, fans: [] }));
  const show = letters ? `<h2 class="letters">${[...letters].map(c => `<b>${c}</b>`).join('')}</h2>` : `<h2 class="q">${blank(q)}</h2>`;
  h.tv.scene('writing', show + (letters ? '<p class="sub">What do these letters stand for?</p>' : ''));
  h.tv.say(letters ? `What does ${letters} stand for?` : q);
  await h.ask({
    who: entries.map(e => e.p), secs: 75,
    view: () => ({ kind: 'text', q: letters ? `What does ${[...letters].join('.')}. stand for?` : q, letters, max: 80, hint: letters ? `${letters.length} words` : 'Your answer' }),
    take: (p, v) => {
      const t = clean(v?.text, 80);
      if (!t) return 'Type something first.';
      if (letters && !v.auto) {
        const got = t.split(/[\s-]+/).map(w => w.replace(/^[^\p{L}\p{N}]+/u, '')[0]?.toUpperCase()).filter(Boolean).join('');
        if (got !== letters) return `Your words need to start with ${[...letters].join(', ')}.`;
      }
      entries.find(e => e.p === p).text = t;
      return true;
    },
  });
  const live = shuffle(entries.filter(e => e.text));
  if (!live.length) return;
  h.tv.scene('all', show + slips(live, 'many'));
  h.tv.sting('soft');
  await h.sleep(1500 + live.length * 900);
  const picks = live.length > 4 ? 2 : 1;
  await h.ask({
    who: h.here.filter(p => live.some(e => e.p !== p)), secs: 35,
    view: p => ({ kind: 'pick', q: letters || q, note: picks > 1 ? 'Pick your two favorites' : 'Pick your favorite', max: picks, options: live.map((e, i) => ({ id: i, label: e.text, mine: e.p === p })) }),
    take: (p, v) => {
      const list = [...new Set([v].flat())].filter(i => live[i] && live[i].p !== p).slice(0, picks);
      if (!list.length) return 'Pick one first.';
      for (const i of list) { live[i].votes++; live[i].fans.push(p); }
      return true;
    },
  });
  const total = live.reduce((s, e) => s + e.votes, 0) || 1, top = Math.max(...live.map(e => e.votes));
  for (const e of [...live].sort((a, b) => a.votes - b.votes)) {
    const i = live.indexOf(e), pts = e.votes / total * 3000;
    h.tv.fans(i, e.fans); h.tv.by(i, chip(e.p));
    if (e.votes) { h.tv.points(i, pts); h.award(e.p, pts); h.tv.sting('tick'); }
    if (e.votes === top && top) h.album.push({ kind: 'line', q: letters ? `What ${letters} stands for` : q, text: e.text, by: e.p.name, score: 1.5 });
    await h.sleep(e.votes ? 1000 : 350);
  }
  live.forEach((e, i) => e.votes === top && top && h.tv.slip(i).classList.add('win'));
  h.tv.sting('hit');
  h.gains();
  await h.sleep(5000);
}

// ---------- Fish Story ----------
async function fishStory(h, { short }) {
  const plan = short ? [1, 2, 3] : [1, 1, 1, 2, 2, 2, 3], order = shuffle(h.here).map(p => p.id);
  for (let k = 0; k < plan.length; k++) {
    const worth = plan[k], last = k === plan.length - 1;
    if (!k || worth !== plan[k - 1]) {
      if (k) await h.board(last ? 'One story left' : 'Halfway there');
      if (!short || k) await h.tv.card(['', 'Small fish', 'Bigger fish', 'The big one'][worth], ['', 'Write a lie people will believe. Then find the truth.', 'Double points.', 'Triple points, one last story.'][worth]);
    }
    const topics = shuffle([...new Set(FACTS.map(f => f[0]))]).slice(0, 4);
    let topic = topics[0];
    let chooser = null;
    for (let i = 0; i < order.length && !chooser; i++) { const id = order.shift(); order.push(id); chooser = h.here.find(p => p.id === id); }
    if (!last && chooser) {
      h.tv.scene('choose', `<h2 class="big">${esc(chooser.name)} picks the topic</h2><div class="topics">${topics.map((t, i) => `<span data-i="${i}" style="--i:${i}">${t}</span>`).join('')}</div>`);
      h.tell({ title: `${chooser.name} is picking the topic` });
      await h.ask({
        who: [chooser], secs: 15, view: () => ({ kind: 'pick', q: 'Pick a topic', options: topics.map((t, i) => ({ id: i, label: t })) }),
        take: (p, v) => { if (!topics[v]) return 'Pick one.'; topic = topics[v]; return true; }, idle: () => ({ title: `${chooser.name} is picking the topic` }),
      });
      h.tv.stage.querySelector(`[data-i="${topics.indexOf(topic)}"]`)?.classList.add('win');
      h.tv.sting('soft');
      await h.sleep(1300);
    }
    const fact = h.deal('facts', FACTS.filter(f => last || f[0] === topic), 1, f => f[1])[0];
    const head = `<p class="topic">${fact[0]}</p><h2 class="q">${blank(fact[1])}</h2>`;
    const lies = new Map(), helped = new Set(), who = h.here;
    h.tv.scene('writing', `${head}<p class="sub">Write a lie that sounds true.</p>`);
    h.tv.say(fact[1].replace('____', 'blank'));
    await h.ask({
      who, secs: 50,
      view: () => ({ kind: 'text', q: fact[1], max: 40, hint: 'Your lie', help: 'Give me a lie for half points' }),
      take: (p, v) => {
        if (v?.help) {
          const used = [...lies.values()];
          const free = fact[4].filter(l => !used.some(u => same(u, l)));
          if (!free.length) return 'We’re out of lies. This one’s on you.';
          lies.set(p.id, any(free)); helped.add(p.id);
          return true;
        }
        const t = clean(v?.text, 40);
        if (!t) return 'Type something first.';
        if (isTruth(t, fact)) return v.auto ? true : 'That’s too close to the truth. Write something else.';
        lies.set(p.id, t);
        return true;
      },
    });
    const opts = [{ text: fact[2], truth: true, by: [] }];
    for (const [id, text] of lies) { const o = opts.find(x => !x.truth && same(x.text, text)); if (o) o.by.push(id); else opts.push({ text, by: [id] }); }
    for (const l of shuffle(fact[4])) if (opts.length < Math.max(4, Math.min(6, who.length + 1)) && !opts.some(o => same(o.text, l))) opts.push({ text: l, by: [], house: true });
    // all in capitals, so nobody's typing gives them away
    const list = shuffle(opts).map(o => ({ ...o, raw: o.text, text: o.text.replace(/[.!]+$/, '').toUpperCase(), fans: [] }));
    h.tv.scene('all', head + slips(list, 'many'));
    h.tv.say(list.map(o => o.raw).join('. '));
    await h.sleep(1200 + list.length * (h.set.aloud ? 900 : 350));
    await h.ask({
      who: h.here, secs: 30,
      view: p => ({ kind: 'pick', q: fact[1], note: 'Which one is true?', options: list.map((o, i) => ({ id: i, label: o.text, mine: o.by.includes(p.id) })) }),
      take: (p, v) => { if (!list[v]) return 'Pick one.'; if (list[v].by.includes(p.id)) return 'That one’s yours.'; list[v].fans.push(p); return true; },
    });
    h.tell({ title: 'Eyes on the TV' });
    for (const o of list.filter(x => !x.truth && x.fans.length).sort((a, b) => a.fans.length - b.fans.length)) {
      const i = list.indexOf(o), authors = o.by.map(id => h.get(id)).filter(Boolean);
      h.tv.focus(i);
      h.tv.fans(i, o.fans);
      h.tv.sting('roll');
      await h.sleep(1700);
      h.tv.slip(i).classList.add('lie');
      h.tv.by(i, authors.length ? authors.map(chip).join('') : '<span class="chip"><b>The house made it up</b></span>');
      for (const p of authors) { const pts = 500 * worth * o.fans.length * (helped.has(p.id) ? 0.5 : 1); h.award(p, pts); h.tv.points(i, pts); }
      h.tv.sting('fool');
      await h.sleep(2100);
    }
    const t = list.findIndex(o => o.truth);
    h.tv.focus(t);
    h.tv.sting('roll');
    await h.sleep(1500);
    h.tv.slip(t).classList.add('win');
    h.tv.fans(t, list[t].fans);
    h.tv.stamp(t, 'True!');
    for (const p of list[t].fans) h.award(p, 1000 * worth);
    if (list[t].fans.length) h.tv.points(t, 1000 * worth);
    h.tv.sting('hit');
    const best = list.filter(o => o.by.length && o.fans.length > 1).sort((a, b) => b.fans.length - a.fans.length)[0];
    if (best) h.album.push({ kind: 'line', q: fact[1], text: best.raw, by: best.by.map(id => h.get(id)?.name).filter(Boolean).join(' and '), tag: `Fooled ${best.fans.length}`, score: 0.6 + best.fans.length / 10 });
    h.gains(p => list[t].fans.includes(p) ? 'You found the truth.' : `It was “${fact[2]}.”`);
    await h.sleep(4200);
  }
}

// ---------- Napkin Sketch ----------
export function cleanArt(v) {
  if (!Array.isArray(v)) return null;
  let room = 9000;
  const out = [];
  for (const s of v.slice(0, 400)) {
    if (!s || !Array.isArray(s.p)) continue;
    const p = s.p.slice(0, room).map(x => Math.min(1000, Math.max(0, x | 0)));
    if (p.length % 2) p.pop();
    if (p.length < 2) continue;
    room -= p.length;
    out.push({ c: Math.min(6, Math.max(0, s.c | 0)), w: Math.min(2, Math.max(0, s.w | 0)), p });
    if (room <= 0) break;
  }
  return out.length ? out : null;
}
async function napkinSketch(h, { short }) {
  const rounds = !short && h.here.length < 5 ? 2 : 1;
  for (let r = 1; r <= rounds; r++) {
    const artists = shuffle(h.here), titles = h.deal('sketches', SKETCHES, artists.length);
    const work = artists.map((p, i) => ({ p, title: titles[i], art: null }));
    if (r > 1) await h.tv.card('Fresh napkins', 'One more drawing each. Same pens.');
    h.tv.scene('writing', '<h2 class="big">Everybody draw</h2><p class="sub">Badly is fine. Badly might be better.</p>');
    h.tv.say('Everybody draw what your phone tells you.');
    await h.ask({
      who: artists, secs: 100, view: p => ({ kind: 'draw', q: work.find(w => w.p === p).title }),
      take: (p, v) => { const art = cleanArt(v?.art); if (!art) return v?.auto ? true : 'Draw something first.'; work.find(w => w.p === p).art = art; return true; },
    });
    for (const w of work.filter(x => x.art)) {
      const fakes = new Map(), others = h.here.filter(p => p !== w.p);
      if (!others.length) continue;
      h.tell({ title: 'Eyes on the TV', text: 'Fresh napkin coming up.' });
      const napkin = `<div class="napkin"><canvas width="900" height="900"></canvas><span class="chip artist">${folk(w.p.folk)}<b>${esc(w.p.name)}</b></span></div>`;
      h.tv.scene('sketch', `${napkin}<div class="side"><h2 class="big">What is it?</h2><p class="sub">Write a title that could fool people.</p></div>`);
      h.tv.draw(w.art, 2600);
      await h.sleep(2400);
      await h.ask({
        who: others, secs: 40, view: () => ({ kind: 'text', q: 'What should this drawing be called?', max: 44, hint: 'A believable title' }),
        take: (p, v) => {
          const t = clean(v?.text, 44);
          if (!t) return 'Type something first.';
          if (same(t, w.title)) return v.auto ? true : 'That’s the real title! Write a fake one.';
          fakes.set(p.id, t);
          return true;
        },
        idle: p => p === w.p ? { title: 'That’s yours', text: 'Say nothing. Nod at the wrong guesses.' } : {},
      });
      const opts = [{ text: w.title, truth: true, by: [] }];
      for (const [id, text] of fakes) { const o = opts.find(x => !x.truth && same(x.text, text)); if (o) o.by.push(id); else opts.push({ text, by: [id] }); }
      for (const t of shuffle([...FALSE_TITLES, ...titles.filter(x => x !== w.title)])) if (opts.length < 4) opts.push({ text: t, by: [], house: true });
      const list = shuffle(opts).map(o => ({ ...o, text: o.text.replace(/[.!]+$/, '').toLowerCase(), fans: [] }));
      h.tv.scene('sketch', `${napkin}<div class="side">${slips(list, list.length > 6 ? 'stack two' : 'stack')}</div>`);
      h.tv.draw(w.art, 0);
      h.tv.say(list.map(o => o.text).join('. '));
      await h.sleep(900 + list.length * 300);
      await h.ask({
        who: h.here.filter(p => p !== w.p), secs: 25,
        view: p => ({ kind: 'pick', q: 'Which title is real?', options: list.map((o, i) => ({ id: i, label: o.text, mine: o.by.includes(p.id) })) }),
        take: (p, v) => { if (!list[v]) return 'Pick one.'; if (list[v].by.includes(p.id)) return 'That one’s yours.'; list[v].fans.push(p); return true; },
        idle: p => p === w.p ? { title: 'Poker face', text: 'You get points for every right guess.' } : {},
      });
      h.tell({ title: 'Eyes on the TV' });
      for (const o of list.filter(x => !x.truth && x.fans.length)) {
        const i = list.indexOf(o), authors = o.by.map(id => h.get(id)).filter(Boolean);
        h.tv.focus(i); h.tv.fans(i, o.fans); h.tv.sting('roll');
        await h.sleep(1300);
        h.tv.slip(i).classList.add('lie');
        h.tv.by(i, authors.length ? authors.map(chip).join('') : '<span class="chip"><b>The house made it up</b></span>');
        for (const p of authors) { h.award(p, 500 * o.fans.length); h.tv.points(i, 500 * o.fans.length); }
        h.tv.sting('fool');
        await h.sleep(1500);
      }
      const t = list.findIndex(o => o.truth), right = list[t].fans;
      h.tv.focus(t); h.tv.sting('roll');
      await h.sleep(1200);
      h.tv.slip(t).classList.add('win'); h.tv.fans(t, right); h.tv.stamp(t, 'Real!'); h.tv.sting('hit');
      for (const p of right) h.award(p, 1000);
      h.award(w.p, 500 * right.length);
      if (right.length) h.tv.points(t, 1000);
      h.album.push({ kind: 'art', art: w.art, text: w.title, by: w.p.name, score: 0.5 + right.length / 10 + Math.random() / 10 });
      h.gains(p => p === w.p ? `${right.length} right ${right.length === 1 ? 'guess' : 'guesses'}.` : `It was “${w.title}.”`);
      await h.sleep(4000);
    }
    if (r < rounds) await h.board('After one napkin');
  }
}

// ---------- Meat Raffle ----------
const PRIZES = [['a ring bologna', 1000], ['a five-pound tube of ground chuck', 1000], ['a bag of frozen shrimp', 1000], ['the good bacon', 1000], ['a dozen brats', 1000], ['a summer sausage as long as your arm', 1000], ['two pounds of cheese curds', 1000], ['a spiral-cut ham', 2000], ['the whole prime rib', 2000], ['a quarter of a cow', 2000], ['a turkey too big for the oven', 2000], ['a chest freezer, meat included', 2000]];
async function meatRaffle(h, { short }) {
  const total = short ? 6 : 10, deck = h.deal('trivia', TRIVIA, total, q => q[0]), tickets = new Map(), streak = new Map();
  const held = p => tickets.get(p.id) || 0;
  for (let k = 0; k < total; k++) {
    const [q, right, ...wrong] = deck[k], opts = shuffle([right, ...wrong]), at = opts.indexOf(right), took = [];
    h.tv.scene('trivia', `<p class="topic">Question ${k + 1} of ${total}</p><h2 class="q">${esc(q)}</h2><div class="four">${opts.map((o, i) => `<div class="slip" data-i="${i}" style="--i:${i}"><i>${'ABCD'[i]}</i><p>${esc(o)}</p><div class="fans"></div></div>`).join('')}</div>`);
    h.tv.say(q);
    h.tell({ title: 'Read the TV' });
    await h.sleep(1400);
    await h.ask({
      who: h.here, secs: 16, view: () => ({ kind: 'pick', q, letters: true, options: opts.map((o, i) => ({ id: i, label: o })) }),
      take: (p, v) => { if (!opts[v]) return 'Pick one.'; took.push({ p, v, left: Math.max(0, h.step.timer.left - 1800) / h.step.total }); return true; },
      idle: () => ({ title: 'Locked in' }),
    });
    opts.forEach((_, i) => h.tv.fans(i, took.filter(t => t.v === i).map(t => t.p)));
    await h.sleep(500);
    opts.forEach((_, i) => h.tv.slip(i).classList.add(i === at ? 'win' : 'lie'));
    h.tv.sting(took.some(t => t.v === at) ? 'hit' : 'fool');
    const gain = new Map();
    for (const p of h.here) {
      const t = took.find(x => x.p === p && x.v === at);
      if (!t) { streak.set(p.id, 0); continue; }
      const run = (streak.get(p.id) || 0) + 1, n = 1 + Math.min(4, Math.floor(t.left * 5)) + (run >= 3 ? 1 : 0);
      streak.set(p.id, run);
      tickets.set(p.id, held(p) + n);
      gain.set(p.id, { n, run });
      h.award(p, n * 100);
    }
    h.gains(p => { const g = gain.get(p.id); return g ? `${g.n} raffle ${g.n === 1 ? 'ticket' : 'tickets'}${g.run >= 3 ? `, with one extra for ${g.run} in a row` : ''}. You hold ${held(p)}.` : `It was “${right}.” You hold ${held(p)}.`; });
    await h.sleep(3400);
    if (k === total - 1 || k + 1 === Math.ceil(total / 2)) {
      const big = k === total - 1, [prize, worth] = any(PRIZES.filter(x => x[1] === (big ? 2000 : 1000))), pool = h.here.filter(p => held(p));
      if (!pool.length) continue;
      h.tell(p => ({ title: 'Drawing time', text: `You hold ${held(p)} ${held(p) === 1 ? 'ticket' : 'tickets'}.` }));
      h.tv.scene('drawing', `<p class="topic">${big ? 'Grand prize' : 'First drawing'}</p><h2 class="big">For ${esc(prize)}</h2><div class="drum"><div class="reel"></div></div><p class="sub">Worth ${num(worth)} points. More tickets, better odds.</p>`);
      h.tv.say(`Now drawing for ${prize}.`);
      let at2 = Math.random() * pool.reduce((s, p) => s + held(p), 0);
      const winner = pool.find(p => (at2 -= held(p)) < 0) || pool[0];
      await h.tv.spin(pool, winner, h);
      h.award(winner, worth);
      h.tv.sting('win');
      h.album.push({ kind: 'line', q: 'Won in the raffle', text: prize[0].toUpperCase() + prize.slice(1), by: winner.name, score: big ? 0.8 : 0.3 });
      h.gains(p => p === winner ? `You won ${prize}.` : `${winner.name} won ${prize}.`);
      await h.sleep(3800);
      if (!big) await h.board('At the half');
    }
  }
}

// ---------- The Regulars ----------
async function regulars(h, { short }) {
  const total = short ? 4 : 8, deck = h.deal('likely', LIKELY, total);
  for (let k = 0; k < total; k++) {
    const q = `Who here is most likely to ${deck[k]}?`, crew = [...h.here], votes = new Map(), double = k === total - 1 ? 2 : 1;
    h.tv.scene('likely', `<p class="topic">${double > 1 ? 'Last one, double points' : `${k + 1} of ${total}`}</p><h2 class="q">${esc(q)}</h2><div class="wall n${crew.length}">${crew.map((p, i) => `<figure data-i="${i}" style="--i:${i}">${folk(p.folk)}<figcaption>${esc(p.name)}</figcaption><div class="fans"></div></figure>`).join('')}</div>`);
    h.tv.say(q);
    h.tell({ title: 'Eyes on the TV' });
    await h.sleep(1200);
    await h.ask({
      who: h.here, secs: 25, view: () => ({ kind: 'pick', q, note: 'Think like the room', options: crew.map((p, i) => ({ id: i, label: p.name, folk: p.folk })) }),
      take: (p, v) => { if (!crew[v]) return 'Pick someone.'; votes.set(p.id, v); return true; },
    });
    const count = crew.map((_, i) => [...votes.values()].filter(v => v === i).length), top = Math.max(...count);
    h.tv.sting('roll');
    for (let i = 0; i < crew.length; i++) if (count[i]) { h.tv.fans(i, [...votes].filter(([, v]) => v === i).map(([id]) => h.get(id)).filter(Boolean)); await h.sleep(420); }
    await h.sleep(900);
    if (top > 0) {
      const crowned = crew.filter((_, i) => count[i] === top), all = votes.size > 2 && top === votes.size;
      crew.forEach((p, i) => { if (count[i] === top) { h.tv.slip(i, 'figure').classList.add('win'); h.tv.stamp(i, all ? 'Unanimous' : any(TITLES_FOR), 'figure'); h.award(p, 300 * double); } });
      for (const [id, v] of votes) if (count[v] === top) h.award(h.get(id), (all ? 750 : 500) * double);
      if (crowned.length === 1) h.album.push({ kind: 'line', q: 'Most likely to', text: deck[k], by: crowned[0].name, score: 0.4 + top / votes.size + (all ? 0.4 : 0) });
      h.tv.sting('hit');
    }
    h.gains(p => { const v = votes.get(p.id); return v === undefined ? '' : count[v] === top ? 'You read the room.' : 'The room went another way.'; });
    await h.sleep(4300);
    if (!short && k === 3) await h.board('Halfway');
  }
}

export const GAMES = [
  { id: 'word', name: 'Last Word', min: 3, mins: 15, color: 'red', art: 1, how: 'Two people get the same prompt. The room picks the better line.', pitch: 'Finish the prompt. The room picks the funnier answer.', play: lastWord },
  { id: 'fish', name: 'Fish Story', min: 2, mins: 15, color: 'blue', art: 10, how: 'There’s a word missing. Write a lie people will believe, then find the truth.', pitch: 'Hide the truth behind a good lie, then try to spot it.', play: fishStory },
  { id: 'sketch', name: 'Napkin Sketch', min: 3, mins: 15, color: 'mustard', art: 11, how: 'Draw what your phone tells you. Don’t say what it is.', pitch: 'Draw something odd. Everyone else makes up what it is.', play: napkinSketch },
  { id: 'raffle', name: 'Meat Raffle', min: 1, mins: 8, color: 'green', art: 3, how: 'Right answers earn tickets. Fast ones earn more. Then we draw.', pitch: 'Quick trivia for raffle tickets, then we draw for the ham.', play: meatRaffle },
  { id: 'regulars', name: 'The Regulars', min: 3, mins: 8, color: 'plum', art: 0, how: 'Vote for whoever fits. Match the room to score.', pitch: 'Who here is most likely to? Vote with the room.', play: regulars },
];
export const COURSE = { id: 'course', name: 'The full supper', min: 3, mins: 20, color: 'teal', pitch: 'Short rounds of trivia, bluffing and punch lines, with one winner at the end.', parts: ['raffle', 'fish', 'word'] };
