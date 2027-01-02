// Shows one design at a time: /sports-3d/#tee-rex or /smiski-3d/#shag-pad
// Both pages use this file. Each page's <body> names its section of the shop
// page, its first design and its title. Names, descriptions and pictures are
// read from that section, so there is one place to edit them. Each models/<name>.json is a
// simplified, assembled preview for looking at. It is not the print file.
import { gl, canvas, AZ, build, show as display, clear } from './stage.js';

const $ = id => document.getElementById(id);
const { section: SECTION, first: FIRST, title: TITLE } = document.body.dataset;
const FACING = { 'tee-hedgehog': 0.3, 'first-home-run': -0.3, 'two-hundred-club': -0.25, 'gherkin-the-great': -0.3 };  // the few that look better from another side

/* ---------- which design ---------- */
const cards = new Map();
const shop = fetch('../shop.html').then(r => { if (!r.ok) throw 0; return r.text(); }).then(html => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  let row;
  for (const n of doc.querySelectorAll(`#${SECTION} h3, #${SECTION} .kit article`)) {
    if (n.matches('h3')) { const h = document.createElement('h3'); h.textContent = n.textContent; row = document.createElement('div'); $('list').append(h, row); continue; }
    const id = n.querySelector('a[href*="-3d/#"]')?.getAttribute('href').split('#')[1], pic = n.querySelector('img');
    if (!id) continue;
    const card = { name: n.querySelector('h4').textContent, about: n.querySelector('p').textContent, spec: n.querySelector('.spec').textContent };
    cards.set(id, card);
    const a = document.createElement('a'), img = new Image(1000, 750), s = document.createElement('span');
    a.href = '#' + id; img.loading = 'lazy'; img.alt = ''; img.src = '../' + pic.getAttribute('src'); s.textContent = card.name;
    a.append(img, s); row.append(a);
  }
}).catch(() => { /* the model still opens without its description */ });

let turnNo = 0;
async function show() {
  const me = ++turnNo, id = /^#[a-z0-9-]+$/.test(location.hash) ? location.hash.slice(1) : FIRST;
  clear(); $('wait').textContent = 'Loading the design';
  const model = fetch(`models/${id}.json`).then(r => { if (!r.ok) throw 0; return r.json(); }).catch(() => null);
  await shop;
  if (me !== turnNo) return;
  const c = cards.get(id);
  $('name').textContent = c?.name ?? TITLE;
  $('about').textContent = c?.about ?? ''; $('spec').textContent = c?.spec ?? '';
  document.title = c ? `${c.name} in 3D by Cody Butryn` : `${TITLE} by Cody Butryn`;
  canvas.setAttribute('aria-label', `3D view${c ? ' of ' + c.name : ''}. Drag or use the arrow keys to turn it, plus and minus to zoom.`);
  for (const a of $('list').querySelectorAll('a')) if (a.hash === '#' + id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
  const parts = await model;
  if (me !== turnNo) return;
  if (!gl) { $('wait').textContent = 'This browser can’t show 3D. The pictures are in the shop.'; return; }
  if (!parts) { $('wait').textContent = 'That design didn’t load. Pick another one or try again.'; return; }
  display(build(parts), FACING[id] ?? AZ); $('wait').textContent = '';
}
addEventListener('hashchange', () => { show(); scrollTo(0, 0); document.querySelector('.look aside').scrollTop = 0; });
show();
