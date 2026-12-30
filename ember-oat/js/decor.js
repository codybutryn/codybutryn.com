// Things you can put out, and the spots they go on. To add one, write a builder and list it in ITEMS.
import * as THREE from 'three';
import { M, T, std, cloth, glow, box, cyl, ball, lathe, tube, mesh, group, at, moulding, bake, rng, canvasTex, halo, candleFlame, flames, prop } from './kit.js';
import { mug } from './room.js';

const pot = (r, h, m = M.terracotta) => lathe([[0, 0], [r * 0.72, 0], [r * 0.95, h * 0.8], [r * 1.05, h * 0.8], [r * 1.05, h], [r * 0.9, h], [r * 0.86, h * 0.86], [0, h * 0.86]], m);
function leaf(len, wid, mat, bend = 0.4) {
  const g = new THREE.PlaneGeometry(wid, len, 6, 10).translate(0, len / 2, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const v = p.getY(i) / len, s = Math.sin(Math.PI * Math.min(1, v * 0.94 + 0.06)) ** 0.8, x = p.getX(i) * s; p.setXYZ(i, x, p.getY(i) * (1 - bend * v * 0.4), Math.abs(x) * 0.45 - bend * len * v * v); }
  g.computeVertexNormals(); return mesh(g, mat);
}
const candle = (r, h, x, z) => { const wax = std({ color: 0xf6e6c8, roughness: 0.5, emissive: 0xff9a45, emissiveIntensity: 0.16 }); return [lathe([[0, 0], [r, 0], [r, h * 0.96], [r * 0.9, h], [r * 0.7, h - 0.008], [0, h - 0.012]], wax, x, 0.018, z), cyl(0.0025, 0.0025, 0.018, M.dark, x, h + 0.004, z), candleFlame(x, h + 0.02, z, 0.95)]; };
const wrapMat = (c) => std({ color: c, roughness: 0.5 });

function painting(w, h, draw) {
  const t = canvasTex(512, Math.round(512 * h / w), draw, { repeat: false }), g = group(mesh(new THREE.PlaneGeometry(w, h), std({ map: t, roughness: 0.6, bump: T.weave, bumpScale: 0.3 }), 0, 0, 0.02));
  g.add(moulding(w + 0.12, h + 0.12, 0.07, 0.05, M.brass)); return g;
}
const hills = (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#5a6a7c'); s.addColorStop(0.45, '#e2a874'); s.addColorStop(0.6, '#f0cf98'); g.fillStyle = s; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fbe6b4'; g.beginPath(); g.arc(w * 0.66, h * 0.43, 17, 0, 7); g.fill(); const r = rng(6);
  ['#a98a78', '#7a7a62', '#4f6246', '#33482f'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.5 + i * 0.1) - Math.sin(x * 0.012 + i * 2) * 18 - Math.sin(x * 0.03 + i) * 7); g.lineTo(w, h); g.fill(); });
  for (let i = 0; i < 46; i++) { const x = r() * w, y = h * (0.74 + r() * 0.22), q = 8 + r() * 16; g.fillStyle = i % 5 ? '#22351f' : '#b5622e'; g.beginPath(); g.ellipse(x, y - q, q * 0.5, q, 0, 0, 7); g.fill(); }
  g.fillStyle = '#e8d2a8'; g.fillRect(w * 0.3, h * 0.7, 34, 20); g.fillStyle = '#7c3022'; g.beginPath(); g.moveTo(w * 0.3 - 5, h * 0.7); g.lineTo(w * 0.3 + 17, h * 0.7 - 17); g.lineTo(w * 0.3 + 39, h * 0.7); g.fill();
};
const fern = (g, w, h) => { g.fillStyle = '#efe3c8'; g.fillRect(0, 0, w, h); g.strokeStyle = g.fillStyle = '#3f5a3a'; g.lineWidth = 5; g.beginPath(); g.moveTo(w * 0.5, h * 0.92); g.quadraticCurveTo(w * 0.45, h * 0.5, w * 0.56, h * 0.1); g.stroke(); for (let i = 0; i < 15; i++) for (const s of [-1, 1]) { const v = i / 15, y = h * (0.86 - v * 0.74), x = w * (0.49 + (v - 0.4) ** 2 * 0.1), l = 120 * (1 - v) + 22; g.beginPath(); g.ellipse(x + s * l * 0.45, y - l * 0.16, l * 0.5, 12 * (1 - v) + 5, -s * 0.42, 0, 7); g.fill(); } };

export function cat() {
  const fur = cloth(0xc98242, { sheen: 1, bumpMap: T.fine, bumpScale: 2 }), pale = cloth(0xf0dcc0), g = group();
  const basket = std({ map: T.weave, color: 0xa87845, roughness: 0.9, bump: T.weave, bumpScale: 5 }), b = lathe([[0, 0], [0.3, 0], [0.36, 0.1], [0.34, 0.13], [0.29, 0.05], [0, 0.04]], basket); g.add(b, mesh(new THREE.TorusGeometry(0.35, 0.022, 8, 44), basket, 0, 0.125, 0, { rx: Math.PI / 2 }), cyl(0.3, 0.3, 0.05, M.chair, 0, 0.03, 0));
  const body = ball(0.19, fur, 0, 0.17, 0); body.scale.set(1.2, 0.72, 1); body.name = 'breathe'; body.userData.keep = true;
  const head = group(ball(0.095, fur, 0, 0, 0), ball(0.04, pale, 0, -0.025, 0.07)); for (const s of [-1, 1]) { head.add(mesh(new THREE.ConeGeometry(0.036, 0.06, 4), fur, s * 0.052, 0.085, 0, { rz: -s * 0.25 }), mesh(new THREE.TorusGeometry(0.018, 0.0035, 5, 12, Math.PI), M.dark, s * 0.036, 0.016, 0.089, { rz: Math.PI })); } head.add(ball(0.008, std({ color: 0xb5615a }), 0, -0.012, 0.109, { seg: 8 }));
  g.add(body, at(head, 0.17, 0.17, 0.13, 0.5)); const tail = tube([[-0.2, 0.13, -0.05], [-0.22, 0.12, 0.1], [-0.1, 0.12, 0.2], [0.06, 0.12, 0.2]], 0.032, fur); g.add(tail, ball(0.034, pale, 0.07, 0.12, 0.2));
  for (let i = 0; i < 4; i++) { const s = mesh(new THREE.TorusGeometry(0.168 - i * 0.012, 0.008, 5, 20, Math.PI), cloth(0x8a4f22), -0.13 + i * 0.075, 0.16, 0, { ry: Math.PI / 2 }); s.scale.set(1, 0.78, 1); g.add(s); }
  return g;
}

// kind: small things for shelves, floor things for corners, wall things for hooks
export const ITEMS = {
  lantern: ['Oil lantern', 'small', () => group(prop('oillantern'), candleFlame(0, 0.095, 0, 1.1)), 1.7],
  books: ['Old books', 'small', () => group(prop('books'), candleFlame(0.03, 0.338, 0, 0.8)), 1.5],
  clock: ['Mantel clock', 'small', () => prop('clock'), 1.75],
  candles: ['Candles', 'small', () => group(cyl(0.17, 0.15, 0.018, M.brass, 0, 0, 0, { seg: 40 }), ...candle(0.045, 0.24, -0.02, -0.04), ...candle(0.04, 0.15, 0.09, 0.03), ...candle(0.042, 0.1, -0.09, 0.05)), 1.35],
  mushroom: ['Mushroom lamp', 'small', () => { const s = std({ color: 0xffd6a0, emissive: 0xff8f3a, emissiveIntensity: 1.5, roughness: 0.4 }), h = halo(0xff9a48, 0.9, 0.5); h.position.y = 0.2; return group(lathe([[0, 0], [0.06, 0], [0.065, 0.015], [0.03, 0.04], [0.026, 0.15], [0, 0.16]], M.cream), lathe([[0, 0.27], [0.06, 0.258], [0.115, 0.215], [0.132, 0.165], [0.12, 0.15], [0, 0.145]], s, 0, 0, 0, { cast: false }), h); }],
  flowers: ['Dried flowers', 'small', () => { const r = rng(3), g = group(lathe([[0, 0], [0.05, 0], [0.075, 0.06], [0.06, 0.13], [0.028, 0.17], [0.036, 0.2], [0.028, 0.2]], M.stone)), cs = [0xd9a05a, 0xc4683e, 0xe6d3a8, 0x9a4a3c].map((c) => std({ color: c, roughness: 0.9 })); for (let i = 0; i < 17; i++) { const a = r() * 6.28, k = 0.05 + r() * 0.1, h = 0.32 + r() * 0.16, e = [Math.cos(a) * k, h, Math.sin(a) * k]; g.add(tube([[0, 0.15, 0], [e[0] * 0.35, h * 0.7, e[2] * 0.35], e], 0.0028, M.woodPale, { n: 6, seg: 4 })); if (i % 3) g.add(ball(0.013 + r() * 0.014, cs[i % 4], ...e, { seg: 9 })); else for (let q = 0; q < 6; q++) g.add(ball(0.008, cs[2], e[0] + (r() - 0.5) * 0.02, e[1] - q * 0.014, e[2] + (r() - 0.5) * 0.02, { seg: 6 })); } return g; }],
  ivy: ['Trailing ivy', 'small', () => { const r = rng(8), g = group(pot(0.075, 0.13, M.cream)); for (let i = 0; i < 40; i++) { const a = r() * 6.28, l = leaf(0.055 + r() * 0.03, 0.05, r() < 0.5 ? M.leaf : M.leafDark, 0.5), k = 0.02 + r() * 0.09; l.position.set(Math.cos(a) * k, 0.12 + r() * 0.08 - k * 0.4, Math.sin(a) * k); l.rotation.set(0.6 + r(), a, 0, 'YXZ'); g.add(l); } for (const s of [-1, 1]) { const c = [[s * 0.05, 0.14, 0.04], [s * 0.12, 0.12, 0.09], [s * 0.15, 0.03, 0.115], [s * 0.18, 0.015, 0.12]]; g.add(tube(c, 0.003, M.leafDark, { n: 12, seg: 4 })); for (let i = 0; i < 9; i++) { const l = leaf(0.05, 0.045, M.leaf, 0.5), q = new THREE.CatmullRomCurve3(c.map((p) => new THREE.Vector3(...p))).getPoint(i / 8); l.position.copy(q); l.rotation.set(1.2 + r(), r() * 6, 0, 'YXZ'); g.add(l); } } return g; }],
  mugs: ['Mug stack', 'small', () => { const b = wrapMat(0x3d5a63); return group(at(mug(M.cream, null), -0.05, 0, 0, 0.5, 1.2), at(mug(M.terracotta, null), 0.07, 0, 0.02, 2.4, 1.2), at(mug(b, null), 0.01, 0.108, 0.01, 4, 1.2)); }],
  globe: ['Globe', 'small', () => { const t = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#3f6673'; g.fillRect(0, 0, w, h); const r = rng(19); for (let i = 0; i < 9; i++) { let x = r() * w, y = 60 + r() * 130; g.fillStyle = ['#c9a765', '#a8894c', '#b77f4c'][i % 3]; for (let k = 0; k < 24; k++) { g.beginPath(); g.ellipse(x + (r() - 0.5) * 80, y + (r() - 0.5) * 46, 8 + r() * 18, 6 + r() * 12, r() * 3, 0, 7); g.fill(); } } }); return group(cyl(0.075, 0.085, 0.022, M.woodDark), cyl(0.012, 0.02, 0.07, M.brass, 0, 0.02, 0), mesh(new THREE.SphereGeometry(0.105, 36, 24), std({ map: t, roughness: 0.45 }), 0, 0.2, 0, { rz: 0.4 }), mesh(new THREE.TorusGeometry(0.12, 0.006, 8, 40, Math.PI * 1.1), M.brass, 0, 0.2, 0, { rz: -1.9 })); }],

  plant: ['Big leafy plant', 'floor', () => { const r = rng(2), g = group(pot(0.2, 0.34, M.cream)); for (let i = 0; i < 24; i++) { const a = i * 2.4, h = 0.55 + (i / 24) * 0.75, k = 0.1 + r() * 0.14, l = leaf(0.32 + r() * 0.16, 0.19 + r() * 0.07, i % 3 ? M.leaf : M.leafDark, 0.55); g.add(tube([[0, 0.28, 0], [Math.cos(a) * k * 0.3, h * 0.7, Math.sin(a) * k * 0.3], [Math.sin(a) * k, h, Math.cos(a) * k]], 0.007, M.leafDark, { n: 8, seg: 5 })); l.position.set(Math.sin(a) * k, h, Math.cos(a) * k); l.rotation.set(0.75 + r() * 0.5 - i * 0.02, a, 0, 'YXZ'); g.add(l); } return g; }],
  palm: ['Palm', 'floor', () => { const r = rng(5), g = group(pot(0.19, 0.3, std({ map: T.weave, color: 0xb98a55, roughness: 0.95, bump: T.weave, bumpScale: 5 }))); for (let i = 0; i < 11; i++) { const a = i * 2.4, sp = 0.35 + r() * 0.28, hh = 1.0 + r() * 0.45, c = [[0, 0.26, 0], [Math.sin(a) * sp * 0.3, hh * 0.75, Math.cos(a) * sp * 0.3], [Math.sin(a) * sp, hh, Math.cos(a) * sp], [Math.sin(a) * sp * 1.5, hh - 0.16, Math.cos(a) * sp * 1.5]], q = new THREE.CatmullRomCurve3(c.map((p) => new THREE.Vector3(...p))); g.add(tube(c, 0.006, M.leaf, { n: 16, seg: 5 })); for (let k = 5; k < 18; k++) for (const s of [-1, 1]) { const l = leaf(0.24 - Math.abs(k - 11) * 0.012, 0.026, k & 1 ? M.leaf : M.leafDark, 0.35); l.position.copy(q.getPoint(k / 18)); l.rotation.set(0.9, a + s * 1.05, 0, 'YXZ'); g.add(l); } } return g; }],
  floorlamp: ['Floor lamp', 'floor', () => { const s = std({ color: 0xffdca8, emissive: 0xff9c48, emissiveIntensity: 1.15, roughness: 0.8, side: THREE.DoubleSide, bump: T.weave, bumpScale: 1 }), h = halo(0xff9a48, 1.7, 0.45), g = group(cyl(0.15, 0.17, 0.025, M.brass), cyl(0.012, 0.012, 1.4, M.brass), lathe([[0.13, 1.72], [0.24, 1.4]], s, 0, 0, 0, { cast: false }), h); h.position.y = 1.56; g.userData.light = 1.5; return g; }],
  logs: ['Basket of logs', 'floor', () => { const r = rng(9), g = group(), end = std({ color: 0xd9ab74, roughness: 0.9 }), bark = std({ map: T.bark, bump: T.bark, bumpScale: 3, roughness: 1, color: 0xa08c78 }); g.add(mesh(new THREE.TorusGeometry(0.3, 0.012, 8, 48), M.iron, 0, 0.31, 0.17), mesh(new THREE.TorusGeometry(0.3, 0.012, 8, 48), M.iron, 0, 0.31, -0.17), box(0.5, 0.02, 0.34, M.iron, 0, 0.0, 0)); [[-0.17, 0.12], [0, 0.09], [0.17, 0.12], [-0.09, 0.24], [0.085, 0.235], [-0.2, 0.3], [0.2, 0.29], [0, 0.37], [-0.12, 0.44], [0.12, 0.43]].forEach(([x, y]) => { const q = 0.066 + r() * 0.018, m = mesh(new THREE.CylinderGeometry(q, q, 0.5, 18), [bark, end, end], x, y, 0, { rx: Math.PI / 2 }); m.rotation.y = r() * 6; m.rotation.order = 'XYZ'; m.rotation.set(Math.PI / 2, 0, r() * 0.1); m.userData.keep = true; g.add(m); }); return g; }],
  cat: ['Sleepy cat', 'floor', () => { const g = cat(); g.userData.cat = true; return g; }, 1.15],
  tree: ['Little tree', 'floor', () => { const r = rng(13), g = group(pot(0.15, 0.22), cyl(0.03, 0.035, 0.3, M.woodDark, 0, 0.16, 0)), N = 1500, ng = new THREE.ConeGeometry(0.0065, 0.15, 3).translate(0, 0.075, 0), im = new THREE.InstancedMesh(ng, std({ color: 0xffffff, roughness: 0.8 }), N), o = new THREE.Object3D(), c = new THREE.Color(); for (let i = 0; i < N; i++) { const v = i / N, tier = 1 - ((v * 7) % 1) * 0.42, rad = (1 - v) * 0.42 * tier * (0.35 + 0.65 * r()), a = r() * 6.28; o.position.set(Math.cos(a) * rad, 0.36 + v * 0.98, Math.sin(a) * rad); o.rotation.set(0, -a, -1.15 + v * 0.5 + (r() - 0.5) * 0.9, 'YXZ'); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.setHSL(0.33 + r() * 0.05, 0.38, 0.14 + r() * 0.13)); } im.castShadow = true; im.receiveShadow = true; g.add(im); const red = std({ color: 0x9c1f22, roughness: 0.25, metalness: 0.3 }), l = glow(0xffc070, 4); for (let i = 0; i < 70; i++) { const v = i / 70, a = i * 2.4, k = (1 - v) * 0.42 + 0.03; g.add(i % 5 ? ball(0.011, l, Math.cos(a) * k, 0.4 + v * 0.98, Math.sin(a) * k, { seg: 6, cast: false }) : ball(0.032, i % 10 ? M.brass : red, Math.cos(a) * k, 0.38 + v * 0.95, Math.sin(a) * k, { seg: 14 })); } g.add(ball(0.045, l, 0, 1.42, 0, { cast: false })); return g; }],

  hills: ['Landscape', 'wall', () => painting(1.12, 0.72, hills)],
  mirror: ['Round mirror', 'wall', () => group(mesh(new THREE.CircleGeometry(0.36, 56), std({ color: 0xf2e6d2, metalness: 1, roughness: 0.06 }), 0, 0, 0.02), mesh(new THREE.TorusGeometry(0.37, 0.028, 12, 64), M.brass, 0, 0, 0.02))],
  fern: ['Fern print', 'wall', () => painting(0.46, 0.64, fern)],
  neon: ['Neon cup', 'wall', () => { const a = glow(0xff7a3c, 3), b = glow(0xffd9a0, 3), g = group(tube([[-0.2, 0.08, 0.04], [-0.17, -0.12, 0.04], [-0.1, -0.18, 0.04], [0.06, -0.18, 0.04], [0.13, -0.12, 0.04], [0.16, 0.08, 0.04]], 0.011, a, { cast: false }), tube([[-0.2, 0.08, 0.04], [0.16, 0.08, 0.04]], 0.011, a, { cast: false }), tube([[0.155, 0.04, 0.04], [0.25, 0.04, 0.04], [0.25, -0.07, 0.04], [0.14, -0.09, 0.04]], 0.011, a, { cast: false })); for (let i = -1; i < 2; i++) g.add(tube([[i * 0.1 - 0.02, 0.14, 0.04], [i * 0.1 - 0.045, 0.2, 0.04], [i * 0.1 + 0.005, 0.26, 0.04], [i * 0.1 - 0.02, 0.32, 0.04]], 0.009, b, { cast: false })); const h = halo(0xff7a3c, 1.5, 0.5); h.position.set(0, 0.05, 0.03); g.add(h); return g; }],
  wreath: ['Wreath', 'wall', () => { const r = rng(17), g = group(); for (let i = 0; i < 150; i++) { const a = r() * 6.28, k = 0.27 + (r() - 0.5) * 0.1, l = leaf(0.11 + r() * 0.05, 0.035, r() < 0.6 ? M.leafDark : M.leaf, 0.4); l.position.set(Math.cos(a) * k, Math.sin(a) * k, 0.03 + r() * 0.05); l.rotation.set((r() - 0.5) * 0.9, (r() - 0.5) * 0.9, a + (r() - 0.5) * 1.3); g.add(l); } const red = std({ color: 0xa3201f, roughness: 0.3 }); for (let i = 0; i < 26; i++) { const a = r() * 6.28; g.add(ball(0.013, red, Math.cos(a) * 0.27 + (r() - 0.5) * 0.09, Math.sin(a) * 0.27 + (r() - 0.5) * 0.09, 0.09, { seg: 8 })); } const rb = cloth(0x8f1a1e); for (const s of [-1, 1]) { const b = ball(0.06, rb, s * 0.06, -0.26, 0.11); b.scale.set(1.15, 0.72, 0.42); b.rotation.z = s * 0.35; const t = box(0.04, 0.2, 0.012, rb, s * 0.045, -0.46, 0.1); t.rotation.z = s * 0.25; g.add(b, t); } g.add(ball(0.026, rb, 0, -0.26, 0.13)); return g; }],
};

const MT = 1.485;
export const SLOTS = {
  mantelL: ['Mantel, left', 'small', [-2.45, MT, -3.36], 0.2], mantelM: ['Mantel, middle', 'small', [-1.5, MT, -3.36], 0], mantelR: ['Mantel, right', 'small', [-0.55, MT, -3.36], -0.2],
  stand: ['Beside the radio', 'small', [1.13, 0.85, -3.72], -0.2], counter: ['Counter', 'small', [-3.85, 0.935, 0.45], Math.PI / 2], table: ['Round table', 'small', [2.7, 0.655, 0.55], 0],
  chimney: ['Above the fire', 'wall', [-1.5, 2.36, -3.445], 0], radioWall: ['Above the radio', 'wall', [0.7, 2.02, -3.98], 0], rightWall: ['By the bookshelf', 'wall', [5.47, 1.95, 2.35], -Math.PI / 2],
  corner: ['Window corner', 'floor', [5.13, 0, -2.6], -0.5], hearth: ['Beside the hearth', 'floor', [-3.35, 0, -3.35], 0.4], rug: ['On the rug', 'floor', [-0.42, 0.02, -0.9], -0.7], front: ['Front corner', 'floor', [5.05, 0, 3.4], -0.7],
};
export const START = { mantelL: 'lantern', mantelM: 'clock', mantelR: 'candles', stand: 'ivy', counter: 'flowers', table: 'mushroom', chimney: 'hills', radioWall: 'mirror', rightWall: 'fern', corner: 'plant', hearth: 'logs', rug: 'cat', front: 'floorlamp' };

export function makeDecor(scene, room) {
  // Lamps borrow from a fixed pool, because adding a light on the fly makes everything recompile.
  const pool = [0, 1].map(() => { const l = new THREE.PointLight(0xffa552, 0, 4, 1.8); scene.add(l); return l; });
  const live = {};
  const build = (id) => { const [, , make, s = 1] = ITEMS[id], g = make(), root = group(g); g.scale.setScalar(s); bake(root); root.userData.light = g.userData.light; root.userData.cat = g.userData.cat; root.traverse((o) => { if (o.name === 'breathe') root.userData.breathe = o; }); return root; };
  const drop = (o) => { o.traverse((c) => flames.delete(c)); o.removeFromParent(); };
  const D = {
    live, build, drop,
    put(slot, id) {
      if (live[slot]) { drop(live[slot]); delete live[slot]; }
      if (id && ITEMS[id]) {
        const [, kind, p, ry] = SLOTS[slot], o = build(id); o.position.set(...p); o.rotation.y = ry; live[slot] = o; o.userData.born = performance.now();
        (kind === 'wall' ? (slot === 'rightWall' ? room.right : room.back) : scene).add(o);
      }
      let k = 0; pool.forEach((l) => { l.intensity = 0; });
      for (const o of Object.values(live)) if (o.userData.light && k < 2) { const l = pool[k++]; l.position.copy(o.position).y += 1.5; l.intensity = o.userData.light; }
    },
    tick(t) {
      const now = performance.now();
      for (const o of Object.values(live)) {
        const a = (now - o.userData.born) / 420; if (a < 1.05) { const q = Math.min(1, a); o.scale.setScalar(1 + Math.sin(q * Math.PI * 1.5) * 0.14 * (1 - q) - (1 - q) ** 3 * 0.6); }
        const b = o.userData.breathe; if (b) b.scale.set(1.2 * (1 + Math.sin(t * 1.6) * 0.012), 0.72 * (1 + Math.sin(t * 1.6) * 0.045), 1);
      }
    },
  };
  return D;
}
