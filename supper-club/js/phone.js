// The phone: shows one thing at a time, whatever the TV asks for.
import { GuestNet } from './net.js';
import { GAMES, COURSE } from './games.js';
import { FOLKS, folk, TOSSES } from './folks.js';
import { INKS, INK_NAMES, stroke, paint } from './art.js';
import { souvenir } from './souvenir.js';
import { esc, num, blank } from './text.js';

const $ = (s, el = document) => el.querySelector(s);
const store = { get: (k, or) => { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } } };
export const card = () => ({ punches: 0, wins: 0, best: 0, last: '', ...store.get('sc-card', {}) });
const buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* fine */ } };

export class Phone {
  constructor(root, code, name, face) {
    document.body.dataset.mode = 'phone';
    this.root = root;
    let token = store.get('sc-token', '');
    if (!token) { token = [...crypto.getRandomValues(new Uint8Array(15))].map(b => b.toString(36).padStart(2, '0')).join('').slice(0, 30); store.set('sc-token', token); }
    // ?seat=2 lets one browser hold several seats, for trying the game alone
    const seat = new URLSearchParams(location.search).get('seat');
    if (seat) token += '-' + seat.slice(0, 4);
    root.innerHTML = `<header class="top"><span class="me"></span><b></b><span class="pts"></span></header><main class="sheet"><p class="lead">Finding the TV</p></main><p class="link" role="status" hidden></p>`;
    this.sheet = $('.sheet', root);
    root.addEventListener('click', e => this.click(e));
    root.addEventListener('submit', e => { e.preventDefault(); this.submit(); });
    root.addEventListener('input', () => this.typed());
    this.net = new GuestNet(code, { token, name, folk: face }, {
      msg: m => m.t === 'view' ? this.show(m.v) : m.t === 'oops' ? this.oops(m) : 0,
      state: s => { const l = $('.link', root); l.hidden = s === 'open'; l.textContent = s === 'lost' ? 'Lost the TV. Trying again.' : 'Finding the TV.'; },
      fail: why => this.fail(why),
    });
    setInterval(() => this.tick(), 200);
    const awake = async () => { try { await navigator.wakeLock?.request('screen'); } catch { /* fine */ } };
    awake();
    document.addEventListener('visibilitychange', () => document.hidden || awake());
  }
  fail(why) {
    this.v = null;
    this.sheet.innerHTML = `<h1>That’s the end of the line</h1><p class="lead">${esc(why)}</p><a class="go" href="./">Back to the front door</a>`;
    $('.link', this.root).hidden = true;
  }
  send(v) { this.net.send({ t: 'a', n: this.v.n, v }); }

  show(v) {
    const was = this.v, key = [v.kind, v.n, v.sub ?? '', v.kind === 'wait' ? v.title + v.text : '', v.kind === 'lobby' ? JSON.stringify([v.boss, v.leader, v.here, v.set, v.taken, v.name, v.folk, v.after?.key]) : ''].join('|');
    this.v = v;
    this.until = v.left ? performance.now() + v.left : 0;
    this.sent = false;
    document.body.dataset.mat = v.mat;
    $('.me', this.root).innerHTML = folk(v.folk);
    $('.top b', this.root).textContent = v.name;
    $('.pts', this.root).textContent = v.kind === 'lobby' ? `Room ${v.code}` : num(v.score);
    this.root.classList.toggle('held', !!v.paused);
    if (key === this.key) return;
    if (v.n && v.n !== was?.n) buzz(40);
    this.key = key;
    this.sheet.className = `sheet ${v.kind}`;
    this[v.kind]?.(v);
    this.sheet.scrollTop = 0;
    scrollTo(0, 0);
  }
  tick() {
    const c = $('.count', this.root);
    if (!this.until || !this.v || this.v.paused) return;
    const left = Math.max(0, this.until - performance.now());
    if (c) { c.textContent = Math.ceil(left / 1000); c.classList.toggle('low', left < 10000); }
    if (!left && !this.sent) { this.sent = true; this.auto(); }
  }
  auto() {                                   // time's up: send whatever is there
    if (this.v.kind === 'text') { const t = $('textarea', this.sheet)?.value.trim(); if (t) this.send({ text: t, auto: true }); }
    if (this.v.kind === 'draw') this.send({ art: this.art, auto: true });
    if (this.v.kind === 'pick' && this.picked?.size) this.send([...this.picked]);
  }
  oops(m) { if (m.n !== this.v?.n) return; const o = $('.oops', this.sheet); if (o) { o.textContent = m.text; o.hidden = false; buzz([30, 40, 30]); } this.busy(false); }
  busy(on) { for (const b of this.sheet.querySelectorAll('button.go')) b.disabled = on; }

  // ---------- views ----------
  wait(v) {
    this.sheet.innerHTML = `<div class="hold">${folk(v.folk, v.gain ? 'hop' : '')}<h1 class="${v.gain ? 'gain' : ''}">${esc(v.title)}</h1><p class="lead">${esc(v.text || '')}</p></div>
      <div class="toss"><p>Throw something at the TV</p><div>${TOSSES.map((t, i) => `<button data-toss="${i}" aria-label="${t.name}">${t.svg}</button>`).join('')}</div></div>`;
    if (v.gain) buzz(60);
  }
  text(v) {
    this.sheet.innerHTML = `<form><p class="meta"><span>${esc(v.top || '')}</span><b class="count"></b></p>
      ${v.letters ? `<h1 class="letters">${[...v.letters].map(c => `<b>${esc(c)}</b>`).join('')}</h1><label for="t">What does it stand for?</label>` : `<label for="t" class="q">${blank(v.q)}</label>`}
      <textarea id="t" rows="2" maxlength="${v.max}" placeholder="${esc(v.hint || '')}" autocomplete="off" autocapitalize="sentences" enterkeyhint="send"></textarea>
      <p class="left"></p><p class="oops" role="alert" hidden></p><button class="go">Send it</button>${v.help ? `<button type="button" class="alt" data-help>${esc(v.help)}</button>` : ''}</form>`;
    const t = $('textarea', this.sheet);
    t.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); this.submit(); } });
    this.typed();
    t.focus({ preventScroll: true });
  }
  typed() { const t = $('textarea', this.sheet), l = $('.left', this.sheet); if (t && l) { const n = t.maxLength - t.value.length; l.textContent = n <= 20 ? `${n} left` : ''; } }
  submit() {
    if (this.v?.kind === 'text') { this.busy(true); this.send({ text: $('textarea', this.sheet).value }); setTimeout(() => this.busy(false), 1500); }
  }
  pick(v) {
    this.picked = new Set();
    this.sheet.innerHTML = `<p class="meta"><span>${esc(v.note || '')}</span><b class="count"></b></p><h1 class="q">${blank(v.q)}</h1>
      <div class="opts${v.letters ? ' abcd' : ''}${v.options.some(o => o.folk !== undefined) ? ' faces' : ''}">${v.options.map((o, i) => `<button data-pick="${o.id}" ${o.mine ? 'disabled' : ''} aria-pressed="false">${v.letters ? `<i>${'ABCD'[i]}</i>` : ''}${o.folk !== undefined ? folk(o.folk) : ''}<span>${esc(o.label)}</span>${o.mine ? '<small>Yours</small>' : ''}</button>`).join('')}</div>
      <p class="oops" role="alert" hidden></p>${v.max > 1 ? '<button class="go" data-send disabled>Send my picks</button>' : ''}`;
  }
  draw(v) {
    this.art = [];
    this.pen = { c: 0, w: 0 };
    this.sheet.innerHTML = `<p class="meta"><span>Draw this</span><b class="count"></b></p><h1 class="q">${esc(v.q)}</h1>
      <canvas width="1000" height="1000" aria-label="Your napkin"></canvas>
      <div class="inks">${INKS.map((c, i) => `<button data-ink="${i}" style="--c:${c}" aria-label="${INK_NAMES[i]}" aria-pressed="${i === 0}"></button>`).join('')}</div>
      <div class="nibs">${['Thin', 'Medium', 'Fat'].map((t, i) => `<button data-nib="${i}" aria-pressed="${i === 0}">${t}</button>`).join('')}<button data-undo>Undo</button></div>
      <p class="oops" role="alert" hidden></p><button class="go" data-art>Hand it in</button>`;
    const c = $('canvas', this.sheet), g = c.getContext('2d');
    let line = null, id = null;
    const at = e => { const r = c.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 1000), Math.round((e.clientY - r.top) / r.height * 1000)].map(n => Math.min(1000, Math.max(0, n))); };
    c.addEventListener('pointerdown', e => {
      e.preventDefault();
      if (id !== null) return;
      id = e.pointerId;
      try { c.setPointerCapture(id); } catch { /* already gone */ }
      line = { ...this.pen, p: at(e) };
      this.art.push(line);
      stroke(g, line, 1000);
    });
    c.addEventListener('pointermove', e => {
      if (e.pointerId !== id || !line) return;
      for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
        const [x, y] = at(q), p = line.p, n = p.length;
        if (Math.hypot(x - p[n - 2], y - p[n - 1]) < 7) continue;
        p.push(x, y);
        stroke(g, { ...line, p: p.slice(-6) }, 1000);
      }
    });
    const up = e => { if (e.pointerId === id) { id = null; line = null; paint(c, this.art); } };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
  }
  lobby(v) {
    const mine = card();
    if (v.after && mine.last !== v.after.key + v.name) {            // one punch per finished game
      const row = v.after.rows[v.after.me];
      if (row) { mine.punches++; if (!v.after.me && v.after.rows.length > 1) mine.wins++; mine.best = Math.max(mine.best, row.score); mine.last = v.after.key + v.name; store.set('sc-card', mine); this.punched = true; }
    }
    const next = FOLKS.filter(f => f.at > mine.punches).sort((a, b) => a.at - b.at)[0], opened = this.punched && FOLKS.find(f => f.at === mine.punches);
    this.punched = false;
    const a = v.after, place = a && a.me >= 0 ? a.me : null;
    this.sheet.innerHTML = `
      ${a ? `<section class="won"><p class="topic">${esc(a.game)}</p><h1>${place === 0 ? 'You won!' : place === null ? `${esc(a.rows[0]?.name)} won` : `You came in ${['', '2nd', '3rd'][place] || `${place + 1}th`}`}</h1>
        <p class="lead">${place === null ? '' : `${num(a.rows[place].score)} points.`} ${place ? `${esc(a.rows[0].name)} won with ${num(a.rows[0].score)}.` : ''}</p>
        <button class="alt" data-save>Save tonight’s placemat</button></section>` : ''}
      ${opened ? `<p class="new">${folk(FOLKS.indexOf(opened))}<span>Your card opened up <b>${opened.name}</b>. Pick it below.</span></p>` : ''}
      ${v.boss ? `<section><h2>${a ? 'What’s next?' : 'You pick the game'}</h2><ul class="games">${[...GAMES, COURSE].map(g => `<li><button data-game="${g.id}" ${v.here < g.min ? 'disabled' : ''}><b>${g.name}</b><span>${v.here < g.min ? `Needs ${g.min} people` : `About ${g.mins} minutes`}</span><small>${g.pitch}</small></button></li>`).join('')}</ul>
        <p class="sets"><button data-set="slow" aria-pressed="${v.set.slow}">Longer timers</button><button data-set="aloud" aria-pressed="${v.set.aloud}">Read prompts aloud</button></p></section>`
    : `<section class="hold"><h2>${a ? '' : 'You’re in. '}${esc(v.leader || 'Someone')} picks the game.</h2><p class="lead">${v.here} at the table. Keep this page open.</p></section>`}
      <section><h2>Who are you tonight?</h2><form class="name"><label for="n">Name</label><input id="n" maxlength="12" value="${esc(v.name)}" autocomplete="off"><button type="button" class="alt" data-name>Change</button></form>
        <div class="faces">${FOLKS.map((f, i) => { const shut = f.at > mine.punches && i !== v.folk, gone = v.taken.includes(i); return `<button data-folk="${i}" aria-pressed="${i === v.folk}" ${shut || gone ? 'disabled' : ''}>${folk(i)}<span>${shut ? `${f.at} games` : gone ? 'Taken' : f.name}</span></button>`; }).join('')}</div></section>
      <section class="punch"><h2>Your punch card</h2><p class="holes" aria-label="${mine.punches} games played">${Array.from({ length: 15 }, (_, i) => `<i class="${i < mine.punches ? 'on' : ''}"></i>`).join('')}</p>
        <p>${mine.punches} ${mine.punches === 1 ? 'game' : 'games'} played, ${mine.wins} won${mine.best ? `. Best score ${num(mine.best)}` : ''}. ${next ? `${next.at - mine.punches} more to open up ${next.name}.` : 'Full card. The whole tray is yours.'}</p></section>`;
  }

  // ---------- taps ----------
  async click(e) {
    const b = e.target.closest('button');
    if (!b || !this.v) return;
    const d = b.dataset, v = this.v;
    if (d.pick !== undefined) {
      const id = +d.pick;
      if (v.max > 1) {
        if (this.picked.has(id)) this.picked.delete(id); else { if (this.picked.size >= v.max) this.picked.delete([...this.picked][0]); this.picked.add(id); }
        for (const x of this.sheet.querySelectorAll('[data-pick]')) x.setAttribute('aria-pressed', this.picked.has(+x.dataset.pick));
        $('[data-send]', this.sheet).disabled = !this.picked.size;
      } else { for (const x of this.sheet.querySelectorAll('[data-pick]')) x.setAttribute('aria-pressed', x === b); this.send(id); }
      buzz(15);
    } else if ('send' in d) this.send([...this.picked]);
    else if ('help' in d) this.send({ help: true });
    else if ('art' in d) { if (this.art.length) { this.busy(true); this.send({ art: this.art }); setTimeout(() => this.busy(false), 2000); } else this.oops({ n: v.n, text: 'Draw something first.' }); }
    else if (d.ink) { this.pen.c = +d.ink; if (this.pen.c === 6 && this.pen.w < 1) this.pen.w = 2; else if (this.pen.c !== 6 && this.pen.w === 2 && this.wiped) this.pen.w = 0; this.wiped = this.pen.c === 6; this.pens(); }
    else if (d.nib) { this.pen.w = +d.nib; this.wiped = false; this.pens(); }
    else if ('undo' in d) { this.art.pop(); paint($('canvas', this.sheet), this.art); }
    else if (d.toss) { this.net.send({ t: 'toss', what: +d.toss }); b.classList.remove('went'); void b.offsetWidth; b.classList.add('went'); buzz(10); }
    else if (d.game) this.net.send({ t: 'start', game: d.game });
    else if (d.set) this.net.send({ t: 'set', key: d.set, on: b.getAttribute('aria-pressed') !== 'true' });
    else if (d.folk) { store.set('sc-folk', +d.folk); this.net.send({ t: 'me', folk: +d.folk }); }
    else if ('name' in d) { const n = $('#n', this.sheet).value.trim(); if (n) { store.set('sc-name', n); this.net.send({ t: 'me', name: n }); } }
    else if ('save' in d) this.save(b);
  }
  pens() {
    for (const x of this.sheet.querySelectorAll('[data-ink]')) x.setAttribute('aria-pressed', +x.dataset.ink === this.pen.c);
    for (const x of this.sheet.querySelectorAll('[data-nib]')) x.setAttribute('aria-pressed', +x.dataset.nib === this.pen.w);
  }
  async save(b) {
    b.disabled = true;
    const blob = await souvenir(this.v.after), file = new File([blob], 'supper-club.png', { type: 'image/png' });
    b.disabled = false;
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
}
