// Drawings travel as strokes, so the TV can redraw them line by line at any size.
export const INKS = ['#1c2b4a', '#d5402f', '#2d6db5', '#4f8a45', '#f2b632', '#c98a4b', '#fffdf6'];
export const INK_NAMES = ['Navy', 'Red', 'Blue', 'Green', 'Mustard', 'Brown', 'Eraser'];
export const WIDTHS = [7, 16, 42];

export function stroke(g, s, size, upto = Infinity) {
  const k = size / 1000, p = s.p, end = Math.min(p.length, upto);
  g.strokeStyle = g.fillStyle = INKS[s.c];
  g.lineWidth = WIDTHS[s.w] * k;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (end <= 2) { g.arc(p[0] * k, p[1] * k, g.lineWidth / 2, 0, 7); g.fill(); return; }
  g.moveTo(p[0] * k, p[1] * k);
  for (let i = 2; i < end - 2; i += 2) g.quadraticCurveTo(p[i] * k, p[i + 1] * k, (p[i] + p[i + 2]) / 2 * k, (p[i + 1] + p[i + 3]) / 2 * k);
  g.lineTo(p[end - 2] * k, p[end - 1] * k);
  g.stroke();
}
export function paint(canvas, art, ms = 0) {
  const g = canvas.getContext('2d'), size = canvas.width, total = art.reduce((n, s) => n + s.p.length, 0), began = performance.now(), me = canvas.job = {};
  const frame = () => {
    if (canvas.job !== me) return;
    let left = ms ? Math.floor((performance.now() - began) / ms * total) : total;
    const done = left >= total;
    g.clearRect(0, 0, size, size);
    for (const s of art) { if (left <= 0) break; stroke(g, s, size, Math.max(2, left - left % 2)); left -= s.p.length; }
    if (!done) requestAnimationFrame(frame);
  };
  frame();
}
