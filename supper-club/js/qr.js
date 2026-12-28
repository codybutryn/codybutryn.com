// A small QR code maker: byte mode, versions 1 to 5, error correction L.
const DATA = [0, 19, 34, 55, 80, 108], EC = [0, 7, 10, 15, 20, 26], ALIGN = [0, 0, 18, 22, 26, 30];
const EXP = [], LOG = [];
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x > 255) x ^= 0x11d; }
const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;

function remainder(data, n) {
  let gen = [1];
  for (let i = 0; i < n; i++) {
    const next = Array(gen.length + 1).fill(0);
    gen.forEach((g, j) => { next[j] ^= g; next[j + 1] ^= mul(g, EXP[i]); });
    gen = next;
  }
  const r = [...data, ...Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const k = r[i]; if (k) gen.forEach((g, j) => { r[i + j] ^= mul(g, k); }); }
  return r.slice(data.length);
}

const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x, y) => x % 3, (x, y) => (x + y) % 3, (x, y) => ((y >> 1) + Math.floor(x / 3)) % 2,
  (x, y) => (x * y) % 2 + (x * y) % 3, (x, y) => ((x * y) % 2 + (x * y) % 3) % 2, (x, y) => ((x + y) % 2 + (x * y) % 3) % 2];

function penalty(m) {
  const n = m.length;
  let p = 0, dark = 0;
  const line = get => {
    let run = 0, last = -1, bits = '';
    for (let i = 0; i < n; i++) {
      const v = get(i);
      bits += v;
      if (v === last) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else { run = 1; last = v; }
    }
    for (const w of ['10111010000', '00001011101']) for (let i = bits.indexOf(w); i >= 0; i = bits.indexOf(w, i + 1)) p += 40;
  };
  for (let a = 0; a < n; a++) { line(i => m[a][i]); line(i => m[i][a]); }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    dark += m[y][x];
    if (y && x && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3;
  }
  return p + Math.floor(Math.abs(dark * 20 / (n * n) - 10)) * 10;
}

// returns rows of 0s and 1s
export function qr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  const v = [1, 2, 3, 4, 5].find(k => bytes.length + 2 <= DATA[k]);
  if (!v) throw new Error('Too long for this QR code');
  let bits = '0100' + bytes.length.toString(2).padStart(8, '0') + bytes.map(b => b.toString(2).padStart(8, '0')).join('') + '0000';
  bits = bits.slice(0, DATA[v] * 8);
  while (bits.length % 8) bits += '0';
  const data = bits.match(/.{8}/g).map(b => parseInt(b, 2));
  for (let k = 0; data.length < DATA[v]; k++) data.push(k % 2 ? 17 : 236);
  const stream = [...data, ...remainder(data, EC[v])].map(b => b.toString(2).padStart(8, '0')).join('');

  const n = 17 + 4 * v, m = Array.from({ length: n }, () => Array(n).fill(0)), fixed = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = on ? 1 : 0; fixed[y][x] = true; } };
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]])
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); set(cx + dx, cy + dy, d !== 2 && d !== 4); }
  for (let i = 8; i < n - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
  if (v > 1) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ALIGN[v] + dx, ALIGN[v] + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  const format = (g, k) => {
    const d = 8 | k;                                   // level L
    let r = d;
    for (let i = 0; i < 10; i++) r = (r << 1) ^ ((r >> 9) * 0x537);
    const f = ((d << 10) | r) ^ 0x5412, bit = i => (f >> i) & 1;
    for (let i = 0; i <= 5; i++) g(8, i, bit(i));
    g(8, 7, bit(6)); g(8, 8, bit(7)); g(7, 8, bit(8));
    for (let i = 9; i < 15; i++) g(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) g(n - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) g(8, n - 15 + i, bit(i));
    g(8, n - 8, 1);
  };
  format(set, 0);
  let i = 0;
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right = 5;
    for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? n - 1 - k : k;
      if (!fixed[y][x]) m[y][x] = +(stream[i++] || 0);
    }
  }
  let best = null, low = Infinity;
  for (let k = 0; k < 8; k++) {
    const t = m.map((row, y) => row.map((b, x) => fixed[y][x] ? b : b ^ (MASKS[k](x, y) === 0 ? 1 : 0)));
    format((x, y, on) => { t[y][x] = on; }, k);
    const p = penalty(t);
    if (p < low) { low = p; best = t; }
  }
  return best;
}

export function qrSvg(text) {
  const m = qr(text), n = m.length;
  let d = '';
  m.forEach((row, y) => row.forEach((on, x) => { if (on) d += `M${x + 4} ${y + 4}h1v1h-1z`; }));
  return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" shape-rendering="crispEdges" role="img" aria-label="QR code to join this room"><path fill="#fff" d="M0 0h${n + 8}v${n + 8}H0z"/><path fill="#1c2b4a" d="${d}"/></svg>`;
}
