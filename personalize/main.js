// Try your own words on a golf gift: /personalize/#caddie-tag or /personalize/#ace-green
// The address holds everything typed, so a copied link opens the same design.
// Each models/<name>.json is a simplified preview with its sample words taken
// off. It is not the print file, and this page never makes one.
import { THREE, gl, canvas, build, show, redraw } from '../sports-3d/stage.js';
import { Font } from 'three/addons/loaders/FontLoader.js';

const $ = id => document.getElementById(id);

// Sizes are in millimeters and match the print designs: `at` is where the
// words start (or their middle), `cap` the height of the capitals, `least` the
// smallest they may shrink to, `wide` the room across. `least` is a judgment,
// so check it against a test print.
const DESIGNS = {
  'caddie-tag': {
    about: 'A golf bag tag with a pocket for a US quarter, so there’s always a ball marker.',
    fields: [
      { id: 'name', label: 'Name', start: '', sample: 'YOUR NAME', at: [-35.5, 6], cap: 6.1, least: 3.4, wide: 54 },
      { id: 'line', label: 'Second line', start: 'HANDICAP: SNACKS', at: [-35.5, -2.5], cap: 3.6, least: 3.2, wide: 54, ideas: ['HANDICAP: SNACKS', 'FORE! SORRY.', 'LOST BALL CLUB'] },
    ],
    colors: [['body', 'Tag', 'Navy'], ['ink', 'Words', 'Cream']],
    ink: 'ink', raise: 0.8, side: -0.12,
  },
  'ace-green': {
    about: 'A little green for the ball that went in on one shot. The ball isn’t included.',
    fields: [{ id: 'text', label: 'Name plate', start: 'HOLE IN ONE', at: [0, 0], middle: true, cap: 7, least: 4.5, wide: 90, tall: 10, ideas: ['HOLE IN ONE', 'DAD’S FIRST ACE', 'FIRST BIRDIE'] }],
    colors: [['plate', 'Plate', 'Gold'], ['flag', 'Flag', 'Red'], ['base', 'Base', 'Walnut']],
    ink: 'plate', raise: -0.8, side: -0.3,
  },
};
const COLORS = { Navy: '#26415f', Green: '#2f6b4a', Walnut: '#6b4a30', Red: '#e2654a', Gold: '#e8c66a', Cream: '#f4efe2', White: '#ffffff', Gray: '#9da3a8', Black: '#202024', Blue: '#3f7fb5', Pink: '#ee7fa6', Purple: '#7a4fa3' };
const STILL = { green: '#5fa463' };                  // parts without a choice

/* ---------- the design being made ---------- */
let id, D, words = {}, colors = {};
function read() {
  const [name, rest = ''] = location.hash.slice(1).split('?'), q = new URLSearchParams(rest);
  id = Object.hasOwn(DESIGNS, name) ? name : 'caddie-tag'; D = DESIGNS[id];
  words = Object.fromEntries(D.fields.map(f => [f.id, (q.get(f.id) ?? f.start).slice(0, 40)]));
  colors = Object.fromEntries(D.colors.map(([k, , c]) => [k, Object.hasOwn(COLORS, q.get(k) ?? '') ? q.get(k) : c]));
}
function address() {
  const q = new URLSearchParams();
  for (const f of D.fields) if (words[f.id] !== f.start) q.set(f.id, words[f.id]);
  for (const [k, , c] of D.colors) if (colors[k] !== c) q.set(k, colors[k]);
  const rest = q.toString();
  return `#${id}${rest && '?' + rest}`;
}

/* ---------- letters ---------- */
let font, face, lettering;
const mats = {};
const mat = k => mats[k] ??= new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.5 });
const carved = new THREE.MeshPhysicalMaterial({ roughness: 0.6, side: THREE.BackSide });
function paint() {
  for (const k in STILL) mat(k).color.set(STILL[k]);
  for (const k in colors) mat(k).color.set(COLORS[colors[k]]);
  carved.color.copy(mat(D.ink).color).multiplyScalar(0.38);   // the shade inside a cut letter
  redraw();
}

const tidy = s => s.toLocaleUpperCase('en').replace(/\s+/g, ' ').trim();
// Lays out one line. Gives its shapes, or a reason they can't be used.
function line(text, f) {
  const { glyphs, capHeight } = font.data, all = [...text], odd = [...new Set(all.filter(c => !glyphs[c]))];
  if (odd.length) return { odd };
  // measured at 1000 units to the letter's full size, like the font itself
  const across = all.reduce((n, c) => n + glyphs[c].ha, 0);
  let cap = Math.min(f.cap, f.wide * capHeight / across), up = 0;
  let shapes = font.generateShapes(text, 1000);
  const box = new THREE.Box2();
  for (const s of shapes) for (const p of s.getPoints(4)) box.expandByPoint(p);
  if (f.middle) {
    const low = Math.min(0, box.min.y), high = Math.max(capHeight, box.max.y);
    cap = Math.min(cap, f.tall * capHeight / (high - low));  // leave room for accents and tails
    up = -(high + low) / 2;
  }
  if (cap < f.least) return { over: all.length - Math.max(1, Math.floor(all.length * cap / f.least)) };
  const k = cap / capHeight, x = f.at[0] - (f.middle ? across * k / 2 : 0), y = f.at[1] + up * k;
  const move = p => p.set(p.x * k + x, p.y * k + y);
  shapes = shapes.map(s => {
    const { shape, holes } = s.extractPoints(5), tidyRing = r => r.filter((p, i) => p.distanceTo(r[(i + 1) % r.length]) > 1e-3);
    const out = new THREE.Shape(tidyRing(shape).map(move));
    out.holes = holes.map(h => new THREE.Path(tidyRing(h).map(move)));
    return out;
  });
  return { shapes };
}

const last = {};                                     // the words that fit most recently
function write() {
  const shapes = [];
  for (const f of D.fields) {
    const typed = tidy(words[f.id]), now = line(typed || f.sample || '', f), input = $(f.id), say = $(f.id + '-bad');
    if (now.shapes) last[f.id] = now.shapes;
    say.textContent = now.odd ? `${now.odd.join(' ')} can’t be used here. Try letters, numbers and simple signs.`
      : now.over ? `Too long to read at this size. Try about ${now.over} fewer ${now.over === 1 ? 'letter' : 'letters'}.` : '';
    input.setAttribute('aria-invalid', !now.shapes);
    shapes.push(...last[f.id] ?? []);
  }
  if (!lettering) return;
  for (const m of lettering.children) m.geometry.dispose();
  lettering.clear();
  const add = (g, m, z) => { const mesh = new THREE.Mesh(g, m); mesh.position.z = z; mesh.castShadow = mesh.receiveShadow = true; lettering.add(mesh); };
  if (shapes.length) add(new THREE.ExtrudeGeometry(shapes, { depth: Math.abs(D.raise), bevelEnabled: false }), D.raise > 0 ? mat(D.ink) : carved, Math.min(0, D.raise));
  if (face) {                                        // the plate's top, with the letters cut out of it
    const top = new THREE.Shape(face.map(p => new THREE.Vector2(...p)));
    top.holes = shapes.map(s => new THREE.Path(s.getPoints()));
    add(new THREE.ShapeGeometry([top, ...shapes.flatMap(s => s.holes.map(h => new THREE.Shape(h.getPoints())))]), mat(D.ink), 0);
  }
  canvas.setAttribute('aria-label', `3D view of ${$('about').dataset.name} with the words: ${D.fields.map(f => tidy(words[f.id]) || f.sample || 'none').join(', ')}. Drag or use the arrow keys to turn it, plus and minus to zoom.`);
  redraw();
}

/* ---------- the form ---------- */
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
function form() {
  for (const b of document.querySelectorAll('[data-design]')) {
    const on = b.dataset.design === id;
    b.setAttribute('aria-pressed', on);
    if (on) $('about').dataset.name = b.textContent;
  }
  $('about').textContent = D.about;
  $('words').replaceChildren(...D.fields.map(f => {
    const input = el('input', { id: f.id, value: words[f.id], placeholder: f.sample ?? '', maxLength: 40, spellcheck: false, enterKeyHint: 'done' });
    input.setAttribute('aria-describedby', f.id + '-bad');
    input.oninput = () => { words[f.id] = input.value; write(); keep(); };
    const box = el('div', { className: 'field' }, el('label', { htmlFor: f.id, textContent: f.label }), input, el('p', { id: f.id + '-bad', className: 'bad', role: 'status' }));
    if (f.ideas) box.append(el('div', { className: 'ideas' }, ...f.ideas.map(t => el('button', { type: 'button', textContent: t, onclick: () => { input.value = t; input.oninput(); } }))));
    return box;
  }));
  $('colors').replaceChildren(...D.colors.map(([k, label]) => {
    const name = el('span', { textContent: colors[k] });
    return el('fieldset', {}, el('legend', {}, `${label}: `, name), el('div', { className: 'dots' }, ...Object.entries(COLORS).map(([c, hex]) => {
      const input = el('input', { type: 'radio', name: k, value: c, checked: c === colors[k], onchange: () => { colors[k] = c; name.textContent = c; paint(); keep(); } }), dot = el('i');
      input.setAttribute('aria-label', c); dot.style.setProperty('--c', hex);
      return el('label', { title: c }, input, dot);
    })));
  }));
  $('note').textContent = '';
}
// Safari limits how often the address can change, so wait for a pause in typing.
let due;
function keep() { clearTimeout(due); due = setTimeout(() => history.replaceState(null, '', address()), 400); $('note').textContent = ''; }
$('words').onsubmit = e => { e.preventDefault(); document.activeElement.blur(); };
for (const b of document.querySelectorAll('[data-design]')) b.onclick = () => { if (b.dataset.design !== id) location.hash = b.dataset.design; };
$('share').onclick = async () => {
  const url = location.href.split('#')[0] + address();
  try { await navigator.clipboard.writeText(url); $('note').textContent = 'Link copied. Anyone who opens it sees these words and colors.'; } catch { $('note').textContent = `Copy this link: ${url}`; }
};

/* ---------- opening a design ---------- */
const get = url => fetch(url).then(r => { if (!r.ok) throw 0; return r.json(); });
const letters = get('poppins-bold.json').then(d => { font = new Font(d); });
letters.catch(() => { /* open() says so */ });
let turnNo = 0;
async function open() {
  const me = ++turnNo;
  clearTimeout(due); read(); form();
  if (!gl) { $('wait').textContent = 'This browser can’t show 3D. The pictures are in the shop.'; return; }
  $('wait').textContent = 'Loading the design';
  lettering = null;
  try {
    const [model] = await Promise.all([get(`models/${id}.json`), letters]);
    if (me !== turnNo) return;
    const group = build(model.parts, p => p.color && mat(p.color));
    face = model.face;
    lettering = new THREE.Group();
    lettering.matrixAutoUpdate = false; lettering.matrix.fromArray(model.words);
    group.add(lettering);
    for (const k in last) delete last[k];
    paint(); write(); show(group, D.side); $('wait').textContent = '';
  } catch { if (me === turnNo) $('wait').textContent = 'The design didn’t load. Check your connection and reload the page.'; }
}
addEventListener('hashchange', open);
open();
