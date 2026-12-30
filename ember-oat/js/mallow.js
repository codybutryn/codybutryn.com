// The Mallows: little toasted-marshmallow regulars who walk, sit, sip and look around.
import * as THREE from 'three';
import { M, T, cloth, std, mesh, ball, group, tube, cyl, box, canvasTex, damp, dampAngle, clamp, lerp } from './kit.js';
import { mug } from './room.js';

export const CAST = [
  { id: 'biscuit', name: 'Biscuit', body: 0xfff0d6, toast: 0xb8703a, scarf: 0xb23a2c, hat: 'beanie', hatC: 0x3f5c49 },
  { id: 'rosie', name: 'Rosie', body: 0xf7c3c0, toast: 0xb5604a, scarf: 0xf1e3c6, hat: 'bow', hatC: 0x9c2f3a },
  { id: 'cocoa', name: 'Cocoa', body: 0x9a6a4c, toast: 0x4a2a1c, scarf: 0xd79a3c, hat: 'beret', hatC: 0x7c2a24 },
  { id: 'plum', name: 'Plum', body: 0xc3b3de, toast: 0x7a5a78, scarf: 0x3a5a78, hat: 'muffs', hatC: 0xe2b25a },
  { id: 'toffee', name: 'Toffee', body: 0xe9bd82, toast: 0x8a4a20, scarf: null, hat: 'cap', hatC: 0x2c4336, apron: true },
];
export const DRINKS = { latte: ['Latte', 0xc79a6a, 'cream'], cocoa: ['Hot cocoa', 0x4c2616, 'terracotta'], chai: ['Chai', 0xb8743a, 'stone'] };

// A plump, squared-off pillow of a body: radius by height.
const PROFILE = [[0, 0], [0.16, 0.002], [0.215, 0.02], [0.245, 0.07], [0.253, 0.16], [0.247, 0.28], [0.25, 0.4], [0.243, 0.49], [0.215, 0.545], [0.16, 0.566], [0, 0.572]];
const curve = new THREE.CatmullRomCurve3(PROFILE.map(([a, b]) => new THREE.Vector3(a, b, 0)));
const bodyGeo = (() => { const g = new THREE.LatheGeometry(curve.getPoints(44).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y)), 48); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * 0.9); g.computeVertexNormals(); return g; });
const R = 0.25;

export function makeMallow(c) {
  const root = group(), rig = group(), body = group(); root.add(rig); rig.add(body);
  const hex = (n) => '#' + n.toString(16).padStart(6, '0');
  const skinT = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = hex(c.body); g.fillRect(0, 0, w, h);
    const q = g.createLinearGradient(0, 0, 0, h * 0.42); q.addColorStop(0, hex(c.toast)); q.addColorStop(0.55, hex(c.toast) + 'cc'); q.addColorStop(1, hex(c.toast) + '00'); g.fillStyle = q; g.fillRect(0, 0, w, h * 0.42);
    const b = g.createLinearGradient(0, h, 0, h * 0.8); b.addColorStop(0, hex(c.toast) + '99'); b.addColorStop(1, hex(c.toast) + '00'); g.fillStyle = b; g.fillRect(0, h * 0.8, w, h * 0.2);
    g.globalAlpha = 0.22; g.globalCompositeOperation = 'multiply'; g.drawImage(T.cloud.image, 0, 0, w, h);
  });
  const base = new THREE.Color(c.body), soft = { roughness: 0.78, sheen: 0.6, sheenRoughness: 0.6, sheenColor: base.clone().lerp(new THREE.Color(0xffffff), 0.4), bumpMap: T.fine, bumpScale: 0.5, emissive: base, emissiveIntensity: 0.035 };
  const skin = new THREE.MeshPhysicalMaterial({ map: skinT, ...soft }), limb = new THREE.MeshPhysicalMaterial({ color: base, ...soft }), sole = new THREE.MeshPhysicalMaterial({ color: base.clone().lerp(new THREE.Color(c.toast), 0.45), ...soft });
  body.add(mesh(bodyGeo(), skin));

  // Face
  const eyeM = std({ color: 0x1c110c, roughness: 0.12 }), shine = new THREE.MeshBasicMaterial({ color: 0xffffff }), face = group(), eyes = [];
  const onFace = (o, a, y, out = 0) => { o.position.set(Math.sin(a) * (R + out), y, Math.cos(a) * (R + out) * 0.9); o.rotation.y = a; face.add(o); return o; };
  for (const s of [-1, 1]) {
    const e = group(ball(0.027, eyeM, 0, 0, 0, { seg: 16, cast: false }), ball(0.0075, shine, 0.009, 0.013, 0.022, { seg: 8, cast: false })); e.children[0].scale.set(0.82, 1.15, 0.55); onFace(e, s * 0.31, 0.335, -0.004); eyes.push(e);
    const bl = mesh(new THREE.CircleGeometry(0.03, 20), new THREE.MeshBasicMaterial({ color: 0xe8745c, transparent: true, opacity: 0.3, depthWrite: false }), 0, 0, 0, { cast: false, recv: false }); bl.scale.y = 0.62; onFace(bl, s * 0.53, 0.29, 0.0035); bl.userData.noAO = true;
  }
  onFace(mesh(new THREE.TorusGeometry(0.019, 0.0048, 6, 16, Math.PI), eyeM, 0, 0, 0, { rz: Math.PI, cast: false }), 0, 0.302, 0.002).rotation.set(0, 0, Math.PI);
  body.add(face);

  // Mitts and feet
  const arms = [-1, 1].map((s) => { const a = group(mesh(new THREE.CapsuleGeometry(0.041, 0.085, 6, 14), limb, 0, -0.055, 0), ball(0.047, limb, 0, -0.11, 0.004, { seg: 16 })); a.position.set(s * 0.236, 0.255, 0.03); a.rotation.z = s * 0.42; body.add(a); return a; });
  const feet = [-1, 1].map((s) => { const f = group(mesh(new THREE.CapsuleGeometry(0.052, 0.05, 6, 16), sole, 0, 0.045, 0.02, { rx: Math.PI / 2 })); f.position.set(s * 0.105, 0, 0); f.userData.x = s * 0.105; rig.add(f); return f; });

  if (c.scarf != null) {
    const m = cloth(c.scarf, { bumpMap: T.weave, bumpScale: 3 }), t = mesh(new THREE.TorusGeometry(0.243, 0.036, 12, 44), m, 0, 0.215, 0, { rx: Math.PI / 2 }); t.scale.set(1, 0.92, 1.1);
    const tail = box(0.075, 0.17, 0.026, m, -0.13, 0.055, 0.228, { r: 0.012 }); tail.rotation.set(-0.1, -0.5, -0.08); const knot = ball(0.043, m, -0.12, 0.215, 0.232, { seg: 14 }); body.add(t, tail, knot);
    
  }
  if (c.apron) { const m = cloth(0x33493c), a = mesh(new THREE.CylinderGeometry(0.262, 0.262, 0.22, 30, 1, true, -0.95, 1.9), Object.assign(m, { side: THREE.DoubleSide }), 0, 0.14, 0); a.scale.z = 0.92; body.add(a, mesh(new THREE.TorusGeometry(0.256, 0.009, 6, 40), m, 0, 0.25, 0, { rx: Math.PI / 2 })); a.position.y = 0.14; }
  const hm = cloth(c.hatC, { bumpMap: T.weave, bumpScale: 3.5 }), hat = group(); body.add(hat); hat.position.y = 0.53;
  if (c.hat === 'beanie') { const d = mesh(new THREE.SphereGeometry(0.215, 32, 14, 0, 6.2832, 0, Math.PI / 2), hm, 0, 0.0, 0); d.scale.set(1, 0.82, 0.93); const b = mesh(new THREE.TorusGeometry(0.212, 0.032, 12, 44), hm, 0, 0.0, 0, { rx: Math.PI / 2 }); b.scale.y = 0.93; hat.add(d, b, ball(0.05, M.linen, 0, 0.195, 0)); hat.rotation.set(-0.12, 0, 0.07); }
  if (c.hat === 'beret') { const d = ball(0.2, hm, 0.035, 0.045, 0); d.scale.set(1.08, 0.34, 1); hat.add(d, cyl(0.007, 0.01, 0.045, hm, 0.035, 0.1, 0)); hat.rotation.z = -0.2; }
  if (c.hat === 'cap') { const d = mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.08, 32), hm, 0, 0.055, 0); const v = mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.014, 28), hm, 0, 0.022, 0.12); v.scale.set(1, 1, 0.8); hat.add(d, v); }
  if (c.hat === 'bow') { for (const s of [-1, 1]) { const b = ball(0.06, hm, s * 0.062, 0, 0); b.scale.set(1.1, 0.78, 0.5); b.rotation.z = s * 0.3; hat.add(b); } hat.add(ball(0.026, hm, 0, 0, 0.018)); hat.position.set(0.1, 0.57, 0.08); hat.rotation.set(-0.35, 0.2, -0.3); }
  if (c.hat === 'muffs') { const arc = mesh(new THREE.TorusGeometry(0.262, 0.013, 8, 40, Math.PI), M.brass, 0, -0.17, 0); hat.add(arc); for (const s of [-1, 1]) { const p = ball(0.068, hm, s * 0.262, -0.17, 0); p.scale.x = 0.62; hat.add(p); } }

  // Cup and steam, held in front
  const hand = group(); hand.position.set(0.075, 0.13, 0.285); body.add(hand); hand.visible = false;
  const steamT = canvasTex(64, 64, (g) => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,240,222,.5)'); q.addColorStop(1, 'rgba(255,240,222,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); }, { repeat: false });
  const steam = Array.from({ length: 5 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: steamT, transparent: true, depthWrite: false, opacity: 0 })); s.userData.p = i / 5; s.userData.noAO = true; hand.add(s); return s; });
  let cup = null;

  // An open book, for the readers
  const book = group(), leafP = group(); { const cv = cloth(c.scarf ?? 0x6b2420, { sheen: 0.2 }), pp = std({ color: 0xf6ecd6, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xf6ecd6, emissiveIntensity: 0.06 });
    for (const k of [-1, 1]) { const side = group(box(0.125, 0.009, 0.17, cv, k * 0.063, -0.012, 0, { r: 0.003 }), box(0.115, 0.014, 0.158, pp, k * 0.058, -0.003, 0, { r: 0.004 })); side.rotation.z = k * 0.2; book.add(side); }
    const lp = mesh(new THREE.PlaneGeometry(0.112, 0.154), pp, 0.056, 0.012, 0, { rx: -Math.PI / 2, cast: false }); leafP.add(lp); leafP.rotation.z = 0.2; book.add(leafP); }
  book.position.set(0, 0.2, 0.325); book.rotation.x = 0.62; book.visible = false; body.add(book);

  // Soft ring under whoever you are playing
  const ring = mesh(new THREE.RingGeometry(0.3, 0.325, 48), new THREE.MeshBasicMaterial({ color: 0xffbe6b, transparent: true, opacity: 0.55, depthWrite: false }), 0, 0.03, 0, { rx: -Math.PI / 2, cast: false, recv: false }); ring.userData.noAO = true; ring.visible = false; root.add(ring);

  const s = { x: 0, y: 0, z: 0, ry: 0, tx: 0, speed: 0, phase: Math.random() * 6, sit: 0, blink: 1 + Math.random() * 3, sip: 0, sipNext: 5 + Math.random() * 8, look: 0, lookNext: 2, hop: 1, seed: Math.random() * 100 };
  const A = {
    def: c, root, s, seat: null, path: null, after: null, drink: null, book: false, turned: null, ring, hand,
    read(on) { if (on) A.hold(null); A.book = on; book.visible = on; s.flip = 0; s.flipNext = 9 + Math.random() * 12; },
    hold(k) { if (cup) cup.removeFromParent(); cup = null; if (k && A.book) A.read(false); A.drink = k; hand.visible = !!k; if (k) { const d = DRINKS[k]; cup = mug(M[d[2]], d[1]); cup.scale.setScalar(1.35); cup.rotation.y = -0.6; hand.add(cup); if (k === 'cocoa') for (let i = 0; i < 3; i++) cup.add(box(0.017, 0.014, 0.017, M.cream, Math.cos(i * 2.1) * 0.017, 0.073, Math.sin(i * 2.1) * 0.017, { r: 0.005 })); s.sipNext = 2; } },
    sipNow() { if (A.drink) s.sip = 1; },
    hopTo(x, y, z, ry) { s.from = [s.x, s.y, s.z]; s.to = [x, y, z, ry]; s.hop = 0; },
    place(x, y, z, ry) { s.x = x; s.y = y; s.z = z; s.ry = ry; s.hop = 1; s.to = null; },
    tick(t, dt) {
      if (s.to) {
        s.hop = Math.min(1, s.hop + dt / 0.46); const e = s.hop * s.hop * (3 - 2 * s.hop);
        s.x = lerp(s.from[0], s.to[0], e); s.z = lerp(s.from[2], s.to[2], e); s.y = lerp(s.from[1], s.to[1], e) + Math.sin(Math.PI * s.hop) * 0.2; s.ry = dampAngle(s.ry, s.to[3], 12, dt);
        if (s.hop >= 1) { s.ry = s.to[3]; s.to = null; s.y = A.seat ? A.seat.pos[1] : 0; s.land = 1; A.landed?.(); }
      }
      s.land = Math.max(0, (s.land || 0) - dt * 3.2);
      s.sit = damp(s.sit, A.seat ? 1 : 0, 9, dt);
      const walking = clamp(s.speed / 1.3); s.phase += dt * (3 + s.speed * 7.4) * (walking > 0.05 ? 1 : 0);
      const st = Math.sin(s.phase), br = Math.sin(t * 1.7 + s.seed) * 0.012, sq = s.land * Math.sin(s.land * 9) * 0.14, hopSq = s.to ? 0.07 * Math.sin(s.hop * Math.PI) : 0;
      root.position.set(s.x, s.y, s.z); root.rotation.y = s.ry;
      body.position.y = lerp(0.065, 0.0, s.sit) + Math.abs(Math.cos(s.phase)) * 0.045 * walking;
      body.scale.set(1 - br - sq * 0.6 - hopSq * 0.5, 1 + br + sq + hopSq, 1 - br - sq * 0.6 - hopSq * 0.5);
      body.rotation.z = st * 0.1 * walking; body.rotation.x = 0.07 * walking - 0.05 * s.sit;
      feet.forEach((f, i) => { const k = i ? 1 : -1, w = Math.sin(s.phase + (i ? Math.PI : 0)); f.position.set(f.userData.x, lerp(Math.max(0, Math.cos(s.phase + (i ? Math.PI : 0))) * 0.07 * walking, 0.03, s.sit), lerp(0.03 + w * 0.1 * walking, 0.255, s.sit)); f.rotation.x = lerp(-w * 0.4 * walking, -1.05 + Math.sin(t * 1.3 + s.seed + k) * 0.13, s.sit); });
      // Look about, blink, sip
      s.lookNext -= dt; if (s.lookNext < 0) { s.look = Math.random() < 0.45 ? 0 : (Math.random() - 0.5) * 0.7; s.lookNext = 2 + Math.random() * 4; }
      if (A.book) { s.look *= 0.96; s.flipNext -= dt; if (s.flipNext < 0) { s.flipNext = 18 + Math.random() * 20; s.flip = 1; A.turned?.(); } s.flip = Math.max(0, s.flip - dt / 0.8); const v = s.flip > 0 ? 1 - s.flip : 0; leafP.rotation.z = lerp(0.2, Math.PI - 0.2, v * v * (3 - 2 * v)); body.rotation.x += 0.07; }
      s.lk = damp(s.lk || 0, walking > 0.1 ? 0 : s.look, 4, dt); body.rotation.y = s.lk * 0.6; face.rotation.y = s.lk * 0.35;
      s.blink -= dt; if (s.blink < -0.14) s.blink = 2 + Math.random() * 4; const lid = s.blink < 0 ? 0.12 : 1, cosy = 1 - 0.6 * clamp(s.sipA || 0); eyes.forEach((e) => { e.scale.y = damp(e.scale.y, lid * cosy, 40, dt); });
      if (A.drink) { s.sipNext -= dt; if (s.sipNext < 0 && s.speed < 0.1) { s.sip = 1; s.sipNext = 7 + Math.random() * 10; } }
      s.sip = Math.max(0, s.sip - dt / 2.2); const q = s.sip > 0 && A.drink ? Math.sin(Math.min(1, (1 - s.sip) * 1.6) * Math.PI) : 0; s.sipA = damp(s.sipA || 0, clamp(q * 1.4), 9, dt);
      const held = A.drink || A.book ? 1 : 0, sw = st * 0.75 * walking;
      hand.position.set(lerp(0.075, 0.0, s.sipA), 0.13 + s.sipA * 0.115, 0.285 + s.sipA * 0.015); hand.rotation.x = -s.sipA * 0.55;
      const wave = clamp(A.wave || 0); A.wave = Math.max(0, (A.wave || 0) - dt / 1.6);
      arms[1].rotation.set(lerp(-sw, -1.15 - s.sipA * 0.5, held), 0, lerp(0.42, -0.35, held)); arms[0].rotation.set(lerp(sw, -1.2 - s.sipA * 0.5, held), 0, lerp(-0.42, 0.6, held) - (wave > 0 && !held ? 2 + Math.sin(t * 14) * 0.3 : 0));
      if (A.book && !(wave > 0)) { arms[0].rotation.set(-1.12, 0, 0.12); arms[1].rotation.set(-1.12, 0, -0.12); }
      if (A.working) { arms[0].rotation.x = -1 + Math.sin(t * 7) * 0.35; arms[1].rotation.x = -1.1 + Math.cos(t * 5) * 0.35; }
      if (A.drink) steam.forEach((p) => { p.userData.p = (p.userData.p + dt * 0.28) % 1; const v = p.userData.p; p.position.set(0.03 + v * 0.07 + Math.sin(v * 6 + s.seed + t * 0.5) * 0.018, 0.13 + v * 0.26, 0.05); p.scale.setScalar(0.06 + v * 0.13); p.material.opacity = Math.sin(v * Math.PI) * 0.17; });
      if (ring.visible) { ring.material.opacity = 0.5 * (1 - s.sit) * (s.to ? 0 : 1); ring.scale.setScalar(1 + Math.sin(t * 2.4) * 0.03); }
    },
  };
  return A;
}
