// Everything you hear is made on the spot: a sleepy lounge trio and a drawer of stings.
let ctx, out, music, fx, noise, on = true, tune = null;
const hz = m => 440 * 2 ** ((m - 69) / 12);

export function build(c) {
  ctx = c;
  out = ctx.createGain(); music = ctx.createGain(); fx = ctx.createGain();
  const lim = ctx.createDynamicsCompressor();
  lim.threshold.value = -6; lim.ratio.value = 12; lim.knee.value = 0; lim.attack.value = 0.002;
  music.gain.value = 0.75; fx.gain.value = 0.8; out.gain.value = 0.8;
  music.connect(out); fx.connect(out); out.connect(lim).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function wake() {
  if (!ctx) try { build(new AudioContext()); } catch { return; }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
}
export const muted = () => !on;
export function mute(yes) { on = !yes; if (out) out.gain.setTargetAtTime(on ? 0.8 : 0, ctx.currentTime, 0.05); try { localStorage.setItem('sc-mute', yes ? '1' : ''); } catch { /* private window */ } }
try { on = !localStorage.getItem('sc-mute'); } catch { /* private window */ }

function tone(to, f, t, len, vol, type = 'sine', slide = 0, a = 0.005) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + len);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(to);
  o.start(t); o.stop(t + len + 0.02);
}
function hiss(to, t, len, vol, freq, q = 1, type = 'bandpass') {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  s.connect(f).connect(g).connect(to);
  s.start(t, Math.random() * 0.5, len + 0.05);
}
const vibe = (m, t, len = 1.4, vol = 0.12, to = music) => { tone(to, hz(m), t, len, vol); tone(to, hz(m) * 4, t, len * 0.25, vol * 0.16); };
const bass = (m, t, len) => { tone(music, hz(m), t, len, 0.3, 'triangle'); tone(music, hz(m) * 2, t, 0.09, 0.05, 'square'); };

const STINGS = {
  join: t => [72, 76, 79].forEach((m, i) => vibe(m, t + i * 0.07, 0.6, 0.2, fx)),
  lock: t => { vibe(84, t, 0.3, 0.3, fx); hiss(fx, t, 0.03, 0.3, 3000); },
  tick: t => { hiss(fx, t, 0.035, 0.6, 1900, 4); tone(fx, 900, t, 0.05, 0.2, 'square'); },
  soft: t => [67, 72].forEach((m, i) => vibe(m, t + i * 0.09, 0.8, 0.16, fx)),
  card: t => { [60, 64, 67, 71, 74].forEach((m, i) => vibe(m, t + i * 0.06, 1.6, 0.15, fx)); hiss(fx, t + 0.3, 0.9, 0.1, 6500, 0.6); },
  roll: t => { for (let i = 0; i < 22; i++) hiss(fx, t + i * 0.055, 0.06, 0.1 + i * 0.016, 1500, 0.8); },
  hit: t => { hiss(fx, t, 0.16, 0.32, 1300, 0.7); tone(fx, 120, t, 0.22, 0.4, 'sine', 55); [60, 64, 67, 72].forEach(m => vibe(m, t, 1.1, 0.13, fx)); },
  fool: t => { tone(fx, 520, t, 0.55, 0.16, 'triangle', 190, 0.02); tone(fx, 392, t + 0.02, 0.55, 0.1, 'sawtooth', 140, 0.02); hiss(fx, t + 0.5, 0.1, 0.2, 700); },
  win: t => { [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => vibe(m, t + i * 0.09, 1.5, 0.16, fx)); hiss(fx, t + 0.6, 1.4, 0.13, 7000, 0.5); [48, 55, 60].forEach(m => tone(fx, hz(m), t + 0.62, 1.2, 0.13, 'triangle')); },
  toss: t => { tone(fx, 300, t, 0.12, 0.3, 'sine', 700); hiss(fx, t + 0.62, 0.08, 0.5, 500, 0.7); },
};
export function sting(name, at = 0) { if (ctx && on && ctx.state === 'running' || at) STINGS[name]?.((ctx.currentTime || 0) + 0.02 + at); }

// four bars, one chord each: Cmaj7, Am7, Dm7, G7, then the same a little brighter
const CHORDS = [[48, [64, 67, 71, 74]], [45, [64, 67, 72, 76]], [50, [65, 69, 72, 77]], [43, [65, 69, 71, 74]], [52, [67, 71, 74, 79]], [45, [64, 69, 73, 76]], [50, [65, 69, 72, 76]], [43, [62, 65, 69, 71]]];
function bar(i, t, beat, busy) {
  const [root, notes] = CHORDS[i % CHORDS.length], next = CHORDS[(i + 1) % CHORDS.length][0], swing = beat * 0.64;
  bass(root - 12, t, beat * 1.5); bass(root - 5, t + beat * 2, beat * 0.9); bass(next - 12 + (next > root ? -1 : 1), t + beat * 3, beat * 0.8);
  for (let b = 0; b < 4; b++) {
    hiss(music, t + b * beat, 0.12, b % 2 ? 0.1 : 0.05, 5200, 0.6);
    if (b % 2) hiss(music, t + b * beat + swing, 0.06, 0.05, 6500, 0.8);
  }
  if (busy !== 1 || i % 2) notes.slice(0, 3).forEach(m => tone(music, hz(m - 12), t + (i % 2 ? swing : 0), beat * 1.8, 0.035, 'triangle', 0, 0.03));
  const line = shuffleNotes(notes, i);
  for (let k = 0; k < line.length; k++) if (line[k]) vibe(line[k] + (busy ? 0 : 12), t + Math.floor(k / 2) * beat + (k % 2 ? swing : 0), 1.5, 0.075);
}
function shuffleNotes(n, i) {
  const shapes = [[0, null, 1, 2, null, 3, null, null], [null, 3, null, 2, 1, null, null, 0], [2, null, null, 3, null, null, 1, null], [null, null, 0, 1, 2, 3, null, null], [3, null, 2, null, null, 1, null, null]];
  return shapes[(i * 7 + Math.floor(i / 8)) % shapes.length].map(k => k === null ? 0 : n[k]);
}
export function play(kind) {               // 'lobby', 'think' or nothing
  if (tune?.kind === kind) return;
  if (tune) { clearInterval(tune.timer); tune = null; }
  if (!ctx) return;
  music.gain.setTargetAtTime(kind === 'think' ? 0.5 : 0.75, ctx.currentTime, 0.2);
  if (!kind) return;
  const beat = kind === 'think' ? 0.5 : 0.58, me = tune = { kind, i: Math.floor(Math.random() * 40), next: ctx.currentTime + 0.1 };
  const ahead = () => {
    if (tune !== me || ctx.state !== 'running' || !on) { me.next = Math.max(me.next, ctx.currentTime + 0.1); return; }
    if (me.next < ctx.currentTime) me.next = ctx.currentTime + 0.1;
    while (me.next < ctx.currentTime + 2.6) { bar(me.i++, me.next, beat, kind === 'think' ? 1 : 0); me.next += beat * 4; }
  };
  me.timer = setInterval(ahead, 500);
  ahead();
}
// for checking levels without speakers
export async function measure(what) {
  const c = new OfflineAudioContext(1, 44100 * 6, 44100), keep = [ctx, out, music, fx, noise];
  build(c);
  if (what === 'music') for (let i = 0; i < 3; i++) bar(i, i * 2.32, 0.58, 0); else STINGS[what](0.02);
  const b = (await c.startRendering()).getChannelData(0);
  [ctx, out, music, fx, noise] = keep;
  let peak = 0, sum = 0, n = 0;
  for (const x of b) { peak = Math.max(peak, Math.abs(x)); if (Math.abs(x) > 1e-4) { sum += x * x; n++; } }
  return { peak: +(20 * Math.log10(peak)).toFixed(1), rms: +(10 * Math.log10(sum / n)).toFixed(1) };
}
