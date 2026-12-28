// Everything on the big screen.
import { Host, Stop, MAX } from './host.js';
import { GAMES, COURSE } from './games.js';
import { folk, TOSSES } from './folks.js';
import { qrSvg } from './qr.js';
import { paint } from './art.js';
import { esc, num } from './text.js';
import * as sound from './sound.js';

const $ = (s, el = document) => el.querySelector(s);
const HOME = location.host.replace(/^www\./, '') + location.pathname.replace(/index\.html$/, '').replace(/\/$/, '');
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export class TV {
  constructor(root) {
    document.body.dataset.mode = 'tv';
    root.innerHTML = `
      <header class="bar">
        <a class="mark" href="./">Supper Club</a>
        <div class="join" hidden><div class="qrbox"></div><p>Join at <b>${esc(HOME)}</b><br>with code <strong class="code"></strong></p></div>
        <div class="tools">
          <button data-do="pause" class="ingame">Pause</button><button data-do="skip" class="ingame">Skip</button><button data-do="end" class="ingame">End game</button>
          <button data-do="sound"></button><button data-do="full">Full screen</button>
        </div>
      </header>
      <main class="mat"><div class="stage" aria-live="polite"></div><div class="candle" hidden><b></b></div></main>
      <footer class="seats"></footer>
      <div class="air" aria-hidden="true"></div>
      <div class="paused" hidden><h2>Paused</h2><p>Go get the pizza.</p><button data-do="pause" class="go">Keep playing</button></div>`;
    this.root = root;
    this.stage = $('.stage', root);
    this.candle = $('.candle', root);
    this.menu = true;
    this.h = new Host({
      ready: () => { this.trouble = ''; const u = `${location.origin}${location.pathname}#${this.h.code}`; $('.qrbox', root).innerHTML = qrSvg(u); $('.join .code', root).textContent = this.h.code; if (this.menu) this.lobby(); },
      offline: why => { this.trouble = why; if (this.menu) this.lobby(); },
      change: () => this.refresh(),
      join: (p, fresh) => { if (fresh) sound.sting('join'); },
      clock: (left, total) => this.clock(left, total),
      asking: () => sound.play('think'),
      answered: p => { sound.sting('lock'); $(`[data-seat="${p.id}"]`)?.classList.add('done'); },
      toss: (p, what) => this.toss(p, what),
      start: id => this.start(id),
    });
    Object.assign(this.h, { tv: this, board: t => this.board(t), album: [] });
    root.addEventListener('click', e => {
      sound.wake();
      const b = e.target.closest('[data-do], [data-game], [data-set], [data-kick]');
      if (!b) return;
      if (b.dataset.game) this.start(b.dataset.game);
      else if (b.dataset.set) this.h.setting(b.dataset.set, b.getAttribute('aria-pressed') !== 'true');
      else if (b.dataset.kick) this.kick(+b.dataset.kick);
      else this[b.dataset.do]();
    });
    addEventListener('keydown', e => {
      if (e.target.closest?.('button, a, input') && (e.key === ' ' || e.key === 'Enter')) return;
      if (e.key === ' ' && this.h.run) { e.preventDefault(); this.pause(); } else if (e.key === 'f') this.full(); else if (e.key === 'm') this.sound();
    });
    let idle;
    const seen = () => { root.classList.remove('quiet'); clearTimeout(idle); idle = setTimeout(() => root.classList.add('quiet'), 4000); };
    for (const t of ['pointermove', 'keydown', 'pointerdown']) addEventListener(t, seen, { passive: true });
    addEventListener('resize', () => this.fit());
    addEventListener('beforeunload', e => { if (this.h.run) e.preventDefault(); });
    seen();
    this.awake();
    document.addEventListener('visibilitychange', () => document.hidden || this.awake());
    this.lobby();
    this.refresh();
    sound.play('lobby');
  }
  async awake() { try { this.lock = await navigator.wakeLock?.request('screen'); } catch { /* fine */ } }

  // ---------- controls ----------
  pause() { this.h.pause(); }
  skip() { speechSynthesis?.cancel(); this.h.skip(); }
  end() { this.h.stop(); }
  sound() { sound.wake(); sound.mute(!sound.muted()); if (!sound.muted()) sound.play(this.h.run ? 'think' : 'lobby'); this.refresh(); }
  full() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  home() { this.h.after = null; this.h.changed(); this.lobby(); }
  kick(id) { const p = this.h.get(id); if (p && !this.h.run && (this.sure === id || !p.on)) this.h.remove(id); else if (p && !this.h.run) { this.sure = id; this.refresh(); setTimeout(() => { this.sure = 0; this.refresh(); }, 3500); } }

  // ---------- the frame around the stage ----------
  refresh() {
    const h = this.h, live = !!h.run;
    if (!h.set) return;
    this.root.classList.toggle('live', live);
    $('.join', this.root).hidden = !live || !h.code;
    for (const b of this.root.querySelectorAll('.ingame')) b.hidden = !live;
    $('[data-do=sound]', this.root).textContent = sound.muted() ? 'Sound on' : 'Sound off';
    $('.paused', this.root).hidden = !h.paused;
    const top = Math.max(...h.people.map(p => p.score));
    $('.seats', this.root).innerHTML = h.people.length ? h.people.map(p => {
      const s = h.step, wait = s && s.who.has(p.id), done = wait && s.done.has(p.id);
      return `<button class="seat${p.on ? '' : ' off'}${wait ? ' asked' : ''}${done ? ' done' : ''}" data-seat="${p.id}" ${live ? 'tabindex="-1"' : `data-kick="${p.id}" title="Free up this seat"`}>
        ${folk(p.folk)}<b>${esc(p.name)}</b><small>${this.sure === p.id ? 'Press again to remove' : !p.on ? 'Away' : live ? num(p.score) + (top && p.score === top ? ', first' : '') : p.wins ? `${p.wins} ${p.wins === 1 ? 'win' : 'wins'} tonight` : 'Ready'}</small></button>`;
    }).join('') : '<p>Nobody at the table yet. Scan the code with your phone to take a seat.</p>';
    if (this.menu) this.lobby(true);
  }
  clock(left, total) {
    const c = this.candle;
    if (left === null) { c.hidden = true; this.sec = null; return; }
    const s = Math.ceil(left / 1000);
    c.hidden = false;
    c.style.setProperty('--p', (left / total * 100).toFixed(1) + '%');
    if (s !== this.sec) { this.sec = s; c.firstChild.textContent = s; c.classList.toggle('low', s <= 5); if (s <= 5 && s > 0) sound.sting('tick'); }
  }
  toss(p, what) {
    const seat = $(`[data-seat="${p.id}"]`), box = $('.air', this.root);
    if (!seat || box.children.length > 24) return;
    const r = seat.getBoundingClientRect(), d = document.createElement('i'), x = innerWidth * (0.15 + Math.random() * 0.7), y = innerHeight * (0.22 + Math.random() * 0.4);
    d.innerHTML = TOSSES[what].svg;
    box.append(d);
    sound.sting('toss');
    const a = [r.left + r.width / 2, r.top], turn = (Math.random() - 0.5) * 900;
    const go = d.animate(still() ? [{ transform: `translate(${x}px, ${y}px)`, opacity: 1 }, { transform: `translate(${x}px, ${y}px)`, opacity: 0 }] : [
      { transform: `translate(${a[0]}px, ${a[1]}px) scale(.5)`, easing: 'cubic-bezier(.2,.6,.5,1)' },
      { transform: `translate(${(a[0] + x) / 2}px, ${Math.min(a[1], y) - 90}px) rotate(${turn / 2}deg) scale(1.25)`, offset: 0.24, easing: 'cubic-bezier(.5,0,.8,.5)' },
      { transform: `translate(${x}px, ${y}px) rotate(${turn}deg) scale(1.1, .8)`, offset: 0.36 },
      { transform: `translate(${x}px, ${y}px) rotate(${turn}deg)`, offset: 0.42 },
      { transform: `translate(${x}px, ${y + 14}px) rotate(${turn}deg)`, offset: 0.7, opacity: 1, easing: 'ease-in' },
      { transform: `translate(${x}px, ${innerHeight + 60}px) rotate(${turn + 40}deg)`, opacity: 1 }], { duration: 1900 });
    go.onfinish = () => d.remove();
  }

  // ---------- the menu ----------
  lobby(quiet) {
    const h = this.h, n = h.here.length;
    this.menu = true;
    if (h.after) return quiet ? 0 : this.podium();
    document.body.dataset.mat = 'teal';
    const html = `<div class="menu"><div class="come">
        ${h.code ? `<h1>Grab your phone</h1><div class="qrbig">${$('.qrbox', this.root).innerHTML}</div><p>Scan this, or go to <b>${esc(HOME)}</b> and type</p><strong class="code">${h.code}</strong>`
    : `<h1>Setting the table</h1><p>${esc(this.trouble || 'Getting you a room code.')}</p>`}
      </div><div class="card"><h2>Tonight’s menu</h2><ul>${[...GAMES, COURSE].map(g => `<li><button data-game="${g.id}" ${n < g.min ? 'disabled' : ''} class="${g.id === 'course' ? 'course' : ''}"><b>${g.name}</b><i></i><span>${n < g.min ? `needs ${g.min}` : `${g.mins} min`}</span><small>${g.pitch}</small></button></li>`).join('')}</ul>
        <p class="opts"><button data-set="slow" aria-pressed="${h.set.slow}">Longer timers</button><button data-set="aloud" aria-pressed="${h.set.aloud}">Read prompts aloud</button></p>
        <p class="who">${n ? `${esc(h.leader.name)} can start a game from their phone, or press one here.` : 'Up to ten people. One phone each.'}</p></div></div>`;
    if (html === this.last) return;
    const at = document.activeElement?.dataset?.game || document.activeElement?.dataset?.set;
    this.last = html;
    this.set('lobby', html);
    if (at) $(`[data-game="${at}"], [data-set="${at}"]`, this.stage)?.focus();
    if (!quiet) sound.play('lobby');
  }

  async start(id) {
    const h = this.h, all = [...GAMES, COURSE], g = all.find(x => x.id === id);
    if (!g || h.run || h.here.length < g.min) return;
    sound.wake();
    this.menu = false; this.last = null;
    h.run = { id }; h.after = null; h.album.length = 0;
    for (const p of h.people) p.score = p.gain = 0;
    h.tell({ title: g.name, text: 'Here we go.' });
    h.on.change();
    try {
      const list = g.parts ? g.parts.map(k => GAMES.find(x => x.id === k)) : [g];
      for (const [i, part] of list.entries()) {
        document.body.dataset.mat = h.run.mat = part.color;
        await this.card(part.name, g.parts ? `${['First course', 'Second course', 'Dessert'][i]}. ${part.how}` : part.how, part.art);
        await part.play(h, { short: !!g.parts });
        if (i < list.length - 1) await this.board('So far tonight');
      }
      this.finish(g);
    } catch (e) {
      if (!(e instanceof Stop)) { console.error(e); this.trouble = 'Something went wrong in that game. Try another.'; h.stop(); }
      this.clock(null);
      speechSynthesis?.cancel();
      h.changed();
      this.lobby();
    }
  }

  finish(g) {
    const h = this.h, rows = [...h.people].sort((a, b) => b.score - a.score).map(p => ({ id: p.id, name: p.name, folk: p.folk, score: p.score }));
    const best = rows[0]?.score || 0;
    for (const p of h.people) { p.total += p.score; if (best && p.score === best && h.people.length > 1) p.wins++; }
    const album = [...h.album].sort((a, b) => b.score - a.score), pick = [...album.filter(a => a.kind === 'line').slice(0, 5), ...album.filter(a => a.kind === 'art').slice(0, 2)];
    h.run = null;
    h.after = { game: g.name, id: g.id, rows, album: pick, key: Date.now() };
    h.save();
    h.changed();
    this.podium();
    sound.sting('win');
    setTimeout(() => this.h.run || sound.play('lobby'), 2600);
  }
  podium() {
    const { rows, album, game } = this.h.after, line = album.find(a => a.kind === 'line'), art = album.find(a => a.kind === 'art'), max = Math.max(1, rows[0]?.score || 1);
    document.body.dataset.mat = 'teal';
    this.menu = true; this.last = null;
    this.set('podium', `<div class="pod">${rows.slice(0, 3).map((r, i) => `<figure class="p${i + 1}" style="--h:${(0.35 + 0.65 * r.score / max).toFixed(2)}">${folk(r.folk)}<figcaption><b>${esc(r.name)}</b><span>${num(r.score)}</span></figcaption></figure>`).join('')}</div>
      <div class="side"><p class="topic">${esc(game)}</p><h2 class="big">${esc(rows[0]?.name || 'Nobody')} wins</h2>
      ${art ? '<div class="napkin small"><canvas width="500" height="500"></canvas></div>' : ''}
      ${line ? `<blockquote><small>${esc(line.q.replace(/_{2,}/, '…'))}</small><p>${esc(line.text)}</p><cite>${esc(line.by)}${line.tag ? `. ${esc(line.tag)}` : ''}</cite></blockquote>` : ''}
      <p class="row"><button class="go" data-game="${this.h.after.id}">Play it again</button><button class="alt" data-do="home">Back to the menu</button></p><p class="sub">Tonight’s placemat is on your phone to save.</p></div>`);
    if (art) paint($('canvas', this.stage), art.art, 1800);
  }

  // ---------- what the games use ----------
  set(cls, html) {
    this.stage.className = `stage ${cls}`;
    this.stage.innerHTML = html;
    this.fit();
  }
  scene(cls, html) { this.set(cls, html); this.h.on.change(); }
  fit() {
    const s = this.stage;
    let k = 1;
    s.classList.add('fitting');          // entrances would throw off the measuring
    s.style.setProperty('--k', 1);
    while (k > 0.45 && (s.scrollHeight > s.clientHeight + 2 || s.scrollWidth > s.clientWidth + 2)) s.style.setProperty('--k', k = +(k - 0.05).toFixed(2));
    s.classList.remove('fitting');
  }
  async card(title, sub, art) {
    sound.play(null);
    sound.sting('card');
    this.h.tell({ title, text: sub });
    this.scene('title', `${art === undefined ? '' : folk(art)}<h1>${esc(title)}</h1><p>${esc(sub)}</p>`);
    this.say(`${title}. ${sub}`);
    await this.h.sleep(3600);
  }
  async board(title) {
    const rows = [...this.h.people].sort((a, b) => b.score - a.score), max = Math.max(1, rows[0]?.score || 1);
    if (rows.length < 2) return;
    sound.play('lobby');
    this.h.tell(p => ({ title: ['1st', '2nd', '3rd'][rows.indexOf(p)] || `${rows.indexOf(p) + 1}th`, text: `${num(p.score)} points so far` }));
    this.scene('board', `<h2 class="big">${esc(title)}</h2><ol>${rows.map((p, i) => `<li style="--i:${i};--w:${(p.score / max * 100).toFixed(1)}%">${folk(p.folk)}<b>${esc(p.name)}</b><span><i></i></span><em>${num(p.score)}</em></li>`).join('')}</ol>`);
    await this.h.sleep(5200);
  }
  slip(i, sel = '.slip') { return $(`${sel}[data-i="${i}"], .slip[data-i="${i}"], figure[data-i="${i}"]`, this.stage) || document.createElement('i'); }
  focus(i) { for (const s of this.stage.querySelectorAll('.slip')) s.classList.toggle('dim', s.dataset.i !== String(i) && !s.classList.contains('lie')); this.slip(i).classList.remove('dim'); }
  by(i, html) { const b = $('.by', this.slip(i)); if (b) b.innerHTML = html; }
  fans(i, people) { const f = $('.fans', this.slip(i)); if (f) f.innerHTML = people.map((p, k) => `<span style="--d:${k}">${folk(p.folk)}</span>`).join(''); }
  points(i, n) { if (n) this.tag(i, `+${num(n)}`, 'worth'); }
  stamp(i, text) { this.tag(i, text, 'stamp'); }
  tag(i, text, cls) { const s = this.slip(i), d = document.createElement('div'); s.querySelector(`.${cls}`)?.remove(); d.className = cls; d.textContent = text; s.append(d); }
  sting(n) { sound.play(null); sound.sting(n); }
  say(text) {
    if (!this.h.set.aloud || sound.muted() || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 1.02;
    speechSynthesis.speak(u);
  }
  draw(art, ms) { const c = $('canvas', this.stage); if (c) paint(c, art, still() ? 0 : ms); }
  async spin(pool, winner, h) {
    const reel = $('.reel', this.stage), names = [];
    while (names.length < 30) names.push(...pool);
    names.length = 30;
    names.sort(() => Math.random() - 0.5);
    names.push(winner);
    reel.innerHTML = names.map(p => `<div>${folk(p.folk)}<b>${esc(p.name)}</b></div>`).join('');
    const drop = reel.lastChild.getBoundingClientRect().top - reel.firstChild.getBoundingClientRect().top;
    reel.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${-drop}px)` }], { duration: still() ? 1 : 4200, easing: 'cubic-bezier(.12,.7,.12,1)', fill: 'forwards' });
    for (let i = 0; i < 9; i++) { this.sting('tick'); await h.sleep(170 + i * 75); }
    await h.sleep(500);
    $('.drum', this.stage)?.classList.add('win');
  }
}
export { MAX };
