// The placemat you take home: best lines and napkins of the night, as a picture.
import { paint } from './art.js';
import { FOLKS } from './folks.js';

const load = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
const face = i => load('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 100 100"><style>.ink{fill:#1c2b4a;stroke:none}.lite{stroke:#fff}</style><g transform="translate(2.6 2.2)">${FOLKS[i].f}</g><g fill="none" stroke="#1c2b4a" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${FOLKS[i].l}</g></svg>`));

function wrap(g, text, max) {
  const lines = [];
  let line = '';
  for (const w of text.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > max && line) { lines.push(line); line = w; } else line = t; }
  return [...lines, line];
}

export async function souvenir({ rows, album, game }) {
  await Promise.all(['64px Shrikhand', '600 30px "Barlow Semi Condensed"', '700 30px "Barlow Semi Condensed"'].map(f => document.fonts.load(f))).catch(() => {});
  const W = 1200, c = document.createElement('canvas'), g = c.getContext('2d');
  const art = album.filter(a => a.kind === 'art').slice(0, 2), lines = album.filter(a => a.kind === 'line').slice(0, art.length ? 3 : 5);
  const sans = (w, s) => `${w} ${s}px "Barlow Semi Condensed", "Arial Narrow", sans-serif`, show = s => `${s}px Shrikhand, Georgia, serif`;
  g.font = sans(700, 44);
  const blocks = lines.map(l => { g.font = sans(600, 30); const q = wrap(g, l.q.replace(/_{2,}/g, '______'), 960); g.font = show(46); return { ...l, q, t: wrap(g, l.text, 960) }; });
  const H = 560 + (art.length ? 520 : 0) + blocks.reduce((s, b) => s + b.q.length * 36 + b.t.length * 54 + 82, 0) + 110;
  c.width = W; c.height = H;
  g.fillStyle = '#2b9c97'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fffdf6'; g.fillRect(50, 50, W - 100, H - 100);
  for (let x = 50; x <= W - 50; x += 44) for (const y of [50, H - 50]) { g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill(); }
  for (let y = 50; y <= H - 50; y += 44) for (const x of [50, W - 50]) { g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill(); }
  g.textAlign = 'center';
  const title = (t, x, y, s, a = '#d5402f', b = '#f2b632') => { g.font = show(s); g.fillStyle = b; g.fillText(t, x + s * 0.045, y + s * 0.045); g.fillStyle = a; g.fillText(t, x, y); };
  title('Supper Club', W / 2, 165, 92);
  g.font = sans(600, 32); g.fillStyle = '#1c2b4a';
  g.fillText(`${game}, ${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}`, W / 2, 218);
  const top = rows.slice(0, 3), xs = [600, 300, 900];
  for (const [i, r] of top.entries()) {
    const s = i ? 150 : 200;
    g.drawImage(await face(r.folk), xs[i] - s / 2, 440 - s, s, s);
    g.font = sans(700, i ? 34 : 42); g.fillStyle = '#1c2b4a'; g.fillText(r.name, xs[i], 484);
    g.font = sans(600, 30); g.fillStyle = '#1d5c9c'; g.fillText(`${['1st', '2nd', '3rd'][i]}, ${r.score.toLocaleString('en-US')}`, xs[i], 522);
  }
  let y = 590;
  for (const [i, a] of art.entries()) {
    const n = document.createElement('canvas'), x = art.length === 1 ? 390 : i ? 640 : 140;
    n.width = n.height = 420;
    paint(n, a.art);
    g.strokeStyle = '#1c2b4a'; g.lineWidth = 4; g.strokeRect(x, y - 20, 420, 420); g.drawImage(n, x, y - 20);
    g.font = sans(700, 30); g.fillStyle = '#1c2b4a'; g.fillText(`“${a.text}”`, x + 210, y + 438, 440);
    g.font = sans(600, 26); g.fillText(`by ${a.by}`, x + 210, y + 470, 440);
  }
  if (art.length) y += 520;
  for (const b of blocks) {
    g.fillStyle = '#1c2b4a'; g.font = sans(600, 30);
    for (const l of b.q) { g.fillText(l, W / 2, y); y += 36; }
    y += 14;
    for (const l of b.t) { title(l, W / 2, y + 14, 46, '#1d5c9c', '#f2b632'); y += 54; }
    g.font = sans(700, 28); g.fillStyle = '#b5301f'; g.fillText(`${b.by}${b.tag ? `. ${b.tag}` : ''}`, W / 2, y + 8);
    y += 68;
  }
  g.font = sans(600, 26); g.fillStyle = '#1c2b4a'; g.fillText('codybutryn.com/supper-club', W / 2, H - 78);
  return new Promise(res => c.toBlob(res, 'image/png'));
}
