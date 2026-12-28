// Settle in: the shop as a backdrop. Hides the buttons, fills the screen, keeps it awake and drifts slowly round the
// room. Also the ready-made scenes, the focus timer, the sleep timer and the clock.
import { clamp, damp, lerp } from './kit.js';

const $ = (id) => document.getElementById(id);
const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };

export const SCENES = [
  { id: 'read', name: 'Rainy read', sub: 'Rain on the glass, soft piano and a good book', sky: 'rain', area: 'fire', music: 'piano', book: true },
  { id: 'focus', name: 'Deep focus', sub: 'Lo-fi under the stars, with a 25-minute timer', sky: 'stars', area: 'window', music: 'lofi', drink: 'latte', timer: '25' },
  { id: 'snow', name: 'Snowed in', sub: 'Slow snow, guitar and hot cocoa', sky: 'snow', area: 'fire', music: 'quiet', drink: 'cocoa' },
  { id: 'cafe', name: 'Busy café', sub: 'Golden light, café jazz and quiet chatter', sky: 'sunset', area: 'table', music: 'cafe', drink: 'latte', crowd: 0.55 },
  { id: 'late', name: 'Closing time', sub: 'Lamps off, the live trio still playing', sky: 'stars', area: 'fire', music: 'jazz', drink: 'chai', lamps: false },
  { id: 'hush', name: 'Just the fire', sub: 'No music, only crackle and rain', sky: 'rain', area: 'fire', music: null, book: true, only: 'embers' },
];

// Where the camera drifts: what it looks at, then turn, tilt and distance, each from one value to another
const SHOTS = [
  { id: 'hearth', t: [-1.5, 0.95, -2.5], yaw: [0.2, 0.06], pitch: [0.17, 0.14], dist: [4.7, 3.9] },
  { id: 'pane', t: [3.1, 1.35, -3.3], yaw: [-0.3, -0.12], pitch: [0.07, 0.06], dist: [3.7, 3.1] },
  { id: 'embers', t: [-1.5, 0.62, -3.5], yaw: [-0.12, 0.08], pitch: [0.1, 0.08], dist: [2.5, 2.15] },
  { id: 'room', t: [0.5, 1.12, -1.7], yaw: [0.12, -0.08], pitch: [0.34, 0.33], dist: [7.6, 7.1] },
  { id: 'radio', t: [0.75, 1.12, -3.5], yaw: [-0.32, -0.16], pitch: [0.09, 0.08], dist: [2.3, 1.95] },
  { id: 'counter', t: [-3.9, 1.12, 0.1], yaw: [0.98, 0.82], pitch: [0.17, 0.15], dist: [4.0, 3.5] },
  { id: 'table', t: [2.75, 0.95, 0.4], yaw: [0.26, 0.08], pitch: [0.2, 0.17], dist: [3.9, 3.4] },
];
const LONG = 48, DIP = 1.5; // seconds on each view, and the fade between them
const TIMERS = { 25: [25, 5], 50: [50, 10] };

export function makeSettle({ S, save, snd, still, hint, close, apply, restore }) {
  const body = document.body, A = { on: false, asleep: false, scene: null };
  let shot = 0, at = 0, dipped = false, lock = null, peek = 0, sleepAt = 0, faded = false, T = null, nudge = 0;
  S.set = { cam: 'tour', clock: true, dim: 0, ...(S.set || {}) }; if (!['tour', 'stay'].includes(S.set.cam)) S.set.cam = 'tour'; S.set.dim = clamp(+S.set.dim || 0, 0, 0.75);
  const list = () => (A.scene?.only ? SHOTS.filter((s) => s.id === A.scene.only) : SHOTS);

  // ----- keeping the screen on, and filling it -----
  async function awake(on) { try { if (on && !lock && !document.hidden) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); if (!A.on) awake(false); } else if (!on && lock) { const l = lock; lock = null; await l.release(); } } catch { lock = null; } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && A.on && !A.asleep) awake(true); });
  const full = () => document.fullscreenElement || document.webkitFullscreenElement;
  const fill = () => { const d = document.documentElement; try { (d.requestFullscreen?.({ navigationUI: 'hide' }) ?? d.webkitRequestFullscreen?.())?.catch?.(() => {}); } catch { /* phones may refuse */ } };
  const unfill = () => { if (full()) try { (document.exitFullscreen?.() ?? document.webkitExitFullscreen?.())?.catch?.(() => {}); } catch { /* already out */ } };
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { if (!full() && A.on && A.filled) leave(); A.filled = !!full(); });

  // ----- in and out -----
  function enter(scene = null) {
    if (scene) { if (A.scene) restore(A.scene); A.scene = scene; apply(scene); if (scene.timer) focus(scene.timer); }
    close(); snd.start(); A.on = true; at = 0; dipped = false; const L = list(); shot = Math.max(0, L.findIndex((s) => s.id === { window: 'pane', table: 'table' }[scene?.area])); body.classList.add('amb'); $('veil').classList.remove('dip');
    fill(); awake(true); peeked(5); paint(); song();
  }
  function leave() { if (!A.on) return; A.on = false; A.filled = false; body.classList.remove('amb', 'show'); $('veil').classList.remove('dip'); unfill(); awake(false); if (A.scene) { restore(A.scene); A.scene = null; } A.left?.(); paint(); }
  function peeked(s = 4) { body.classList.add('show'); clearTimeout(peek); peek = setTimeout(() => { if ($('amb').contains(document.activeElement) && A.keys) return peeked(4); body.classList.remove('show'); }, s * 1000); }
  A.enter = enter; A.leave = leave; A.peek = () => A.on && peeked();

  // ----- the camera -----
  A.shoot = (t, dt, cam, camera, portrait) => {
    const L = list(), s = L[shot % L.length]; at += dt; const k = clamp(at / LONG), e = still ? 0.5 : k * k * (3 - 2 * k), swing = L.length === 1 ? 0.5 - 0.5 * Math.cos(at * 0.045) : e, m = still ? 0.5 : swing;
    if (L.length > 1) { if (!dipped && at > LONG - DIP) { dipped = true; $('veil').classList.add('dip'); } if (at > LONG) { at = 0; dipped = false; shot = (shot + 1) % L.length; $('veil').classList.remove('dip'); } }
    const y = lerp(...s.yaw, m), p = lerp(...s.pitch, m), d = lerp(...s.dist, m) * lerp(1, 1.12, portrait - 1);
    camera.position.set(s.t[0] + d * Math.sin(y) * Math.cos(p), Math.max(0.15, s.t[1] + d * Math.sin(p)), s.t[2] + d * Math.cos(y) * Math.cos(p)); cam.t.set(...s.t); cam.yaw = y; cam.pitch = p; cam.dist = d;
  };
  A.touring = () => A.on && S.set.cam === 'tour';
  A.jump = (id) => { shot = SHOTS.findIndex((s) => s.id === id); at = 0; dipped = false; }; // for testing

  // ----- the punch card: one stamp for every focus block you finish -----
  const CARD = 'ember-oat-card', dayNo = (d = new Date()) => Math.floor((d - d.getTimezoneOffset() * 60000) / 864e5);
  const card = (() => { try { return Object.assign({ stamps: 0, days: {} }, JSON.parse(localStorage.getItem(CARD) || '{}')); } catch { return { stamps: 0, days: {} }; } })();
  const long = (m) => (m < 60 ? `${m} min` : `${m / 60 | 0} hr${m % 60 ? ` ${m % 60} min` : ''}`);
  function stamp(min) {
    const n = dayNo(); card.stamps++; card.days[n] = (card.days[n] || 0) + min;
    for (const k in card.days) if (k < n - 60) delete card.days[k];
    try { localStorage.setItem(CARD, JSON.stringify(card)); } catch { /* private window */ }
    drawCard();
    return card.stamps % 10 ? '' : ' Your punch card is full. The next drink is on the house.';
  }
  function drawCard() {
    const n = dayNo(), week = Array.from({ length: 7 }, (_, i) => card.days[n - 6 + i] || 0), sum = week.reduce((a, b) => a + b, 0), full = card.stamps / 10 | 0, on = card.stamps % 10;
    let run = 0; for (let d = card.days[n] ? n : n - 1; card.days[d]; d--) run++;
    $('cardText').textContent = !card.stamps ? 'Finish a focus block and it gets stamped here. Ten fills the card.' : [`Today: ${long(card.days[n] || 0)}.`, `Past week: ${long(sum)}.`, run > 1 ? `${run} days in a row.` : '', full ? `${full} full card${full > 1 ? 's' : ''}.` : ''].filter(Boolean).join(' ');
    $('stamps').replaceChildren(...Array.from({ length: 10 }, (_, i) => el('i', { className: i < on ? 'on' : '' })));
    $('stamps').setAttribute('aria-label', `${on} of 10 stamps`);
  }
  A.stamp = stamp;

  // ----- focus timer -----
  function focus(kind) { T = TIMERS[kind] ? { kind, rest: false, end: Date.now() + TIMERS[kind][0] * 60000, done: 0 } : null; if (T) say(`Focus for ${TIMERS[kind][0]} minutes`); paint(); tick(); }
  const mmss = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };
  const label = () => (T ? `${T.rest ? 'Break' : 'Focus'} ${mmss(T.end - Date.now())}` : '');
  A.focus = focus; A.timer = () => T;

  // ----- sleep timer -----
  function sleepIn(min) { sleepAt = min ? Date.now() + min * 60000 : 0; if (faded) { faded = false; snd.fade(1, 1); } paint(); if (min) say(`Closing up at ${clockText(new Date(sleepAt))}`); }
  function nod() { A.asleep = true; sleepAt = 0; snd.stop(); body.classList.add('night'); awake(false); T = null; paint(); }
  A.stir = () => { if (!A.asleep) return false; A.asleep = false; faded = false; body.classList.remove('night'); snd.fade(1, 2); if (A.on) awake(true); return true; };
  A.sleepIn = sleepIn; A.sleepAt = (v) => (v === undefined ? sleepAt : (sleepAt = v));

  // ----- words on screen -----
  const clockText = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  let sayT = 0; function say(m, s = 6) { if (!A.on) return hint(m, s); $('ambSay').textContent = m; body.classList.add('says'); clearTimeout(sayT); sayT = setTimeout(() => body.classList.remove('says'), s * 1000); }
  A.say = say;
  function song() { const c = snd.current(), r = snd.radio; $('ambSong').textContent = c && r.on ? `${c[1]}${c[0] ? ', ' + c[2] : ''}` : 'No music'; $('ambPlay').textContent = r.on ? 'Pause music' : 'Play music'; if (A.on && r.on && c && !r.busy && song.was !== c[1]) { song.was = c[1]; body.classList.add('newsong'); clearTimeout(song.t); song.t = setTimeout(() => body.classList.remove('newsong'), 9000); } }
  A.song = song;
  function tick() {
    const now = Date.now(), d = new Date();
    if (T && now >= T.end) { const [w, r] = TIMERS[T.kind]; let more = ''; if (!T.rest) { T.done++; more = stamp(w); } T.rest = !T.rest; T.end = now + (T.rest ? r : w) * 60000; snd.chime(); say(T.rest ? `Time for a ${r}-minute break. That's ${T.done} done.${more}` : 'Back to it', 10); A.phase?.(T.rest); }
    if (sleepAt) { if (!faded && now > sleepAt - 45000) { faded = true; snd.fade(0.0001, Math.max(1, (sleepAt - now) / 1000)); } if (now >= sleepAt) nod(); }
    const l = label(); $('settleT').textContent = l || 'Settle in'; $('ambTimer').textContent = l; $('ambTimer').hidden = !l; $('ambClock').textContent = clockText(d); document.title = l ? `${l} · Ember & Oat` : 'Ember & Oat coffee shop';
    // Nudge the words about so they never burn into a TV
    const n = d.getMinutes() / 2 | 0; if (n !== nudge) { nudge = n; $('ambInfo').style.transform = `translate(${(n * 7 % 5) * 9}px,${-(n * 3 % 4) * 9}px)`; }
    A.minute?.(d);
  }
  setInterval(tick, 500);

  // ----- the panel -----
  for (const sc of SCENES) $('scenes').append(el('button', { className: 'card', onclick: () => enter(sc) }, el('b', { textContent: sc.name }), el('small', { textContent: sc.sub })));
  $('asis').onclick = () => enter(); $('settleOpen').title = 'Hide the buttons and enjoy the room';
  const pickers = [];
  function picker(name, opts, get, set) { const row = el('div', { className: 'opt' }, el('span', { textContent: name })), g = el('div', { className: 'seg' }); g.setAttribute('role', 'group'); g.setAttribute('aria-label', name); const bs = opts.map(([v, t]) => { const b = el('button', { textContent: t, onclick: () => { set(v); paint(); } }); b.v = v; g.append(b); return b; }); row.append(g); $('opts').append(row); pickers.push(() => bs.forEach((b) => b.setAttribute('aria-pressed', b.v === get()))); }
  let mins = 0;
  picker('Focus timer', [['', 'Off'], ['25', '25 on, 5 off'], ['50', '50 on, 10 off']], () => T?.kind || '', focus);
  picker('Close up after', [[0, 'Never'], [30, '30 min'], [60, '1 hour'], [120, '2 hours']], () => (sleepAt ? mins : 0), (v) => { mins = v; sleepIn(v); });
  picker('Camera', [['tour', 'Drift around'], ['stay', 'Stay put']], () => S.set.cam, (v) => { S.set.cam = v; save(); });
  picker('Clock', [[true, 'Show'], [false, 'Hide']], () => S.set.clock, (v) => { S.set.clock = v; save(); });
  { const r = el('input', { type: 'range', id: 'dimR', min: 0, max: 75, value: S.set.dim * 100 }), go = () => { S.set.dim = r.value / 100; $('dim').style.opacity = S.set.dim; r.style.setProperty('--v', r.value / 0.75 + '%'); }; r.oninput = () => { go(); save(); }; go(); $('opts').append(el('label', { className: 'opt' }, el('span', { textContent: 'Dim the picture' }), r)); }
  function paint() { pickers.forEach((f) => f()); body.classList.toggle('clock', S.set.clock); }
  $('ambBack').onclick = leave; $('ambPlay').onclick = () => (snd.radio.on ? snd.stop() : snd.play()); $('ambNext').onclick = () => snd.next();
  $('ambView').onclick = () => { if (S.set.cam !== 'tour') { S.set.cam = 'tour'; save(); paint(); at = 0; return; } if (list().length > 1) at = Math.max(at, LONG - DIP); };
  drawCard(); paint(); tick();
  return A;
}

// Arrow keys and OK on a TV remote: move to the nearest control in that direction.
export function steer(e, scope) {
  const all = scope.flatMap((s) => [...document.querySelectorAll(s)]).filter((b) => b.offsetParent !== null && !b.disabled), now = document.activeElement, dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (!dir || !all.length) return false; if (!all.includes(now)) { all[0].focus(); return true; }
  if (now.type === 'range' && dir[0]) return 'native';
  const a = now.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best = null, bd = 1e9;
  for (const b of all) { if (b === now) continue; const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - ax, dy = r.top + r.height / 2 - ay, along = dx * dir[0] + dy * dir[1]; if (along < 6 || (dir[0] && (r.top > a.bottom - 6 || r.bottom < a.top + 6))) continue; // sideways stays in its row
    const gap = dir[0] ? Math.max(0, r.top - a.bottom, a.top - r.bottom) + Math.abs(dy) * 0.3 : Math.max(0, r.left - a.right, a.left - r.right) + Math.abs(dx) * 0.3, d = along + gap * 3; if (d < bd) { bd = d; best = b; } }
  if (best) { best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } return true;
}
