// Crisper: everything runs in the browser over data/index.json.
// An index row is [id, title, photo, prep, cook, needs, ingredients, vegan, zeroWaste, source].
const $ = id => document.getElementById(id);
const PAGE = 24, KITCHEN = 'crisper.kitchen';

const LABEL = {
  'stovetop': 'Stovetop', 'oven': 'Oven', 'microwave': 'Microwave', 'air-fryer': 'Air fryer', 'blender': 'Blender', 'food-processor': 'Food processor',
  'grill': 'Grill', 'slow-cooker': 'Slow cooker', 'pressure-cooker': 'Pressure cooker', 'rice-cooker': 'Rice cooker', 'toaster': 'Toaster oven', 'mixer': 'Electric mixer',
  'waffle-iron': 'Waffle iron', 'bread-machine': 'Bread machine', 'sandwich-press': 'Sandwich press', 'ice-cream-maker': 'Ice cream maker', 'dehydrator': 'Dehydrator',
};
const ICON = {
  'stovetop': '<path d="M3 21h26M6 21v5h20v-5M8 21v-9h14v9M22 14h7"/><path d="M12 8c-1.500-1.500 1.500-2.500 0-4M18 8c-1.500-1.500 1.500-2.500 0-4"/>',
  'oven': '<rect x="4" y="4" width="24" height="24" rx="2"/><path d="M4 11h24M9 7.500h.01M14 7.500h.01M23 7.500h.01"/><rect x="8" y="15" width="16" height="9" rx="1"/>',
  'microwave': '<rect x="2" y="7" width="28" height="18" rx="2"/><rect x="6" y="11" width="14" height="10" rx="1"/><path d="M25 12h.01M25 16h.01M25 20h.01M9 17c1.500-2 2.500 1 4-1s2.500 1 4-1"/>',
  'air-fryer': '<path d="M7 28h18a2 2 0 0 0 2-2V12a8 8 0 0 0-8-8h-6a8 8 0 0 0-8 8v14a2 2 0 0 0 2 2zM5 15h22M13 19h6v5h-6zM12 10h8"/>',
  'blender': '<path d="M9 4h14l-2 15H11zM23 7h4v7h-4.800M11 19l-2 9h14l-2-9M16 24h.01M13 4V2.500h6V4"/>',
  'food-processor': '<path d="M6 9h18v9a3 3 0 0 1-3 3H9a3 3 0 0 1-3-3zM5 9h20M12 9V4h6v5M24 12h3v5h-3M8 21v7h14v-7M15 12v5M11.500 17h7"/>',
  'grill': '<path d="M4 13h24a12 9 0 0 1-24 0zM10 21l-4 8M22 21l4 8M8 26h16M11 9c-1.500-1.500 1.500-3 0-5M16 9c-1.500-1.500 1.500-3 0-5M21 9c-1.500-1.500 1.500-3 0-5"/>',
  'slow-cooker': '<path d="M5 14h22l-1.500 11a2 2 0 0 1-2 2h-15a2 2 0 0 1-2-2zM5 14a11 7 0 0 1 22 0M14 7V5h4v2M2 17h3M27 17h3M16 21h.01"/>',
  'pressure-cooker': '<path d="M6 13h20v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM4 13h24M8 13a8 5 0 0 1 16 0M16 8V4M13 4h6M12 18h8v5h-8z"/>',
  'rice-cooker': '<path d="M4 15h24v7a6 6 0 0 1-6 6H10a6 6 0 0 1-6-6zM5 15a11 8 0 0 1 22 0M13 5h6M13 21h6M22 7c1-1.200-.5-2 .5-3.500"/>',
  'toaster': '<rect x="2" y="8" width="28" height="17" rx="2"/><rect x="5" y="11" width="17" height="11" rx="1"/><path d="M5 17h17M26 13h.01M26 17h.01M26 21h.01M6 25v2M26 25v2"/>',
  'mixer': '<path d="M5 11a5 5 0 0 1 5-5h14a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3H8M8 14v9M5 28h20M8 23a3 3 0 0 0-3 5M20 14v3M15 17h11c0 5-2 7-5.500 7S15 22 15 17z"/>',
  'waffle-iron': '<circle cx="15" cy="16" r="11"/><path d="M26 16h4M11 6v20M19 6v20M5 12h20M5 20h20"/>',
  'bread-machine': '<path d="M8 28V14a4 4 0 0 1-1-7.500C9 4 23 4 25 6.500A4 4 0 0 1 24 14v14zM13 14v4M19 14v4"/>',
  'sandwich-press': '<path d="M3 20h26v5H3zM3 16l24-8 1.500 4.500L6 20M27 8l3-1M6 25v2M26 25v2"/>',
  'ice-cream-maker': '<path d="M9 14h14l-7 15zM8 14a8 8 0 0 1 16 0M12.500 19.500l6 4M19.500 19.500l-6 4"/>',
  'dehydrator': '<path d="M5 6h22v5H5zM5 11h22v5H5zM5 16h22v5H5zM5 21h22v6H5zM10 6V4h12v2M16 24h.01"/>',
  'none': '<path d="M4 15h24a12 11 0 0 1-24 0zM11 28h10M9 15c-1-5 3-8 7-5 1-5 8-4 7 5"/>',
};
const PREP = [['Up to 10 min', 0, 10], ['10 to 20 min', 11, 20], ['20 to 40 min', 21, 40], ['Over 40 min', 41, 1e9]];
const COOK = [['No cooking', 0, 0], ['Up to 15 min', 1, 15], ['15 to 30 min', 16, 30], ['30 to 60 min', 31, 60], ['1 to 2 hours', 61, 120], ['Over 2 hours', 121, 1e9]];
const BUY = [['Anything', 99], ['Up to 5 things', 5], ['Up to 2 things', 2], ['Nothing', 0]];

const icon = (k, t) => { const s = document.createElement('span'); s.innerHTML = `<svg class="i" viewBox="0 0 32 32" ${t ? 'role="img"' : 'aria-hidden="true"'}>${t ? `<title>${LABEL[k]}</title>` : ''}${ICON[k]}</svg>`; return s.firstChild; };
// Recipe text comes from other people's files, so it only ever goes in as text.
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (v != null && v !== false) k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v);
  e.append(...kids.flat().filter(x => x != null && x !== false && x !== ''));
  return e;
}
const mins = m => m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} hr${m % 60 ? ` ${m % 60} min` : ''}` : `${Math.round(m / 1440)} day${m >= 2160 ? 's' : ''}`;
const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

let D, rows, shown = PAGE, list = [];
const S = { q: '', vegan: false, zero: false, saved: false, apps: new Set(), prep: new Set(), cook: new Set(), have: new Set(), buy: 0, sort: 'best' };

function photo(r) {
  const p = r[2];
  return !p ? '' : p[0] === '~' ? `https://img.sndimg.com/food/image/upload/w_555,h_416,c_fit,fl_progressive,q_80/v1/img/recipes/${p.slice(1)}` : /^https?:/.test(p) ? p : `img/${p}`;
}
const fold = s => s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ');
// "berries" should find "berry", and "cookies" "cookie", so each word is tried in its likely singular forms.
const forms = w => (w.length < 4 ? [w] : /ies$/.test(w) ? [w.slice(0, -3) + 'y', w.slice(0, -1)] : /[^aeiou]y$/.test(w) ? [w, w.slice(0, -1) + 'ies'] : /(?:sh|ch|ss|x|to|go)es$/.test(w) ? [w.slice(0, -2)] : /[^s]s$/.test(w) ? [w.slice(0, -1)] : [w]).map(f => ' ' + f);

// ── Saved recipes, what you've made, and the shopping list ──────────────
const BOOK = 'crisper.book', today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const Book = Object.assign({ saved: [], made: {}, list: [] }, (() => { try { return JSON.parse(localStorage.getItem(BOOK) || '{}'); } catch { return {}; } })());
function keepBook() { try { localStorage.setItem(BOOK, JSON.stringify(Book)); } catch { /* private mode */ } counts(); }
function counts() {
  $('n-saved').textContent = Book.saved.length ? `Saved (${Book.saved.length})` : 'Saved';
  const left = Book.list.filter(x => !x.done).length;
  $('listbtn').textContent = left ? `Shopping list (${left})` : 'Shopping list';
}
function mark(host, r) {
  const on = Book.saved.includes(r[0]), made = Book.made[r[0]] || [], now = made.includes(today());
  const redo = f => { f(); keepBook(); mark(host, r); S.saved ? search() : draw(fold(S.q).split(' ').filter(Boolean).map(forms), true); };
  const when = made.length && new Date(made.at(-1) + 'T12:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const focus = host.contains(document.activeElement) ? [...host.querySelectorAll('button')].indexOf(document.activeElement) : -1;
  host.replaceChildren(
    el('button', { type: 'button', 'aria-pressed': String(on), onclick: () => redo(() => { Book.saved = on ? Book.saved.filter(x => x !== r[0]) : [r[0], ...Book.saved]; }) }, on ? 'Saved' : 'Save'),
    el('button', { type: 'button', 'aria-pressed': String(now), onclick: () => redo(() => { const m = now ? made.filter(x => x !== today()) : [...made, today()]; if (m.length) Book.made[r[0]] = m; else delete Book.made[r[0]]; }) }, now ? 'Made it today' : 'I made this'),
    made.length ? el('p', {}, now && made.length === 1 ? 'First time making this one.' : `Made ${made.length === 1 ? 'once' : `${made.length} times`}${now ? '' : `, last on ${when}`}.`) : '');
  if (focus >= 0) host.querySelectorAll('button')[focus]?.focus();
}
function addToList(items, from) {
  for (const t of items) if (!Book.list.some(x => x.t === t && x.from === from && !x.done)) Book.list.push({ t, from, done: false });
  keepBook();
}
function openList() {
  const box = $('shop'), left = Book.list.filter(x => !x.done), groups = [...new Set(Book.list.map(x => x.from))];
  const put = el('input', { type: 'text', placeholder: 'Add something else', maxLength: 80, 'aria-label': 'Add something else' });
  const again = () => { keepBook(); openList(); };
  const say = el('p', { className: 'src', role: 'status' });
  box.replaceChildren(el('button', { type: 'button', className: 'shut', onclick: () => box.close() }, 'Close'), el('div', { className: 'scroll nopic' }, el('div', { className: 'inner' },
    el('h2', { id: 's-title' }, 'Shopping list'),
    Book.list.length ? '' : el('p', {}, 'Nothing on it. Open a recipe and send over what you’re missing, or add your own below.'),
    groups.flatMap(g => [el('h3', {}, g || 'Everything else'), el('ul', { className: 'buylist' }, Book.list.filter(x => x.from === g).map(x => el('li', {}, el('label', {}, el('input', { type: 'checkbox', checked: x.done, onchange: e => { x.done = e.target.checked; keepBook(); } }), el('span', {}, x.t)))))]),
    el('form', { className: 'addone', onsubmit: e => { e.preventDefault(); const t = put.value.trim(); if (t) { addToList([t], ''); openList(); $('shop').querySelector('form input').focus(); } } }, put, el('button', { type: 'submit' }, 'Add')),
    Book.list.length ? el('div', { className: 'keep' },
      el('button', { type: 'button', onclick: async () => {
        const text = groups.map(g => [g || 'Everything else', ...Book.list.filter(x => x.from === g && !x.done).map(x => '- ' + x.t)]).filter(g => g.length > 1).map(g => g.join('\n')).join('\n\n') || 'All done';
        try { if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: 'Shopping list', text }); else { await navigator.clipboard.writeText(text); say.textContent = 'Copied. Paste it anywhere.'; } } catch (e) { if (e.name !== 'AbortError') say.textContent = 'This browser won’t let me copy it.'; }
      } }, 'Send or copy'),
      el('button', { type: 'button', onclick: () => { Book.list = Book.list.filter(x => !x.done); again(); } }, 'Clear what’s checked')) : '', say)));
  if (!box.open) box.showModal();
}

// One idea a day, picked from what you can cook. Everyone with the same kitchen gets the same one.
let nudge = 0;
const NOT_DINNER = /\b(chutney|sauce|salsa|gravy|dip|relish|pickles?|tea|chai|coffee|cocoa|latte|cookies?|bars?|cakes?|cupcakes?|cheesecake|pie|tart|crust|bread|loaf|rolls?|buns?|scones?|biscuits?|muffins?|brownies?|blondies?|fudge|candy|candied|toffee|truffles?|frosting|icing|glaze|dressing|vinaigrette|syrup|jam|jelly|marmalade|preserves|smoothies?|shake|punch|lemonade|cocktail|martini|margaritas?|drink|juice|liqueur|wine|butter|spread|seasoning|mix|spices?|powder|sorbet|ice cream|popsicles?|pudding|custard|mousse|cobbler|crisp|crumble|granola|popcorn|pancakes?|waffles?|cereal|oatmeal|topping|whipped|dessert|chocolate|croutons|stock|marinade|rub|dough|chips|nuts|shortbread|meringues?|snickerdoodles?|donuts?|doughnuts?|cinnamon)\b/i;
function tonight() {
  const box = $('tonight'), quiet = S.q || S.saved || !list.length;
  box.hidden = !!quiet;
  if (quiet) return;
  const fair = list.filter(r => r[2] && (!NOT_DINNER.test(r[1]) || /pot pie|shepherd/i.test(r[1])) && r.ing.length > 3 && (r[3] || r[4]) && (r[3] || 0) + (r[4] || 0) <= 90), best = S.have.size ? fair.filter(r => r.miss <= 3) : fair, pool = best.length > 6 ? best : fair;
  if (!pool.length) { box.hidden = true; return; }
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5), r = pool[((day * 7919 + nudge * 104729) % pool.length + pool.length) % pool.length];
  const t = (r[3] || 0) + (r[4] || 0), img = el('img', { src: photo(r), alt: '', referrerPolicy: 'no-referrer' });
  img.onerror = () => { if (nudge < 40) { nudge++; tonight(); } else box.hidden = true; };
  const why = S.have.size ? (r.miss ? `You’d need to buy ${plural(r.miss, 'thing')}.` : 'You already have everything.') : 'Check off your kitchen and these get picked to fit it.';
  const focus = box.contains(document.activeElement);
  box.replaceChildren(el('a', { href: '#' + r[0], className: 'pic', tabIndex: -1, 'aria-hidden': 'true' }, img), el('div', {}, el('p', { className: 'when' }, 'Tonight’s idea'), el('h3', {}, el('a', { href: '#' + r[0] }, r[1])), el('p', {}, `${mins(t)} start to finish. ${why}`),
    el('button', { type: 'button', className: 'link', onclick: () => { nudge++; tonight(); } }, 'Something else')));
  if (focus) box.querySelector('button').focus();
}

// ── Filtering ───────────────────────────────────────────────────────────
const inRange = (v, set, table) => !set.size || (v != null && [...set].some(i => v >= table[i][1] && v <= table[i][2]));
const missing = r => { let n = 0; for (const i of r.ing) if (!S.have.has(i)) n++; return n; };

function matches(r, words, skip) {
  if (skip !== 'vegan' && S.vegan && !r[7]) return false;
  if (skip !== 'zero' && S.zero && !r[8]) return false;
  if (skip !== 'saved' && S.saved && !Book.saved.includes(r[0])) return false;
  if (skip !== 'apps' && S.apps.size && !r.need.every(o => o.some(a => S.apps.has(a)))) return false;
  if (skip !== 'time' && !(inRange(r[3], S.prep, PREP) && inRange(r[4], S.cook, COOK))) return false;
  if (skip !== 'buy' && S.have.size && S.buy && missing(r) > BUY[S.buy][1]) return false;
  if (skip !== 'q' && !words.every(w => w.some(f => r.text.includes(f)))) return false;
  return true;
}

function search() {
  const words = fold(S.q).split(' ').filter(Boolean).map(forms);
  list = rows.filter(r => matches(r, words));
  const have = S.have.size;
  for (const r of list) {
    r.miss = have ? missing(r) : r.ing.length;
    r.hit = words.length && words.every(w => w.some(f => r.name.includes(f))) ? 0 : 1;
    r.idle = S.apps.size && !r.need.length ? 1 : 0;
  }
  const t = r => r[3] == null && r[4] == null ? 1e9 : (r[3] || 0) + (r[4] || 0);
  const by = {
    best: (a, b) => a.hit - b.hit || (S.zero ? (a[8] === 1) - (b[8] === 1) : 0) || a.idle - b.idle || (have ? a.miss - b.miss || !a[2] - !b[2] || b.ing.length - a.ing.length : 0) || a.i - b.i,
    quick: (a, b) => t(a) - t(b) || a.i - b.i,
    buy: (a, b) => a.miss - b.miss || a.i - b.i,
    az: (a, b) => a[1].localeCompare(b[1]),
  };
  list.sort(by[S.sort]);
  shown = PAGE;
  draw(words);
}

// ── Results ─────────────────────────────────────────────────────────────
const cap = s => s[0].toUpperCase() + s.slice(1);
const nameOf = i => { const s = D.staples[i]; return s ? s[1].toLowerCase() : D.vocab[i]; };

function card(r) {
  const src = photo(r);
  const pic = el('div', { className: 'pic' }, icon('none'));
  if (src) {
    const img = el('img', { src, alt: '', loading: 'lazy', decoding: 'async', referrerPolicy: 'no-referrer' });
    img.onerror = () => img.remove();
    pic.append(img);
  }
  if (r[7]) pic.append(el('span', { className: 'tag' }, 'Vegan'));
  const made = Book.made[r[0]]?.length;
  if (made || Book.saved.includes(r[0])) pic.append(el('span', { className: 'tag mine' }, made ? `Made ${made === 1 ? 'once' : made === 2 ? 'twice' : made + ' times'}` : 'Saved'));
  const time = [r[3] ? `${mins(r[3])} prep` : '', r[4] ? `${mins(r[4])} cooking` : r[4] === 0 ? 'no cooking' : ''].filter(Boolean).join(', ');
  const info = el('div', { className: 'info' }, el('h3', {}, r[1]), time && el('p', { className: 'time' }, time));
  if (r[8]) info.append(el('p', { className: 'zw' }, zeroText(r)));
  if (S.have.size) {
    const buy = r.ing.filter(i => !S.have.has(i)).map(nameOf);
    info.append(el('p', { className: 'need' }, buy.length ? [`Buy ${buy.slice(0, 3).join(', ')}`, buy.length > 3 ? ` and ${buy.length - 3} more` : ''] : el('b', {}, 'You have everything')));
  }
  info.append(el('div', { className: 'uses' }, r.need.length ? r.need.map(o => icon(D.appliances[o.find(a => S.apps.has(a)) ?? o[0]], true)) : el('span', { className: 't' }, 'No appliances')));
  return el('a', { className: 'card', href: '#' + r[0] }, pic, info);
}
const zeroText = r => r[8] === 1 ? 'No throwaway packaging' : `Uses up ${D.zero[r[8] - 1]}`;

function draw(words, still) {
  $('count').textContent = plural(list.length, 'recipe');
  $('jump').textContent = list.length ? `See ${plural(list.length, 'recipe')}` : 'No recipes match';
  $('grid').replaceChildren(...list.slice(0, shown).map(card));
  $('more').hidden = list.length <= shown;
  $('zero-note').hidden = !S.zero;
  const empty = $('empty');
  empty.hidden = !!list.length;
  if (!still) tonight();
  if (!list.length && S.saved && !Book.saved.length) empty.replaceChildren(el('h3', {}, 'No saved recipes yet'), el('p', {}, 'Open a recipe you like and press Save. It stays in this browser, ready for next time.'), el('button', { type: 'button', className: 'link', onclick: () => { S.saved = false; sync(); search(); } }, 'Back to all recipes'));
  else if (!list.length) {
    // Say which single filter is in the way, with how many recipes dropping it brings back.
    const ways = [['q', S.q, 'Clear the search', () => { S.q = $('q').value = ''; }], ['apps', S.apps.size, 'Use any appliance', () => S.apps.clear()], ['time', S.prep.size + S.cook.size, 'Take any amount of time', () => { S.prep.clear(); S.cook.clear(); }],
      ['buy', S.have.size && S.buy, 'Buy anything needed', () => { S.buy = 0; }], ['vegan', S.vegan, 'Include vegetarian', () => { S.vegan = false; }], ['zero', S.zero, 'Turn off zero-waste', () => { S.zero = false; }], ['saved', S.saved, 'Look past your saved recipes', () => { S.saved = false; }]]
      .filter(w => w[1]).map(w => [...w, rows.filter(r => matches(r, words, w[0])).length]).filter(w => w[4]).sort((a, b) => b[4] - a[4]);
    empty.replaceChildren(el('h3', {}, 'Nothing fits all of that'), el('p', {}, ways.length ? 'Loosen one of these and you’ll have options:' : 'Try clearing a few of your choices.'),
      el('ul', {}, ways.map(w => el('li', {}, el('button', { type: 'button', className: 'link', onclick: () => { w[3](); sync(); search(); } }, `${w[2]} (${w[4].toLocaleString('en-US')})`)))));
  }
}
$('more').onclick = () => {
  const from = shown;
  shown += PAGE;
  $('grid').append(...list.slice(from, shown).map(card));
  $('more').hidden = list.length <= shown;
  $('grid').children[from]?.focus();
};

// ── One recipe ──────────────────────────────────────────────────────────
const shards = new Map();
const detail = r => {
  const n = Math.floor(r.i / D.shard);
  if (!shards.has(n)) shards.set(n, fetch(`data/d/${n}.json`).then(x => { if (!x.ok) throw x.status; return x.json(); }).catch(e => { shards.delete(n); throw e; }));
  return shards.get(n).then(a => a[r.i % D.shard]);
};

async function open(id) {
  const r = rows.find(x => x[0] === id), dlg = $('dlg');
  if (!r) return shut();
  const src = photo(r), body = el('div', { className: 'inner' });
  const either = o => o.map(a => LABEL[D.appliances[a]].toLowerCase()).join(' or ');
  const uses = r.need.length ? cap(r.need.map(either).join(', ')) : 'No appliances';
  const facts = el('dl', { className: 'facts' });
  const fact = (k, v) => v && facts.append(el('dt', {}, k), el('dd', {}, v));
  fact('Prep', r[3] ? mins(r[3]) : ''); fact('Cooking', r[4] ? mins(r[4]) : r[4] === 0 ? 'None' : ''); fact('You’ll use', uses);
  fact('Diet', r[7] ? 'Vegan' : 'Vegetarian'); fact('Zero-waste', r[8] ? zeroText(r) : '');
  const keep = el('div', { className: 'keep' });
  mark(keep, r);
  body.append(el('h2', { id: 'd-title' }, r[1]), facts, keep);
  const scroll = el('div', { className: 'scroll' });
  if (src) {
    const img = el('img', { src, alt: r[1], referrerPolicy: 'no-referrer' });
    const hero = el('div', { className: 'hero' }, img);
    img.onerror = () => { hero.remove(); dlg.classList.add('nopic'); };
    scroll.append(hero);
  }
  dlg.classList.toggle('nopic', !src);
  scroll.append(body);
  dlg.replaceChildren(el('button', { type: 'button', className: 'shut', onclick: back }, 'Close'), scroll);
  if (!dlg.open) dlg.showModal();
  let d;
  try { d = await detail(r); } catch { body.append(el('p', { className: 'src' }, 'The ingredients didn’t load. Check your connection, then close this and open it again.')); return; }
  if (location.hash.slice(1) !== id) return;
  fact('Serves', d.s);
  const site = D.sources[r[9]], picked = S.have.size;
  body.append(el('h3', {}, 'Ingredients'), el('ul', { className: 'ings' }, d.i.map(([t, k]) => el('li', { className: picked && (k < 0 || S.have.has(k)) ? 'have' : '' }, t, picked && (k < 0 || S.have.has(k)) ? el('span', { className: 'sr' }, ' (you have this)') : ''))));
  const buy = d.i.filter(([, k]) => !(picked && (k < 0 || S.have.has(k)))).map(x => x[0]);
  if (buy.length) body.append(el('button', { type: 'button', className: 'plain', onclick: e => { addToList(buy, r[1]); e.target.textContent = 'Added to your shopping list'; e.target.disabled = true; } }, picked ? `Put the ${plural(buy.length, 'thing')} you’re missing on my shopping list` : 'Put these on my shopping list'));
  if (d.m) body.append(el('h3', {}, 'Method'), el('ol', { className: 'steps' }, d.m.map(s => el('li', {}, s))), el('p', { className: 'src' }, `Public domain recipe${d.b ? ` by ${d.b}` : ''}, from `, el('a', { href: d.u, target: '_blank', rel: 'noopener' }, site), '.'));
  else body.append(el('a', { className: 'go', href: d.u, target: '_blank', rel: 'noopener' }, `Get amounts and steps at ${site}`), el('p', { className: 'src' }, `Recipe${r[2] ? ' and photo' : ''} ${d.b ? `by ${d.b}, ` : ''}from ${site}.`));
}
function shut() { if ($('dlg').open) $('dlg').close(); }
let came = false;
function back() { came ? history.back() : (history.replaceState(null, '', location.pathname), shut()); }
function route() { const id = decodeURIComponent(location.hash.slice(1)); if (id && id !== 'results') open(id); else shut(); }
$('listbtn').onclick = openList;
$('shop').addEventListener('click', e => { if (e.target === $('shop')) $('shop').close(); });
addEventListener('storage', e => { if (e.key === BOOK) { Object.assign(Book, JSON.parse(e.newValue || '{}')); counts(); } });
addEventListener('hashchange', e => { came = !!e.newURL.split('#')[1]; route(); });
$('dlg').addEventListener('cancel', e => { e.preventDefault(); back(); });
$('dlg').addEventListener('click', e => { if (e.target === $('dlg')) back(); });

// ── Controls ────────────────────────────────────────────────────────────
const box = (cls, label, title, input, ic) => el('label', { className: cls, title }, input, el('span', {}, ic, label));
const toggler = set => (key, on) => { on ? set.add(key) : set.delete(key); };
function checks(host, items, set, cls = 'chip') {
  const t = toggler(set);
  host.replaceChildren(...items.map(([key, label, title, ic]) => box(cls, label, title, el('input', { type: 'checkbox', value: key, onchange: e => { t(key, e.target.checked); sync(); search(); } }), ic)));
}
function sync() {
  for (const [id, set] of [['apps', S.apps], ['prep', S.prep], ['cook', S.cook], ['staples', S.have], ['staples2', S.have]]) for (const i of $(id).querySelectorAll('input')) i.checked = set.has(+i.value);
  for (const i of $('buy').querySelectorAll('input')) i.checked = +i.value === S.buy;
  $('vegan').checked = S.vegan; $('zero').checked = S.zero; $('saved').checked = S.saved; $('buyset').disabled = !S.have.size;
  const say = (id, n) => { $(id).textContent = n ? `${n} checked` : ''; };
  say('n-app', S.apps.size); say('n-time', S.prep.size + S.cook.size); say('n-st', S.have.size);
  try { localStorage.setItem(KITCHEN, JSON.stringify({ a: [...S.apps].map(i => D.appliances[i]), s: [...S.have].map(i => D.vocab[i]) })); } catch { /* private mode */ }
}
function moreStaples(on) { $('staples2').hidden = !on; $('st-more').setAttribute('aria-expanded', on); $('st-more').textContent = on ? 'Show fewer' : `Show ${D.staples.length - 20} more`; }

function setup() {
  // Offer an appliance only if some recipe here uses it.
  const used = new Set(rows.flatMap(r => r.need.flat()));
  checks($('apps'), D.appliances.map((a, i) => [i, LABEL[a], null, icon(a)]).filter(a => used.has(a[0])), S.apps, 'app');
  checks($('prep'), PREP.map((p, i) => [i, p[0]]), S.prep);
  checks($('cook'), COOK.map((p, i) => [i, p[0]]), S.cook);
  const st = D.staples.map((s, i) => [i, s[1], s[2] || null]);
  checks($('staples'), st.slice(0, 20), S.have); checks($('staples2'), st.slice(20), S.have);
  $('buy').replaceChildren(...BUY.map((b, i) => box('chip', b[0], null, el('input', { type: 'radio', name: 'buy', value: i, onchange: () => { S.buy = i; search(); } }))));
  $('st-more').onclick = () => moreStaples($('staples2').hidden);
  $('st-all').onclick = () => { for (let i = 0; i < 20; i++) S.have.add(i); sync(); search(); };
  $('st-none').onclick = () => { S.have.clear(); sync(); search(); };
  $('reset').onclick = () => { for (const s of [S.apps, S.prep, S.cook, S.have]) s.clear(); Object.assign(S, { q: '', vegan: false, zero: false, saved: false, buy: 0 }); $('q').value = ''; sync(); search(); };
  for (const k of ['vegan', 'zero', 'saved']) $(k).onchange = e => { S[k] = e.target.checked; search(); };
  $('sort').onchange = e => { S.sort = e.target.value; search(); };
  let t; $('q').oninput = e => { clearTimeout(t); t = setTimeout(() => { S.q = e.target.value; search(); }, 120); };
  $('searchform').onsubmit = e => { e.preventDefault(); $('q').blur(); S.q = $('q').value; search(); $('results').scrollIntoView(); };
  $('panel').onsubmit = e => e.preventDefault();
  $('jump').onclick = e => { e.preventDefault(); $('results').scrollIntoView(); };
  try {
    const k = JSON.parse(localStorage.getItem(KITCHEN) || '{}');
    for (const a of k.a || []) { const i = D.appliances.indexOf(a); if (used.has(i)) S.apps.add(i); }
    for (const s of k.s || []) { const i = D.vocab.indexOf(s); if (i >= 0 && i < D.staples.length) S.have.add(i); }
  } catch { /* start fresh */ }
  moreStaples([...S.have].some(i => i >= 20));
  new IntersectionObserver(([e]) => $('jump').classList.toggle('off', e.isIntersecting), { rootMargin: '0px 0px -45% 0px' }).observe($('results'));
}

if (matchMedia('(max-width:900px)').matches) for (const d of document.querySelectorAll('[data-desk]')) d.open = false;

try {
  const res = await fetch('data/index.json');
  if (!res.ok) throw res.status;
  D = await res.json();
  rows = D.recipes;
  rows.forEach((r, i) => {
    r.i = i; r.need = D.needs[r[5]]; r.ing = r[6];
    r.name = ' ' + fold(r[1]);
    r.text = ` ${fold([r[1], ...r.ing.map(k => D.vocab[k]), ...r.need.flat().map(a => LABEL[D.appliances[a]])].join(' '))}`;
  });
  setup(); counts(); sync(); search(); route();
  $('credits').textContent = `${plural(rows.length, 'recipe')} from ${D.sources.join(', ').replace(/, ([^,]*)$/, ' and $1')}. Photos belong to the cooks who shared them.`;
} catch (e) {
  console.error(e);
  $('count').textContent = 'The recipes didn’t load. Refresh to try again.';
}
