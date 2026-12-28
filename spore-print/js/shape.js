// Turns a design (a handful of numbers) into solid pieces, in millimeters, each
// one sitting on z = 0 the way it should be printed. Manifold does the cutting
// and joining, which guarantees closed, printable solids.
const CDN = 'https://cdn.jsdelivr.net/npm/manifold-3d@3.5.5/manifold.js';
let M;
export async function load() { const w = await (await import(CDN)).default(); w.setup(); M = w.Manifold; }

export const CAPS = ['Button', 'Parasol', 'Bell', 'Witch hat', 'Cushion'];
export const FACES = ['Happy', 'Surprised', 'Sleepy', 'Unimpressed', 'No face'];
// [least, most, starting value, step]
export const RANGES = {
  buddy: { capW: [28, 90, 50, 1], capH: [12, 70, 27, 1], stemW: [14, 44, 22, 1], stemH: [18, 80, 32, 1], belly: [0, 40, 14, 2], lean: [-30, 30, 0, 2], stake: [40, 130, 75, 5] },
  planter: { capW: [90, 176, 140, 2], capH: [12, 60, 30, 1], stemW: [60, 140, 98, 2], stemH: [45, 140, 78, 1], belly: [0, 25, 8, 1] },
  tower: { capW: [96, 176, 136, 2], capH: [30, 100, 60, 1], stemW: [72, 92, 74, 1], stemH: [106, 174, 156, 2], belly: [0, 12, 0, 1] },
};
export const LABELS = {
  buddy: { capW: 'Cap width', capH: 'Cap height', stemW: 'Stem width', stemH: 'Stem height', belly: 'Belly', lean: 'Cap lean', stake: 'Stake length' },
  planter: { capW: 'Cap width', capH: 'Cap height', stemW: 'Pot width', stemH: 'Pot height', belly: 'Belly' },
  tower: { capW: 'Roof width', capH: 'Roof height', stemW: 'Tower width', stemH: 'Tower height', belly: 'Belly' },
};
export const BED = 180;

// how wide the cap is, from 0 (the brim) to 1 (the top)
const CURVE = [
  t => (1 - t ** 2.4) ** 0.476,
  t => 0.93 * (1 - t ** 1.25) ** 0.72 + 0.07 * (1 - t ** 8) ** 0.5,
  t => 0.64 * (1 - t ** 3.2) ** 0.5 + 0.36 * (1 - t) ** 2.4,
  t => 0.92 * (1 - t) ** 1.3 + 0.08 * (1 - t ** 5) ** 0.5,
  t => (1 - t ** 5) ** 0.42,
];
const LIP = 0.09;
const capAt = (shape, t) => { t = Math.min(1, Math.max(0, t)); return CURVE[shape](t) * (t < LIP ? 0.9 + 0.1 * Math.sqrt(1 - (1 - t / LIP) ** 2) : 1); };
// height, as a share of the cap, where it has narrowed to `share` of its width
function capHeightAt(shape, share) { let lo = LIP, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (capAt(shape, m) > share) lo = m; else hi = m; } return lo; }
const stemAt = (R, belly, t) => R * (1 + belly / 100 * Math.sin(Math.PI * Math.min(1, Math.max(0, t)) ** 0.72));
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export function build(d, fine = false) {
  const bag = [], keep = m => { bag.push(m); return m; }, N = fine ? 144 : 72, n = fine ? 28 : 16;
  const add = (...a) => { a = a.flat().filter(Boolean); return a.length > 1 ? keep(M.union(a)) : a[0]; };
  const cut = (a, ...b) => { const c = add(...b); return c ? keep(a.subtract(c)) : a; };
  const both = (a, b) => keep(a.intersect(b));
  const at = (m, x, y, z) => keep(m.translate([x, y, z]));
  const turn = (m, x, y, z) => keep(m.rotate([x, y, z]));
  const tube = (r, h, r2 = r) => keep(M.cylinder(h, r, r2, N));
  const ball = r => keep(M.sphere(r, n));
  const spin = pts => keep(M.revolve([pts], N));
  // a side profile (front to back, up) stretched from left to right
  const slab = (pts, wide) => at(turn(keep(M.extrude([pts], wide)), 90, 0, 90), -wide / 2, 0, 0);

  function capSolid(shape, R, H) {
    const pts = [[0, 0]], k = fine ? 64 : 34;
    for (let i = 0; i <= k; i++) { const t = 1 - (1 - i / k) ** 1.6; const r = R * capAt(shape, t); if (i < k) pts.push([Math.max(r, 0.01), H * t]); }
    pts.push([0, H]);
    return spin(pts);
  }
  // dots, spread by the golden angle; `hole` keeps them off a chimney or a pot opening
  function dots(shape, R, H, hole) {
    const out = [], rnd = mulberry(d.seed * 97 + 5), turnBy = rnd() * 6.28, size = d.spotSize / 100 * Math.min(R, H * 1.6) * 0.42;
    const low = 0.13, high = hole ? Math.min(0.97, capHeightAt(shape, Math.min(0.99, (hole + 2) / R))) : 0.97;
    for (let i = 0; i < d.spots; i++) {
      const t = low + (high - low) * ((i + 0.5) / d.spots) ** 1.12, a = turnBy + i * 2.39996 + rnd() * 0.3, r = R * capAt(shape, t), s = size * (0.62 + rnd() * 0.5) * (1 - t * 0.25);
      if (hole && r < hole + s * 0.8) continue;
      const e = 0.02, slope = [R * (capAt(shape, t + e) - capAt(shape, t - e)), 2 * e * H], len = Math.hypot(...slope) || 1, nr = slope[1] / len, nz = -slope[0] / len, sink = s * 0.7;
      out.push(at(ball(s), Math.cos(a) * (r - nr * sink), Math.sin(a) * (r - nr * sink), H * t - nz * sink));
    }
    if (!out.length) return null;
    // nothing may hang below the brim, or over the edge of the printer
    return both(add(out), at(tube(BED / 2 - 0.3, H * 2 + 20), 0, 0, 0));
  }
  // eyes and mouth wrap around whatever is round at that height
  function face(radius, z, size, mouth = true) {
    if (d.face === 4) return null;
    const spot = (angle, up, r, sink = 0.45) => { const a = -Math.PI / 2 + angle, R = radius(z + up) - r * sink; return at(ball(r), Math.cos(a) * R, Math.sin(a) * R, z + up); };
    const R = radius(z), out = [], line = (pts, r) => { for (let i = 1; i < pts.length; i++) out.push(keep(M.hull([spot(...pts[i - 1], r), spot(...pts[i], r)]))); };
    const gap = size * 1.35 / R, e = size * 0.34;
    for (const s of [-1, 1]) {
      if (d.face === 2) line([-1, -0.5, 0, 0.5, 1].map(k => [s * gap + k * e * 1.25 / R, -0.55 * e * (1 - k * k)]), e * 0.42);
      else if (d.face === 3) { out.push(spot(s * gap, 0, e)); line([[s * gap - e * 1.3 / R, e * 1.05], [s * gap + e * 1.3 / R, e * 1.05]], e * 0.42); } else out.push(spot(s * gap, 0, d.face === 1 ? e * 1.2 : e));
    }
    if (mouth) {
      if (d.face === 1) out.push(spot(0, -size * 0.72, e * 0.9));
      else if (d.face === 3) line([[-e * 1.1 / R, -size * 0.75], [e * 1.1 / R, -size * 0.75]], e * 0.42);
      else line([-1, -0.6, -0.2, 0.2, 0.6, 1].map(k => [k * size * 0.5 / R, -size * (0.86 - 0.34 * k * k)]), e * 0.42);
    }
    return add(out);
  }
  const stemPoints = (R, H, off = 0, from = 0) => {
    const pts = [], k = fine ? 48 : 26, edge = 1.6;
    for (let i = 0; i <= k; i++) { const z = from + (H - from) * i / k, soft = off ? 0 : Math.max(0, edge - z) * 0.75; pts.push([stemAt(R, d.belly, z / H) - off - soft, z]); }
    return pts;
  };
  const colored = (base, solid, extras) => {                 // cut each colored detail out of what's behind it, so nothing overlaps
    let body = solid;
    const list = [];
    for (const [color, m] of extras) if (m && !m.isEmpty()) { body = cut(body, m); list.push({ color, solid: m }); }
    const all = [{ color: base, solid: body }, ...list];
    all.whole = add(solid, ...list.map(b => b.solid));       // one color, one solid: what goes in the STL
    return all;
  };

  const pieces = [];
  if (d.kind === 'buddy') {
    const R = d.stemW / 2, H = d.stemH, C = Math.max(d.capW / 2, R + 4), CH = d.capH, peg = Math.max(3.4, R * 0.5), ph = Math.min(6, CH * 0.45);
    const lean = m => d.lean && m ? keep(m.warp(v => { v[0] += d.lean / 100 * 1.5 * CH * (v[2] / CH) ** 2; })) : m;
    let cap = capSolid(d.cap, C, CH);
    if (d.lean) cap = keep(cap.refine(2));
    const socket = tube(peg + 0.22, ph + 0.4), spots = lean(dots(d.cap, C, CH, 0));
    cap = cut(lean(cap), socket);
    pieces.push({ name: 'Cap', bodies: colored('cap', cap, [['spots', spots && cut(spots, socket)]]), at: [0, 0, H], lift: CH * 0.5 + 10 });
    const tab = Math.min(6, R * 0.8), z = Math.max(H * 0.56, 9), stem = cut(add(spin([[0, 0], ...stemPoints(R, H), [0, H]]), tube(peg, H + ph, peg)), at(keep(M.cube([tab + 0.5, 3.5, 10.4], true)), 0, 0, 5.1));
    pieces.push({ name: 'Stem', bodies: colored('stem', stem, [['ink', face(h => stemAt(R, d.belly, h / H), z, Math.min(R * 0.72, H * 0.3))]]), at: [0, 0, 0], lift: 0 });
    const w = Math.min(R * 0.85, 7), L = d.stake, out = [[0, 0], [w * 0.75, L * 0.3], [w, L], [tab / 2, L], [tab / 2, L + 9.4]];
    const flat = keep(M.extrude([[...out, ...out.slice(1).reverse().map(([x, y]) => [-x, y])]], 3));
    pieces.push({ name: 'Stake', bodies: [{ color: 'base', solid: at(flat, 0, -(L + 9.4) / 2, 0) }], at: [0, 1.5, -L + (L + 9.4) / 2], tip: 90, lift: -16 });
  }

  if (d.kind === 'planter') {
    const R = d.stemW / 2, H = d.stemH, wall = 2.6, C = Math.min(BED / 2 - 2, Math.max(d.capW / 2, R + 8, (R + 3.5) / 0.9)), hole = R - wall;
    const CH = Math.max(d.capH, 9.5 / capHeightAt(d.cap, hole / C)), inside = spin([[0, 3], ...stemPoints(R, H, wall, 3), [stemAt(R, d.belly, 1) - wall, H + 1], [0, H + 1]]);
    const drains = [0, 1, 2, 3, 4].map(i => at(tube(3.2, 9), Math.cos(i * 1.2566) * R * 0.5, Math.sin(i * 1.2566) * R * 0.5, -3));
    const pot = cut(spin([[0, 0], ...stemPoints(R, H), [0, H]]), inside, at(tube(3.2, 9), 0, 0, -3), ...drains);
    const f = face(h => stemAt(R, d.belly, h / H), H * 0.52, Math.min(R * 0.4, H * 0.32));
    const ringCut = add(at(tube(hole, CH + 4), 0, 0, -1), at(tube(R + 0.35, 6), 0, 0, -1), at(tube(R - 1, wall - 1, hole), 0, 0, 5)), spots = dots(d.cap, C, CH, hole);
    pieces.push({ name: 'Cap ring', bodies: colored('cap', cut(capSolid(d.cap, C, CH), ringCut), [['spots', spots && cut(spots, ringCut)]]), at: [0, 0, H - 5 + 4], lift: 34 });
    pieces.push({ name: 'Pot', bodies: colored('stem', pot, [['ink', f && cut(f, inside)]]), at: [0, 0, 4], lift: 0 });
    const S = Math.min(BED / 2 - 2, R + 9), dish = cut(tube(S - 3, 13, S), at(tube(S - 5.2, 13, S - 2.3), 0, 0, 2));
    const ribs = [0, 1, 2].map(i => turn(at(keep(M.cube([R * 0.62, 5, 2.4])), R * 0.3, -2.5, 1.7), 0, 0, 30 + i * 120));
    pieces.push({ name: 'Saucer', bodies: [{ color: 'base', solid: add(dish, ...ribs) }], at: [0, 0, 0], lift: -26 });
  }

  if (d.kind === 'tower') {
    const R = d.stemW / 2, H = d.stemH, wall = 2.6, r = R - wall, C = Math.min(BED / 2 - 2, Math.max(d.capW / 2, R + 14)), hole = 20;
    const solid = spin([[0, 0], ...stemPoints(R, H), [0, H]]), inside = spin([[0, 2.4], ...stemPoints(R, H, wall, 2.4), [r, H + 1], [0, H + 1]]);
    const dw = Math.min(46, R * 1.16), dh = 46, arch = (g, back) => add(at(keep(M.cube([dw + g * 2, 3 * R, dh - dw / 2 - 2.4])), -dw / 2 - g, -3 * R + back, 2.4), at(turn(keep(M.cylinder(3 * R, dw / 2 + g, dw / 2 + g, N)), 90, 0, 0), 0, back, dh - dw / 2));
    const back = -R * 0.45, far = R * 1.4, thick = 4.4;
    // Dice fall onto a shelf, off its edge onto the next one, then down a ramp and
    // out. Everything is worked up from the ramp so a standard d20 always has room.
    // Shelves lean at 45 degrees and the ramp is solid, so none of it needs supports.
    const run = 2 * r - 28, first = 38 + 1.5 * run, second = first + 14 + run;
    const shelf = (top, s) => {
      const outer = [s * far, top - r + far], inner = [s * (28 - r), top - run], under = ([y, z]) => [y, z - thick], round = [outer, under(outer), under(inner), inner];
      return slab(s < 0 ? round : round.reverse(), 4 * R);
    };
    const works = [slab([[-far, 0], [far, 0], [far, 2.6 + 0.5 * (far + r)], [-r, 2.6], [-far, 2.6]], 4 * R), shelf(first, -1)];
    if (H >= second + 1) works.push(shelf(second, 1));
    const zFace = 64, trim = both(cut(arch(4, back), arch(0, back)), spin([[0, 0], ...stemPoints(R, H).map(([a, z]) => [a + 1.8, z]), [0, H]]));
    const body = add(cut(solid, inside, arch(0, back)), both(add(works), solid)), f = face(h => stemAt(R, d.belly, h / H), zFace, R * 0.52, false);
    // the inside of the roof is a funnel, and the roof has to be tall enough to cover it
    const sit = stemAt(R, d.belly, 1) + 0.4, mouth = sit - 1.6;
    let CH = d.capH;
    for (let q = hole + 4.5; q <= sit + 1; q += 1.5) CH = Math.max(CH, (8 + Math.max(0, mouth - q) + 3) / capHeightAt(d.cap, q / C));
    const stack = CH * capHeightAt(d.cap, (hole + 4.5) / C) + 7;
    const roofCut = add(at(tube(hole, CH + stack), 0, 0, -1), at(tube(sit, 9), 0, 0, -1), at(tube(mouth, mouth - hole, hole), 0, 0, 8));
    const spots = dots(d.cap, C, CH, hole + 4.5), pipe = tube(hole + 4.5, stack);
    pieces.push({ name: 'Roof', bodies: colored('cap', cut(add(capSolid(d.cap, C, CH), pipe), roofCut), [['base', cut(at(tube(hole + 5.5, 4), 0, 0, stack - 4), roofCut)], ['spots', spots && cut(spots, roofCut, pipe)]]), at: [0, 0, H - 8 + 2.4], lift: 44 });
    pieces.push({ name: 'Tower', bodies: colored('stem', body, [['cap', cut(trim, inside)], ['ink', f && cut(f, inside)]]), at: [0, 0, 2.4], lift: 0 });
    const seat = Math.max(...stemPoints(R, H).filter(p => p[1] < 20).map(p => p[0])) + 0.7, front = 64, gap = BED - 4 - seat - 2.6 - front, two = (a, b, h, z) => at(keep(M.hull([tube(a, h), at(tube(b, h), 0, -gap, 0)])), 0, 0, z);
    const posts = [-1, 1].map(s => at(tube(3, 9, 2.2), s * (seat + 3.4) * 0.76, -(seat + 3.4) * 0.65, 1));
    pieces.push({ name: 'Tray', bodies: [{ color: 'base', solid: add(cut(two(seat + 2.6, front, 17, 0), two(seat, front - 2.6, 17, 2.4)), ...posts) }], at: [0, 0, 0], lift: -26 });
  }
  return { pieces, free: () => { for (const m of bag) m.delete(); } };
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
export const outline = shape => { const p = []; for (let i = 0; i <= 24; i++) { const t = i / 24; p.push([capAt(shape, t), t]); } return p; };
export function size(piece) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const b of piece.bodies) { const q = b.solid.boundingBox(); for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], q.min[i]); hi[i] = Math.max(hi[i], q.max[i]); } }
  return { lo, hi, by: hi.map((h, i) => h - lo[i]) };
}
export const joined = piece => piece.bodies.whole || piece.bodies[0].solid;
