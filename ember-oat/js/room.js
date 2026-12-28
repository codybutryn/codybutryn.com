// The shop itself: walls, hearth, window seat, counter, furniture, and where everyone can sit.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, T, std, cloth, glow, box, cyl, ball, lathe, tube, mesh, group, at, moulding, bake, rng, canvasTex, halo, worldUV, lerp } from './kit.js';

// The room is 11 x 8 metres, 3.3 high, with the hearth and window on the back wall (z = -4).
export const X = 5.5, Z = 4, H = 3.3;
export const FIRE = { x: -1.5, z: -3.62 }, WIN = { x: 3.25, y: 1.78, w: 2.9, h: 2.0 }, RADIO = { x: 0.7, y: 0.86, z: -3.66 };

// ry is the way a sitter faces: 0 looks towards the front of the shop.
const cam = (x, y, z, yaw, dist, pitch = 0.2) => ({ t: new THREE.Vector3(x, y, z), yaw, dist, pitch });
const fireCam = cam(-1.5, 0.8, -2.55, 0.12, 4.0, 0.17), winCam = cam(3.2, 1.12, -3.2, -0.16, 3.6, 0.1), barCam = cam(-3.7, 0.95, 0.2, 0.95, 3.9, 0.2), tabCam = cam(2.7, 0.85, 0.6, 0.1, 3.7, 0.24);
export const SEATS = [
  { id: 'fireL', area: 'fire', pos: [-2.72, 0.46, -1.95], ry: 1.42, go: [-1.95, -1.55], cam: fireCam },
  { id: 'fireR', area: 'fire', pos: [-0.28, 0.46, -1.95], ry: -1.42, go: [-1.05, -1.55], cam: fireCam },
  { id: 'pouf', area: 'fire', pos: [-1.5, 0.36, -1.15], ry: Math.PI, go: [-1.5, -0.6], cam: fireCam },
  { id: 'win1', area: 'window', pos: [2.5, 0.5, -3.42], ry: 0.55, go: [2.0, -2.6], cam: winCam },
  { id: 'win2', area: 'window', pos: [4.0, 0.5, -3.42], ry: -0.55, go: [4.45, -2.6], cam: winCam },
  { id: 'bar1', area: 'bar', pos: [-3.12, 0.66, -0.75], ry: -Math.PI / 2, go: [-2.65, -0.75], cam: barCam },
  { id: 'bar2', area: 'bar', pos: [-3.12, 0.66, 0.35], ry: -Math.PI / 2, go: [-2.65, 0.35], cam: barCam },
  { id: 'bar3', area: 'bar', pos: [-3.12, 0.66, 1.45], ry: -Math.PI / 2, go: [-2.65, 1.45], cam: barCam },
  { id: 'tab1', area: 'table', pos: [1.9, 0.44, 0.7], ry: Math.PI / 2, go: [1.75, 1.35], cam: tabCam },
  { id: 'tab2', area: 'table', pos: [3.5, 0.44, 0.7], ry: -Math.PI / 2, go: [3.6, 1.35], cam: tabCam },
  { id: 'nook', area: 'nook', pos: [4.52, 0.36, 2.35], ry: -0.95, go: [3.85, 2.85], cam: cam(4.3, 0.85, 1.9, -0.55, 3.9, 0.2) },
];
export const AREAS = [
  ['fire', 'By the fire', 'Armchairs and a pouf, right by the crackle'],
  ['window', 'Window seat', 'Cushions under the glass, close to the weather'],
  ['bar', 'At the counter', 'Stools by the coffee machine'],
  ['table', 'Round table', 'Two chairs under the lamp'],
  ['nook', 'Reading corner', 'A beanbag beside the bookshelf'],
];

// Where feet can't go: [x0, z0, x1, z1]
export const SOLID = [
  [-5.5, -2.0, -3.45, 2.55], [-3.0, -4, 0.0, -3.0], [0.0, -4, 1.45, -3.35], [1.5, -4, 5.0, -3.0], [-3.25, -2.45, -2.2, -1.4], [-0.8, -2.45, 0.25, -1.4],
  [-1.85, -1.5, -1.15, -0.8], [-3.35, -1.0, -2.88, -0.5], [-3.35, 0.1, -2.88, 0.6], [-3.35, 1.2, -2.88, 1.7], [2.05, 0.05, 3.35, 1.35], [1.62, 0.4, 2.2, 1.0], [3.2, 0.4, 3.78, 1.0],
  [4.95, -1.9, 5.5, 1.3], [4.05, 1.85, 5.1, 2.85],
];

function armchair() {
  const g = group();
  g.add(box(0.72, 0.2, 0.68, M.chair, 0, 0.12, 0, { r: 0.05 }), box(0.56, 0.16, 0.56, M.chair, 0, 0.29, 0.05, { r: 0.07 }));
  const back = box(0.74, 0.72, 0.18, M.chair, 0, 0.2, -0.33, { r: 0.085 }); back.rotation.x = -0.16; g.add(back);
  const pad = box(0.5, 0.46, 0.12, M.chair, 0, 0.42, -0.22, { r: 0.058 }); pad.rotation.x = -0.16; g.add(pad);
  for (const s of [-1, 1]) {
    g.add(box(0.15, 0.4, 0.62, M.chair, s * 0.34, 0.16, 0.02, { r: 0.07 }));
    const roll = mesh(new THREE.CapsuleGeometry(0.088, 0.48, 6, 18), M.chair, s * 0.35, 0.54, 0.02); roll.rotation.x = Math.PI / 2; g.add(roll);
    const wing = box(0.1, 0.42, 0.24, M.chair, s * 0.34, 0.5, -0.24, { r: 0.048 }); g.add(wing);
    for (const z of [-0.26, 0.27]) g.add(cyl(0.032, 0.018, 0.13, M.woodDark, s * 0.28, 0, z));
    for (let i = 0; i < 7; i++) g.add(ball(0.009, M.brass, s * 0.35, 0.2 + i * 0.05, 0.337, { seg: 6 }));
  }
  const p = box(0.3, 0.28, 0.11, M.cushion, -0.12, 0.44, -0.13, { r: 0.054 }); p.rotation.set(-0.3, 0.15, 0.12); g.add(p);
  return g;
}
function chair() {
  const g = group();
  g.add(cyl(0.225, 0.21, 0.045, M.wood, 0, 0.38, 0), cyl(0.2, 0.21, 0.05, M.chair, 0, 0.42, 0));
  for (const [x, z] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) g.add(tube([[x, 0.4, z], [x * 1.3, 0, z * 1.3]], 0.016, M.wood, { n: 4 }));
  g.add(tube([[-0.19, 0.4, -0.12], [-0.2, 0.7, -0.2], [-0.12, 0.86, -0.24], [0, 0.89, -0.25], [0.12, 0.86, -0.24], [0.2, 0.7, -0.2], [0.19, 0.4, -0.12]], 0.018, M.wood));
  g.add(tube([[-0.1, 0.4, -0.17], [-0.1, 0.64, -0.22], [0, 0.76, -0.24], [0.1, 0.64, -0.22], [0.1, 0.4, -0.17]], 0.012, M.wood), mesh(new THREE.TorusGeometry(0.17, 0.01, 6, 30), M.wood, 0, 0.16, 0, { rx: Math.PI / 2 }));
  return g;
}
function stool() {
  const g = group(cyl(0.19, 0.18, 0.07, M.chair, 0, 0.59, 0), cyl(0.185, 0.17, 0.03, M.woodDark, 0, 0.565, 0), mesh(new THREE.TorusGeometry(0.187, 0.008, 6, 36), M.brass, 0, 0.6, 0, { rx: Math.PI / 2 }));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; g.add(tube([[Math.cos(a) * 0.12, 0.57, Math.sin(a) * 0.12], [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2]], 0.014, M.woodDark, { n: 3 })); }
  g.add(mesh(new THREE.TorusGeometry(0.175, 0.009, 6, 36), M.brass, 0, 0.2, 0, { rx: Math.PI / 2 }));
  return g;
}
export function pendant(len, shade = M.brass) {
  const g = group();
  g.add(cyl(0.006, 0.006, len, M.dark, 0, -len, 0, { cast: false }));
  const s = lathe([[0.02, 0], [0.035, -0.03], [0.05, -0.05], [0.13, -0.12], [0.17, -0.2], [0.165, -0.2], [0.125, -0.125], [0.045, -0.058], [0.02, -0.04]], shade, 0, -len, 0, { cast: false }); g.add(s);
  const b = ball(0.042, M.bulb, 0, -len - 0.15, 0, { cast: false, recv: false }); b.userData.lamp = true; g.add(b);
  return g;
}
export function mug(color = M.cream, drink = 0x4a2513) {
  const g = group(lathe([[0, 0], [0.036, 0], [0.043, 0.006], [0.047, 0.09], [0.043, 0.09], [0.039, 0.012], [0, 0.012]], color, 0, 0, 0, { seg: 24 }), mesh(new THREE.TorusGeometry(0.026, 0.0075, 8, 20, Math.PI * 1.15), color, 0.045, 0.047, 0, { rz: -Math.PI / 2 - 0.2 }));
  g.children[1].rotation.z = -Math.PI * 0.575;
  if (drink != null) g.add(cyl(0.041, 0.041, 0.002, typeof drink === 'number' ? std({ color: drink, roughness: 0.25 }) : drink, 0, 0.076, 0, { cast: false }));
  return g;
}

const RUGS = {
  persian: ['Persian', (g, w, h, r) => {
    g.fillStyle = '#5b1b18'; g.fillRect(0, 0, w, h);
    [[14, '#1f2a3c'], [30, '#c79a5b'], [35, '#5b1b18'], [62, '#c79a5b'], [66, '#26344a']].forEach(([m, c]) => { g.fillStyle = c; g.fillRect(m, m, w - m * 2, h - m * 2); });
    g.fillStyle = '#6b211b'; g.fillRect(82, 82, w - 164, h - 164);
    const flower = (x, y, s, a, b) => { for (let k = 0; k < 8; k++) { g.fillStyle = k & 1 ? a : b; g.beginPath(); g.ellipse(x + Math.cos(k * 0.785) * s, y + Math.sin(k * 0.785) * s, s * 0.55, s * 0.28, k * 0.785, 0, 7); g.fill(); } g.fillStyle = '#e2c48c'; g.beginPath(); g.arc(x, y, s * 0.36, 0, 7); g.fill(); };
    for (let x = 48; x < w; x += 29.7) { flower(x, 48, 8, '#c4583a', '#d8b477'); flower(x, h - 48, 8, '#c4583a', '#d8b477'); } for (let y = 77; y < h - 60; y += 29.7) { flower(48, y, 8, '#c4583a', '#d8b477'); flower(w - 48, y, 8, '#c4583a', '#d8b477'); }
    for (let y = 100; y < h - 90; y += 34) for (let x = 100 + (((y / 34) | 0) & 1) * 17; x < w - 90; x += 34) flower(x, y, 6, '#31445c', '#b98a4e');
    const med = (rx, ry, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 96; i++) { const a = (i / 96) * 6.2832, k = 1 + 0.07 * Math.cos(a * 16); g.lineTo(w / 2 + Math.cos(a) * rx * k, h / 2 + Math.sin(a) * ry * k); } g.fill(); };
    med(150, 108, '#c79a5b'); med(142, 100, '#26344a'); med(104, 72, '#b98a4e'); med(98, 66, '#6b211b'); for (let k = 0; k < 12; k++) flower(w / 2 + Math.cos(k * 0.5236) * 122, h / 2 + Math.sin(k * 0.5236) * 85, 9, '#c4583a', '#e2c48c'); flower(w / 2, h / 2, 32, '#31445c', '#d8b477');
  }],
  stripe: ['Stripes', (g, w, h, r) => { g.fillStyle = '#e4d4b4'; g.fillRect(0, 0, w, h); for (const [x, b, c] of [[30, 26, '#9a4a2c'], [66, 8, '#33473a'], [88, 8, '#33473a'], [150, 40, '#c99a4e'], [206, 6, '#5b1b18'], [w / 2 - 34, 68, '#9a4a2c'], [w / 2 - 12, 24, '#e4d4b4']]) { g.fillStyle = c; g.fillRect(x, 0, b, h); g.fillRect(w - x - b, 0, b, h); } }],
  check: ['Checks', (g, w, h) => { const s = 42.67; for (let y = 0; y < 9; y++) for (let x = 0; x < 13; x++) { g.fillStyle = (x + y) & 1 ? '#e6d8bd' : '#6b3a2a'; g.fillRect(x * s, y * s, s + 1, s + 1); } g.strokeStyle = '#6b3a2a'; g.lineWidth = 26; g.strokeRect(0, 0, w, h); }],
  sun: ['Sunburst', (g, w, h) => { g.fillStyle = '#2b3b33'; g.fillRect(0, 0, w, h); const c = ['#c4703c', '#d9a052', '#e8cf9c']; for (let k = 0; k < 36; k++) { g.fillStyle = c[k % 3]; g.beginPath(); g.moveTo(w / 2, h); g.arc(w / 2, h, h * (k & 1 ? 0.86 : 0.72), Math.PI * (1 + k / 36), Math.PI * (1 + (k + 1) / 36)); g.fill(); } [[0.42, '#2b3b33'], [0.38, '#b5532f'], [0.28, '#e8cf9c'], [0.2, '#b5532f']].forEach(([q, f]) => { g.fillStyle = f; g.beginPath(); g.arc(w / 2, h, h * q, 0, 7); g.fill(); }); g.strokeStyle = '#e8cf9c'; g.lineWidth = 6; g.strokeRect(16, 16, w - 32, h - 32); }],
};
const WALLS = { forest: ['Forest', 0x24392e, 0x1b2d24], midnight: ['Midnight', 0x222f49, 0x1a253b], plum: ['Plum', 0x47232d, 0x381b24], clay: ['Clay', 0x94523a, 0x7f442f], oat: ['Oat', 0xc9b48f, 0xb8a27c] };
const FABRICS = { rust: ['Rust', 0x9a4326], moss: ['Moss', 0x56652f], mustard: ['Mustard', 0xbd852c], navy: ['Navy', 0x2b3f63], rose: ['Rose', 0xb06a6a], cream: ['Cream', 0xd6c4a2] };
export const STYLE = { WALLS, FABRICS, RUGS };
const swatch = (n) => '#' + n.toString(16).padStart(6, '0');
export const swatches = { walls: Object.entries(WALLS).map(([k, v]) => [k, v[0], swatch(v[1])]), chairs: Object.entries(FABRICS).map(([k, v]) => [k, v[0], swatch(v[1])]), rugs: Object.entries(RUGS).map(([k, v]) => [k, v[0]]) };
export const rugThumb = (k) => { const c = document.createElement('canvas'); c.width = 512; c.height = 384; RUGS[k][1](c.getContext('2d'), 512, 384); return c; };

export function makeRoom(scene) {
  const back = group(), left = group(), right = group(), front = group(), top = group(), floor = group(), furn = group(), r = rng(14);
  scene.add(back, left, right, front, top, floor, furn);

  // ----- floor and ceiling -----
  const fl = mesh(new THREE.PlaneGeometry(X * 2, Z * 2), M.floor, 0, 0, 0, { rx: -Math.PI / 2, cast: false });
  const fu = fl.geometry.attributes.uv; for (let i = 0; i < fu.count; i++) fu.setXY(i, fu.getX(i) * X * 2 / 2.7, fu.getY(i) * Z * 2 / 2.7); floor.add(fl);
  floor.add(box(X * 2 + 0.2, 0.22, 0.1, M.woodDark, 0, -0.225, Z + 0.05), box(0.1, 0.22, Z * 2 + 0.2, M.woodDark, X + 0.05, -0.225, 0), box(0.1, 0.22, Z * 2 + 0.2, M.woodDark, -X - 0.05, -0.225, 0));
  top.add(mesh(new THREE.PlaneGeometry(X * 2, Z * 2), M.ceiling, 0, H, 0, { rx: Math.PI / 2, cast: false }));
  for (const x of [-3.7, 0, 3.7]) top.add(box(0.2, 0.2, Z * 2, M.woodDark, x, H - 0.2, 0, { cast: false }));

  // ----- panelled walls -----
  const panelWall = (g, len, put, spans, y0 = 0.98, top2 = H - 0.36) => {
    for (const [a, b] of spans) {
      const n = Math.max(1, Math.round((b - a) / 1.05)), w = (b - a) / n;
      for (let i = 0; i < n; i++) {
        const c = a + w * (i + 0.5), up = group(moulding(w - 0.18, top2 - y0 - 0.12, 0.05, 0.028, M.wall)), lo = group(moulding(w - 0.18, 0.5, 0.045, 0.026, M.wall));
        put(up, c, (y0 + top2) / 2, 0); put(lo, c, 0.5, 0);
      }
      const rail = box(b - a, 0.07, 0.05, M.wall, 0, 0, 0, { r: 0.018 }), skirt = box(b - a, 0.17, 0.04, M.wall, 0, 0, 0, { r: 0.012 }), crown = box(b - a, 0.13, 0.11, M.wall, 0, 0, 0, { r: 0.04 }), c = (a + b) / 2;
      put(group(rail), c, 0.86, 0.02); put(group(skirt), c, 0, 0.02); put(group(crown), c, H - 0.2, 0.04);
    }
  };
  // Back wall with the window opening
  const sh = new THREE.Shape([[-X, 0], [X, 0], [X, H], [-X, H]].map((p) => new THREE.Vector2(...p)));
  const wx = WIN.w / 2, wy = WIN.h / 2, hole = new THREE.Path([[-wx, -wy], [-wx, wy], [wx, wy], [wx, -wy]].map(([a, b]) => new THREE.Vector2(WIN.x + a, WIN.y + b))); sh.holes.push(hole);
  back.add(mesh(new THREE.ShapeGeometry(sh), M.wall, 0, 0, -Z));
  back.children[0].material = M.wall; M.wall.shadowSide = THREE.DoubleSide;
  const onBack = (o, u, y, d) => back.add(at(o, u, y, -Z + d));
  panelWall(back, X * 2, onBack, [[-X, -2.95], [-0.05, 1.45], [5.05, X]]);
  // Window reveal, frame, glazing bars
  const wz = -Z - 0.16;
  back.add(box(WIN.w + 0.1, 0.05, 0.34, M.stone, WIN.x, WIN.y - wy - 0.05, -Z), box(WIN.w, 0.04, 0.24, M.wall, WIN.x, WIN.y + wy, -Z - 0.1), box(0.04, WIN.h, 0.24, M.wall, WIN.x - wx - 0.02, WIN.y - wy, -Z - 0.1), box(0.04, WIN.h, 0.24, M.wall, WIN.x + wx + 0.02, WIN.y - wy, -Z - 0.1));
  const arch = group(moulding(WIN.w + 0.26, WIN.h + 0.26, 0.13, 0.05, M.woodDark)); onBack(arch, WIN.x, WIN.y, 0);
  for (let i = 0; i <= 3; i++) back.add(box(i % 3 ? 0.055 : 0.07, WIN.h, 0.07, M.woodDark, WIN.x - wx + 0.03 + (WIN.w - 0.06) * i / 3, WIN.y - wy, wz));
  for (const [y, t] of [[0, 0.07], [0.66, 0.05], [1, 0.07]]) back.add(box(WIN.w, t, 0.07, M.woodDark, WIN.x, WIN.y - wy + WIN.h * y - (y ? t : 0), wz));
  for (let i = 0; i < 3; i++) back.add(box(0.022, WIN.h, 0.04, M.woodDark, WIN.x - wx + WIN.w * (i + 0.5) / 3, WIN.y - wy, wz));
  back.add(box(WIN.w, 0.022, 0.04, M.woodDark, WIN.x, WIN.y - wy + 0.64, wz));
  // Curtains
  back.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, WIN.w + 1.0, 14), M.brass, WIN.x, WIN.y + wy + 0.17, -Z + 0.14, { rz: Math.PI / 2 }), ball(0.036, M.brass, WIN.x - wx - 0.52, WIN.y + wy + 0.17, -Z + 0.14), ball(0.036, M.brass, WIN.x + wx + 0.52, WIN.y + wy + 0.17, -Z + 0.14));
  for (const s of [-1, 1]) {
    const cw = 0.62, ch = 2.42, cg = new THREE.PlaneGeometry(cw, ch, 60, 24), p = cg.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / cw + 0.5, v = 0.5 - p.getY(i) / ch, tie = Math.exp(-(((v - 0.62) / 0.16) ** 2)), k = 1 - 0.5 * tie;
      p.setX(i, s * (((u - 0.5) * k + 0.5 * (1 - k)) * cw)); p.setZ(i, Math.sin(u * 40 + v * 1.4) * (0.034 + 0.02 * v) * (1 - 0.35 * tie) + 0.02);
    }
    if (s < 0) cg.index.array.reverse(); cg.computeVertexNormals();
    back.add(mesh(cg, M.curtain, WIN.x + s * (wx + 0.2), WIN.y + wy + 0.15 - ch / 2, -Z + 0.14));
    back.add(mesh(new THREE.TorusGeometry(0.085, 0.014, 8, 24), M.brass, WIN.x + s * (wx + 0.36), WIN.y + wy + 0.15 - ch * 0.62, -Z + 0.15, { rx: Math.PI / 2 }));
  }
  // Window seat with drawers and cushions
  const bw = 3.35;
  furn.add(box(bw, 0.36, 0.78, M.woodDark, WIN.x, 0.0, -3.61), box(bw + 0.06, 0.035, 0.83, M.wood, WIN.x, 0.355, -3.6));
  for (let i = 0; i < 3; i++) { const d = moulding(bw / 3 - 0.08, 0.26, 0.035, 0.02, M.woodDark); d.position.set(WIN.x + (i - 1) * bw / 3, 0.19, -3.22); furn.add(d, ball(0.017, M.brass, WIN.x + (i - 1) * bw / 3 - 0.1, 0.2, -3.2), ball(0.017, M.brass, WIN.x + (i - 1) * bw / 3 + 0.1, 0.2, -3.2)); }
  for (const s of [-1, 1]) furn.add(box(bw / 2 - 0.03, 0.13, 0.74, M.linen, WIN.x + s * bw / 4, 0.385, -3.6, { r: 0.055 }));
  const pil = [[1.82, 0.5, 0.35, M.chair, 0.34], [2.12, 0.5, -0.1, M.cushion, 0.28], [4.72, 0.5, -0.35, M.curtain, 0.34], [4.44, 0.5, 0.12, M.cushion, 0.28], [3.3, 0.5, 0.08, M.chair, 0.26]];
  for (const [x, y, a, m, s] of pil) { const p = box(s, s, 0.13, m, x, y, -3.84, { r: 0.064 }); p.rotation.set(-0.28, a, a * 0.4); furn.add(p); }

  // ----- chimney breast and hearth -----
  const fx = FIRE.x, fz = -3.45, bwid = 2.75, oh = 0.98, ow = 1.24;
  const chim = group();
  chim.add(box(bwid, H - 1.42, 0.55, M.wall, fx, 1.42, -Z + 0.275, { r: 0.004 }));
  const cp = group(moulding(1.9, 1.32, 0.06, 0.03, M.wall)); at(cp, fx, 2.32, fz); chim.add(cp, box(bwid + 0.12, 0.13, 0.62, M.wall, fx, H - 0.2, -Z + 0.31, { r: 0.04 }));
  for (const s of [-1, 1]) { const q = moulding(0.24, 1.32, 0.04, 0.026, M.wall); q.position.set(fx + s * 1.14, 2.32, fz); chim.add(q, box((bwid - ow) / 2 + 0.0, 1.45, 0.54, M.stone, fx + s * (ow / 2 + (bwid - ow) / 4), 0, -Z + 0.27, { r: 0.004 })); }
  chim.add(box(ow + 0.02, 1.45 - oh, 0.54, M.stone, fx, oh, -Z + 0.27, { r: 0.004 }));
  // Pilasters, frieze, shelf
  for (const s of [-1, 1]) {
    const px = fx + s * 0.94;
    chim.add(box(0.4, 0.14, 0.13, M.stone, px, 0, fz + 0.045, { r: 0.015 }), box(0.34, 1.0, 0.09, M.stone, px, 0.12, fz + 0.035, { r: 0.008 }), box(0.4, 0.09, 0.14, M.stone, px, 1.1, fz + 0.05, { r: 0.02 }));
    const pn = moulding(0.24, 0.8, 0.035, 0.022, M.stone); pn.position.set(px, 0.62, fz + 0.08); chim.add(pn);
    const ro = mesh(new THREE.TorusGeometry(0.055, 0.014, 10, 28), M.stone, px, 1.265, fz + 0.09); chim.add(ro, ball(0.024, M.stone, px, 1.265, fz + 0.09), box(0.34, 0.15, 0.08, M.stone, px, 1.19, fz + 0.04, { r: 0.008 }));
  }
  chim.add(box(1.5, 0.15, 0.06, M.stone, fx, 1.19, fz + 0.03, { r: 0.008 })); const fr = moulding(1.38, 0.1, 0.022, 0.018, M.stone); fr.position.set(fx, 1.265, fz + 0.06); chim.add(fr);
  chim.add(box(2.5, 0.05, 0.2, M.stone, fx, 1.34, fz + 0.06, { r: 0.02 }), box(2.62, 0.04, 0.26, M.stone, fx, 1.385, fz + 0.07, { r: 0.018 }));
  for (let i = 0; i < 48; i++) chim.add(box(0.026, 0.026, 0.03, M.stone, fx - 1.18 + i * 0.0502, 1.32, fz + 0.13, { r: 0.003 }));
  chim.add(box(2.78, 0.06, 0.4, M.stone, fx, 1.425, fz + 0.08, { r: 0.024 }));
  // Firebox
  const fb = (w, h, x, y, z, rx, ry) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w * 1.1, u.getY(i) * h * 1.1); const m = mesh(g, M.brick, x, y, z, { cast: false }); m.rotation.set(rx, ry, 0); chim.add(m); };
  fb(ow, oh + 0.02, fx, oh / 2, -3.94, 0, 0); fb(0.5, oh + 0.02, fx - ow / 2 + 0.002, oh / 2, -3.7, 0, Math.PI / 2); fb(0.5, oh + 0.02, fx + ow / 2 - 0.002, oh / 2, -3.7, 0, -Math.PI / 2); fb(ow, 0.5, fx, 0.035, -3.7, -Math.PI / 2, 0); fb(ow, 0.5, fx, oh, -3.7, Math.PI / 2, 0);
  const trim = moulding(ow + 0.1, oh + 0.06, 0.05, 0.025, M.slab); trim.position.set(fx, oh / 2 + 0.01, fz); chim.add(trim);
  chim.add(box(2.7, 0.05, 0.62, M.slab, fx, 0, -3.18, { r: 0.015 }));
  back.add(chim);

  // ----- side walls -----
  const lw = mesh(new THREE.PlaneGeometry(Z * 2, H), M.wall, -X, H / 2, 0, { ry: Math.PI / 2 }), rw = mesh(new THREE.PlaneGeometry(Z * 2, H), M.wall, X, H / 2, 0, { ry: -Math.PI / 2 }), fw = mesh(new THREE.PlaneGeometry(X * 2, H), M.wall, 0, H / 2, Z, { ry: Math.PI });
  left.add(lw); right.add(rw); front.add(fw);
  panelWall(left, 8, (o, u, y, d) => left.add(at(o, -X + d, y, u, Math.PI / 2)), [[-Z, Z]]);
  panelWall(right, 8, (o, u, y, d) => right.add(at(o, X - d, y, u, -Math.PI / 2)), [[-Z, Z]]);
  panelWall(front, 11, (o, u, y, d) => front.add(at(o, u, y, Z - d, Math.PI)), [[-X, -0.75], [0.75, X]]);
  // Front door, with a lit pane and a bell
  front.add(box(1.24, 2.5, 0.08, M.woodDark, 0, 0, Z - 0.02), box(1.0, 2.36, 0.09, M.wood, 0, 0, Z - 0.05), box(0.68, 1.1, 0.02, glow(0x2a3c58, 0.8), 0, 1.05, Z - 0.1));
  for (const y of [1.05, 1.58, 2.13]) front.add(box(0.72, 0.03, 0.03, M.wood, 0, y, Z - 0.11)); front.add(box(0.03, 1.1, 0.03, M.wood, 0, 1.05, Z - 0.11), ball(0.035, M.brass, -0.4, 0.98, Z - 0.14), lathe([[0, 0.09], [0.02, 0.085], [0.03, 0.04], [0.055, 0], [0.05, 0]], M.brass, 0.3, 2.42, Z - 0.16));

  // ----- counter -----
  const bar = group(), cx = -3.86, c0 = -1.6, c1 = 2.3, cl = c1 - c0, cc = (c0 + c1) / 2;
  bar.add(box(0.56, 0.86, cl, M.wallDeep, cx - 0.02, 0, cc, { r: 0.006 }), box(0.72, 0.055, cl + 0.12, M.marble, cx, 0.88, cc, { r: 0.016 }), box(0.6, 0.1, cl + 0.02, M.woodDark, cx - 0.0, 0, cc), box(0.62, 0.05, cl + 0.03, M.wood, cx, 0.835, cc));
  for (let i = 0; i < 5; i++) { const p = moulding(cl / 5 - 0.08, 0.6, 0.045, 0.026, M.wallDeep); p.rotation.y = Math.PI / 2; p.position.set(cx + 0.26, 0.47, c0 + cl * (i + 0.5) / 5); bar.add(p); }
  bar.add(mesh(new THREE.CylinderGeometry(0.016, 0.016, cl - 0.1, 12), M.brass, cx + 0.36, 0.17, cc, { rx: Math.PI / 2 })); for (let i = 0; i < 4; i++) bar.add(mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.12, 8), M.brass, cx + 0.31, 0.17, c0 + 0.2 + i * (cl - 0.4) / 3, { rz: Math.PI / 2 }));
  bar.add(box(0.66, 0.69, 3.5, M.woodDark, -4.6, 0, 0.35)); // the step Toffee stands on
  // Coffee machine
  const em = group();
  em.add(box(0.44, 0.1, 0.78, M.steel, 0, 0.04, 0, { r: 0.02 }), box(0.3, 0.3, 0.74, M.chair, -0.06, 0.13, 0, { r: 0.05 }), box(0.46, 0.13, 0.8, M.steel, 0, 0.42, 0, { r: 0.04 }), box(0.4, 0.02, 0.72, M.brass, 0, 0.55, 0));
  for (const z of [-0.2, 0.2]) { em.add(cyl(0.045, 0.045, 0.07, M.steel, 0.14, 0.35, z), cyl(0.038, 0.034, 0.03, M.steel, 0.14, 0.32, z)); const hnd = mesh(new THREE.CapsuleGeometry(0.014, 0.12, 4, 10), M.woodDark, 0.25, 0.33, z, { rz: Math.PI / 2 }); em.add(hnd, at(mug(M.cream, null), 0.14, 0.14, z, 1.2, 0.8)); }
  em.add(tube([[0.18, 0.45, -0.35], [0.24, 0.4, -0.35], [0.24, 0.2, -0.36]], 0.008, M.steel), mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 24), M.cream, 0.231, 0.49, 0, { rz: Math.PI / 2 }), mesh(new THREE.TorusGeometry(0.046, 0.007, 8, 24), M.brass, 0.24, 0.49, 0, { ry: Math.PI / 2 }));
  for (let i = 0; i < 7; i++) em.add(at(mug([M.cream, M.terracotta, M.cream][i % 3], null), (i & 1) * 0.12 - 0.08, 0.57, -0.3 + i * 0.1, i, 0.85));
  bar.add(at(em, -3.95, 0.935, -0.95));
  // Pastry case
  const pc = group(box(0.44, 0.03, 0.86, M.wood, 0, 0, 0), box(0.44, 0.02, 0.86, M.wood, 0, 0.36, 0)); for (const x of [-0.21, 0.21]) for (const z of [-0.42, 0.42]) pc.add(box(0.012, 0.34, 0.012, M.brass, x, 0.025, z, { r: 0.002 })); pc.add(box(0.4, 0.008, 0.82, M.glass, 0, 0.19, 0, { cast: false }));
  const crust = std({ color: 0xc07a35, roughness: 0.55, bump: T.fine, bumpScale: 2 }), choc = std({ color: 0x43231a, roughness: 0.4 }), pink = std({ color: 0xd98b8f, roughness: 0.4 });
  for (let i = 0; i < 4; i++) { const c = group(); for (let k = -3; k <= 3; k++) { const s = ball(0.045 - Math.abs(k) * 0.008, crust, Math.sin(k * 0.42) * 0.09, 0.03, Math.cos(k * 0.42) * 0.09 - 0.07, { seg: 10 }); s.scale.set(0.75, 0.8, 1.1); s.rotation.y = k * 0.42; c.add(s); } pc.add(at(c, 0.03 - (i & 1) * 0.12, 0.03, -0.3 + i * 0.2, 1.4 + i)); }
  for (let i = 0; i < 7; i++) { const m = [choc, pink, crust][i % 3], d = mesh(new THREE.TorusGeometry(0.038, 0.021, 10, 22), crust, (i & 1) * 0.13 - 0.02, 0.218, -0.33 + i * 0.11, { rx: Math.PI / 2 }), e = mesh(new THREE.TorusGeometry(0.038, 0.021, 10, 22), m, (i & 1) * 0.13 - 0.02, 0.224, -0.33 + i * 0.11, { rx: Math.PI / 2 }); pc.add(d, e); }
  bar.add(at(pc, -3.9, 0.935, 1.72)); const pcl = glow(0xffc27a, 1.6); bar.add(box(0.02, 0.008, 0.78, pcl, -3.92, 1.285, 1.72, { cast: false }));
  // Cookie jar, tip jar, napkins
  bar.add(at(group(lathe([[0, 0], [0.075, 0], [0.085, 0.02], [0.085, 0.15], [0.06, 0.18]], M.glass, 0, 0, 0, { cast: false }), cyl(0.064, 0.064, 0.025, M.woodDark, 0, 0.18, 0), ...Array.from({ length: 6 }, (_, i) => cyl(0.06, 0.06, 0.018, crust, 0, 0.012 + i * 0.022, 0))), -3.72, 0.935, 1.08));
  // Back shelves and menu
  const sh2 = (y, z0, z1) => left.add(box(0.26, 0.04, z1 - z0, M.wood, -X + 0.14, y, (z0 + z1) / 2), ...[z0 + 0.15, z1 - 0.15].map((z) => tube([[-X + 0.02, y - 0.16, z], [-X + 0.05, y - 0.02, z], [-X + 0.22, y - 0.005, z]], 0.009, M.brass, { n: 10 })));
  left.add(box(0.5, 0.86, 3.7, M.wallDeep, -X + 0.25, 0, 0.35), box(0.54, 0.045, 3.76, M.wood, -X + 0.26, 0.86, 0.35)); sh2(1.42, -1.5, 0.35); sh2(1.92, -1.5, 0.35);
  const mm = [M.cream, M.terracotta, M.stone, std({ color: 0x3d5a63, roughness: 0.4 })];
  for (const y of [1.46, 1.96]) for (let z = -1.36; z < 0.25; z += 0.155) { const k = r(); if (k < 0.55) left.add(at(mug(mm[r() * 4 | 0], null), -X + 0.14, y, z, r() * 6, 1.15)); else if (k < 0.9) { const h = 0.12 + r() * 0.1; left.add(cyl(0.05, 0.05, h, k < 0.75 ? M.brass : std({ color: 0x5a3a24, roughness: 0.4 }), -X + 0.14, y, z, { seg: 20 }), cyl(0.052, 0.052, 0.02, M.woodDark, -X + 0.14, y + h, z, { seg: 20 })); } }
  for (let i = 0; i < 9; i++) left.add(at(r() < 0.5 ? mug(mm[i % 4], null) : cyl(0.06, 0.05, 0.16 + r() * 0.1, mm[(i + 1) % 4]), -X + 0.2 + r() * 0.12, 0.905, -1.3 + i * 0.36, i));
  const menuT = canvasTex(512, 640, (g, w, h) => {
    g.fillStyle = '#1c201d'; g.fillRect(0, 0, w, h); g.globalAlpha = 0.12; g.drawImage(T.cloud.image, 0, 0, w, h); g.globalAlpha = 1; g.fillStyle = '#f3e6cc'; g.textAlign = 'center';
    g.font = '600 58px "Josefin Sans",sans-serif'; g.fillText('Ember & Oat', w / 2, 92); g.fillStyle = '#e2a75c'; g.fillRect(150, 118, 212, 3); g.font = '400 36px "Josefin Sans",sans-serif'; g.textAlign = 'left';
    [['Latte', '3'], ['Hot cocoa', '3'], ['Chai', '3'], ['Flat white', '3'], ['Croissant', '2'], ['Doughnut', '2']].forEach(([a, b], i) => { g.fillStyle = '#efe0c2'; g.fillText(a, 62, 192 + i * 64); g.textAlign = 'right'; g.fillText(b, w - 62, 192 + i * 64); g.textAlign = 'left'; g.fillStyle = 'rgba(239,224,194,.25)'; g.fillRect(62, 206 + i * 64, w - 124, 1.5); });
    g.strokeStyle = '#e2a75c'; g.lineWidth = 3; g.beginPath(); g.arc(w / 2, 592, 13, 0, Math.PI); g.lineTo(w / 2 + 13, 592); g.stroke();
  }, { repeat: false });
  left.add(mesh(new THREE.PlaneGeometry(0.96, 1.2), std({ map: menuT, roughness: 0.9, emissive: 0xffffff, emissiveMap: menuT, emissiveIntensity: 0.12 }), -X + 0.05, 1.86, 1.25, { ry: Math.PI / 2 })); const mf = group(moulding(1.08, 1.32, 0.06, 0.04, M.wood)); left.add(at(mf, -X + 0.03, 1.86, 1.25, Math.PI / 2));

  // ----- lamps -----
  const lamps = group(); for (const z of [-0.75, 0.35, 1.45]) lamps.add(at(pendant(1.25), -3.75, H, z)); lamps.add(at(pendant(1.35), 2.7, H, 0.7)); top.add(lamps); lamps.userData.keep = true; bake(lamps);

  // ----- sitting room -----
  furn.add(at(armchair(), -2.78, 0, -1.95, 1.42), at(armchair(), -0.22, 0, -1.95, -1.42));
  const pf = group(mesh(new RoundedBoxGeometry(0.58, 0.32, 0.58, 6, 0.14), M.cushion, 0, 0.17, 0)); for (let i = 0; i < 4; i++) pf.add(tube([[Math.cos(i * 0.785) * 0.29, 0.17, Math.sin(i * 0.785) * 0.29], [Math.cos(i * 0.785) * 0.2, 0.325, Math.sin(i * 0.785) * 0.2], [0, 0.338, 0], [-Math.cos(i * 0.785) * 0.2, 0.325, -Math.sin(i * 0.785) * 0.2], [-Math.cos(i * 0.785) * 0.29, 0.17, -Math.sin(i * 0.785) * 0.29]], 0.006, M.woodDark, { cast: false })); pf.add(ball(0.02, M.woodDark, 0, 0.335, 0)); furn.add(at(pf, -1.5, 0, -1.15, 0.2));
  // Rug
  const rugMat = cloth(0xffffff, { sheen: 0.25 }), rugs = {};
  const rug = box(3.5, 0.022, 2.5, rugMat, -1.5, 0.001, -1.65, { r: 0.01, cast: false }); { const g = rug.geometry, p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 3.5 + 0.5, 0.5 - p.getZ(i) / 2.5); }
  rug.userData.keep = true; rug.rotation.y = 0.02; furn.add(rug); rugMat.bumpMap = null;
  const fringe = []; for (const s of [-1, 1]) for (let i = 0; i < 84; i++) { const f = box(0.075, 0.006, 0.012, M.linen, -1.5 + s * 1.785, 0.001, -2.88 + i * 0.0297, { cast: false, r: 0.002 }); f.rotation.y = (r() - 0.5) * 0.5; furn.add(f); }
  // Side table by the right armchair
  furn.add(cyl(0.2, 0.2, 0.025, M.wood, 0.44, 0.52, -2.35), cyl(0.018, 0.025, 0.52, M.brass, 0.44, 0, -2.35), cyl(0.12, 0.14, 0.02, M.brass, 0.44, 0, -2.35), at(mug(M.terracotta), 0.38, 0.545, -2.3, 2));
  // Radio stand
  furn.add(box(1.25, 0.05, 0.44, M.wood, 0.7, 0.8, -3.72, { r: 0.012 }), box(1.18, 0.62, 0.4, M.wood, 0.7, 0.18, -3.74)); for (const s of [-1, 1]) { const d = moulding(0.52, 0.52, 0.04, 0.02, M.wood); d.position.set(0.7 + s * 0.29, 0.49, -3.54); furn.add(d, ball(0.016, M.brass, 0.7 + s * 0.05, 0.5, -3.515)); for (const z of [-3.88, -3.6]) furn.add(cyl(0.024, 0.014, 0.19, M.wood, 0.7 + s * 0.52, 0, z)); }
  // Round table and chairs
  furn.add(cyl(0.5, 0.49, 0.035, M.wood, 2.7, 0.62, 0.7, { seg: 48 }), mesh(new THREE.TorusGeometry(0.498, 0.012, 8, 60), M.brass, 2.7, 0.637, 0.7, { rx: Math.PI / 2 }), lathe([[0.03, 0.62], [0.04, 0.5], [0.028, 0.4], [0.05, 0.22], [0.035, 0.1], [0.22, 0.025], [0.23, 0]], M.iron, 2.7, 0, 0.7), at(chair(), 1.9, 0, 0.7, Math.PI / 2), at(chair(), 3.5, 0, 0.7, -Math.PI / 2));
  for (const z of [-0.75, 0.35, 1.45]) furn.add(at(stool(), -3.12, 0, z));
  // Reading corner
  const bb = new THREE.SphereGeometry(0.5, 40, 28), bp = bb.attributes.position; for (let i = 0; i < bp.count; i++) { let a = bp.getX(i), b = bp.getY(i), c = bp.getZ(i); const k = Math.exp(-(((a) ** 2 + (c - 0.1) ** 2) / 0.09)); { const v = b * 2, s = Math.max(0, Math.min(1, v * 1.6)), m = s * s * (3 - 2 * s); b = lerp(b * 0.45, b, m) - m * (k * 0.26 + Math.max(0, c) * 0.35 * v); } const w = 1 + 0.1 * (1 - Math.abs(b)) + Math.sin(Math.atan2(c, a) * 9) * 0.012; bp.setXYZ(i, a * w, b, c * w); } bb.computeVertexNormals(); furn.add(at(group(mesh(bb, M.cushion, 0, 0.22, 0)), 4.55, 0, 2.35, -0.95));
  // Bookshelf on the right wall, filled with little books
  const bs = group(), L = 3.0; bs.add(box(0.4, 2.3, 0.045, M.woodDark, 0, 0, -L / 2), box(0.4, 2.3, 0.045, M.woodDark, 0, 0, L / 2), box(0.4, 2.3, 0.045, M.woodDark, 0, 0, 0), box(0.02, 2.3, L, M.woodDark, 0.19, 0, 0), box(0.46, 0.07, L + 0.12, M.woodDark, -0.01, 2.28, 0, { r: 0.02 }));
  const ys = [0.08, 0.52, 0.94, 1.34, 1.74], cols = ['#6b2420', '#283a52', '#33503f', '#a8712e', '#7f5a44', '#d8c8a6', '#522c44', '#a5512f'];
  const bookG = new THREE.BoxGeometry(1, 1, 1), books = [], tmp = new THREE.Object3D();
  for (const y of ys) { bs.add(box(0.38, 0.035, L, M.woodDark, 0, y - 0.035, 0)); for (const s of [-1, 1]) { let z = s < 0 ? -L / 2 + 0.05 : 0.05; const end = z + L / 2 - 0.1; while (z < end) { if (r() < 0.07) { z += 0.12 + r() * 0.12; continue; } const w = 0.022 + r() * 0.035, h = 0.2 + r() * 0.13; if (z + w > end) break; tmp.position.set(-0.03 + r() * 0.03, y + h / 2, z + w / 2); tmp.scale.set(0.22, h, w * 0.94); tmp.rotation.x = r() < 0.08 ? 0.16 : 0; tmp.updateMatrix(); books.push([tmp.matrix.clone(), cols[r() * cols.length | 0]]); z += w + 0.002; } } }
  const im = new THREE.InstancedMesh(bookG, std({ roughness: 0.6 }), books.length); books.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, new THREE.Color(c)); }); im.castShadow = false; im.receiveShadow = true;
  bs.add(at(group(im), 0, 0, 0), at(group(ball(0.09, std({ color: 0x4a6a78, roughness: 0.4 }), 0, 0.15, 0), mesh(new THREE.TorusGeometry(0.105, 0.006, 6, 32), M.brass, 0, 0.15, 0, { rx: 0.4 }), cyl(0.02, 0.06, 0.05, M.brass, 0, 0, 0)), -0.05, 2.35, -0.9)); for (let i = 0; i < 5; i++) bs.add(box(0.2, 0.035, 0.28 - i * 0.015, std({ color: cols[(i * 3) % 8], roughness: 0.6 }), -0.02, 2.35 + i * 0.036, 0.7 + (i & 1) * 0.02));
  right.add(at(bs, X - 0.21, 0, -0.3));

  furn.add(bar); [back, left, right, front, top, floor, furn].forEach((g) => { bake(g); });

  // Fairy lights, swagged between the beams
  const fairy = group(), FN = 150, fg = new THREE.SphereGeometry(0.0135, 8, 6), fm = glow(0xffc070, 4), fi = new THREE.InstancedMesh(fg, fm, FN * 1), pts = [];
  const anchors = [[-X + 0.1, 3.0, -2.6], [-3.7, 3.06, -2.9], [-1.5, 3.0, -2.7], [0, 3.06, -2.9], [1.8, 3.0, -2.75], [3.7, 3.06, -2.9], [X - 0.1, 3.0, -2.6]], wire = [];
  for (let a = 0; a < anchors.length - 1; a++) for (let i = 0; i < 25; i++) { const t = i / 25, p = new THREE.Vector3(...anchors[a]).lerp(new THREE.Vector3(...anchors[a + 1]), t); p.y -= Math.sin(Math.PI * t) * 0.28; wire.push([p.x, p.y, p.z]); tmp.position.set(p.x, p.y - 0.02, p.z); tmp.rotation.set(0, 0, 0); tmp.scale.setScalar(1); tmp.updateMatrix(); pts.push(tmp.matrix.clone()); }
  pts.forEach((m, i) => fi.setMatrixAt(i, m)); fi.count = pts.length; fi.userData.noAO = true; fairy.add(fi, tube(wire, 0.0035, M.dark, { n: 300, seg: 4, cast: false })); scene.add(fairy); const fl2 = new THREE.PointLight(0xffa860, 6, 8, 1.5); fl2.position.set(0.9, 2.72, -2.1); scene.add(fl2);

  // Lamp light
  const mk = (x, z, k, tx = x) => { const s = new THREE.SpotLight(0xffb469, k, 5.5, 1.02, 0.85, 1.7); s.position.set(x, 1.86, z); s.target.position.set(tx, 0, z); s.userData.k = k; scene.add(s, s.target); return s; };
  const lights = [mk(-3.75, 0.35, 30), mk(2.7, 0.7, 26)];
  lights.forEach((l) => { l.position.y = 3.0; }); lights[0].angle = 0.86; lights[1].angle = 0.62; lights[0].castShadow = lights[1].castShadow = true;
  for (const l of lights) { l.shadow.mapSize.set(512, 512); l.shadow.camera.near = 0.2; l.shadow.bias = -0.002; l.shadow.normalBias = 0.02; l.shadow.radius = 5; }

  const R = {
    back, left, right, front, top, fairy,
    // Hide whichever walls stand between the camera and the room.
    cutaway(c) { back.visible = c.z > -Z + 0.2; left.visible = c.x > -X + 0.1; right.visible = c.x < X - 0.1; front.visible = c.z < Z - 0.1; top.visible = fairy.userData.top = c.y < H - 0.1; },
    walls(k) { M.wall.color.set(WALLS[k][1]); M.wallDeep.color.set(WALLS[k][2]); },
    chairs(k) { M.chair.color.set(FABRICS[k][1]); M.chair.sheenColor.set(FABRICS[k][1]).lerp(new THREE.Color(0xffd9b0), 0.45); },
    rug(k) { rugMat.map = rugs[k] ||= canvasTex(1024, 768, (g) => { g.scale(2, 2); RUGS[k][1](g, 512, 384, r); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 0.2; g.globalCompositeOperation = 'overlay'; for (let y = 0; y < 768; y += 128) for (let x = 0; x < 1024; x += 128) g.drawImage(T.weave.image, x, y); }, { repeat: false }); rugMat.needsUpdate = true; },
    lamps(on) { lights.forEach((l) => { l.intensity = on ? l.userData.k : 0; }); M.bulb.color.set(on ? 0xffb45e : 0x5a4a38).multiplyScalar(on ? 2.4 : 0.3); },
    fairyOn(on) { fairy.visible = on; fl2.intensity = on ? 6 : 0; },
  };
  return R;
}
