// Ember & Oat: puts the shop together, runs it, and handles walking, sitting, ordering and decorating.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { initKit, loadProp, tickFlames, maxAniso, clamp, damp, dampAngle, lerp, M } from './kit.js';
import { makeRoom, SEATS, AREAS, SOLID, FIRE, WIN, RADIO, X, Z, swatches, rugThumb, STYLE } from './room.js';
import { makeFire } from './fire.js';
import { makeWindow, WEATHER } from './weather.js';
import { makeDecor, ITEMS, SLOTS, START } from './decor.js';
import { makeMallow, CAST, DRINKS } from './mallow.js';
import { makeRadio } from './radio.js';
import * as snd from './audio.js';
import { makeSettle, steer } from './settle.js';

const $ = (id) => document.getElementById(id), say = (t) => { $('waitT').textContent = t; };
const store = { get() { try { return JSON.parse(localStorage.getItem('ember-oat') || '{}'); } catch { return {}; } }, set(v) { try { localStorage.setItem('ember-oat', JSON.stringify(v)); } catch { /* private window */ } } };
const saved = store.get(), pick = (v, o, d) => (Object.hasOwn(o, v ?? '') ? v : d);
const S = {
  wall: pick(saved.wall, STYLE.WALLS, 'forest'), chair: pick(saved.chair, STYLE.FABRICS, 'rust'), rug: pick(saved.rug, STYLE.RUGS, 'persian'), weather: pick(saved.weather, WEATHER, 'rain'), who: pick(saved.who, Object.fromEntries(CAST.slice(0, 4).map((c) => [c.id, 1])), 'biscuit'),
  lamps: saved.lamps ?? true, fairy: saved.fairy ?? true, slots: Object.fromEntries(Object.keys(SLOTS).map((k) => { const v = saved.slots ? saved.slots[k] : START[k]; return [k, Object.hasOwn(ITEMS, v ?? '') ? v : null]; })),
};
const num = (v, d = 0.7) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d); S.vol = Object.fromEntries(['fx', 'fire', 'sky', 'small', 'crowd', 'music'].map((k) => [k, num(saved.vol?.[k], k === 'crowd' ? 0 : 0.7)]));
S.auto = saved.auto === true; S.station = pick(saved.station, snd.STATIONS, null); S.crackle = saved.crackle === true; S.keep = saved.keep !== false; S.set = saved.set;
const byClock = () => { const h = new Date().getHours(); return h >= 6 && h < 15 ? 'morning' : h >= 15 && h < 20 ? 'sunset' : 'stars'; };
if (S.auto) S.weather = byClock();
const save = () => store.set(S);

async function boot() {
  const coarse = matchMedia('(pointer:coarse)').matches, still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.3; renderer.setClearColor(0x0a0605);
  maxAniso.v = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  await document.fonts?.load('600 40px "Josefin Sans"').catch(() => {});
  await initKit(); say('Laying the fire');
  await Promise.all(['oillantern', 'books', 'clock'].map(loadProp)); say('Warming the cups');

  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x0a0605);
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 40);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x5a3420, 0.1); scene.add(hemi); const key = new THREE.PointLight(0xffc48a, 1.1, 3.2, 1.6); scene.add(key);
  const room = makeRoom(scene), fire = makeFire(scene, FIRE.x, 0.05, FIRE.z), win = makeWindow(WIN.x, WIN.y, -Z - 0.2, WIN.w, WIN.h), decor = makeDecor(scene, room), box = makeRadio(scene, RADIO);
  room.back.add(win.pane); scene.add(win.light, win.light.target);

  // ----- people -----
  const all = CAST.map(makeMallow), by = Object.fromEntries(all.map((a) => [a.def.id, a])), toffee = by.toffee, folk = all.filter((a) => a !== toffee);
  all.forEach((a) => scene.add(a.root)); toffee.s.x = -4.58; toffee.s.y = 0.7; toffee.s.z = -0.2; toffee.s.ry = Math.PI / 2;
  const seatOf = (id) => SEATS.find((s) => s.id === id), taken = (s) => all.find((a) => a.seat === s || a.want === s);
  const plonk = (a, id, d) => { const s = seatOf(id); a.seat = s; a.place(...s.pos, s.ry); a.s.sit = 1; a.hold(d); };
  let me = by[S.who]; const others = folk.filter((a) => a !== me);
  [['fireR', 'cocoa'], ['win2', 'chai'], ['tab1', 'latte']].forEach(([s, d], i) => { plonk(others[i], s, d); others[i].wait = 26 + i * 19 + Math.random() * 12; });
  me.place(0.25, 0, 1.9, Math.PI + 0.3);

  // ----- finding a way across the room -----
  const Q = 0.15, nx = Math.ceil(2 * X / Q), nz = Math.ceil(2 * Z / Q), PAD = 0.21, grid = new Uint8Array(nx * nz);
  const solidAt = (x, z, pad = PAD) => x < -X + 0.3 || x > X - 0.3 || z < -Z + 0.3 || z > Z - 0.3 || SOLID.some((b) => x > b[0] - pad && x < b[2] + pad && z > b[1] - pad && z < b[3] + pad) || Object.entries(SLOTS).some(([k, s]) => s[1] === 'floor' && S.slots[k] && Math.hypot(x - s[2][0], z - s[2][2]) < 0.26 + pad);
  const cx = (i) => -X + (i + 0.5) * Q, cz = (j) => -Z + (j + 0.5) * Q;
  const regrid = () => { for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) grid[j * nx + i] = solidAt(cx(i), cz(j)) ? 1 : 0; };
  const cell = (x, z) => { const i0 = clamp(Math.floor((x + X) / Q), 0, nx - 1), j0 = clamp(Math.floor((z + Z) / Q), 0, nz - 1); let best = -1, bd = 1e9; for (let r = 0; r < 14 && best < 0; r++) for (let j = Math.max(0, j0 - r); j <= Math.min(nz - 1, j0 + r); j++) for (let i = Math.max(0, i0 - r); i <= Math.min(nx - 1, i0 + r); i++) if (!grid[j * nx + i]) { const d = (cx(i) - x) ** 2 + (cz(j) - z) ** 2; if (d < bd) { bd = d; best = j * nx + i; } } return best; };
  const clear = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 0.07); for (let i = 1; i < n; i++) if (solidAt(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n), PAD - 0.03)) return false; return true; };
  function route(x0, z0, x1, z1) {
    const a = cell(x0, z0), b = cell(x1, z1); if (a < 0 || b < 0) return null;
    const g = new Float32Array(nx * nz).fill(1e9), from = new Int32Array(nx * nz).fill(-1), open = [[0, a]], bi = b % nx, bj = (b / nx) | 0; g[a] = 0;
    while (open.length) {
      let k = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[k][0]) k = i; const [, c] = open.splice(k, 1)[0]; if (c === b) break; const i = c % nx, j = (c / nx) | 0;
      for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) { if (!di && !dj) continue; const I = i + di, J = j + dj; if (I < 0 || J < 0 || I >= nx || J >= nz) continue; const n = J * nx + I; if (grid[n] || (di && dj && (grid[j * nx + I] || grid[J * nx + i]))) continue; const w = g[c] + Math.hypot(di, dj); if (w < g[n]) { g[n] = w; from[n] = c; open.push([w + Math.hypot(I - bi, J - bj), n]); } }
    }
    if (from[b] < 0 && a !== b) return null;
    const p = []; for (let c = b; c >= 0; c = from[c]) p.unshift([cx(c % nx), cz((c / nx) | 0)]);
    const out = []; let at = [x0, z0], i = 0; while (i < p.length) { let j = p.length - 1; while (j > i && !clear(at, p[j])) j--; out.push(p[j]); at = p[j]; i = j + 1; } return out;
  }
  const rise = (a, then) => { if (!a.seat) return then(); const s = a.seat, c = cell(...s.go); a.seat = null; a.landed = () => { a.landed = null; then(); }; a.hopTo(cx(c % nx), 0, cz((c / nx) | 0), Math.atan2(s.go[0] - s.pos[0], s.go[1] - s.pos[2])); };
  const walk = (a, x, z, after) => { a.want = null; a.token = (a.token || 0) + 1; const tk = a.token; if (a.s.to && !a.seat) { a.landed = () => { a.landed = null; walk(a, x, z, after); }; return; } rise(a, () => { if (a.token !== tk) return; const p = route(a.s.x, a.s.z, x, z); if (!p) { a.want = null; return; } a.path = p; a.after = after; }); };
  const goSit = (a, seat) => { if (a.seat === seat) return; walk(a, ...seat.go, () => { a.want = null; const t = taken(seat); if (t && t !== a) return; a.seat = seat; a.hopTo(...seat.pos, seat.ry); if (a === me) snd.plop(); }); a.want = seat; };

  // ----- camera -----
  const cam = { yaw: 0.06, pitch: 0.24, dist: 10.5, wantDist: 4.7, t: new THREE.Vector3(-0.1, 1.0, 0.2), goal: new THREE.Vector3(), free: 0 };
  let portrait = 1; const aim = () => { cam.yaw = Math.atan2(Math.sin(cam.yaw), Math.cos(cam.yaw)); };
  function framed(seat) { const was = cam.shot; aim(); cam.shot = seat ? seat.cam : null; cam.easing = 1; if (seat) cam.wantDist = seat.cam.dist; else if (was) cam.wantDist = 4.7; }

  // ----- pictures: ambient occlusion, bloom, tone -----
  const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, target), ao = new GTAOPass(scene, camera, 2, 2), bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.3, 0.7, 1.0);
  ao.updateGtaoMaterial({ radius: 0.38, distanceExponent: 1.6, thickness: 1.2, scale: 1.25, samples: 12 }); ao.updatePdMaterial({ radius: 6, rings: 2, samples: 12 });
  ao.overrideVisibility = function () { scene.traverse((o) => { this._visibilityCache.set(o, o.visible); if (o.isPoints || o.isLine || o.isSprite || o.userData.noAO) o.visible = false; }); };
  comp.addPass(new RenderPass(scene, camera)); comp.addPass(ao); comp.addPass(bloom); comp.addPass(new OutputPass());
  const q = { pr: Math.min(devicePixelRatio || 1, coarse ? 1.4 : 1.75), ao: !coarse, every: coarse ? 3 : 2, slow: 0, n: 0 };
  function resize() { const w = innerWidth, h = innerHeight; ao.enabled = q.ao; renderer.setPixelRatio(q.pr); renderer.setSize(w, h, false); comp.setPixelRatio(q.pr); comp.setSize(w, h); bloom.setSize(w * q.pr / 2, h * q.pr / 2); camera.aspect = w / h; portrait = clamp(1.35 / camera.aspect, 1, 1.75); camera.fov = lerp(38, 48, clamp((portrait - 1) / 0.75)); camera.updateProjectionMatrix(); }
  addEventListener('resize', resize); resize();
  // Light the room with a picture of itself, so brass, glass and marble have something to reflect.
  const cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType }), cube = new THREE.CubeCamera(0.1, 30, cubeRT), pm = new THREE.PMREMGenerator(renderer); let envRT = null, envDue = 0;
  const everyWall = () => ['back', 'left', 'right', 'front', 'top'].forEach((k) => { room[k].visible = true; });
  function relight() { envDue = 0; everyWall(); renderer.shadowMap.needsUpdate = true; const old = envRT; scene.environment = null; cube.position.set(0.3, 1.45, 0.2); cube.update(renderer, scene); envRT = pm.fromCubemap(cubeRT.texture); scene.environment = envRT.texture; scene.environmentIntensity = 1.15; old?.dispose(); }

  // ----- the state of the shop -----
  function weather(k) { S.weather = k; win.set(k); const w = WEATHER[k]; hemi.color.set(w.sky); hemi.intensity = w.amb * 8; envDue = 0.15; document.querySelectorAll('#sky button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === (S.auto ? 'auto' : k))); save(); }
  const sky = (k) => { S.auto = k === 'auto'; weather(S.auto ? byClock() : k); };
  const dress = () => { room.walls(S.wall); room.chairs(S.chair); room.rug(S.rug); room.lamps(S.lamps); room.fairyOn(S.fairy); envDue = 0.15; };
  dress(); Object.entries(S.slots).forEach(([k, v]) => decor.put(k, v)); regrid(); weather(S.weather);

  // ----- panels -----
  const sheets = ['settle', 'seats', 'menu', 'tray', 'tuner', 'sky', 'crew', 'mixer'], tip = $('tip'); let open = null, tipT = 0;
  const wide = { t: new THREE.Vector3(0.3, 1.05, -1.4), yaw: 0.02, pitch: 0.27, dist: 7.6, wide: true };
  function show(id) { const had = open; open = open === id ? null : id; tip.hidden = true; if (open === 'tray') { cam.shot = wide; cam.easing = 1; aim(); cam.wantDist = wide.dist; } else if (had === 'tray') framed(me.seat); sheets.forEach((s) => { $(s).hidden = s !== open; }); document.querySelectorAll('[data-open]').forEach((b) => b.setAttribute('aria-expanded', b.dataset.open === open)); document.body.classList.toggle('deco', open === 'tray'); if (open === 'tray') tab(tabNow); if (open === 'crew') crew(); spot = null; spots(); wake(); }
  document.querySelectorAll('[data-open]').forEach((b) => { b.onclick = () => show(b.dataset.open); });
  const hint = (t, s = 4) => { tip.textContent = t; tip.hidden = false; clearTimeout(tipT); tipT = setTimeout(() => { tip.hidden = true; }, s * 1000); };
  const el = (tag, o = {}, ...kids) => { const e = Object.assign(document.createElement(tag), o); e.append(...kids); return e; };
  function main() { const b = $('act'); if (me.seat) { b.textContent = 'Stand up'; b.removeAttribute('aria-expanded'); } else { b.textContent = 'Find a seat'; b.setAttribute('aria-expanded', open === 'seats'); } $('whoT').textContent = me.def.name; }
  all.forEach((a) => { a.turned = () => { if (a === me) snd.page(); }; });
  const fetchBook = () => { if (me.book) { me.read(false); return snd.page(); } const who = me, was = me.seat; framed(null); walk(who, 4.6, -0.4, () => { who.read(true); snd.page(); if (was && !taken(was)) goSit(who, was); else hint('Find a seat to read'); }); };
  const standUp = () => { rise(me, () => {}); me.token = (me.token || 0) + 1; framed(null); main(); };
  $('act').onclick = () => (me.seat ? standUp() : show('seats'));
  for (const [id, name, sub] of AREAS) $('seats').append(el('button', { className: 'card', onclick: () => { const s = SEATS.find((q2) => q2.area === id && !taken(q2)); if (!s) return hint(`Every seat ${id === 'nook' ? 'in the corner' : 'there'} is taken`); goSit(me, s); show(null); framed(null); } }, el('b', { textContent: name }), el('small', { textContent: sub })));
  // Ordering: walk up, Toffee makes it, then back to where you were sitting
  let making = false;
  function order(k) {
    if (making) return hint('Toffee is already on it'); show(null); making = true; const was = me.seat, who = me;
    const ask = () => { const z = clamp(who.s.z, -0.7, 1.3), bx = -4.58; if (!who.seat) who.face = -Math.PI / 2; hint(`${DRINKS[k][0]}, coming right up`, 3.5); toffee.wave = 1;
      toffee.path = [[bx, -0.95]]; toffee.after = () => { toffee.face = Math.PI / 2; toffee.working = true; snd.brew(); setTimeout(() => { toffee.working = false; toffee.hold(k); toffee.path = [[bx, z]]; toffee.after = () => { toffee.face = Math.PI / 2; setTimeout(() => { toffee.hold(null); who.hold(k); snd.clink(); making = false; toffee.wave = 1; if (was && was.area !== 'bar' && !taken(was) && who === me && !me.path) { goSit(me, was); } }, 450); }; }, 2300); }; };
    if (was?.area === 'bar') ask(); else { framed(null); let ok = false; walk(who, -2.65, -0.2, () => { ok = true; ask(); }); setTimeout(() => { if (!ok) making = false; }, 14000); }
  }
  for (const [k, [name]] of Object.entries(DRINKS)) $('menu').append(el('button', { className: 'card', onclick: () => order(k) }, el('b', { textContent: name }), el('small', { textContent: { latte: 'Smooth, with a soft cap of milk', cocoa: 'Dark chocolate, three tiny marshmallows', chai: 'Black tea, cardamom and ginger' }[k] })));
  for (const [k, w] of [...Object.entries(WEATHER), ['auto', { name: 'Follow the clock' }]]) { const b = el('button', { className: 'card', onclick: () => { sky(k); snd.start(); } }, el('b', { textContent: w.name }), el('small', { textContent: { rain: 'Drops on the glass, louder by the window', snow: 'Slow flakes and a hush outside', stars: 'A clear sky and a bright moon', sunset: 'Low sun across the floorboards', morning: 'Bright and quiet, good for getting started', auto: 'Morning, golden hour, then stars, to match your day' }[k] })); b.dataset.k = k; b.setAttribute('aria-pressed', k === (S.auto ? 'auto' : S.weather)); $('sky').append(b); }

  // Small pictures of each thing, drawn by the same renderer
  const TS = 128, ts = new THREE.Scene(), tc = new THREE.PerspectiveCamera(26, 1, 0.05, 30), thumbs = {}, queue = []; ts.background = new THREE.Color(0x1a0f0a); { const a = new THREE.DirectionalLight(0xffdcb0, 3.2), b = new THREE.DirectionalLight(0x9fb6e0, 1.2); a.position.set(2, 3, 3); b.position.set(-3, 1, 1); ts.add(a, b, new THREE.HemisphereLight(0xffe6c8, 0x4a2c1c, 1.4)); }
  function thumb(key, make) { const cv = thumbs[key] || (thumbs[key] = el('canvas', { width: TS, height: TS })); if (!cv.done) { cv.done = 1; queue.push(() => { const o = make(); ts.add(o); ts.environment = scene.environment; o.updateMatrixWorld(true); const b = new THREE.Box3(); o.traverse((m) => { if (m.isMesh && m.visible) b.expandByObject(m); }); const c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).length() / 2; tc.position.copy(c).add(new THREE.Vector3(0.45, 0.32, 1).normalize().multiplyScalar(r / Math.sin(0.2))); tc.lookAt(c); const pr = q.pr; renderer.setRenderTarget(null); renderer.setViewport(0, 0, TS / pr, TS / pr); renderer.setScissor(0, 0, TS / pr, TS / pr); renderer.setScissorTest(true); renderer.render(ts, tc); renderer.setScissorTest(false); cv.getContext('2d').drawImage(renderer.domElement, 0, renderer.domElement.height - TS, TS, TS, 0, 0, TS, TS); renderer.setViewport(0, 0, innerWidth, innerHeight); decor.drop(o); }); } return cv; }
  const crew = () => { $('crewL').replaceChildren(...folk.map((a) => { const b = el('button', { className: 'pic', onclick: () => { become(a); show(null); } }, thumb('m' + a.def.id, () => { const m = makeMallow(a.def); m.tick(0.5, 0.01); return m.root; }), el('span', { textContent: a.def.name })); b.setAttribute('aria-pressed', a === me); return b; })); };
  function become(a) { if (a === me || a === toffee) return; me.wait = me.seat ? 40 : 9; me.ring.visible = false; me.face = null; me = a; a.want = null; a.path = null; a.after = null; a.wave = 1; S.who = a.def.id; save(); framed(a.seat); main(); hint(`You're ${a.def.name} now`, 2.5); }

  // Decorating
  let tabNow = 'things', spot = null, settle = null; const pins = {};
  for (const [k, [name, , p, ry]] of Object.entries(SLOTS)) { const b = el('button', { className: 'pin', onclick: () => { spot = spot === k ? null : k; tab('things'); spots(); } }); b.setAttribute('aria-label', name); b.p = new THREE.Vector3(...p); if (SLOTS[k][1] === 'small') b.p.y += 0.12; if (SLOTS[k][1] === 'floor') b.p.y += 0.45; if (SLOTS[k][1] === 'wall') b.p.addScaledVector(new THREE.Vector3(Math.sin(ry), 0, Math.cos(ry)), 0.05); pins[k] = b; $('pins').append(b); }
  const spots = () => Object.entries(pins).forEach(([k, b]) => { b.setAttribute('aria-pressed', k === spot); });
  const set = (k, v) => { S.slots[k] = v; decor.put(k, v); regrid(); if (solidAt(me.s.x, me.s.z) && !me.seat && !me.s.to) { const c = cell(me.s.x, me.s.z); me.s.x = cx(c % nx); me.s.z = cz((c / nx) | 0); } save(); envDue = 0.6; snd.plop(); };
  function tab(id) {
    tabNow = id; document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.t === id)); const L = $('items'); L.replaceChildren(); L.className = 'strip'; $('tidyT').textContent = '';
    const sw = (list, cur, paint, use) => list.forEach(([k, name, c]) => { const b = el('button', { className: 'pic', onclick: () => { use(k); dress(); save(); tab(id); } }, paint(k, c), el('span', { textContent: name })); b.setAttribute('aria-pressed', k === cur); L.append(b); });
    const dot = (k, c) => { const d = el('i', { className: 'dot' }); d.style.background = c; return d; };
    if (id === 'walls') sw(swatches.walls, S.wall, dot, (k) => { S.wall = k; });
    if (id === 'chairs') sw(swatches.chairs, S.chair, dot, (k) => { S.chair = k; });
    if (id === 'rugs') sw(swatches.rugs, S.rug, (k) => thumbs['r' + k] ||= rugThumb(k), (k) => { S.rug = k; });
    if (id === 'lights') for (const [k, name] of [['lamps', 'Ceiling lamps'], ['fairy', 'Fairy lights']]) { const b = el('button', { className: 'tog', onclick: () => { S[k] = !S[k]; dress(); save(); tab(id); } }, el('span', { textContent: name }), el('small', { textContent: S[k] ? 'On' : 'Off' })); b.setAttribute('aria-pressed', S[k]); L.append(b); }
    if (id === 'things') {
      if (!spot) { L.append(el('p', { textContent: 'Tap a glowing spot in the room to choose what goes there.' })); return; }
      const [name, kind] = SLOTS[spot]; $('tidyT').textContent = name;
      const none = el('button', { className: 'pic', onclick: () => { set(spot, null); tab('things'); } }, el('i', { className: 'none' }), el('span', { textContent: 'Nothing' })); none.setAttribute('aria-pressed', !S.slots[spot]); L.append(none);
      for (const [k, [n2, kd]] of Object.entries(ITEMS)) if (kd === kind) { const b = el('button', { className: 'pic', onclick: () => { set(spot, k); tab('things'); } }, thumb(k, () => decor.build(k)), el('span', { textContent: n2 })); b.setAttribute('aria-pressed', S.slots[spot] === k); L.append(b); }
    }
  }
  document.querySelectorAll('#tabs button').forEach((b) => { b.onclick = () => { if (b.dataset.t !== 'things') { spot = null; spots(); } tab(b.dataset.t); }; });
  const any = (a) => a[Math.random() * a.length | 0];
  $('surprise').onclick = () => { S.wall = any(Object.keys(STYLE.WALLS)); S.chair = any(Object.keys(STYLE.FABRICS)); S.rug = any(Object.keys(STYLE.RUGS)); const used = new Set(); for (const [k, s] of Object.entries(SLOTS)) { const o = Object.keys(ITEMS).filter((i) => ITEMS[i][1] === s[1] && !used.has(i)), v = any(o) || null; used.add(v); S.slots[k] = v; decor.put(k, v); } regrid(); dress(); save(); snd.plop(); tab(tabNow); };
  $('clear').onclick = () => { for (const k in SLOTS) { S.slots[k] = null; decor.put(k, null); } regrid(); save(); envDue = 0.3; tab(tabNow); };

  // Radio
  const stIds = Object.keys(snd.STATIONS), pct1 = 100 / stIds.length; $('dial').style.setProperty('--n', stIds.length);
  stIds.forEach((k) => { const b = el('button', { textContent: snd.STATIONS[k][0], onclick: () => snd.tune(k) }); b.setAttribute('role', 'radio'); b.dataset.k = k; $('dial').append(b); });
  let shown = null;
  snd.radio.change = (err) => {
    const r = snd.radio, tr = snd.current(); document.querySelectorAll('#dial button').forEach((b, i) => { const on = b.dataset.k === r.station; b.setAttribute('aria-checked', on); if (on) $('needle').style.left = (i + 0.5) * pct1 + '%'; });
    $('song').textContent = tr ? tr[1] : 'Radio is off'; $('sub').textContent = err || (tr ? (r.busy ? 'Loading the song' : r.on ? tr[2] : 'Paused') : 'Pick a station'); $('play').textContent = r.on ? 'Pause' : 'Play';
    if (r.station !== shown) { shown = r.station; const L = shown ? snd.STATIONS[shown][1] : []; $('songs').hidden = L.length < 2; $('songs').replaceChildren(...L.map((x, i) => el('button', { textContent: x[1], onclick: () => snd.tune(shown, i) }))); }
    [...$('songs').children].forEach((b, i) => b.setAttribute('aria-pressed', i === r.track)); if (r.station && S.station !== r.station) { S.station = r.station; save(); }
    if ('mediaSession' in navigator && tr) { try { navigator.mediaSession.metadata = new MediaMetadata({ title: tr[1], artist: tr[0] ? tr[2] : 'Ember & Oat', album: 'Ember & Oat' }); navigator.mediaSession.playbackState = r.on ? 'playing' : 'paused'; } catch { /* not here */ } }
    settle?.song();
  };
  $('play').onclick = () => (snd.radio.on ? snd.stop() : snd.play()); $('next').onclick = snd.next; if (S.station) snd.ready(S.station); else snd.radio.change();
  if ('mediaSession' in navigator) for (const [a, f] of [['play', () => snd.play()], ['pause', () => snd.stop()], ['nexttrack', () => snd.next()]]) try { navigator.mediaSession.setActionHandler(a, f); } catch { /* not here */ }
  const flip = (id, get, set) => { const b = $(id), paint = () => b.setAttribute('aria-pressed', get()); b.onclick = () => { set(!get()); save(); paint(); }; paint(); };
  snd.setCrackle(S.crackle); flip('crackle', () => S.crackle, (v) => { S.crackle = v; snd.setCrackle(v); }); snd.back.keep = S.keep; flip('keep', () => S.keep, (v) => { S.keep = v; snd.back.keep = v; });
  // Volume
  const faders = {};
  const mute = (m) => { snd.setMuted(m); $('sound').classList.toggle('off', m); $('mute').textContent = m ? 'Turn sound on' : 'Mute everything'; $('mute').setAttribute('aria-pressed', m); };
  $('mute').onclick = () => { snd.start(); mute(!snd.vol.muted); };
  for (const [k, name] of [['fx', 'All effects'], ['fire', 'Fire'], ['sky', 'Weather'], ['small', 'Shop sounds'], ['crowd', 'Café chatter'], ['music', 'Music']]) {
    snd.setLevel(k, S.vol[k]); let pct = el('output', { textContent: Math.round(S.vol[k] * 100) }), r = el('input', { type: 'range', id: 'v-' + k, min: 0, max: 100, value: Math.round(S.vol[k] * 100) }), paint = () => { r.style.setProperty('--v', r.value + '%'); pct.textContent = r.value; }; paint();
    r.oninput = () => { snd.start(); if (snd.vol.muted) mute(false); S.vol[k] = r.value / 100; snd.setLevel(k, S.vol[k]); paint(); save(); }; r.onchange = () => { if (k === 'small' || k === 'fx') snd.clink(); }; faders[k] = () => { r.value = Math.round(S.vol[k] * 100); paint(); };
    $('faders').append(el('label', { className: k === 'fx' || k === 'music' ? 'big' : '' }, el('span', { textContent: name }), r, pct));
  }

  // ----- settle in -----
  const crowdTo = (v) => { snd.setLevel('crowd', v); };
  settle = makeSettle({ S, save, snd, still, hint, close: () => { if (open) show(null); },
    apply(sc) {
      sky(sc.sky); if (sc.lamps != null) room.lamps(sc.lamps); if (sc.crowd != null) crowdTo(Math.max(sc.crowd, S.vol.crowd)); envDue = 0.15;
      if (me.seat?.area !== sc.area) { const st = SEATS.find((x) => x.area === sc.area && !taken(x)); if (st) goSit(me, st); }
      if (sc.book) me.read(true); else if (sc.drink) me.hold(sc.drink);
      if (sc.music) { if (snd.radio.station !== sc.music || !snd.radio.on) snd.tune(sc.music); } else snd.stop();
    },
    restore(sc) { if (sc.lamps != null) { room.lamps(S.lamps); envDue = 0.15; } if (sc.crowd != null) crowdTo(S.vol.crowd); } });
  settle.left = () => { cam.dist = 6; cam.pitch = 0.24; framed(me.seat); }; settle.minute = () => { if (S.auto && byClock() !== S.weather) weather(byClock()); }; settle.phase = (rest) => { toffee.wave = 1; if (rest) me.sipNow(); };

  // ----- touch, mouse and keys -----
  const ray = new THREE.Raycaster(), ptr = new Map(), keys = new Set(), cv = $('c'), v2 = new THREE.Vector2(), hitP = new THREE.Vector3(), ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0); let moved = 0, pinch = 0, last = performance.now();
  const wake = () => { last = performance.now(); document.body.classList.remove('idle'); settle.peek(); };
  const B = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
  const radioBox = B(0.3, 0.85, -3.85, 0.85, 1.4, -3.4), fireBox = B(-2.1, 0.05, -3.9, -0.9, 1.0, -3.3), barBox = B(-5.4, 0.9, -1.5, -3.5, 1.6, 2.2), shelfBox = B(5.05, 0.1, -1.8, 5.5, 2.3, 1.2);
  function look(x, y) {
    v2.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2); ray.setFromCamera(v2, camera); let best = null, bd = 1e9;
    const test = (b, o) => { const h = ray.ray.intersectBox(b, hitP); if (h) { const d = h.distanceTo(camera.position); if (d < bd) { bd = d; best = o; } } };
    for (const a of folk) if (a !== me) test(B(a.s.x - 0.26, a.s.y, a.s.z - 0.26, a.s.x + 0.26, a.s.y + 0.8, a.s.z + 0.26), { t: `Be ${a.def.name}`, f: () => become(a) });
    test(radioBox, { t: 'Radio', f: () => show('tuner') }); test(fireBox, { t: 'Poke the fire', f: () => { fire.poke(); snd.poke(); } }); test(barBox, { t: 'Order a drink', f: () => show('menu') }); if (room.right.visible) test(shelfBox, { t: me.book ? 'Put the book back' : 'Pick a book', f: fetchBook });
    for (const s of SEATS) if (!taken(s)) test(B(s.pos[0] - 0.36, 0, s.pos[2] - 0.36, s.pos[0] + 0.36, s.pos[1] + 0.42, s.pos[2] + 0.36), { t: 'Sit here', f: () => { framed(null); goSit(me, s); } });
    const g = ray.ray.intersectPlane(ground, hitP); if (g && Math.abs(g.x) < X && Math.abs(g.z) < Z && g.distanceTo(camera.position) < bd) { const x1 = g.x, z1 = g.z; best = { f: () => { framed(null); walk(me, x1, z1); } }; }
    return best;
  }
  addEventListener('pointerdown', () => { settle.keys = false; settle.stir(); }, true);
  $('amb').addEventListener('pointermove', wake); $('night').addEventListener('pointermove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) settle.stir(); });
  cv.addEventListener('pointerdown', (e) => { snd.start(); wake(); if (settle.on) return; cv.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); if (ptr.size === 1) moved = 0; if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); moved = 99; } });
  cv.addEventListener('pointermove', (e) => {
    if (settle.on) { if (e.movementX || e.movementY) wake(); $('label').hidden = true; return; }
    wake(); const p = ptr.get(e.pointerId);
    if (!p) { if (e.pointerType === 'mouse') { const o = look(e.clientX, e.clientY); cv.style.cursor = o ? 'pointer' : 'grab'; const l = $('label'); l.hidden = !o?.t || open === 'tray'; if (o?.t) { l.textContent = o.t; l.style.left = clamp(e.clientX, 70, innerWidth - 70) + 'px'; l.style.top = Math.max(60, e.clientY - 18) + 'px'; } } return; }
    $('label').hidden = true; const dx = e.clientX - p[0], dy = e.clientY - p[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); cam.wantDist = clamp(cam.wantDist * pinch / d, 1.7, 9.5); pinch = d; return; }
    moved += Math.abs(dx) + Math.abs(dy); if (moved > 8) { cam.yaw -= dx * 0.0056; cam.pitch = clamp(cam.pitch + dy * 0.0042, 0.03, 1.25); cam.easing = 0; }
  });
  const up = (e) => { if (!ptr.delete(e.pointerId)) return; if (e.type === 'pointerup' && moved <= 8 && !ptr.size) { if (open && open !== 'tray') { show(null); return; } if (open !== 'tray') { const o = look(e.clientX, e.clientY); if (o) { o.f(); main(); } } } };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('pointerleave', () => { $('label').hidden = true; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); wake(); if (settle.on) return; cam.wantDist = clamp(cam.wantDist * Math.exp(clamp(e.deltaY, -80, 80) * 0.0016), 1.7, 9.5); }, { passive: false });
  const BACK = (e) => ['Escape', 'GoBack', 'BrowserBack', 'XF86Back'].includes(e.key) || e.keyCode === 461 || e.keyCode === 10009;
  addEventListener('keydown', (e) => {
    if (settle.stir()) { e.preventDefault(); return; } const showing = document.body.classList.contains('show'); wake(); snd.start(); if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (BACK(e)) { if (settle.on) { e.preventDefault(); return settle.leave(); } if (open) { e.preventDefault(); return show(null); } if (e.key !== 'Escape') return; }
    const onUi = document.activeElement?.closest?.('#ui,#top,#amb'), arrow = /^Arrow/.test(e.key), ok = e.key === 'Enter';
    if (e.key === 'Tab') settle.keys = true;
    if (settle.on) { if (arrow || (ok && !(showing && onUi))) { settle.keys = true; if (!showing || !onUi || ok) { $('ambBack').focus(); e.preventDefault(); return; } if (steer(e, ['#amb button']) === true) e.preventDefault(); return; } }
    else { if (ok && !onUi) { settle.keys = true; e.preventDefault(); if (!open) show('settle'); document.querySelector('#scenes button').focus(); return; }
      if (arrow && settle.keys && (onUi || open)) { const r = steer(e, [...(open ? [`#${open} button`, `#${open} input`] : []), '.row button', '#top button']); if (r) { if (r === true) e.preventDefault(); return; } } }
    const c = e.key.toLowerCase(); if (!e.repeat) { if (c === 'm') return mute(!snd.vol.muted); if (c === 'n') return snd.next(); if (c === 'p') return snd.radio.on ? snd.stop() : snd.play(); if (c === 'f') return settle.on ? settle.leave() : settle.enter(); } if (settle.on) return; if (e.target.closest?.('button') && (e.key === ' ' || e.key === 'Enter')) return; if (e.target.type === 'range') return; if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (/^arrow/.test(k)) e.preventDefault(); keys.add(k); if (k === 'e' || k === ' ') { e.preventDefault(); if (me.seat) standUp(); else { const s = SEATS.filter((s2) => !taken(s2)).map((s2) => [Math.hypot(s2.pos[0] - me.s.x, s2.pos[2] - me.s.z), s2]).sort((a, b) => a[0] - b[0])[0]; if (s && s[0] < 1.8) goSit(me, s[1]); else hint('Walk closer to a seat, then press E'); } } if (k === 'q') me.sipNow(); });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear()); document.addEventListener('focusin', wake);
  const held = (...k) => k.some((x) => keys.has(x));

  // ----- every frame -----
  function people(t, dt) {
    let ix = (held('d', 'arrowright') ? 1 : 0) - (held('a', 'arrowleft') ? 1 : 0), iz = (held('s', 'arrowdown') ? 1 : 0) - (held('w', 'arrowup') ? 1 : 0);
    if (ix || iz) { if (me.seat) standUp(); else if (!me.s.to) { if (me.book) me.read(false); me.path = null; me.want = null; me.token = (me.token || 0) + 1; me.face = null; const a = Math.atan2(ix, iz) + cam.yaw, sp = 1.75 * dt, dx = Math.sin(a) * sp, dz = Math.cos(a) * sp; me.s.speed = damp(me.s.speed, 1.75, 12, dt); me.s.ry = dampAngle(me.s.ry, a, 12, dt); if (!solidAt(me.s.x + dx, me.s.z)) me.s.x += dx; if (!solidAt(me.s.x, me.s.z + dz)) me.s.z += dz; } }
    for (const a of all) {
      if (a.path && !a.s.to) {
        const p = a.path[0], dx = p[0] - a.s.x, dz = p[1] - a.s.z, d = Math.hypot(dx, dz), sp = (a === me ? 1.75 : 1.15) * dt; a.face = null;
        if (d <= sp) { a.s.x = p[0]; a.s.z = p[1]; a.path.shift(); if (!a.path.length) { a.path = null; const f = a.after; a.after = null; f?.(); } } else { a.s.x += dx / d * sp; a.s.z += dz / d * sp; a.s.speed = damp(a.s.speed, a === me ? 1.75 : 1.15, 10, dt); a.s.ry = dampAngle(a.s.ry, Math.atan2(dx, dz), 9, dt); }
      } else if (!(a === me && (ix || iz))) { a.s.speed = damp(a.s.speed, 0, 14, dt); if (a.face != null && !a.seat && !a.s.to) a.s.ry = dampAngle(a.s.ry, a.face, 8, dt); }
      const ph = Math.floor(a.s.phase / Math.PI); if (a === me && a.s.speed > 0.8 && ph !== a.ph) snd.step(); a.ph = ph;
      if (a !== me && a !== toffee) { a.wait -= dt; if (a.wait < 0 && !a.path && !a.s.to) { a.wait = 38 + Math.random() * 50; const fr = SEATS.filter((s) => !taken(s) && s !== a.seat); if (fr.length > 3) goSit(a, any(fr)); } const near = !a.seat && Math.hypot(a.s.x - me.s.x, a.s.z - me.s.z) < 1; if (near && !a.met) a.wave = 1; a.met = near; }
      a.ring.visible = a === me; a.tick(t, dt);
    }
    if (me.seat !== people.seat) { people.seat = me.seat; if (me.seat && open !== 'tray') framed(me.seat); main(); }
  }
  const tgt = new THREE.Vector3(), off = new THREE.Vector3();
  function shoot(t, dt) {
    if (settle.touring()) { settle.shoot(t, dt, cam, camera, portrait); camera.setViewOffset(innerWidth, innerHeight, 0, 0, innerWidth, innerHeight); camera.lookAt(cam.t); key.position.set(me.s.x + Math.sin(cam.yaw + 0.5) * 1.1, me.s.y + 1.25, me.s.z + Math.cos(cam.yaw + 0.5) * 1.1); camera.updateMatrixWorld(); return; }
    const sh = cam.shot; if (sh) tgt.copy(sh.t).lerp(off.set(me.s.x, me.s.y + 0.35, me.s.z), sh.wide ? 0 : 0.35 + 0.5 * (portrait - 1)); else tgt.set(me.s.x, me.s.y + 0.62, me.s.z);
    if (intro > 0 && !sh) tgt.lerp(off.set(-0.2, 1.1, -1.2), intro); const k = still ? 30 : 3.2; cam.t.x = damp(cam.t.x, tgt.x, k, dt); cam.t.y = damp(cam.t.y, tgt.y, k, dt); cam.t.z = damp(cam.t.z, tgt.z, k, dt);
    if (cam.easing && sh) { cam.yaw = dampAngle(cam.yaw, sh.yaw, 2.2, dt); cam.pitch = damp(cam.pitch, sh.pitch, 2.2, dt); if (Math.abs(cam.yaw - sh.yaw) < 0.004) cam.easing = 0; }
    if (held('[')) cam.yaw -= dt * 1.4; if (held(']')) cam.yaw += dt * 1.4;
    cam.dist = damp(cam.dist, cam.wantDist * lerp(1, 1.12, portrait - 1), still ? 30 : 2.2, dt);
    const sw = sh && !still ? Math.sin(t * 0.13) * 0.025 : 0, y = cam.yaw + sw, p = cam.pitch; camera.position.set(cam.t.x + cam.dist * Math.sin(y) * Math.cos(p), cam.t.y + cam.dist * Math.sin(p), cam.t.z + cam.dist * Math.cos(y) * Math.cos(p)); camera.position.y = Math.max(0.15, camera.position.y);
    const lift = open && innerHeight > 520 ? 0.16 : 0.03; cam.lift = damp(cam.lift || 0, lift, 4, dt); camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * cam.lift, innerWidth, innerHeight); camera.lookAt(cam.t); key.position.set(me.s.x + Math.sin(y + 0.5) * 1.1, me.s.y + 1.25, me.s.z + Math.cos(y + 0.5) * 1.1); camera.updateMatrixWorld();
  }
  const pv = new THREE.Vector3();
  function pinTick() { for (const b of Object.values(pins)) { pv.copy(b.p).project(camera); const vis = pv.z < 1 && Math.abs(pv.x) < 0.97 && Math.abs(pv.y) < 0.95 && !(b === pins.rightWall && !room.right.visible); b.hidden = !vis; if (vis) b.style.transform = `translate(${(pv.x + 1) * innerWidth / 2}px,${(1 - pv.y) * innerHeight / 2}px) translate(-50%,-50%)`; } }
  let intro = 1, t = Math.random() * 50, frame = 0, boom = 20 + Math.random() * 30; const d3 = (x, z) => Math.hypot(me.s.x - x, me.s.z - z);
  function step(dt) {
    t += dt; frame++; intro = Math.max(0, intro - dt / 2.6); people(t, dt); fire.tick(t, dt); win.tick(t, dt); tickFlames(t); decor.tick(t); shoot(t, dt);
    box.tick(t, dt, snd.radio.on, snd.radio.station ? stIds.indexOf(snd.radio.station) / (stIds.length - 1) : 0);
    if (S.weather === 'rain' && !still) { boom -= dt; if (boom < 0) { boom = 45 + Math.random() * 70; win.flash = 1; snd.thunder(); } }
    const cat = Object.entries(decor.live).find(([, o]) => o.userData.cat); if (frame % 12 === 0) snd.mix({ fire: d3(FIRE.x, FIRE.z + 0.5), window: d3(WIN.x, -3.4), radio: d3(RADIO.x, RADIO.z), cat: cat ? d3(cat[1].position.x, cat[1].position.z) : null, weather: S.weather, level: clamp(fire.level, 0.6, 1.5) });
  }
  function draw() {
    if (envDue > 0 && (envDue -= 0.017) <= 0) relight();
    if (queue.length) queue.shift()();
    room.cutaway(camera.position); if (frame % q.every === 0 || frame < 3) renderer.shadowMap.needsUpdate = true; comp.render(); if (open === 'tray') pinTick();
  }
  let prev = 0;
  function loop(now) {
    requestAnimationFrame(loop); if (settle.asleep || document.hidden) { prev = now; return; } if (settle.on && now - prev < 30) return; // 30 pictures a second is plenty for a backdrop, and keeps laptops cool
    const raw = (now - prev) / 1000; prev = now; if (loop.calm !== settle.on) { loop.calm = settle.on; q.slow = 0.016; if (q.n > 0) q.n = 0; } step(Math.min(0.05, raw));
    // Ease off the detail if this device can't keep up
    if (raw < 0.5 && ++q.n > 40) { q.slow = q.slow * 0.95 + raw * 0.05; if (q.n > 130 && q.slow > (settle.on ? 0.047 : 0.029)) { q.n = 0; q.slow = 0.016; if (q.pr > 1.25) q.pr = 1.2; else if (q.ao) q.ao = false; else if (q.pr > 0.8) { q.pr *= 0.82; q.every = 4; } else q.n = -1e9; resize(); } }
    draw(); if (now - last > 7000 && !open && !settle.keys) document.body.classList.add('idle');
  }
  main(); step(0.001); relight();
  Object.assign(window, { __shop: { snd, THREE, renderer, scene, camera, cam, S, SEATS, me: () => me, all, by, step, draw, goSit, walk, plonk, framed, weather, dress, decor, fire, win, room, show, order, q, resize, route, solidAt, thumb, set, relight, settle, sky } });
  if (!window.__frozen) requestAnimationFrame((n) => { prev = n; loop(n); });
  draw(); $('wait').classList.add('gone'); setTimeout(() => { $('wait').hidden = true; }, 1100);
  setTimeout(() => hint(coarse ? 'Tap the floor to walk. Tap a seat to sit. Or tap Settle in and just enjoy the room.' : 'Click the floor or use WASD to walk. Click a seat to sit. Or press Settle in and just enjoy the room.', 8), 1800);
}
boot().catch((e) => { console.error(e); say(/webgl/i.test(e?.message) ? 'This shop needs WebGL, which is switched off in this browser.' : 'The shop could not open. Try reloading the page.'); });
