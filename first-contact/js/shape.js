// Turns a design (a handful of numbers) into solid pieces, in millimeters, each
// one sitting on z = 0 the way it should be printed. Manifold does the cutting
// and joining, which guarantees closed, printable solids. The front faces -y.
//
// Nothing may lean out by more than about 45 degrees, so prints need no supports:
// bodies are held to that slope, balls get a pointed chin, limbs climb steeply.
const CDN = 'https://cdn.jsdelivr.net/npm/manifold-3d@3.5.5/manifold.js';
let M;
export async function load(from = CDN) { const w = await (await import(from)).default(); w.setup(); M = w.Manifold; }

export const LISTS = {
  shape: ['Gumdrop', 'Big brain', 'Egg', 'Squid', 'Grub', 'Pear'],
  gaze: ['Curious', 'Sleepy', 'Grumpy', 'Almond'],
  mouth: ['Smile', 'Teeth', 'Fangs', 'Ooh', 'Wobbly', 'None'],
  top: ['Nothing', 'Antennae', 'Horns', 'Eye stalks', 'Fin', 'Crown'],
  arms: ['None', 'Hands up', 'Waving', 'Four arms', 'Tentacles'],
  feet: ['None', 'Toes', 'Tentacles'],
  skin: ['Smooth', 'Bumps', 'Craters', 'Stripes'],
};
// [least, most, starting value, step]
export const RANGES = {
  buddy: { w: [28, 80, 46, 1], h: [28, 100, 54, 1], lean: [-25, 25, 0, 1], stake: [40, 130, 65, 5] },
  planter: { w: [70, 130, 104, 2], h: [55, 150, 96, 1] },
  dish: { w: [28, 60, 40, 1], h: [34, 100, 56, 1], lean: [-25, 25, 0, 1], dish: [110, 176, 140, 2] },
};
export const COMMON = { eyes: [1, 6, 3, 1], eyeSize: [40, 130, 90, 5], topN: [1, 5, 2, 1], topL: [30, 160, 90, 5], armL: [40, 130, 90, 5], marks: [2, 30, 12, 1], markSize: [30, 100, 60, 5], seed: [1, 99, 3, 1] };
export const LABELS = { w: 'Width', h: 'Height', lean: 'Lean', stake: 'Stake length', dish: 'Saucer width' };
export const BED = 180;

// Each body is a list of [height, width] shares, rounded off above `dome`.
// `face` is where eyes and mouth may go; `pot` is where a planter gets its opening.
const BODIES = [
  { at: [[0, 0.94], [0.12, 1], [0.5, 0.94], [1, 0.72]], dome: 0.5, face: [0.34, 0.92], pot: 0.74 },
  { at: [[0, 0.62], [0.2, 0.54], [0.34, 0.46], [0.66, 1], [1, 0.9]], dome: 0.66, face: [0.46, 0.95], pot: 0.84 },
  { at: [[0, 0.66], [0.4, 1], [1, 0.84]], dome: 0.4, face: [0.27, 0.88], pot: 0.74 },
  { at: [[0, 1], [0.2, 0.74], [0.48, 0.82], [0.74, 0.6], [1, 0.12]], dome: 0.86, face: [0.27, 0.72], pot: 0.68 },
  { at: [[0, 0.86], [0.17, 1], [0.35, 0.72], [0.52, 0.9], [0.67, 0.62], [0.83, 0.74], [1, 0.62]], dome: 0.8, face: [0.4, 0.95], pot: 0.88 },
  { at: [[0, 0.88], [0.2, 1], [0.52, 0.64], [0.76, 0.7], [1, 0.6]], dome: 0.74, face: [0.46, 0.94], pot: 0.88 },
];
const mix = (a, b, t) => a + (b - a) * t, clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), ease = t => t * t * (3 - 2 * t);
function rawAt(b, t) {
  const p = b.at; let i = 1;
  while (i < p.length - 1 && t > p[i][0]) i++;
  const r = mix(p[i - 1][1], p[i][1], ease(clamp((t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]), 0, 1)));
  return t > b.dome ? r * Math.sqrt(Math.max(0, 1 - ((t - b.dome) / (1 - b.dome)) ** 2.5)) : r;
}
const STEEP = 0.93;
// The body's outline in millimeters, held to a printable slope.
function profile(d) {
  const b = BODIES[d.shape], pot = d.kind === 'planter', cut = pot ? b.pot : 1, R = d.w / 2, H = d.h, n = 240, dz = H / n, r = [];
  for (let i = 0; i <= n; i++) {
    let v = R * rawAt(b, i / n * cut);
    if (i) { v = Math.min(v, r[i - 1] + dz * STEEP); if (pot) v = Math.max(v, r[i - 1] - dz * STEEP); }
    r.push(v);
  }
  const at = z => { const x = clamp(z / dz, 0, n), i = Math.min(n - 1, Math.floor(x)); return mix(r[i], r[i + 1], x - i); };
  const normal = z => { const e = H * 0.012, a = clamp(z - e, 0, H), c = clamp(z + e, 0, H), dr = at(c) - at(a), l = Math.hypot(dr, c - a) || 1; return [(c - a) / l, -dr / l]; };
  // the highest place where the body is still `x` wide
  const topAt = x => { for (let i = n; i >= 0; i--) if (r[i] >= x) return i * dz; return H * 0.5; };
  const head = Math.max(...r.slice(Math.round(n * 0.6)));
  return { at, normal, topAt, head, R, H, base: r[0], face: b.face.map(f => Math.min(pot ? 0.88 : 1, f / cut) * H) };
}
export const outline = i => { const d = { shape: i, kind: 'dish', w: 34, h: 40 }, p = profile(d), q = []; for (let k = 0; k <= 40; k++) q.push([p.at(k), k]); return q; };
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// eyes, in eye-widths from the middle of the face: [across, up, size]
const EYES = [
  [[0, 0, 1.25]],
  [[-1.12, 0, 1], [1.12, 0, 1]],
  [[-1.1, 0, 0.95], [1.1, 0, 0.95], [0, 1.62, 0.85]],
  [[-1.08, 0, 1], [1.08, 0, 1], [-1.45, 1.62, 0.55], [1.45, 1.62, 0.55]],
  [[0, 0, 1.15], [-1.85, 0.35, 0.7], [1.85, 0.35, 0.7], [-0.85, 1.7, 0.55], [0.85, 1.7, 0.55]],
  [[-1.08, 0, 1], [1.08, 0, 1], [-2.6, 0.55, 0.58], [2.6, 0.55, 0.58], [-0.72, 1.6, 0.55], [0.72, 1.6, 0.55]],
];

export function build(d, fine = false) {
  const bag = new Set(), keep = m => { bag.add(m); return m; }, N = fine ? 128 : 64;
  const add = (...a) => { a = a.flat(3).filter(Boolean); return a.length > 1 ? keep(M.union(a)) : a[0]; };
  const cut = (a, ...b) => { const c = add(...b); return c && a ? keep(a.subtract(c)) : a; };
  const both = (a, b) => a && b && keep(a.intersect(b));
  const at = (m, x, y, z) => keep(m.translate([x, y, z]));
  const turn = (m, x, y, z) => keep(m.rotate([x, y, z]));
  const tube = (r, h, r2 = r) => keep(M.cylinder(h, r, r2, N));
  const balls = new Map();
  const ball = r => { const k = r.toFixed(2); if (!balls.has(k)) balls.set(k, keep(M.sphere(r, r < 2 ? (fine ? 16 : 10) : r < 6 ? (fine ? 32 : 16) : fine ? 56 : 28))); return balls.get(k); };
  // a ball with a pointed chin, so its underside never gets flatter than 45 degrees
  const chins = new Map();
  const drop = r => { const k = r.toFixed(2); if (!chins.has(k)) chins.set(k, keep(M.hull([ball(r), at(keep(M.cube([0.1, 0.1, 0.1], true)), 0, 0, -r * 1.4)]))); return chins.get(k); };
  const spin = pts => keep(M.revolve([pts], N));
  const hull = a => keep(M.hull(a));
  const limb = pts => pts.slice(1).map((p, i) => hull([at(ball(pts[i][3]), pts[i][0], pts[i][1], pts[i][2]), at(ball(p[3]), p[0], p[1], p[2])]));

  const p = profile(d), { R, H } = p, pot = d.kind === 'planter', wall = 2.8, FRONT = -Math.PI / 2;
  const reach = BED / 2 - 1.5;                                   // nothing sticks out past this
  // a point `out` millimeters off the skin
  const on = (a, z, out = 0) => { const [nr, nz] = p.normal(z), r = p.at(z) + nr * out; return [Math.cos(a) * r, Math.sin(a) * r, z + nz * out]; };
  const put = (m, q) => at(m, q[0], q[1], q[2]);
  const skin = [], glow = [], eyes = [], ink = [], shine = [], dents = [], pits = [];

  // ---------- body ----------
  const k = fine ? 110 : 60, soft = z => Math.max(0, 1.4 - z) * 0.7, outer = [[0, 0]];
  for (let i = 0; i <= k; i++) { const u = i / k, z = H * (1 - (1 - u) ** 1.5); outer.push([Math.max(0.01, p.at(z) - soft(z)), z]); }
  outer.push([0, H]);
  const core = spin(outer);

  // ---------- face ----------
  const stalks = d.top === 3, layout = stalks ? [] : EYES[d.eyes - 1], [fLo, fHi] = p.face;
  const up = stalks ? 0.6 : Math.max(...layout.map(e => e[1] + e[2])), wide = stalks ? 1 : Math.max(...layout.map(e => Math.abs(e[0]) + e[2])), lowEye = stalks ? 0.2 : Math.max(...layout.map(e => (Math.abs(e[0]) < 1.2 ? e[2] - e[1] : 0)));
  const mouthRoom = d.mouth === 5 ? 0 : 1.1, share = d.eyeSize / 100;
  let e = Math.min((fHi - fLo) / (up + lowEye + mouthRoom), p.at((fLo + fHi) / 2) * 1.12 / wide, p.at((fLo + fHi) / 2) * 0.46) * clamp(share * 1.12, 0.4, 1.45);
  if (share > 1) e = Math.min(e, (fHi - fLo) * 1.1 / (up + lowEye + mouthRoom));
  e = clamp(e, 1.7, 26);
  const spare = (fHi - fLo) - e * (up + lowEye + mouthRoom), eyeZ = fLo + Math.max(0, spare) * 0.55 + e * (lowEye + mouthRoom);
  // an eyeball at a point, looking along `look`
  function eyeball(c, r, look, side, holds) {
    const [lx, ly, lz] = look, toward = (s, x = 0, z = 0) => [c[0] + lx * s - ly * x, c[1] + ly * s + lx * x, c[2] + lz * s + z];
    const tilt = Math.atan2(ly, lx) * 180 / Math.PI + 90;
    if (d.gaze === 3) {                                          // big dark almonds
      const s = keep(turn(turn(keep(ball(r).scale([0.74, 0.8, 1.22])), 0, side * 24, 0), 0, 0, tilt));
      ink.push(at(hull([s, at(keep(M.cube([0.1, 0.1, 0.1], true)), 0, 0, -r * 1.45)]), ...c));
      if (r > 3) shine.push(put(ball(Math.max(0.5, r * 0.17)), toward(r * 0.72, -r * 0.2, r * 0.42)));
      return;
    }
    eyes.push(put(holds ? ball(r) : drop(r), c));
    const pr = r * (d.gaze === 0 ? 0.56 : 0.5), sit = Math.sqrt(Math.max(0, (r + 0.35) ** 2)) - pr * 0.72;
    ink.push(put(ball(pr), toward(sit, 0, d.gaze === 0 ? 0 : -r * 0.12)));
    if (r > 3.4 && d.gaze === 0) shine.push(put(ball(Math.max(0.5, r * 0.15)), toward(r * 1.02, -r * 0.2, r * 0.26)));
    if (d.gaze > 0) {
      const lid = ball(r * 1.09), box = at(keep(M.cube([r * 4, r * 4, r * 3])), -r * 2, -r * 2, d.gaze === 1 ? r * 0.1 : r * 0.24);
      skin.push(at(both(lid, turn(box, 0, d.gaze === 2 ? (side || 0) * -22 : 0, tilt)), ...c));
    }
  }
  for (const [x, z, s] of layout) {
    const hz = clamp(eyeZ + z * e, 2, H * 0.985), r = e * s, a = FRONT + x * e / Math.max(p.at(hz), e), c = on(a, hz, -r * 0.42);
    const fx = Math.cos(a) * 0.62, fy = Math.sin(a) * 0.62 - 0.38, l = Math.hypot(fx, fy, 0.12);
    eyeball(c, r, [fx / l, fy / l, 0.12 / l], Math.sign(x), false);
  }
  if (d.mouth < 5) {
    const mz = stalks ? mix(fLo, fHi, 0.55) : eyeZ - e * lowEye - e * 0.5, rr = p.at(mz), m = stalks ? clamp(rr * 0.42, 3, 26) : clamp(e * 1.05, 2.6, rr * 0.75), w = clamp(m * 0.13, 0.75, 2.6);
    const spot = (x, z, r, out = -r * 0.3) => { const hz = clamp(mz + z, 1.2, H * 0.97); return put(ball(r), on(FRONT + x / Math.max(4, p.at(hz)), hz, out)); };
    const line = (pts, r) => pts.slice(1).map((q, i) => hull([spot(...pts[i], r), spot(...q, r)]));
    const smile = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map(q => [q * m, m * 0.42 * (q * q - 1) + m * 0.16]);
    if (d.mouth === 0) ink.push(line(smile, w));
    if (d.mouth === 1) {                                         // an open grin with a row of teeth
      const g = [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map(q => [q * m, m * 0.2 + m * 0.06 * q * q, m * 0.2 - m * 0.66 * Math.sqrt(1 - q * q * 0.98)]);
      for (let i = 1; i < g.length; i++) ink.push(hull([spot(g[i - 1][0], g[i - 1][1], w * 0.8), spot(g[i - 1][0], g[i - 1][2], w * 0.8), spot(g[i][0], g[i][1], w * 0.8), spot(g[i][0], g[i][2], w * 0.8)]));
      const t = m * 0.17;
      for (const q of [-0.6, -0.2, 0.2, 0.6]) shine.push(hull([spot(q * m - t * 0.45, m * 0.18, t * 0.5, w * 0.3), spot(q * m + t * 0.45, m * 0.18, t * 0.5, w * 0.3), spot(q * m, m * 0.18 - t * 1.1, t * 0.5, w * 0.3)]));
    }
    if (d.mouth === 2) {
      ink.push(line(smile, w));
      for (const q of [-0.5, 0.5]) shine.push(hull([spot(q * m - m * 0.1, -m * 0.16, m * 0.1, w * 0.3), spot(q * m + m * 0.1, -m * 0.16, m * 0.1, w * 0.3), spot(q * m, -m * 0.56, 0.5, w * 0.2)]));
    }
    if (d.mouth === 3) ink.push(put(drop(m * 0.46), on(FRONT, clamp(mz - m * 0.05, m * 0.4, H), -m * 0.16)));
    if (d.mouth === 4) ink.push(line([-1, -0.66, -0.33, 0, 0.33, 0.66, 1].map((q, i) => [q * m * 0.9, (i % 2 ? 0.17 : -0.17) * m]), w));
  }

  // ---------- on top ----------
  const n = stalks ? d.eyes : d.topN, L = Math.max(7, Math.min((p.head * 0.8 + 7) * d.topL / 100, 150 - H * 0.97)), thin = clamp(p.head * 0.085, 1.9, 4), rimR = p.at(H) - wall / 2;
  if (d.top === 1 || d.top === 2 || stalks) {
    const spread = i => (n === 1 ? 0 : (i / (n - 1)) * 2 - 1), a0 = d.top === 2 ? clamp(p.head * 0.24, 3, 9) : stalks ? thin * 1.2 : thin;
    const gap = n > 1 ? 2 * (p.head * 0.5 + L * 0.5) / (n - 1) : 99, ball2 = stalks ? clamp(Math.min(p.head * 0.36 * share, gap * 0.52), 2.8, pot ? 11 : 13) : clamp(thin * 2.1, 4, 9);
    for (let i = 0; i < n; i++) {
      const u = spread(i), long = L * (n > 2 && i % 2 ? 1.25 : 1), pts = [], steps = 7;
      let x, y, z, lean = u * 34, dir;
      if (pot) {
        const th = Math.PI / 2 - u * Math.PI / 2, a = Math.min(a0, 5), r = p.at(H - 7) - wall + a;
        dir = [Math.cos(th), Math.sin(th)]; x = dir[0] * r; y = dir[1] * r; z = H - 7; lean = 24;
      } else { const q = Math.abs(u) * p.head * 0.52; dir = [Math.sign(u) || 1, 0]; x = q * dir[0]; y = 0; z = p.topAt(Math.max(q, 0.5)) - a0 * 0.9; lean = Math.abs(lean); }
      const step = (long + 4) / steps, room = reach - Math.hypot(x, y) - (d.top === 2 ? 2 : ball2);
      for (let s = 0; s <= steps; s++) {
        const t = s / steps, r = d.top === 2 ? mix(a0, 1.4, t ** 0.85) : mix(a0, thin * 0.9, t);
        pts.push([x, y, z, r]);
        const ang = (d.top === 2 ? lean * 1.25 * (1 - t * 1.3) : lean * (0.7 + t * 0.5)) * Math.PI / 180, go = clamp(Math.sin(ang) * step, -step, Math.max(0, room / steps));
        x += dir[0] * go; y += dir[1] * go; z += Math.cos(ang) * step;
      }
      (d.top === 2 ? glow : skin).push(limb(pts));
      if (pot) (d.top === 2 ? glow : skin).push(put(drop(a0 * 0.98), pts[0]));
      const tip = pts[steps];
      if (d.top === 1) glow.push(put(drop(ball2), [tip[0], tip[1], tip[2] + ball2 * 0.5]));
      if (stalks) eyeball([tip[0], tip[1], tip[2] + ball2 * 0.6], ball2, [0, -0.99, 0.12], Math.sign(u), false);
    }
  }
  if (d.top >= 4 && pot) {                                       // points that carry on up from the rim
    const c = d.top === 5 ? 7 + d.topN * 2 : 3 + d.topN * 2, from = d.top === 5 ? 0 : 0.12, all = d.top === 5 ? Math.PI * 2 : Math.PI - 0.24, half = wall / 2 - 0.1, high = Math.min(L * 0.7, 34);
    for (let i = 0; i < c; i++) {
      const a = from + all * i / c, b = from + all * (i + 1) / c, rim = q => put(ball(half), [Math.cos(q) * rimR, Math.sin(q) * rimR, H - 2]), mid = (a + b) / 2, tall = high * (d.top === 4 ? 0.55 + 0.45 * Math.sin(Math.PI * (i + 0.5) / c) : i % 2 ? 1 : 0.7);
      glow.push(hull([rim(a), rim(mid), rim(b), put(ball(1.1), [Math.cos(mid) * (rimR + tall * 0.2), Math.sin(mid) * (rimR + tall * 0.2), H + tall])]));
    }
    glow.push(cut(add(glow.splice(0)), at(tube(rimR - wall / 2, 80), 0, 0, H * 0.5)));
  } else if (d.top === 4) {                                      // a fin from the forehead down the back
    const c = d.topN + 3, t = clamp(p.head * 0.09, 1.5, 3.4), start = p.head * 0.42, back = H * 0.45, path = [];
    for (let i = 0; i <= 40; i++) { const z = p.topAt(start * (1 - i / 40) + 0.3); path.push([-start * (1 - i / 40), z]); }
    for (let i = 1; i <= 80; i++) { const z = mix(H, back, i / 80); path.push([p.at(z), z]); }
    const run = [0]; for (let i = 1; i < path.length; i++) run.push(run[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const along = f => { const s = f * run[run.length - 1]; let i = 1; while (i < path.length - 1 && run[i] < s) i++; return path[i]; };
    for (let i = 0; i < c; i++) {
      const a = along(i / c), b = along((i + 1) / c), m = along((i + 0.62) / c), high = L * 0.95 * (0.5 + 0.5 * Math.sin(Math.PI * (i + 0.8) / (c + 0.6))), out = clamp(m[0] / Math.max(1, p.head), 0, 1) * 0.66, l = Math.hypot(out, 1);
      const deep = (q, by) => at(ball(t), 0, q[0] * (1 - by / Math.max(by * 1.5, p.head)), q[1] - (q[1] > H * 0.8 ? by * 0.8 : 0));
      glow.push(hull([deep(a, t * 1.4), deep(b, t * 1.4), at(ball(1.5), 0, m[0] + out / l * high, m[1] + high / l)]));
    }
  } else if (d.top === 5) {
    const c = 3 + d.topN * 2, r = p.head * 0.6, z = p.topAt(r), a0 = clamp(Math.PI * r / c * 0.8, 2, 6);
    for (let i = 0; i < c; i++) { const a = FRONT + i / c * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), h = L * 0.72; glow.push(limb([[x * r, y * r, z - a0 * 0.5, a0], [x * (r + h * 0.22), y * (r + h * 0.22), z + h, 1.5]])); }
  }

  // ---------- arms ----------
  if (d.arms) {
    const a = clamp(R * 0.15, 2.5, 7), room = side => reach - p.at(side) - a * 1.5, arm = (s, z0, len, curl, wave) => {
      const r = p.at(z0), free = Math.max(3, room(z0)), pts = [], steps = 8, turnIn = wave ? 0 : 1;
      len = Math.max(a * 2.4, len);
      let x = r - a * 0.7, z = z0;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps, rad = curl ? mix(a * 1.1, Math.max(1.5, a * 0.42), t) : a * (1 - 0.18 * t);
        pts.push([s * x, -a * 0.3 * t, z, rad]);
        const want = curl ? 40 * Math.cos(t * 5.2) : mix(44, turnIn ? 2 : 14, ease(t)), st = len / steps, go = clamp(Math.sin(want * Math.PI / 180) * st, -st * 0.7, free / steps * 1.3);
        x += go; z += Math.sqrt(Math.max(st * st - go * go, st * st * 0.5));
      }
      skin.push(limb(pts));
      const q = pts[steps];
      if (!curl) {
        skin.push(put(drop(a * 1.2), [q[0], q[1], q[2] + a * 0.4]));
        for (const f of [-1, 0, 1]) skin.push(limb([[q[0], q[1], q[2] + a * 0.5, a * 0.52], [q[0] + f * a * 1.15, q[1], q[2] + a * (f ? 1.9 : 2.25), a * 0.46]]));
      }
    };
    const long = R * 1.15 * d.armL / 100, z0 = H * [0.3, 0.2, 0.26, 0.24, 0.3, 0.26][d.shape];
    if (d.arms === 1) { arm(-1, z0, long); arm(1, z0, long); }
    if (d.arms === 2) { arm(-1, z0, long * 0.45); arm(1, z0, long * 1.1, false, true); }
    if (d.arms === 3) for (const s of [-1, 1]) { arm(s, z0 * 0.75, long); arm(s, z0 * 0.75 + H * 0.24, long * 0.62); }
    if (d.arms === 4) { arm(-1, z0, long * 1.25, true); arm(1, z0, long * 1.25, true); }
  }
  // ---------- feet ----------
  if (d.feet && !pot) {
    const b = p.base;
    if (d.feet === 1) for (const s of [-1, 1]) {
      const f = b * 0.36, x = s * b * 0.5, y = -b * 0.8;
      skin.push(at(keep(ball(f).scale([0.95, 1.1, 0.8])), x, y, 0));
      for (const q of [-1, 0, 1]) skin.push(at(ball(f * 0.36), x + q * f * 0.62, y - f * (q ? 0.86 : 1.04), 0));
    } else {
      const c = 7, a = clamp(b * 0.2, 2.4, 8), room = (d.kind === 'dish' ? d.dish / 2 - 30 : reach) - b - a, len = clamp(b * 0.75, 4, Math.max(5, room));
      for (let i = 0; i < c; i++) {
        const th = FRONT + (i + 0.5) / c * Math.PI * 2, bend = (i % 2 ? 1 : -1) * 0.34, q = (r, t, z, w) => [Math.cos(th + bend * t * t) * r, Math.sin(th + bend * t * t) * r, z, w];
        skin.push(limb([q(b * 0.62, 0, a * 0.7, a * 1.15), q(b + len * 0.25, 0.3, 0, a), q(b + len * 0.6, 0.65, 0, a * 0.82), q(b + len * 0.86, 0.95, 0, a * 0.66), q(b + len, 1.1, a * 0.95, a * 0.42)]));
      }
    }
  }

  // ---------- skin ----------
  const zone = { mid: (fLo + fHi) / 2, half: (fHi - fLo) / 2, across: clamp((stalks ? 1 : wide) * e / Math.max(4, p.at((fLo + fHi) / 2)), 0.5, 1.35) };
  if (d.skin === 1 || d.skin === 2) {
    const rnd = mulberry(d.seed * 97 + 5), by = rnd() * 6.28, size = d.markSize / 100 * Math.min(R, H * 0.6) * 0.27, top = pot ? 0.9 : 0.94;
    for (let i = 0; i < d.marks * 1.3; i++) {
      const t = 0.07 + (top - 0.07) * ((i + 0.5) / (d.marks * 1.3)), z = H * t, a = by + i * 2.39996 + rnd() * 0.35, s = size * (0.5 + rnd() * 0.6), off = Math.abs(Math.atan2(Math.sin(a - FRONT), Math.cos(a - FRONT))), r = p.at(z);
      if (r < s * 1.6 || z < s * 0.7 || (off < zone.across + 0.18 + s / r && Math.abs(z - zone.mid) < zone.half + s * 0.8)) continue;
      if (d.skin === 1) glow.push(put(drop(s), on(a, z, -s * 0.62)));
      else {                                                     // a dent with a thin colored lining
        const deep = pot ? Math.min(0.9, s * 0.5) : s * 0.5, c = on(a, z, s - deep);
        dents.push(put(ball(s), c)); pits.push(put(ball(s + 1), c));
      }
    }
  }
  if (d.skin === 3) {
    const c = clamp(Math.round(d.marks / 3), 1, 9), tall = H / c * 0.5 * d.markSize / 100 * 1.2, off = (d.seed % 10) / 10 - 0.5, fat = 0.8;
    const bands = [];
    for (let i = 0; i < c; i++) {
      const lo = H * (i + 0.5 + off * 0.5) / c - tall / 2, hi = Math.min(lo + tall, H * 0.97), pts = [], inn = [], q = 10;
      if (lo < 0.8 || hi - lo < 1) continue;
      for (let j = 0; j <= q; j++) { const z = mix(lo, hi, (j / q) ** 1.6), [nr, nz] = p.normal(z), r = p.at(z), o = Math.min(fat, 0.05 + (z - lo) * 0.7, Math.sqrt(Math.max(0, hi - z)) * 0.8) - 0.02; const v = nz < 0.02 ? [r + o, z] : [r + nr * o, z + nz * o], was = pts[j - 1]; if (was && v[1] > was[1]) v[0] = Math.min(v[0], was[0] + (v[1] - was[1]) * STEEP); pts.push(v); inn.push([Math.max(0.05, r - (nz < 0.02 ? 1.3 : nr * 1.3)), z - (nz < 0.02 ? 0 : nz * 1.3)]); }
      if (Math.min(...pts.map(v => v[0])) < 3) continue;
      const m = spin([...pts, ...inn.reverse()]);
      if (!m.isEmpty()) bands.push(m);
    }
    const w = p.at(zone.mid) * Math.sin(Math.min(1.45, zone.across)) + e * 0.35, plate = at(keep(keep(M.sphere(1, fine ? 64 : 36)).scale([w, p.at(zone.mid) * 0.8, zone.half * 1.12])), 0, -p.at(zone.mid) * 0.9, zone.mid);
    if (bands.length) glow.push(cut(add(bands), plate));
  }

  // ---------- put together ----------
  // Later layers win where colors overlap, so no two colored solids share space.
  const inside = pot && spin([[0, 3], ...Array.from({ length: k + 1 }, (_, i) => { const z = mix(3, H, i / k); return [p.at(z) - wall, z]; }), [p.at(H) - wall, H + 0.6], [0, H + 0.6]]);
  const drains = pot ? [0, 1, 2, 3, 4].map(i => at(tube(3.2, 9), Math.cos(i * 1.2566) * p.base * 0.5, Math.sin(i * 1.2566) * p.base * 0.5, -3)).concat(at(tube(3.2, 9), 0, 0, -3)) : [];
  const under = at(keep(M.cube([600, 600, 100])), -300, -300, -100);
  const tilt = m => {
    if (!m || !d.lean) return m;
    return keep(m.warp(v => { const u = v[2] / H; v[0] += d.lean / 100 * 0.5 * H * (u < 0 ? 0 : u < 1 ? u * u : 2 * u - 1); }));
  };
  const tab = Math.min(6, p.base * 0.8), slot = d.kind === 'buddy' ? at(keep(M.cube([tab + 0.5, 3.5, 10.4], true)), 0, 0, 5.1) : d.kind === 'dish' ? at(keep(M.cube([8.5, 8.5, 12.4], true)), 0, 0, 0) : null;
  const done = m => { m = tilt(m); return m && cut(m, under, slot, inside, drains); };
  const dent = add(dents), pit = add(pits);
  let layers = [['ink', done(add(ink))], ['eyes', done(add(eyes))], ['glow', done(d.skin === 2 && pit ? add(glow, cut(both(core, pit), dent)) : add(glow))]];
  // lids sit over the eyes, so they belong to the skin but come first
  const whites = done(add(shine)), body = done(add(cut(core, dent), skin));
  const lids = d.gaze === 1 || d.gaze === 2;
  const bodies = [];
  let taken = whites;
  if (whites && !whites.isEmpty()) bodies.push({ color: 'eyes', solid: whites });
  let rest = body;
  for (const [color, m] of layers) {
    if (!m || m.isEmpty()) continue;
    let s = cut(m, taken);
    if (lids && color !== 'glow') s = cut(s, body);
    taken = add(taken, m);
    if (!(lids && color !== 'glow')) rest = cut(rest, m); else rest = cut(rest, s);
    if (!s.isEmpty()) bodies.push({ color, solid: s });
  }
  rest = cut(rest, whites);
  bodies.unshift({ color: 'skin', solid: rest });
  // the same color twice is one part, not two
  const merged = [];
  for (const color of ['skin', 'glow', 'eyes', 'ink']) { const s = bodies.filter(b => b.color === color).map(b => b.solid); if (s.length) merged.push({ color, solid: add(s) }); }
  // in one color a crater is only a dent, so its lining is left out here
  const all = [body, done(add(ink)), done(add(eyes)), done(add(glow)), whites].filter(m => m && !m.isEmpty());
  merged.whole = add(all);

  // ---------- pieces ----------
  // a flying saucer with lights around its rim; `foot` is how wide the bottom is
  function saucer(S, high, extra = []) {
    const f = S - high / STEEP * 0.98, w = 2.8, lip = 5.2, o = [[0, 0], [f - 0.8, 0], [f, 0.8], [S - 0.4, high], [S, high + 1.2], [S - 0.8, high + 2.6], [S - lip, high + 2.6], [S - lip - w * 0.2, high + 1.4], [f - w * 1.1, 2.6], [0, 2.6]];
    const c = Math.round(S / 5) , lights = [];
    for (let i = 0; i < c; i++) { const a = FRONT + i / c * Math.PI * 2; lights.push(at(drop(1.7), Math.cos(a) * (S - 3), Math.sin(a) * (S - 3), high + 2.9)); }
    const hullShape = add(spin(o), extra), glows = add(lights), parts = [{ color: 'base', solid: cut(hullShape, glows) }, { color: 'glow', solid: glows }];
    parts.whole = add(hullShape, glows);
    return parts;
  }
  const pieces = [];
  if (d.kind === 'buddy') {
    pieces.push({ name: 'Alien', bodies: merged, at: [0, 0, 0], lift: 14 });
    // a flat garden-marker stake with a round tip
    const w = Math.min(p.base * 0.8, 6), Ls = d.stake, o = [[0, 0], [1.4, 0.4], [2.5, 1.5], [3, 3], [w, Ls * 0.35], [w, Ls], [tab / 2, Ls], [tab / 2, Ls + 9.4]];
    const flat = keep(M.extrude([[...o, ...o.slice(1).reverse().map(([x, y]) => [-x, y])]], 3));
    pieces.push({ name: 'Stake', bodies: [{ color: 'base', solid: at(flat, 0, -(Ls + 9.4) / 2, 0) }], at: [0, 1.5, -Ls + (Ls + 9.4) / 2], tip: 90, lift: -8 });
  }
  if (pot) {
    pieces.push({ name: 'Pot', bodies: merged, at: [0, 0, 4.4], lift: 26 });
    const high = 14, S = Math.min(reach, Math.max(p.base + 3 + high / STEEP + 3, p.R + 7));
    const ribs = [0, 1, 2].map(i => turn(at(keep(M.cube([p.base * 0.62, 5, 2.4])), p.base * 0.3, -2.5, 2), 0, 0, 30 + i * 120));
    pieces.push({ name: 'Saucer', bodies: saucer(S, high, ribs), at: [0, 0, 0], lift: 0 });
  }
  if (d.kind === 'dish') {
    pieces.push({ name: 'Pilot', bodies: merged, at: [0, 0, 2.6], lift: 36 });
    const peg = hull([at(keep(M.cube([8, 8, 6.4], true)), 0, 0, 4.4), at(keep(M.cube([7, 7, 1], true)), 0, 0, 7.6)]);
    pieces.push({ name: 'Saucer', bodies: saucer(d.dish / 2, 20, [peg]), at: [0, 0, 0], lift: 0 });
  }
  return { pieces, rim: p.at(H), free: () => { for (const m of bag) m.delete(); } };
}

// plastic for a print with two walls and 15% infill, in grams of PLA
export function grams(piece) {
  let g = 0;
  for (const b of piece.bodies) { const v = b.solid.volume(), shell = Math.min(v, b.solid.surfaceArea() * 0.85); g += (shell + (v - shell) * 0.15) * 0.00124; }
  return g;
}
export function skin(solid) {                       // points and normals, ready to draw
  const s = solid.calculateNormals(0, 38), m = s.getMesh();
  s.delete();
  return m;
}
export function size(piece) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const b of piece.bodies) { const q = b.solid.boundingBox(); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q.min[i]); hi[i] = Math.max(hi[i], q.max[i]); } }
  return { lo, hi, by: hi.map((h, i) => h - lo[i]) };
}
export const joined = piece => piece.bodies.whole || piece.bodies[0].solid;
