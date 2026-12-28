// Everything you hear: recorded hearth, rain and wind, the radio, and small shop noises.
// Each sound gets louder as whoever you are playing moves towards it.
import { clamp } from './kit.js';

// [file name, title, who by, how much to turn it up or down so every song sits at the same level]
export const STATIONS = {
  lofi: ['Lo-fi', [
    ['coffee.mp3', 'Morning Coffee', 'HoliznaCC0', 0.97], ['blues.mp3', 'Winter Blues', 'HoliznaCC0', 1], ['inside.mp3', 'Glad To Be Stuck Inside', 'HoliznaCC0', 0.91],
    ['snow.m4a', 'First Snow', 'HoliznaCC0', 0.72], ['laundry.m4a', 'Laundry On The Wire', 'HoliznaCC0', 0.8], ['windows.m4a', 'Windows Down', 'HoliznaCC0', 0.81],
    ['cool.m4a', 'Keeping Cool', 'HoliznaCC0', 0.52], ['boredom.m4a', 'Boredom', 'HoliznaCC0', 0.62], ['eyes.m4a', 'Lost In Your Eyes', 'HoliznaCC0', 0.68],
  ]],
  cafe: ['Café jazz', [
    ['airport.m4a', 'Airport Lounge', 'Kevin MacLeod', 0.91], ['coolvibes.m4a', 'Cool Vibes', 'Kevin MacLeod', 3.2], ['lobby.m4a', 'Lobby Time', 'Kevin MacLeod', 0.99],
    ['venice.m4a', 'Night in Venice', 'Kevin MacLeod', 0.53], ['antigua.m4a', 'Bossa Antigua', 'Kevin MacLeod', 1.78], ['backbay.m4a', 'Backbay Lounge', 'Kevin MacLeod', 1.4],
  ]],
  quiet: ['Guitar', [
    ['guitar.mp3', 'Calm Fireplace Guitar', 'ShggothSlave', 1.04], ['windswept.m4a', 'Windswept', 'Kevin MacLeod', 0.98], ['midnight.m4a', 'Midnight Tale', 'Kevin MacLeod', 1.41],
    ['evening.m4a', 'Evening', 'Kevin MacLeod', 0.79], ['romance.mp3', 'There Is Romance', 'Kevin MacLeod', 1.2],
  ]],
  piano: ['Piano', [
    ['prelude1.mp3', 'Bach: Prelude in C', 'Kimiko Ishizaka', 4.8], ['nocturne92.mp3', 'Chopin: Nocturne, Op. 9 No. 2', 'Musopen', 1.4], ['goldberg.mp3', 'Bach: Goldberg Aria', 'Kimiko Ishizaka', 3.1],
    ['gymnopedie.m4a', 'Satie: Gymnopédie No. 1', 'Kevin MacLeod', 1.3], ['prelude8.mp3', 'Bach: Prelude in E-flat minor', 'Kimiko Ishizaka', 3.1], ['nocturne551.mp3', 'Chopin: Nocturne, Op. 55 No. 1', 'Musopen', 2.3],
  ]],
  jazz: ['Live trio', [[null, 'Closing-time trio', 'Improvised live, never the same twice', 1]]],
};

let C, master, night, crowdB, crowdOn, crackG, songG, fxB, fireB, skyB, smallB, musicB, fireG, popG, rainG, rainLP, windG, radioG, jazzG, pops, purrG, hiss;
const near = (d, r) => 1 / (1 + (d / r) ** 2);
const song = new Audio(); song.preload = 'none';
export const radio = { on: false, busy: false, crackle: false, station: null, track: 0, change: () => {} };
export const back = { keep: true }; // carry on playing when the tab is out of sight
// Slider positions from 0 to 1. 0.7 is the mix as designed, so there is room to go louder.
export const vol = { muted: false, fx: 0.7, fire: 0.7, sky: 0.7, small: 0.7, crowd: 0, music: 0.7 };
const curve = (v) => (v / 0.7) ** 2;
function levels(k = 0.08) { if (C) for (const [b, n] of [[fxB, 'fx'], [fireB, 'fire'], [skyB, 'sky'], [smallB, 'small'], [crowdB, 'crowd'], [musicB, 'music']]) b.gain.setTargetAtTime(curve(vol[n]), C.currentTime, k); }
export const probe = () => ({ C, master }); // for testing
export function setLevel(name, v) { vol[name] = clamp(v); levels(); crowd(); }

function noise(sec, colour) {
  const n = C.sampleRate * sec | 0, b = C.createBuffer(2, n, C.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (colour === 'brown') { l = (l + 0.02 * w) / 1.02; d[i] = l * 3.5; } else { l = 0.86 * l + 0.14 * w; d[i] = (l * 1.8 + w * 0.35) * 0.6; } } for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[n - 4000 + i] * (1 - k); } }
  return b;
}
const loop = (buf, out, a = 0, b = buf.duration) => { const s = C.createBufferSource(); s.buffer = buf; s.loop = true; s.loopStart = a; s.loopEnd = b; s.connect(out); s.start(0, a + Math.random() * (b - a)); return s; };
const gain = (v, out) => { const g = C.createGain(); g.gain.value = v; g.connect(out); return g; };
const filt = (type, f, out, Q = 0.7) => { const g = C.createBiquadFilter(); g.type = type; g.frequency.value = f; g.Q.value = Q; g.connect(out); return g; };
const file = (n) => fetch(`music/${n}.mp3`).then((r) => r.arrayBuffer()).then((b) => C.decodeAudioData(b));

export function start() {
  if (C) { if (C.state !== 'running') C.resume(); return; }
  const K = self.AudioContext || self.webkitAudioContext; if (!K) return;
  C = new K(); const lim = C.createDynamicsCompressor(); lim.threshold.value = -6; lim.knee.value = 4; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.2; lim.connect(C.destination);
  night = gain(1, lim); master = gain(0, night); master.gain.setTargetAtTime(vol.muted ? 0 : 1, C.currentTime + 0.05, 0.7);
  musicB = gain(1, master); fxB = gain(1, master); fireB = gain(1, fxB); skyB = gain(1, fxB); smallB = gain(1, fxB); crowdB = gain(0, fxB); levels(0.001); crowd();
  fireG = gain(0, fireB); popG = gain(0, fireB); file('hearth').then((b) => loop(b, fireG, 0.05, b.duration - 0.06)).catch(() => {}); file('pops').then((b) => { pops = b; }).catch(() => {});
  // Real rain, heard through the wall from across the room and clear as you reach the glass. Each loop has a spare second at both ends.
  rainG = gain(0, skyB); rainLP = filt('lowpass', 1500, rainG, 0.4); file('rain').then((b) => loop(b, rainLP, 1, 97)).catch(() => {});
  windG = gain(0, skyB); const wl = filt('lowpass', 900, windG, 0.4); file('wind').then((b) => loop(b, wl, 1, b.duration - 1.05)).catch(() => {});
  purrG = gain(0, smallB); const pr = gain(0.5, filt('lowpass', 190, purrG)), o = C.createOscillator(), lfo = C.createOscillator(), lg = gain(0.5, pr.gain); o.type = 'sawtooth'; o.frequency.value = 27; lfo.frequency.value = 0.55; lfo.connect(lg); o.connect(pr); o.start(); lfo.start();
  hiss = noise(2);
  // A small wooden speaker: no deep bass, no fizz, a little honk
  radioG = gain(0, musicB); const box = filt('highpass', 120, filt('peaking', 900, filt('lowpass', 7200, radioG)));
  try { songG = gain(1, box); C.createMediaElementSource(song).connect(songG); } catch (e) { /* plays straight to the speakers */ }
  jazzG = gain(0.0001, box);
  crackG = gain(0, musicB); loop(dust(), filt('highpass', 700, filt('lowpass', 6500, crackG)));
  if (radio.on) play();
}
export function setMuted(m) { vol.muted = m; if (C) master.gain.setTargetAtTime(m ? 0 : 1, C.currentTime, 0.15); }
document.addEventListener('visibilitychange', () => { if (!C) return; if (!document.hidden) C.resume(); else if (!radio.on && !back.keep) C.suspend(); });
// Fade the whole shop down for the sleep timer, or back up again
export function fade(to, sec) { if (!C) return; const g = night.gain, t = C.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + sec); }
// People talking across the room, softened until it is only a murmur. Fetched the first time it's wanted.
function crowd() {
  if (!C || crowdOn || !vol.crowd) return; crowdOn = true; const out = filt('highpass', 160, filt('lowpass', 1500, gain(0.45, crowdB), 0.5)), sq = C.createDynamicsCompressor(); sq.threshold.value = -34; sq.knee.value = 12; sq.ratio.value = 7; sq.attack.value = 0.004; sq.release.value = 0.4; sq.connect(out);
  fetch('music/cafe.m4a').then((r) => r.arrayBuffer()).then((b) => C.decodeAudioData(b)).then((b) => { loop(b, sq, 1, 53); loop(b, gain(0.6, sq), 1, 53).playbackRate.value = 0.94; }).catch(() => { crowdOn = false; });
}
// Specks on an old record
function dust() { const n = C.sampleRate * 9 | 0, b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() - 0.5) * 0.012; for (let k = 0; k < 120; k++) { const at = Math.random() * (n - 200) | 0, v = (Math.random() ** 3) * 0.7 + 0.03, len = 8 + Math.random() * 40 | 0; for (let i = 0; i < len; i++) d[at + i] += (Math.random() * 2 - 1) * v * (1 - i / len); } } return b; }
const needle = () => { if (C) crackG.gain.setTargetAtTime(radio.on && radio.crackle ? 0.3 : 0, C.currentTime, 0.2); };
export const setCrackle = (on) => { radio.crackle = on; needle(); };
export function page() { if (C?.state !== 'running') return; const s = C.createBufferSource(), f = filt('bandpass', 1800, gain(1, smallB), 0.8), g = gain(0, f), t = C.currentTime; s.buffer = hiss; f.frequency.setValueAtTime(1500, t); f.frequency.exponentialRampToValueAtTime(4200, t + 0.32); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + 0.1); g.gain.linearRampToValueAtTime(0.03, t + 0.2); g.gain.linearRampToValueAtTime(0.06, t + 0.27); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.44); s.connect(g); s.start(t, Math.random()); s.stop(t + 0.5); }

// ----- the mix, set every frame from where you are -----
export function mix({ fire, window: win, radio: rad, cat, weather, level }) {
  if (!C || C.state !== 'running') return; const t = C.currentTime, set = (p, v) => p.setTargetAtTime(v, t, 0.25);
  const f = (0.16 + 1.5 * near(fire, 1.7)) * level; set(fireG.gain, f * 3.2); set(popG.gain, f * 1.3);
  const w = near(win, 1.6), far = w < 0.02 ? 0 : w; set(rainG.gain, weather === 'rain' ? 0.24 + 0.95 * far : 0); set(rainLP.frequency, 1100 * 12 ** Math.sqrt(far));
  set(windG.gain, weather === 'snow' ? 0.1 + 0.3 * far : 0);
  set(radioG.gain, 0.3 + 0.6 * near(rad, 2.4)); set(purrG.gain, cat == null ? 0 : clamp(1.5 - cat, 0, 1) * 0.2);
}
const POP = [[42, 34], [16, 26], [0, 16]];
function pop(when, rate, vol2, len, set = 2) { if (!pops || C?.state !== 'running') return; const s = C.createBufferSource(), g = gain(0, popG), t = C.currentTime + when, [a, n] = POP[set]; s.buffer = pops; s.playbackRate.value = rate; g.gain.setValueAtTime(vol2, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); s.connect(g); s.start(t, (a + (Math.random() * n | 0)) * 0.42, 0.407); }
export const poke = () => { pop(0, 0.42, 1, 0.8); pop(0.07, 0.62, 0.8, 0.6); pop(0.22, 0.95, 0.6, 0.4, 1); pop(0.4, 1.1, 0.5, 0.4, 0); };
function ping(f, v, len, type = 'sine', at = 0) { if (C?.state !== 'running') return; const o = C.createOscillator(), g = gain(0, smallB), t = C.currentTime + at; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g); o.start(t); o.stop(t + len + 0.05); }
export const clink = () => { ping(2350, 0.035, 0.35); ping(3710, 0.02, 0.22); ping(5230, 0.01, 0.15); };
export const step = () => { if (C?.state !== 'running') return; const o = C.createOscillator(), g = gain(0, smallB), t = C.currentTime; o.frequency.setValueAtTime(150 + Math.random() * 30, t); o.frequency.exponentialRampToValueAtTime(70, t + 0.07); g.gain.setValueAtTime(0.045, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); o.connect(g); o.start(t); o.stop(t + 0.1); };
export const plop = () => { ping(300, 0.05, 0.12, 'triangle'); ping(420, 0.03, 0.14, 'sine', 0.05); };
export const bell = () => { ping(1568, 0.05, 1.4); ping(2093, 0.035, 1.2, 'sine', 0.1); };
export function brew() { if (C?.state !== 'running') return; const s = C.createBufferSource(), g = gain(0, filt('bandpass', 3400, smallB, 0.6)), t = C.currentTime; s.buffer = hiss; s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.1, t + 0.25); g.gain.setValueAtTime(0.1, t + 1.5); g.gain.linearRampToValueAtTime(0, t + 2.1); s.connect(g); s.start(t); s.stop(t + 2.2); ping(82, 0.05, 2, 'triangle'); setTimeout(clink, 2200); }
export function thunder() { if (C?.state !== 'running') return; const s = C.createBufferSource(), g = gain(0, filt('lowpass', 150, skyB)), t = C.currentTime + 1.6; s.buffer = noise(5, 'brown'); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5, t + 0.5); g.gain.linearRampToValueAtTime(0.2, t + 1.6); g.gain.linearRampToValueAtTime(0.3, t + 2.3); g.gain.linearRampToValueAtTime(0, t + 4.8); s.connect(g); s.start(t); }

// ----- radio -----
// Songs are fetched whole, then played. Safari won't stream from a server that can't send part of a file.
const got = new Map(); let turn = 0, live = null, primed = false, line = [];
const HUSH = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA==';
function grab(f) {
  let p = got.get(f); if (p) { got.delete(f); got.set(f, p); return p; }
  p = fetch(`music/${f}`).then((r) => { if (!r.ok) throw new Error(f); return r.blob(); }).then((b) => URL.createObjectURL(new Blob([b], { type: f.endsWith('m4a') ? 'audio/mp4' : 'audio/mpeg' })));
  p.catch(() => got.delete(f)); got.set(f, p);
  while (got.size > 3) { const [k, old] = got.entries().next().value; got.delete(k); old.then((u) => { if (song.src !== u) URL.revokeObjectURL(u); }).catch(() => {}); }
  return p;
}
const songs = () => STATIONS[radio.station][1];
export const current = () => (radio.station ? songs()[radio.track] : null);
// Shuffled, so it isn't the same first song every morning
function deal() { const n = songs().map((_, i) => i); for (let i = n.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [n[i], n[j]] = [n[j], n[i]]; } if (n.length > 1 && n[0] === radio.track) n.push(n.shift()); return n; }
export function tune(st, n) { if (st !== radio.station) { radio.station = st; radio.track = -1; line = deal(); } if (n == null) { if (!line.length) line = deal(); n = line.shift(); } else line = line.filter((i) => i !== n); radio.track = n; radio.on = true; start(); play(); }
export function ready(st) { radio.station = st; radio.track = -1; line = deal(); radio.track = line.shift(); radio.change(); } // chosen, but not playing yet
export function play() {
  if (!radio.station) return tune('lofi'); radio.on = true; radio.busy = false; const mine = ++turn, [f, , , vol2] = current();
  if (C) jazzG.gain.setTargetAtTime(f ? 0.0001 : 1.6, C.currentTime, 0.2); needle();
  if (!f) { song.pause(); live = null; band(); return radio.change(); }
  const oops = (e) => { if (mine !== turn || e.name === 'AbortError') return; radio.on = radio.busy = false; needle(); radio.change(e.name === 'NotAllowedError' ? 'Tap Play to start the music' : 'That song would not load. Try Next.'); };
  if (live === f) { song.play().catch(oops); return radio.change(); }
  if (primed) song.pause(); else { primed = true; song.src = HUSH; song.play().catch(() => { primed = false; }); } // phones only allow sound that starts from a tap
  live = null; radio.busy = true; radio.change();
  grab(f).then((u) => {
    if (mine !== turn || !radio.on) return; live = f; song.src = u; radio.busy = false; if (songG) { const g = songG.gain, t = C.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(0, t); g.linearRampToValueAtTime(vol2, t + 0.5); } radio.change();
    return song.play().then(() => { if (mine !== turn) return; if (!line.length) line = deal(); const up = songs()[line[0]][0]; if (up && up !== f) setTimeout(() => mine === turn && grab(up).catch(() => {}), 9000); });
  }).catch(oops);
}
export function stop() { radio.on = radio.busy = false; song.pause(); if (C) jazzG.gain.setTargetAtTime(0.0001, C.currentTime, 0.15); needle(); radio.change(); }
export const next = () => { radio.station === 'jazz' ? (bar += 4, radio.on || play()) : tune(radio.station || 'lofi'); };
song.onended = () => { if (live && radio.on) { live = null; next(); } };

// The trio: soft electric piano, plucked bass and brushes, made up a bar at a time.
const CH = [[50, 53, 57, 60, 64], [55, 53, 59, 62, 64], [48, 52, 55, 59, 62], [45, 52, 55, 61, 64], [53, 57, 60, 64, 67], [52, 56, 59, 62, 66], [57, 55, 60, 64, 67], [55, 53, 58, 62, 65]], SC = [0, 2, 4, 5, 7, 9, 11];
let bar = 0, due = 0, timer = 0, mel = 74;
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
function note(m, t, len, v, kind) {
  const g = gain(0, jazzG), o = C.createOscillator(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  if (kind === 'bass') { o.type = 'triangle'; o.frequency.value = hz(m); } else { o.frequency.value = hz(m); const b = C.createOscillator(), k = C.createGain(); b.frequency.value = hz(m) * (kind === 'lead' ? 4 : 2); k.gain.setValueAtTime(hz(m) * (kind === 'lead' ? 0.7 : 0.9), t); k.gain.exponentialRampToValueAtTime(1, t + len * 0.5); b.connect(k); k.connect(o.frequency); b.start(t); b.stop(t + len); }
  o.connect(g); o.start(t); o.stop(t + len + 0.05);
}
function brush(t, v, len) { const s = C.createBufferSource(), g = gain(0, filt('highpass', 3800, jazzG)); s.buffer = hiss; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + len * 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(g); s.start(t, Math.random()); s.stop(t + len + 0.02); }
function band() {
  if (timer || !C) return; due = C.currentTime + 0.1;
  timer = setInterval(() => {
    if (!radio.on || radio.station !== 'jazz') { clearInterval(timer); timer = 0; return; }
    while (due < C.currentTime + 1.2) {
      const b = 60 / 76, c = CH[bar % 8], root = c[0] - 12 - (c[0] > 52 ? 12 : 0), nx = CH[(bar + 1) % 8][0] - 12 - (CH[(bar + 1) % 8][0] > 52 ? 12 : 0), up = c.slice(1);
      note(root, due, b * 1.1, 0.3, 'bass'); note(root + 7, due + b, b * 0.9, 0.22, 'bass'); note(up[1] - 24 + 12 * (up[1] - 24 < 30), due + 2 * b, b, 0.24, 'bass'); note(nx + (Math.random() < 0.5 ? 1 : -1), due + 3 * b, b * 0.8, 0.22, 'bass');
      const a = Math.random() < 0.5 ? 0 : b * 0.66; up.forEach((m, i) => note(m + 0, due + a + i * 0.014, b * 2.6, 0.06, 'keys')); if (Math.random() < 0.6) up.slice(1).forEach((m) => note(m, due + b * 2.66, b * 1.1, 0.04, 'keys'));
      for (let i = 0; i < 4; i++) { brush(due + i * b, i & 1 ? 0.07 : 0.035, i & 1 ? 0.22 : 0.4); if (i & 1) brush(due + (i + 0.66) * b, 0.03, 0.12); }
      if (bar % 4 !== 3) for (let i = 0; i < 8; i++) if (Math.random() < 0.4) { const when = due + (i >> 1) * b + (i & 1) * b * 0.66; mel += (Math.random() * 5 | 0) - 2; if (mel > 84) mel -= 5; if (mel < 67) mel += 5; while (!SC.includes(mel % 12)) mel++; note(mel, when, b * (0.7 + Math.random()), 0.075 + Math.random() * 0.04, 'lead'); }
      due += b * 4; bar++;
    }
  }, 300);
}
export const chime = () => { [[784, 0], [1047, 0.35], [1319, 0.7]].forEach(([f, at]) => { ping(f, 0.11, 2.6, 'sine', at); ping(f * 2, 0.025, 1.4, 'sine', at); }); };
