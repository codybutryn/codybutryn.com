import { load, build, grams, size, outline, RANGES, COMMON, LISTS, LABELS, BED } from './shape.js';
import { nameOf } from './names.js';

// Free downloads. Set to false and visitors can still design, save and share,
// but the download buttons go away.
const FREE_FILES = true;

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get: (k, or) => { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
const KINDS = { buddy: 'Plant visitor', planter: 'Planter', dish: 'Saucer dish' };
const PARTS = { skin: 'Skin', glow: 'Markings', eyes: 'Eyes and teeth', ink: 'Pupils and mouth', base: 'Stake' };
const partName = k => k === 'base' && state.d.kind !== 'buddy' ? 'Saucer' : PARTS[k];
const ABOUT = {
  buddy: 'An alien on a stake, landed next to your houseplant. The stake plugs in underneath, so nothing needs glue.',
  planter: 'A pot with a face. Your plant grows out of the top of its head, and it drains into its own flying saucer.',
  dish: 'A flying saucer for keys, coins or dice, with the pilot standing in the middle. The pilot lifts off.',
};
const FILAMENT = [['Slime', '#7fc241'], ['Mint', '#9fdcc0'], ['Forest', '#28583f'], ['Teal', '#1f8a8c'], ['Sky', '#6fb1d9'], ['Navy', '#263a6b'], ['Violet', '#7a4fa3'], ['Lilac', '#c3a6e0'], ['Bubblegum', '#ee7fa6'], ['Red', '#c8352b'], ['Pumpkin', '#ee7a30'], ['Mustard', '#eab42c'], ['Bone', '#efe6d2'], ['White', '#f7f7f4'], ['Gray', '#9da3a8'], ['Black', '#202024']];
// skin, markings, eyes, stake or saucer
const LOOKS = [['#7fc241', '#7a4fa3', '#f7f7f4', '#9da3a8'], ['#c3a6e0', '#eab42c', '#f7f7f4', '#263a6b'], ['#1f8a8c', '#ee7a30', '#efe6d2', '#9da3a8'], ['#ee7fa6', '#c8352b', '#f7f7f4', '#7a4fa3'], ['#9da3a8', '#7fc241', '#f7f7f4', '#202024'], ['#ee7a30', '#263a6b', '#f7f7f4', '#1f8a8c'], ['#9fdcc0', '#ee7fa6', '#f7f7f4', '#7a4fa3'], ['#7a4fa3', '#7fc241', '#eab42c', '#9da3a8'], ['#6fb1d9', '#eab42c', '#f7f7f4', '#c8352b'], ['#263a6b', '#9fdcc0', '#eab42c', '#9da3a8'], ['#c8352b', '#eab42c', '#f7f7f4', '#28583f']];
const COLORS = ['skin', 'glow', 'eyes', 'ink', 'base'];

// ---------- a design ----------
const START = { buddy: { shape: 0, gaze: 0, mouth: 0, top: 1, arms: 2, feet: 2, skin: 1 }, planter: { shape: 0, gaze: 0, mouth: 1, top: 1, arms: 1, feet: 0, skin: 1, eyes: 1, armL: 70 }, dish: { shape: 1, gaze: 3, mouth: 0, top: 1, arms: 1, feet: 1, skin: 0, eyes: 2 } };
const fresh = kind => { const d = { kind, lean: 0 }; for (const k in COMMON) d[k] = COMMON[k][2]; for (const k in RANGES[kind]) d[k] = RANGES[kind][k][2]; return Object.assign(d, START[kind]); };
const seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function wild(kind, rnd) {
  const d = fresh(kind), pick = n => Math.floor(rnd() * n), all = { ...COMMON, ...RANGES[kind] };
  for (const k in all) { const [lo, hi, , step] = all[k], x = (rnd() + rnd()) / 2; d[k] = Math.min(hi, lo + Math.round((hi - lo) * x / step) * step); }
  for (const k in LISTS) d[k] = pick(LISTS[k].length);
  d.eyes = [1, 2, 2, 3, 3, 4, 5, 6][pick(8)]; d.eyeSize = 75 + pick(10) * 5; d.seed = 1 + pick(99);
  d.gaze = [0, 0, 0, 0, 1, 1, 2, 3, 3][pick(9)];
  if (d.top === 0 && rnd() < 0.7) d.top = 1 + pick(5);
  if (d.mouth === 5 && rnd() < 0.7) d.mouth = pick(5);
  if (kind === 'planter') d.h = Math.max(d.h, Math.round(d.w * 0.7)); else { if (d.stake) d.stake = 45 + pick(7) * 5; d.h = Math.max(d.h, d.w); d.lean = rnd() < 0.6 ? 0 : d.lean; }
  return { d, look: LOOKS[pick(LOOKS.length)] };
}
const tint = (look, kind) => ({ skin: look[0], glow: look[1], eyes: look[2], ink: '#202024', base: kind === 'buddy' && look[3] === '#9da3a8' ? '#28583f' : look[3] });
const keysOf = kind => [...Object.keys(LISTS), ...Object.keys(COMMON), ...Object.keys(RANGES[kind])];
const write = s => [s.d.kind, ...keysOf(s.d.kind).map(k => s.d[k]), ...COLORS.map(k => s.colors[k].slice(1))].join('.') + (s.name ? '~' + encodeURIComponent(s.name) : '');
function readIn(text) {
  const [body, name = ''] = text.split('~'), b = body.split('.'), kind = b.shift();
  if (!RANGES[kind]) return null;
  const d = fresh(kind), colors = tint(LOOKS[0]);
  for (const k of keysOf(kind)) { const v = parseInt(b.shift(), 10), [lo, hi] = LISTS[k] ? [0, LISTS[k].length - 1] : COMMON[k] || RANGES[kind][k]; if (Number.isFinite(v)) d[k] = Math.min(hi, Math.max(lo, v)); }
  for (const k of COLORS) { const c = b.shift(); if (/^[0-9a-f]{6}$/i.test(c || '')) colors[k] = '#' + c.toLowerCase(); }
  let n = '';
  try { n = decodeURIComponent(name).slice(0, 32); } catch { /* bad link */ }
  return { d, colors, name: n };
}

let state = { d: fresh('buddy'), colors: tint(LOOKS[0], 'buddy'), name: '' }, part = 'skin', view, inches = store.get('fc-inches', true), past = [], shelf = store.get('fc-shelf', []);
const linked = readIn(location.hash.slice(1)), resting = store.get('fc-now', '');
if (linked) state = linked; else if (resting) state = readIn(resting) || state;

// ---------- the panel ----------
const len = mm => inches ? `${(mm / 25.4).toFixed(mm < 254 ? 1 : 0)} in` : `${Math.round(mm)} mm`;
const svg = (body, box = '0 0 48 40') => `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`;
const line = p => `<path fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" d="${p}"/>`;
const silhouette = i => { const p = outline(i), q = [...p.map(([r, z]) => [24 + r * 0.86, 38 - z * 0.88]), ...p.slice().reverse().map(([r, z]) => [24 - r * 0.86, 38 - z * 0.88])]; return svg(`<path d="M${q.map(v => v.map(n => n.toFixed(1)).join(' ')).join('L')}z"/>`); };
const dome = '<path d="M10 40c0-12 5-18 14-18s14 6 14 18z" opacity=".4"/>', lump = '<path d="M14 40V22c0-7 4-11 10-11s10 4 10 11v18z" opacity=".4"/>';
const ICONS = {
  shape: silhouette,
  gaze: i => svg(['<circle cx="24" cy="20" r="14" opacity=".35"/><circle cx="25" cy="20" r="8"/>', '<circle cx="24" cy="20" r="14" opacity=".35"/><path d="M10 20a14 14 0 0 1 28 0z"/><circle cx="24" cy="24" r="6"/>', '<circle cx="24" cy="20" r="14" opacity=".35"/><path d="M10.500 16A14 14 0 0 1 37 14.500L38 24z"/><circle cx="23" cy="24" r="6"/>', '<path d="M9 11c10 0 17 6 17 18C15 29 9 22 9 11z"/><path d="M39 11c-10 0-13 6-13 18 9 0 13-7 13-18z" opacity=".35"/>'][i]),
  mouth: i => svg([line('M11 16q13 15 26 0'), '<path d="M9 13h30c0 10-6 16-15 16S9 23 9 13z" opacity=".45"/><path d="M12 13h7l-3.500 7zM20.500 13h7L24 20zM29 13h7l-3.500 7z"/>', line('M10 15q14 9 28 0') + '<path d="M15 18l6 2-3 10zM33 18l-6 2 3 10z"/>', '<circle cx="24" cy="20" r="8"/>', line('M9 23l6-6 6 6 6-6 6 6 6-6'), line('M18 20h12')][i]),
  top: i => svg(dome + ['', line('M20 24L14 9M28 24l6-15') + '<circle cx="13" cy="8" r="5"/><circle cx="35" cy="8" r="5"/>', '<path d="M13 28C7 22 7 12 11 5c1 8 5 13 11 17zM35 28c6-6 6-16 2-23-1 8-5 13-11 17z"/>', line('M20 24l-6-10M28 24l6-10') + '<circle cx="13" cy="9" r="7"/><circle cx="35" cy="9" r="7"/><g fill="var(--hole)"><circle cx="13" cy="9" r="2.600"/><circle cx="35" cy="9" r="2.600"/></g>', '<path d="M12 28L10 14l9 8 3-16 7 15 8-8-1 14z"/>', '<path d="M12 27L8 13l9 9 2-14 5 13 5-13 2 14 9-9-4 14z"/>'][i]),
  arms: i => svg(lump + ['', line('M14 28L6 18M34 28l8-10') + '<circle cx="6" cy="16" r="4"/><circle cx="42" cy="16" r="4"/>', line('M14 29l-5-4M34 28l8-15') + '<circle cx="8" cy="24" r="3.500"/><circle cx="42" cy="12" r="4"/>', line('M14 32L5 24M34 32l9-8M14 22L7 13M34 22l7-9') + '<circle cx="5" cy="23" r="3"/><circle cx="43" cy="23" r="3"/><circle cx="7" cy="12" r="3"/><circle cx="41" cy="12" r="3"/>', line('M14 32c-9-2-10-8-7-11s1-9-3-9M34 32c9-2 10-8 7-11s-1-9 3-9')][i]),
  feet: i => svg('<path d="M14 34V14c0-6 4-10 10-10s10 4 10 10v20z" opacity=".4"/>' + ['', '<path d="M9 36c0-5 3-7 7-7s6 2 6 7zM26 36c0-5 3-7 7-7s6 2 6 7z"/>', line('M16 33c-6 3-11 3-13-3M21 34c-2 3-6 4-9 3M32 33c6 3 11 3 13-3M27 34c2 3 6 4 9 3')][i]),
  skin: i => svg('<circle cx="24" cy="20" r="16" opacity=".4"/>' + ['', '<circle cx="17" cy="14" r="4"/><circle cx="30" cy="12" r="3"/><circle cx="33" cy="23" r="4.500"/><circle cx="21" cy="28" r="3.500"/>', '<g fill="none" stroke="currentColor" stroke-width="2.500"><circle cx="17" cy="15" r="4"/><circle cx="31" cy="14" r="3"/><circle cx="29" cy="27" r="4.500"/></g>', '<path d="M10.500 12h27l1.500 4H9zM8 20h32l-.6 5H8.600zM12 30h24l-4 4H16z"/>'][i]),
};
const tiles = key => { $(`#${key}`).style.setProperty('--across', LISTS[key].length % 3 ? LISTS[key].length : 3); $(`#${key}`).innerHTML = LISTS[key].map((c, i) => `<button data-list="${key}" data-i="${i}" aria-pressed="${i === state.d[key]}">${ICONS[key](i)}<span>${c}</span></button>`).join(''); };

const pc = v => `${v}%`;
function panel() {
  const { d } = state, r = RANGES[d.kind], c = (k, label, show) => slider(k, label, COMMON[k], show);
  for (const b of $$('[data-kind]')) b.setAttribute('aria-pressed', b.dataset.kind === d.kind);
  $('#about').textContent = ABOUT[d.kind];
  for (const k in LISTS) tiles(k);
  $('#sizes').innerHTML = Object.keys(r).filter(k => k !== 'lean').map(k => slider(k, LABELS[k], r[k], len)).join('') + (r.lean ? slider('lean', LABELS.lean, r.lean, v => v ? `${Math.abs(v)}% ${v < 0 ? 'left' : 'right'}` : 'Upright') : '');
  $('#eyeSliders').innerHTML = c('eyes', 'How many eyes', v => v) + c('eyeSize', 'Eye size', pc);
  $('#topSliders').innerHTML = d.top ? (d.top === 3 ? '<p class="hint">One stalk for each eye.</p>' : c('topN', d.top > 3 ? 'How many points' : 'How many', v => d.top === 4 ? v + 3 : d.top === 5 ? v * 2 + (d.kind === 'planter' ? 7 : 3) : v)) + c('topL', 'Length', pc) : '';
  $('#armSliders').innerHTML = d.arms ? c('armL', 'Arm length', pc) : '';
  $('#skinSliders').innerHTML = d.skin ? c('marks', d.skin === 3 ? 'How many stripes' : d.skin === 2 ? 'How many craters' : 'How many bumps', v => d.skin === 3 ? Math.min(9, Math.max(1, Math.round(v / 3))) : v) + c('markSize', d.skin === 3 ? 'Stripe width' : d.skin === 2 ? 'Crater size' : 'Bump size', pc) : '';
  $('#shuffle').hidden = !d.skin;
  $('#feetBox').hidden = d.kind === 'planter';
  inks();
  tag();
}
const shows = {};
function slider(key, label, [lo, hi, , step], show) { shows[key] = show; const v = state.d[key]; return `<label class="slide"><span>${label}</span><output>${show(v)}</output><input type="range" data-key="${key}" min="${lo}" max="${hi}" step="${step}" value="${v}" aria-valuetext="${show(v)}"></label>`; }
function inks() {
  $('#parts').innerHTML = COLORS.map(k => `<button data-part="${k}" aria-pressed="${k === part}"><i style="--c:${state.colors[k]}"></i>${partName(k)}</button>`).join('');
  const c = state.colors[part];
  $('#swatches').innerHTML = FILAMENT.map(([n, v]) => `<button data-color="${v}" style="--c:${v}" aria-label="${n}" title="${n}" aria-pressed="${v === c}"></button>`).join('') + `<label class="mix" title="Any color"><input type="color" value="${c}" aria-label="Any color for: ${partName(part).toLowerCase()}"></label>`;
}
function tag() {
  const n = nameOf(state.d), i = $('#name');
  i.placeholder = n.name;
  if (document.activeElement !== i) i.value = state.name;
  $('#from').textContent = n.from;
}

// ---------- change something, see it ----------
let due = 0, made = null;
function remake() { if (!due) due = requestAnimationFrame(() => { due = 0; make(); }); }
function make() {
  if (!view) return;
  const t = build(state.d);
  view.show({ ...state.d, rim: t.rim }, t.pieces);
  view.paint(state.colors);
  const rows = t.pieces.map(p => { const s = size(p); return { name: p.name, by: s.by, g: grams(p), fits: s.by[0] <= BED && s.by[1] <= BED && s.by[2] <= BED }; });
  const top = Math.max(...t.pieces.map(p => p.at[2] + (p.tip ? 0 : size(p).hi[2]))), low = state.d.kind === 'buddy' ? 0 : Math.min(...t.pieces.map(p => p.at[2]));
  t.free();
  made = rows;
  $('#facts').innerHTML = `<p class="tall"><b>${len(top - low)}</b> tall${state.d.kind === 'buddy' ? ' above the soil' : ''}</p><table><thead><tr><th>Piece</th><th>Size on the bed</th><th>Plastic</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.name}</td><td>${r.by.map(v => inches ? (v / 25.4).toFixed(1) : Math.round(v)).join(' × ')} ${inches ? 'in' : 'mm'}</td><td>${Math.max(1, Math.round(r.g))} g</td></tr>`).join('')}</tbody></table>
    <p>${rows.every(r => r.fits) ? `Fits a 7 × 7 in bed. About ${Math.round(rows.reduce((s, r) => s + r.g, 0) / 5) * 5 || 5} g of filament in all.` : 'One piece is too big for a 7 × 7 in bed.'}</p>`;
  const w = write(state);
  store.set('fc-now', w);
  if (location.hash) history.replaceState(null, '', location.pathname);
}
const remember = () => { const w = write(state); if (past[past.length - 1] !== w) past.push(w); if (past.length > 40) past.shift(); $('#undo').disabled = false; };
const say = t => { const n = $('#note'); n.textContent = t; clearTimeout(say.t); say.t = setTimeout(() => { n.textContent = ''; }, 5000); };
function wear(next, keep = true) { if (keep) remember(); state = next; part = 'skin'; if (view && !view.spin) view.az = -0.35; panel(); remake(); }

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.key) {
    if (!t.held) { remember(); t.held = true; }
    state.d[t.dataset.key] = +t.value;
    const s = shows[t.dataset.key](+t.value);
    t.previousElementSibling.textContent = s; t.setAttribute('aria-valuetext', s);
    tag(); remake();
  } else if (t.type === 'color') { if (!t.held) { remember(); t.held = true; } state.colors[part] = t.value; $(`[data-part="${part}"] i`).style.setProperty('--c', t.value); view?.paint(state.colors); store.set('fc-now', write(state)); } else if (t.id === 'name') { state.name = t.value.slice(0, 32); store.set('fc-now', write(state)); }
});
document.addEventListener('change', e => { e.target.held = false; if (e.target.type === 'color') inks(); });
document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  const s = b.dataset, again = sel => $(sel)?.focus();
  if (s.kind) { if (s.kind !== state.d.kind) { const n = fresh(s.kind); for (const k of [...Object.keys(LISTS), ...Object.keys(COMMON)]) n[k] = state.d[k]; wear({ d: n, colors: { ...state.colors }, name: state.name }); } } else if (s.list) { remember(); state.d[s.list] = +s.i; panel(); remake(); again(`[data-list="${s.list}"][data-i="${s.i}"]`); } else if (s.part) { part = s.part; inks(); again(`[data-part="${s.part}"]`); } else if (s.color) { remember(); state.colors[part] = s.color; inks(); view?.paint(state.colors); store.set('fc-now', write(state)); again(`[data-color="${s.color}"]`); } else if (s.open !== undefined) { const x = shelf[+s.open], n = x && readIn(x.w); if (n) { wear(n); say(`${x.name} has landed again.`); $('.stage').scrollIntoView({ block: 'nearest' }); } } else if (s.toss !== undefined) { const x = shelf[+s.toss]; if (b.sure) { shelf.splice(+s.toss, 1); store.set('fc-shelf', shelf); shelves(); say(`${x.name} is off the shelf.`); } else { b.sure = true; b.textContent = 'Press again'; setTimeout(() => { b.sure = false; if (b.isConnected) b.textContent = 'Remove'; }, 3000); } } else if (acts[b.id]) acts[b.id](b);
});

const acts = {
  wild() { const w = wild(state.d.kind, Math.random); wear({ d: w.d, colors: tint(w.look, w.d.kind), name: '' }); },
  daily() { wear(today()); say('Today’s visitor. A new one lands tomorrow, so put it on your shelf if you like it.'); $('.stage').scrollIntoView({ block: 'nearest' }); },
  shuffle() { remember(); state.d.seed = 1 + state.d.seed % 99; tag(); remake(); },
  undo() { const w = past.pop(); if (w) wear(readIn(w), false); $('#undo').disabled = !past.length; },
  apart(b) { view.wantApart = view.wantApart ? 0 : 1; view.need = true; b.textContent = view.wantApart ? 'Put it together' : 'Take it apart'; b.setAttribute('aria-pressed', !!view.wantApart); },
  units() { inches = !inches; store.set('fc-inches', inches); $('#units').textContent = inches ? 'Show millimeters' : 'Show inches'; panel(); make(); },
  save() {
    if (!view) return;
    const w = write(state), name = state.name || nameOf(state.d).name;
    if (shelf.some(x => x.w === w)) return say('That one is already on your shelf.');
    shelf.unshift({ w, name, pic: view.snap(), day: new Date().toISOString().slice(0, 10) });
    shelf = shelf.slice(0, 40);
    if (!store.set('fc-shelf', shelf)) { shelf.shift(); return say('This browser won’t save it. Copy the link instead.'); }
    shelves(); say(`${name} is on your shelf.`);
  },
  async share() {
    const url = `${location.origin}${location.pathname}#${write(state)}`, name = state.name || nameOf(state.d).name;
    if (matchMedia('(pointer: coarse)').matches && navigator.share) { try { await navigator.share({ title: name, url }); } catch { /* changed their mind */ } return; }
    try { await navigator.clipboard.writeText(url); say('Link copied. Anyone who opens it gets this exact alien.'); } catch { prompt('Copy this link', url); }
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
    const F = await import('./files.js'), t = build(state.d, true), title = state.name || nameOf(state.d).name, slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'alien';
    const link = `https://codybutryn.com/first-contact/#${write(state)}`;
    const notes = `${title}\r\n${KINDS[state.d.kind]}, designed at codybutryn.com/first-contact\r\n\r\nPieces: ${t.pieces.map(p => p.name).join(', ')}. Sizes are in millimeters.\r\nEach piece already sits the right way up. No supports needed.\r\nTry 0.2 mm layers, 2 walls and 15% infill. Pieces are made to slide together;\r\nif yours are tight, sand the joint a little or scale the outer piece up 1%.\r\n${state.d.kind === 'planter' ? 'Use PETG if it will live outside. Printed pots can seep a little, so keep the saucer.\r\n' : ''}\r\nOpen this design again: ${link}\r\n\r\nFree to print for yourself and as gifts. Please don't sell the files.\r\n`;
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
function today() { const n = dayNumber(), w = wild(Object.keys(KINDS)[n % 3], seeded(n * 6151)); return { d: w.d, colors: tint(w.look, w.d.kind), name: '' }; }

panel(); shelves();
$('#undo').disabled = true;
$('#units').textContent = inches ? 'Show millimeters' : 'Show inches';
{ const t = today(); $('#find').textContent = `${nameOf(t.d).name}, a ${KINDS[t.d.kind].toLowerCase()}`; }
if (!FREE_FILES) $('#files').hidden = true;
addEventListener('hashchange', () => { const n = readIn(location.hash.slice(1)); if (n) wear(n); });
try {
  const [{ View }] = await Promise.all([import('./view.js'), load()]);
  view = new View($('#view'));
  window.alien = { view, state: () => state, made: () => made };
  make();
  $('.stage').classList.add('ready');
} catch (err) {
  console.error(err);
  $('#wait').textContent = 'The 3D view couldn’t start. It needs a recent browser with WebGL and an internet connection.';
}
