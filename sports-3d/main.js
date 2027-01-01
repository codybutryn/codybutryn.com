// Shows one design at a time: /sports-3d/#tee-rex or /smiski-3d/#shag-pad
// Both pages use this file. Each page's <body> names its section of the shop
// page, its first design and its title. Names, descriptions and pictures are
// read from that section, so there is one place to edit them. Each models/<name>.json is a
// simplified, assembled preview for looking at. It is not the print file.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const $ = id => document.getElementById(id);
const { section: SECTION, first: FIRST, title: TITLE } = document.body.dataset;
const AZ = Number(document.body.dataset.turn ?? -0.6);  // the side a design opens on
const FACING = { 'tee-hedgehog': 0.3 };              // the few that look better from another side

/* ---------- the scene ---------- */
const canvas = $('view');
let gl;
try { gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch { /* handled in show() */ }
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.05, 60);
const turn = new THREE.Group(), stand = new THREE.Group();
stand.rotation.x = -Math.PI / 2;                      // the designs have z pointing up
turn.add(stand); scene.add(turn);
const key = new THREE.DirectionalLight('#fff4e6', 2.2), rim = new THREE.DirectionalLight('#cfe0ff', 0.9);
key.position.set(-2, 3.6, 2.8); rim.position.set(2.4, 1.6, -2.4);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.normalBias = 0.01; key.shadow.radius = 5;
Object.assign(key.shadow.camera, { left: -1.6, right: 1.6, top: 1.6, bottom: -1.6, near: 0.5, far: 10 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.2 }));
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
scene.add(key, key.target, rim, floor);

const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
let az = AZ, el = 0.36, home = [AZ, 0.36], zoom = 1, spin = !still, need = true, mid = 0.5;

if (gl) {
  gl.setPixelRatio(Math.min(2, devicePixelRatio));
  gl.toneMapping = THREE.NeutralToneMapping;
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const pm = new THREE.PMREMGenerator(gl);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  pm.dispose();
  new ResizeObserver(fit).observe(canvas.parentElement);
  let last = performance.now();
  gl.setAnimationLoop(now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (spin && stand.children.length) { az += dt * 0.35; need = true; }
    if (need) { need = false; draw(); }
  });
}

function fit() {
  const b = canvas.parentElement.getBoundingClientRect();
  if (!b.width) return;
  gl.setSize(b.width, b.height, false);
  cam.aspect = b.width / b.height; cam.updateProjectionMatrix();
  draw();                                             // resizing clears the canvas
}
function draw() {
  const half = cam.fov * Math.PI / 360, side = Math.atan(Math.tan(half) * cam.aspect);
  const far = 1 / Math.sin(Math.min(half, side)) * 1.08 * zoom;
  turn.rotation.y = az;
  cam.position.set(0, mid + Math.sin(el) * far, Math.cos(el) * far);
  cam.lookAt(0, mid, 0);
  gl.render(scene, cam);
}

function build(parts) {
  const group = new THREE.Group(), mats = new Map();
  for (const p of parts) {
    const pos = new Float32Array(p.points.length), idx = new Uint32Array(p.corners.length);
    // each number is stored as the difference from the one before it
    for (let i = 0; i < pos.length; i++) pos[i] = p.points[i] + (i > 2 ? pos[i - 3] : 0);
    for (let i = 0; i < idx.length; i++) idx[i] = p.corners[i] + (i ? idx[i - 1] : 0);
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
    g = toCreasedNormals(g, 0.6);
    for (const c of p.copies) {
      if (!mats.has(c.color)) mats.set(c.color, new THREE.MeshPhysicalMaterial({ color: c.color, roughness: 0.5, clearcoat: 0.12, clearcoatRoughness: 0.5 }));
      const m = new THREE.Mesh(g, mats.get(c.color));
      m.matrixAutoUpdate = false; m.matrix.fromArray(c.matrix);
      m.userData.gear = c.gear;
      m.castShadow = m.receiveShadow = true;
      group.add(m);
    }
  }
  // Center the printed part at about two units across. Long gear such as a
  // putter shaft runs out of view until you zoom out.
  const all = new THREE.Box3().setFromObject(group, true), box = new THREE.Box3();
  for (const m of group.children) if (!m.userData.gear) box.expandByObject(m, true);
  const size = box.getSize(new THREE.Vector3()), at = box.getCenter(new THREE.Vector3()), k = 2 / size.length();
  group.scale.setScalar(k); group.position.set(-at.x * k, -at.y * k, -at.z * k);
  mid = (at.z - all.min.z) * k; stand.position.y = mid;
  key.position.y = mid + 3.2; key.target.position.y = mid;
  home = [AZ, size.z * k < 0.4 ? 0.8 : 0.36];         // look down more on flat things
  return group;
}
function clear() {
  stand.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); });
  stand.clear(); need = true;
}

/* ---------- turning and zooming ---------- */
const look = (a, e) => { spin = false; az += a; el = Math.min(1.45, Math.max(0.02, el + e)); need = true; };
const nearer = k => { zoom = Math.min(5, Math.max(0.25, zoom * k)); need = true; };
const reset = () => { [az, el] = home; zoom = 1; spin = !still; need = true; };
const on = new Map();
let pinch = 0;
canvas.addEventListener('pointerdown', e => { on.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); spin = false; pinch = 0; });
canvas.addEventListener('pointermove', e => {
  const was = on.get(e.pointerId);
  if (!was) return;
  if (on.size === 1) look((e.clientX - was[0]) * 0.009, (e.clientY - was[1]) * 0.006);
  on.set(e.pointerId, [e.clientX, e.clientY]);
  if (on.size === 2) { const [a, b] = [...on.values()], gap = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch && gap) nearer(pinch / gap); pinch = gap; }
});
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { on.delete(e.pointerId); pinch = 0; });
canvas.addEventListener('wheel', e => { e.preventDefault(); nearer(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
canvas.addEventListener('keydown', e => {
  const k = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
  if (k) { e.preventDefault(); look(...k); } else if (e.key === '+' || e.key === '=') nearer(0.85); else if (e.key === '-') nearer(1.18);
});
$('in').onclick = () => nearer(0.8);
$('out').onclick = () => nearer(1.25);
$('reset').onclick = reset;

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
  stand.add(build(parts)); home[0] = FACING[id] ?? AZ; reset(); $('wait').textContent = '';
}
addEventListener('hashchange', () => { show(); scrollTo(0, 0); document.querySelector('.look aside').scrollTop = 0; });
show();
