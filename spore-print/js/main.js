import { load, build, grams, size, outline, RANGES, LABELS, CAPS, FACES, BED } from './shape.js';
import { nameOf } from './names.js';

// Free downloads. Set to false and visitors can still design, save and share,
// but the download buttons go away.
const FREE_FILES = true;

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get: (k, or) => { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
const KINDS = { buddy: 'Plant buddy', planter: 'Planter', tower: 'Dice tower' };
const PARTS = { buddy: { cap: 'Cap', spots: 'Spots', stem: 'Stem', base: 'Stake', ink: 'Face' }, planter: { cap: 'Cap', spots: 'Spots', stem: 'Pot', base: 'Saucer', ink: 'Face' }, tower: { cap: 'Roof', spots: 'Spots', stem: 'Tower', base: 'Tray', ink: 'Eyes' } };
const ABOUT = {
  buddy: 'A mushroom on a stake to keep a houseplant company. The cap lifts off and the stake plugs in, so nothing needs glue.',
  planter: 'A pot with a cap that sits around the rim, so your plant grows out of the top like hair. Drains into its own saucer.',
  tower: 'Drop dice down the chimney. They bounce off the shelves inside and roll out the front door into the tray. Fits a standard set, d20 included.',
};
const FILAMENT = [['Toadstool red', '#c8352b'], ['Pumpkin', '#e8792b'], ['Mustard', '#e6b032'], ['Moss', '#6b8f3c'], ['Forest', '#28583f'], ['Teal', '#1f8a8c'], ['Sky', '#6fb1d9'], ['Navy', '#263a6b'], ['Violet', '#7a4fa3'], ['Bubblegum', '#e88aa8'], ['Bone', '#efe6d2'], ['White', '#f7f7f4'], ['Clay', '#b56a4a'], ['Wood', '#8a6240'], ['Gray', '#8d9196'], ['Black', '#202024']];
const LOOKS = [['#c8352b', '#f7f7f4', '#efe6d2', '#28583f'], ['#7a4fa3', '#e6b032', '#efe6d2', '#263a6b'], ['#1f8a8c', '#efe6d2', '#f7f7f4', '#b56a4a'], ['#e8792b', '#efe6d2', '#8a6240', '#28583f'], ['#263a6b', '#6fb1d9', '#f7f7f4', '#8d9196'], ['#e88aa8', '#f7f7f4', '#efe6d2', '#6b8f3c'], ['#6b8f3c', '#e6b032', '#efe6d2', '#8a6240'], ['#202024', '#c8352b', '#8d9196', '#202024'], ['#e6b032', '#c8352b', '#efe6d2', '#1f8a8c'], ['#8a6240', '#efe6d2', '#e6b032', '#28583f']];
const COLORS = ['cap', 'spots', 'stem', 'base', 'ink'];

// ---------- a design ----------
const fresh = kind => { const d = { kind, cap: { buddy: 0, planter: 1, tower: 2 }[kind], face: 0, spots: { buddy: 9, planter: 14, tower: 12 }[kind], spotSize: 50, seed: 3, lean: 0 }; for (const k in RANGES[kind]) d[k] = RANGES[kind][k][2]; return d; };
const seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function wild(kind, rnd) {
  const d = fresh(kind), pick = n => Math.floor(rnd() * n);
  for (const k in RANGES[kind]) { const [lo, hi, , step] = RANGES[kind][k], x = (rnd() + rnd()) / 2; d[k] = Math.round((lo + (hi - lo) * x) / step) * step; }
  d.cap = pick(5); d.face = rnd() < 0.08 ? 4 : pick(4); d.spots = rnd() < 0.15 ? 0 : 4 + pick(20); d.spotSize = 25 + pick(65); d.seed = 1 + pick(99);
  if (kind === 'buddy') { d.capW = Math.max(d.capW, d.stemW + 12); if (d.cap !== 3) d.capH = Math.min(d.capH, Math.round(d.capW * 0.8)); d.lean = d.cap === 3 ? d.lean : 0; }
  return { d, look: LOOKS[pick(LOOKS.length)] };
}
const tint = look => ({ cap: look[0], spots: look[1], stem: look[2], base: look[3], ink: '#202024' });
const keysOf = kind => ['cap', 'face', 'spots', 'spotSize', 'seed', ...Object.keys(RANGES[kind])];
const write = s => [s.d.kind, ...keysOf(s.d.kind).map(k => s.d[k]), ...COLORS.map(k => s.colors[k].slice(1))].join('.') + (s.name ? '~' + encodeURIComponent(s.name) : '');
function readIn(text) {
  const [body, name = ''] = text.split('~'), b = body.split('.'), kind = b.shift();
  if (!RANGES[kind]) return null;
  const d = fresh(kind), limit = { cap: [0, 4], face: [0, 4], spots: [0, 30], spotSize: [10, 100], seed: [1, 99] }, colors = tint(LOOKS[0]);
  for (const k of keysOf(kind)) { const v = parseInt(b.shift(), 10), [lo, hi] = limit[k] || RANGES[kind][k]; if (Number.isFinite(v)) d[k] = Math.min(hi, Math.max(lo, v)); }
  for (const k of COLORS) { const c = b.shift(); if (/^[0-9a-f]{6}$/i.test(c || '')) colors[k] = '#' + c.toLowerCase(); }
  let n = '';
  try { n = decodeURIComponent(name).slice(0, 32); } catch { /* bad link */ }
  return { d, colors, name: n };
}

let state = { d: fresh('buddy'), colors: tint(LOOKS[0]), name: '' }, part = 'cap', view, inches = store.get('sp-inches', true), past = [], shelf = store.get('sp-shelf', []);
const linked = readIn(location.hash.slice(1)), resting = store.get('sp-now', '');
if (linked) state = linked; else if (resting) state = readIn(resting) || state;

// ---------- the panel ----------
const len = mm => inches ? `${(mm / 25.4).toFixed(mm < 254 ? 1 : 0)} in` : `${Math.round(mm)} mm`;
const silhouette = i => { const p = outline(i), w = i === 1 ? 21 : 17, h = i === 3 ? 25 : i === 1 ? 12 : 17; return `<svg viewBox="0 0 48 44" aria-hidden="true"><path d="M20 29h8v11h-8z" opacity=".45"/><path d="M${[...p.map(([r, t]) => [24 + r * w, 30 - t * h]), ...p.reverse().map(([r, t]) => [24 - r * w, 30 - t * h])].map(q => q.map(v => v.toFixed(1)).join(' ')).join('L')}z"/></svg>`; };
const faceIcon = i => `<svg viewBox="0 0 48 34" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">${[
  '<path d="M14 13h.1M34 13h.1" stroke-width="7"/><path d="M17 22q7 7 14 0"/>', '<path d="M14 13h.1M34 13h.1" stroke-width="8"/><path d="M24 24h.1" stroke-width="7"/>', '<path d="M10 14q4 4 8 0M30 14q4 4 8 0M18 22q6 6 12 0"/>',
  '<path d="M14 14h.1M34 14h.1" stroke-width="7"/><path d="M9 7h10M29 7h10M19 25h10"/>', '<path d="M17 17h14"/>'][i]}</svg>`;

function panel() {
  const { d } = state, r = RANGES[d.kind];
  for (const b of $$('[data-kind]')) b.setAttribute('aria-pressed', b.dataset.kind === d.kind);
  $('#about').textContent = ABOUT[d.kind];
  $('#caps').innerHTML = CAPS.map((c, i) => `<button data-cap="${i}" aria-pressed="${i === d.cap}">${silhouette(i)}<span>${c}</span></button>`).join('');
  $('#faces').innerHTML = FACES.map((c, i) => `<button data-face="${i}" aria-pressed="${i === d.face}">${faceIcon(i)}<span>${c}</span></button>`).join('');
  $('#sizes').innerHTML = Object.keys(r).filter(k => k !== 'lean').map(k => slider(k, LABELS[d.kind][k], r[k], k === 'belly' ? v => v ? `${v}%` : 'Straight' : len)).join('') + (r.lean ? slider('lean', LABELS.buddy.lean, r.lean, v => v ? `${Math.abs(v)}% ${v < 0 ? 'left' : 'right'}` : 'Upright') : '');
  $('#dots').innerHTML = slider('spots', 'How many spots', [0, 30, 9, 1], v => v || 'None') + slider('spotSize', 'Spot size', [10, 100, 50, 5], v => `${v}%`);
  inks();
  tag();
}
const shows = {};
function slider(key, label, [lo, hi, , step], show) { shows[key] = show; const v = state.d[key]; return `<label class="slide"><span>${label}</span><output>${show(v)}</output><input type="range" data-key="${key}" min="${lo}" max="${hi}" step="${step}" value="${v}" aria-valuetext="${show(v)}"></label>`; }
function inks() {
  const names = PARTS[state.d.kind];
  $('#parts').innerHTML = COLORS.map(k => `<button data-part="${k}" aria-pressed="${k === part}"><i style="--c:${state.colors[k]}"></i>${names[k]}</button>`).join('');
  const c = state.colors[part];
  $('#swatches').innerHTML = FILAMENT.map(([n, v]) => `<button data-color="${v}" style="--c:${v}" aria-label="${n}" title="${n}" aria-pressed="${v === c}"></button>`).join('') + `<label class="mix" title="Any color"><input type="color" value="${c}" aria-label="Any color for the ${names[part].toLowerCase()}"></label>`;
}
function tag() {
  const n = nameOf(state.d), i = $('#name');
  i.placeholder = n.name;
  if (document.activeElement !== i) i.value = state.name;
  $('#latin').textContent = n.latin;
}

// ---------- change something, see it ----------
let due = 0, made = null;
function remake() { if (!due) due = requestAnimationFrame(() => { due = 0; make(); }); }
function make() {
  if (!view) return;
  const t = build(state.d);
  view.show(state.d, t.pieces);
  view.paint(state.colors);
  const rows = t.pieces.map(p => { const s = size(p); return { name: p.name, by: s.by, g: grams(p), fits: s.by[0] <= BED && s.by[1] <= BED && s.by[2] <= BED }; });
  const top = Math.max(...t.pieces.map(p => p.at[2] + (p.tip ? 0 : size(p).hi[2]))), low = state.d.kind === 'buddy' ? 0 : Math.min(...t.pieces.map(p => p.at[2]));
  t.free();
  made = rows;
  $('#facts').innerHTML = `<p class="tall"><b>${len(top - low)}</b> tall${state.d.kind === 'buddy' ? ' above the soil' : ''}</p><table><thead><tr><th>Piece</th><th>Size on the bed</th><th>Plastic</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.name}</td><td>${r.by.map(v => inches ? (v / 25.4).toFixed(1) : Math.round(v)).join(' × ')} ${inches ? 'in' : 'mm'}</td><td>${Math.max(1, Math.round(r.g))} g</td></tr>`).join('')}</tbody></table>
    <p>${rows.every(r => r.fits) ? `Fits a 7 × 7 in bed. About ${Math.round(rows.reduce((s, r) => s + r.g, 0) / 5) * 5 || 5} g of filament in all.` : 'One piece is too big for a 7 × 7 in bed.'}</p>`;
  const w = write(state);
  store.set('sp-now', w);
  if (location.hash) history.replaceState(null, '', location.pathname);
}
const remember = () => { const w = write(state); if (past[past.length - 1] !== w) past.push(w); if (past.length > 40) past.shift(); $('#undo').disabled = false; };
const say = t => { const n = $('#note'); n.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => { n.textContent = ''; }, 5000); };
function wear(next, keep = true) { if (keep) remember(); state = next; if (state.d.face === undefined) state.d.face = 0; part = 'cap'; if (view && !view.spin) view.az = -0.35; panel(); remake(); }

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.key) {
    if (!t.held) { remember(); t.held = true; }
    state.d[t.dataset.key] = +t.value;
    const s = shows[t.dataset.key](+t.value);
    t.previousElementSibling.textContent = s; t.setAttribute('aria-valuetext', s);
    tag(); remake();
  } else if (t.type === 'color') { if (!t.held) { remember(); t.held = true; } state.colors[part] = t.value; $(`[data-part="${part}"] i`).style.setProperty('--c', t.value); view?.paint(state.colors); store.set('sp-now', write(state)); } else if (t.id === 'name') { state.name = t.value.slice(0, 32); store.set('sp-now', write(state)); }
});
document.addEventListener('change', e => { e.target.held = false; if (e.target.type === 'color') inks(); });
document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  const s = b.dataset, again = sel => $(sel)?.focus();
  if (s.kind) { if (s.kind !== state.d.kind) { const n = fresh(s.kind); wear({ d: { ...n, cap: state.d.cap, face: state.d.face, seed: state.d.seed }, colors: { ...state.colors }, name: '' }); } } else if (s.cap) { remember(); state.d.cap = +s.cap; panel(); remake(); again(`[data-cap="${s.cap}"]`); } else if (s.face) { remember(); state.d.face = +s.face; panel(); remake(); again(`[data-face="${s.face}"]`); } else if (s.part) { part = s.part; inks(); again(`[data-part="${s.part}"]`); } else if (s.color) { remember(); state.colors[part] = s.color; inks(); view?.paint(state.colors); store.set('sp-now', write(state)); again(`[data-color="${s.color}"]`); } else if (s.open !== undefined) { const x = shelf[+s.open], n = x && readIn(x.w); if (n) { wear(n); say(`${x.name} is back on the table.`); $('.stage').scrollIntoView({ block: 'nearest' }); } } else if (s.toss !== undefined) { const x = shelf[+s.toss]; if (b.sure) { shelf.splice(+s.toss, 1); store.set('sp-shelf', shelf); shelves(); say(`${x.name} is off the shelf.`); } else { b.sure = true; b.textContent = 'Press again'; setTimeout(() => { b.sure = false; if (b.isConnected) b.textContent = 'Remove'; }, 3000); } } else if (acts[b.id]) acts[b.id](b);
});

const acts = {
  wild() { const w = wild(state.d.kind, Math.random); wear({ d: w.d, colors: tint(w.look), name: '' }); },
  daily() { wear(today()); say('Today’s find. A new one turns up tomorrow, so put it on your shelf if you like it.'); $('.stage').scrollIntoView({ block: 'nearest' }); },
  shuffle() { remember(); state.d.seed = 1 + state.d.seed % 99; tag(); remake(); },
  undo() { const w = past.pop(); if (w) wear(readIn(w), false); $('#undo').disabled = !past.length; },
  apart(b) { view.wantApart = view.wantApart ? 0 : 1; view.need = true; b.textContent = view.wantApart ? 'Put it together' : 'Take it apart'; b.setAttribute('aria-pressed', !!view.wantApart); },
  units() { inches = !inches; store.set('sp-inches', inches); $('#units').textContent = inches ? 'Show millimeters' : 'Show inches'; panel(); make(); },
  save() {
    if (!view) return;
    const w = write(state), name = state.name || nameOf(state.d).name;
    if (shelf.some(x => x.w === w)) return say('That one is already on your shelf.');
    shelf.unshift({ w, name, pic: view.snap(), day: new Date().toISOString().slice(0, 10) });
    shelf = shelf.slice(0, 40);
    if (!store.set('sp-shelf', shelf)) { shelf.shift(); return say('This browser won’t save it. Copy the link instead.'); }
    shelves(); say(`${name} is on your shelf.`);
  },
  async share() {
    const url = `${location.origin}${location.pathname}#${write(state)}`, name = state.name || nameOf(state.d).name;
    if (matchMedia('(pointer: coarse)').matches && navigator.share) { try { await navigator.share({ title: name, url }); } catch { /* changed their mind */ } return; }
    try { await navigator.clipboard.writeText(url); say('Link copied. Anyone who opens it gets this exact mushroom.'); } catch { prompt('Copy this link', url); }
  },
  stl: b => files(b, 'stl'),
  mf: b => files(b, '3mf'),
};
async function files(b, kind) {
  if (!view) return;
  b.disabled = true;
  const words = b.textContent;
  b.textContent = 'Making files';
  await new Promise(r => setTimeout(r, 30));
  try {
    const F = await import('./files.js'), t = build(state.d, true), title = state.name || nameOf(state.d).name, slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mushroom';
    const link = `https://codybutryn.com/spore-print/#${write(state)}`;
    const notes = `${title}\r\n${KINDS[state.d.kind]}, designed at codybutryn.com/spore-print\r\n\r\nPieces: ${t.pieces.map(p => p.name).join(', ')}. Sizes are in millimeters.\r\nEach piece already sits the right way up. No supports needed.\r\nTry 0.2 mm layers, 2 walls and 15% infill. Pieces are made to slide together;\r\nif yours are tight, sand the joint a little or scale the outer piece up 1%.\r\n${state.d.kind === 'planter' ? 'Use PETG if it will live outside. Printed pots can seep a little, so keep the saucer.\r\n' : ''}\r\nOpen this design again: ${link}\r\n\r\nFree to print for yourself and as gifts. Please don't sell the files.\r\n`;
    const blob = kind === 'stl' ? await F.stlZip(t.pieces, title, notes) : await F.threeMf(t.pieces, state.colors, title);
    t.free();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = kind === 'stl' ? `${slug}-stl.zip` : `${slug}.3mf`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 8000);
    say(kind === 'stl' ? 'Saved a zip with one STL for each piece.' : 'Saved a 3MF with the colors in it.');
  } catch (err) { console.error(err); say('That didn’t work. Try the other file type.'); }
  b.textContent = words;
  b.disabled = false;
}

// ---------- shelf, and one find a day ----------
function shelves() {
  $('#shelf').innerHTML = shelf.length ? shelf.map((x, i) => `<li><button data-open="${i}"><img src="${x.pic.startsWith('data:image/') ? esc(x.pic) : ''}" width="110" height="110" alt=""><span>${esc(x.name)}</span></button><button class="bare" data-toss="${i}" aria-label="Remove ${esc(x.name)}">Remove</button></li>`).join('') : '<li class="none">Nothing yet. Press “Put it on my shelf” and it stays in this browser.</li>';
}
const dayNumber = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
function today() { const n = dayNumber(), w = wild(Object.keys(KINDS)[n % 3], seeded(n * 7717)); return { d: w.d, colors: tint(w.look), name: '' }; }

panel(); shelves();
$('#undo').disabled = true;
$('#units').textContent = inches ? 'Show millimeters' : 'Show inches';
{ const t = today(); $('#find').textContent = `${nameOf(t.d).name}, a ${KINDS[t.d.kind].toLowerCase()}`; }
if (!FREE_FILES) $('#files').hidden = true;
addEventListener('hashchange', () => { const n = readIn(location.hash.slice(1)); if (n) wear(n); });
try {
  const [{ View }] = await Promise.all([import('./view.js'), load()]);
  view = new View($('#view'));
  window.spore = { view, state: () => state, made: () => made };
  make();
  $('.stage').classList.add('ready');
} catch (err) {
  console.error(err);
  $('#wait').textContent = 'The 3D view couldn’t start. It needs a recent browser with WebGL and an internet connection.';
}
