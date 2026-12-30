// Shared helpers: random numbers, painted textures, materials, and small geometry tools.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export function dampAngle(a, b, k, dt) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * (1 - Math.exp(-k * dt));
}

// ---------- textures ----------
export const maxAniso = { v: 4 };
export function canvasTex(w, h, draw, { srgb = true, repeat = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h, c);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso.v;
  return t;
}
// Tiling value noise in several octaves, as a grey canvas.
function noiseTex(size, base, octaves, seed, sx = 1, sy = 1, contrast = 1) {
  const r = rng(seed), layers = [];
  for (let o = 0; o < octaves; o++) {
    const nx = base * sx * 2 ** o, ny = base * sy * 2 ** o;
    layers.push({ nx, ny, g: Float32Array.from({ length: nx * ny }, r) });
  }
  return canvasTex(size, size, (g) => {
    const im = g.createImageData(size, size), S = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      let v = 0, amp = 0.5, tot = 0;
      for (const L of layers) {
        const fx = (x / size) * L.nx, fy = (y / size) * L.ny, ix = fx | 0, iy = fy | 0;
        const tx = S(fx - ix), ty = S(fy - iy), jx = (ix + 1) % L.nx, jy = (iy + 1) % L.ny;
        v += amp * lerp(lerp(L.g[iy * L.nx + ix], L.g[iy * L.nx + jx], tx), lerp(L.g[jy * L.nx + ix], L.g[jy * L.nx + jx], tx), ty);
        tot += amp; amp *= 0.55;
      }
      const c = clamp((v / tot - 0.5) * contrast + 0.5) * 255, i = (y * size + x) * 4;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = c; im.data[i + 3] = 255;
    }
    g.putImageData(im, 0, 0);
  }, { srgb: false });
}

export const loadImage = (src) => new Promise((ok, no) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(src)); i.src = src;
});
export async function fileTex(src, srgb = true) {
  const t = new THREE.Texture(await loadImage(src));
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = maxAniso.v; t.needsUpdate = true;
  return t;
}

export const T = {}, M = {};

// ---------- materials ----------
export function std(o) {
  const { bump, bumpScale = 1, ...rest } = o;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.7, ...rest });
  if (bump) { m.bumpMap = bump; m.bumpScale = bumpScale; }
  return m;
}
export function cloth(color, o = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, roughness: 0.92, sheen: 0.8, sheenRoughness: 0.45, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffd9b0), 0.45),
    bumpMap: T.weaveFine, bumpScale: 0.9, ...o,
  });
}
export const glow = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });

export async function initKit() {
  const [walnut, bark] = await Promise.all([loadImage('tex/walnut-a.webp'), fileTex('tex/bark.webp')]);
  T.bark = bark;
  T.walnut = canvasTex(512, 512, (g) => g.drawImage(walnut, 0, 0));
  T.fine = noiseTex(256, 16, 4, 3, 1, 1, 1.4);
  T.cloud = noiseTex(256, 4, 5, 9, 1, 1, 1.6);
  T.brush = noiseTex(256, 4, 4, 12, 1, 12, 1.5);
  T.weave = canvasTex(128, 128, (g) => {
    const r = rng(5);
    g.fillStyle = '#777'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
      const v = ((x + y) & 1 ? 150 : 95) + r() * 50; g.fillStyle = `rgb(${v},${v},${v})`;
      if ((x + y) & 1) g.fillRect(x * 4, y * 4 + 0.5, 4.5, 3); else g.fillRect(x * 4 + 0.5, y * 4, 3, 4.5);
    }
  }, { srgb: false });

  T.weaveFine = T.weave.clone(); T.weaveFine.repeat.set(3, 3); T.weaveFine.needsUpdate = true;

  // Wide floorboards cut from the walnut scan, each board its own tone.
  const planks = (g, w, h, grey) => {
    const r = rng(21), rows = 8, ph = h / rows;
    for (let y = 0; y < rows; y++) {
      let x = -r() * 300;
      while (x < w) {
        const len = 260 + r() * 380, sy = r() * (512 - 128);
        for (const ox of [0, w]) {
          g.save(); g.beginPath(); g.rect(x + ox - (ox ? 0 : 0), y * ph, len, ph); g.clip();
          g.drawImage(walnut, 0, sy, 512, 128, x + ox, y * ph, Math.max(len, 512), ph);
          g.restore();
        }
        const d = r(); g.fillStyle = d < 0.5 ? `rgba(20,8,2,${0.34 * (0.5 - d) * 2})` : `rgba(214,150,92,${0.2 * (d - 0.5) * 2})`;
        g.fillRect(x, y * ph, len, ph);
        g.fillStyle = grey ? '#000' : 'rgba(8,3,1,.9)';
        g.fillRect(x - 1, y * ph, 2.5, ph);
        x += len;
      }
      g.fillRect(0, y * ph - 1, w, 2.5);
    }
  };
  T.planks = canvasTex(1024, 1024, (g, w, h) => {
    planks(g, w, h);
    g.globalCompositeOperation = 'soft-light'; g.fillStyle = 'rgba(214,170,104,.85)'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'color'; g.fillStyle = 'rgba(146,104,64,.86)'; g.fillRect(0, 0, w, h);
  });
  T.planksB = canvasTex(1024, 1024, (g, w, h) => {
    planks(g, w, h, true); g.globalCompositeOperation = 'saturation'; g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  }, { srgb: false });
  T.brick = canvasTex(512, 512, (g, w, h) => {
    const r = rng(8); g.fillStyle = '#17110e'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < 12; y++) for (let x = -1; x < 6; x++) {
      const v = 0.6 + r() * 0.7; g.fillStyle = `rgb(${74 * v},${44 * v},${32 * v})`;
      g.fillRect(x * 92 + (y & 1) * 46 + 3, y * 42.67 + 3, 85, 36);
    }
    g.globalAlpha = 0.45; g.globalCompositeOperation = 'multiply'; g.drawImage(T.cloud.image, 0, 0, w, h);
  });

  M.floor = std({ map: T.planks, bump: T.planksB, bumpScale: 0.55, roughness: 0.52, color: 0xffe4c4 });
  M.wood = std({ map: T.walnut, bump: T.walnut, bumpScale: 0.6, roughness: 0.42, color: 0xd8b498 });
  M.woodDark = std({ map: T.walnut, bump: T.walnut, bumpScale: 0.6, roughness: 0.5, color: 0x7a5a48 });
  M.woodPale = std({ map: T.walnut, bump: T.walnut, bumpScale: 0.6, roughness: 0.6, color: 0xffd9a8 });
  M.wall = std({ color: 0x24392e, roughness: 0.58, bump: T.fine, bumpScale: 0.35 });
  M.wallDeep = std({ color: 0x1c2e25, roughness: 0.62, bump: T.fine, bumpScale: 0.35 });
  M.ceiling = std({ color: 0xb9a68a, roughness: 0.95, bump: T.cloud, bumpScale: 0.8 });
  M.stone = std({ color: 0xe6d6ba, roughness: 0.62, bump: T.cloud, bumpScale: 0.5 });
  M.slab = std({ color: 0x6f665c, roughness: 0.55, bump: T.cloud, bumpScale: 1.5 });
  M.brick = std({ map: T.brick, bump: T.brick, bumpScale: 3, roughness: 0.95, color: 0x9a8478, side: THREE.DoubleSide });
  M.marble = std({ color: 0xefe6d8, roughness: 0.22, map: canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#efe7da'; g.fillRect(0, 0, w, h); const r = rng(4);
    for (let i = 0; i < 26; i++) {
      let x = r() * w, y = r() * h; g.strokeStyle = `rgba(120,100,84,${0.05 + r() * 0.16})`; g.lineWidth = 0.6 + r() * 2.4; g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 14; k++) { x += 14 + r() * 26; y += (r() - 0.42) * 44; g.lineTo(x, y); } g.stroke();
    }
  }) });
  M.brass = std({ color: 0xc8964a, metalness: 1, roughness: 0.32, bump: T.fine, bumpScale: 0.15 });
  M.iron = std({ color: 0x1b1917, metalness: 0.7, roughness: 0.5 });
  M.steel = std({ color: 0xcfcac2, metalness: 1, roughness: 0.4 });
  M.chair = cloth(0x9a4326);
  M.cushion = cloth(0xd29a45);
  M.curtain = cloth(0x5c1f1c, { side: THREE.DoubleSide });
  M.linen = cloth(0xe2d2b4);
  M.cream = std({ color: 0xf3e7d2, roughness: 0.35 });
  M.terracotta = std({ color: 0xb4633c, roughness: 0.85, bump: T.fine, bumpScale: 0.6 });
  M.leaf = std({ color: 0x3f6b39, roughness: 0.55, side: THREE.DoubleSide });
  M.leafDark = std({ color: 0x27492c, roughness: 0.6, side: THREE.DoubleSide });
  M.dark = std({ color: 0x120d0a, roughness: 0.9 });
  M.glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, envMapIntensity: 2 });
  M.bulb = glow(0xffb45e, 2.4);
}

// ---------- geometry ----------
// Texture coordinates from size in metres, with the grain along the longest side.
export function worldUV(geo, scale = 1) {
  geo.computeBoundingBox();
  const s = geo.boundingBox.getSize(new THREE.Vector3()).toArray(), p = geo.attributes.position, n = geo.attributes.normal, uv = new Float32Array(p.count * 2);
  const off = (s[0] * 7.3 + s[1] * 3.1 + s[2] * 5.7) % 1;
  for (let i = 0; i < p.count; i++) {
    const a = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))], k = a.indexOf(Math.max(...a)), ax = [0, 1, 2].filter((q) => q !== k);
    if (s[ax[1]] > s[ax[0]]) ax.reverse();
    const P = [p.getX(i), p.getY(i), p.getZ(i)];
    uv[i * 2] = P[ax[0]] * scale + off; uv[i * 2 + 1] = P[ax[1]] * scale + off * 1.7;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}
export function mesh(geo, mat, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (o.ry) m.rotation.y = o.ry;
  if (o.rx) m.rotation.x = o.rx;
  if (o.rz) m.rotation.z = o.rz;
  m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true;
  if (o.keep) m.userData.keep = true;
  return m;
}
// y is the bottom of the box.
export function box(w, h, d, mat, x = 0, y = 0, z = 0, o = {}) {
  const r = Math.min(o.r ?? 0.012, w / 2.01, h / 2.01, d / 2.01);
  const g = worldUV(new RoundedBoxGeometry(w, h, d, o.seg ?? (r > 0.03 ? 4 : 1), r), o.uv ?? 1);
  return mesh(g, mat, x, y + h / 2, z, o);
}
export const cyl = (r1, r2, h, mat, x = 0, y = 0, z = 0, o = {}) => mesh(new THREE.CylinderGeometry(r1, r2, h, o.seg ?? 28), mat, x, y + h / 2, z, o);
export const ball = (r, mat, x = 0, y = 0, z = 0, o = {}) => mesh(new THREE.SphereGeometry(r, o.seg ?? 24, o.seg ?? 18), mat, x, y, z, o);
export const lathe = (pts, mat, x = 0, y = 0, z = 0, o = {}) => mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), o.seg ?? 36), mat, x, y, z, o);
export const tube = (pts, r, mat, o = {}) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), o.closed), o.n ?? 40, r, o.seg ?? 8, o.closed), mat, 0, 0, 0, o);
export const group = (...kids) => { const g = new THREE.Group(); if (kids.length) g.add(...kids); return g; };
export const at = (o, x, y, z, ry = 0, s = 1) => { o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); return o; };
// A picture-frame moulding: outer w x h, bar width b, standing d proud of the wall (faces +z).
export function moulding(w, h, b, d, mat) {
  const s = new THREE.Shape([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map((p) => new THREE.Vector2(...p)));
  const i = [[-w / 2 + b, -h / 2 + b], [-w / 2 + b, h / 2 - b], [w / 2 - b, h / 2 - b], [w / 2 - b, -h / 2 + b]].map((p) => new THREE.Vector2(...p));
  s.holes.push(new THREE.Path(i));
  const g = new THREE.ExtrudeGeometry(s, { depth: d * 0.4, bevelEnabled: true, bevelSize: b * 0.28, bevelOffset: -b * 0.28, bevelThickness: d * 0.6, bevelSegments: 3 });
  return mesh(g, mat);
}

// Join every still mesh in a group that shares a material, to save draw calls.
export function bake(root) {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), bins = new Map(), gone = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.userData.keep || o.material.isShaderMaterial) return;
    for (let p = o; p && p !== root; p = p.parent) if (p.userData.keep) return;
    const key = o.material.uuid + o.castShadow + o.receiveShadow;
    if (!bins.has(key)) bins.set(key, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, list: [] });
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    bins.get(key).list.push(g); gone.push(o);
  });
  gone.forEach((o) => o.removeFromParent());
  for (const b of bins.values()) root.add(mesh(mergeGeometries(b.list), b.mat, 0, 0, 0, { cast: b.cast, recv: b.recv }));
  return root;
}

// Soft round glow that always faces the camera.
let haloTex;
export function halo(color, size, k = 1) {
  haloTex ||= canvasTex(128, 128, (g) => {
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(0.18, 'rgba(255,255,255,.26)'); r.addColorStop(0.5, 'rgba(255,255,255,.06)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  }, { repeat: false });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: new THREE.Color(color).multiplyScalar(k), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size); s.userData.noAO = true; s.userData.keep = true;
  return s;
}
export const flames = new Set();
export function candleFlame(x, y, z, s = 1) {
  const g = new THREE.Group();
  const f = mesh(new THREE.LatheGeometry([[0, 0], [0.011, 0.012], [0.013, 0.024], [0.008, 0.045], [0, 0.066]].map((p) => new THREE.Vector2(...p)), 12), glow(0xffb050, 4.5), 0, 0, 0, { cast: false, recv: false });
  const h = halo(0xff9a3c, 0.42, 0.55); h.position.y = 0.03;
  g.add(f, h); g.position.set(x, y, z); g.scale.setScalar(s); g.userData.keep = true; g.userData.seed = Math.random() * 100;
  flames.add(g);
  return g;
}
export function tickFlames(t) {
  for (const g of flames) {
    const s = g.userData.seed, n = Math.sin(t * 9 + s) * 0.5 + Math.sin(t * 14.3 + s * 2) * 0.3 + Math.sin(t * 3.1 + s) * 0.4;
    g.children[0].scale.set(1 - n * 0.05, 1 + n * 0.12, 1 - n * 0.05); g.children[0].rotation.z = Math.sin(t * 2.3 + s) * 0.07;
    g.children[1].material.opacity = 0.85 + n * 0.12;
  }
}

// ---------- scanned props carried over from the fireplace ----------
const props = {};
export async function loadProp(name) {
  const j = await (await fetch(`props/${name}.json`)).json();
  const raw = atob(j.bin), u = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) u[i] = raw.charCodeAt(i);
  const A = { u8: Uint8Array, i16: Int16Array, u16: Uint16Array, f16: Uint16Array, u32: Uint32Array, f32: Float32Array }, g = new THREE.Group();
  const f16 = THREE.DataUtils.fromHalfFloat;
  for (const p of j.parts) {
    const geo = new THREE.BufferGeometry();
    for (const [k, [ty, c, n, o, norm]] of Object.entries(p.a)) {
      const src = new A[ty](u.buffer, o, n * c), out = new Float32Array(n * c), d = ty === 'i16' ? 32767 : 65535;
      for (let i = 0; i < out.length; i++) out[i] = ty === 'f16' ? f16(src[i]) : norm ? src[i] / d : src[i];
      geo.setAttribute(k, new THREE.BufferAttribute(out, c));
    }
    if (!geo.attributes.uv) geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 2), 2));
    geo.setIndex(new THREE.BufferAttribute(new A[p.x[0]](u.buffer.slice(p.x[2], p.x[2] + p.x[1] * (p.x[0] === 'u32' ? 4 : 2))), 1));
    geo.applyMatrix4(new THREE.Matrix4().fromArray(p.M));
    let mat = M[p.tex[0]];
    if (!mat) {
      const [map, rm] = await Promise.all(p.tex.map((t, i) => fileTex(`tex/${t}.webp`, !i)));
      map.flipY = false; mat = std({ map, roughness: rm ? 1 : 0.6, metalness: rm ? 1 : p.tex[0] === 'brass' ? 0.8 : 0 });
      if (p.tex[0] === 'brass') mat.roughness = 0.4;
      if (rm) { rm.flipY = false; mat.roughnessMap = mat.metalnessMap = rm; }
    }
    const m = mesh(geo, mat); if (p.tex[0] === 'glass') { m.castShadow = false; m.userData.noAO = true; }
    g.add(m);
  }
  props[name] = g;
}
export const prop = (name) => props[name].clone();
