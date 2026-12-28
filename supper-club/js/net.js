// Browser-to-browser connections (WebRTC, through PeerJS). There's no game
// server: the host's browser runs the table, and PeerJS's public service only
// introduces people to each other. This is Deal Me In's connection code, minus
// the list of open tables.

const PREFIX = 'cb-party-1-';
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export const CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/;
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

// for testing against a broker on your own machine: /supper-club/?broker=9000
const local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('broker');
const OPTS = local ? { host: location.hostname, port: Number(local), path: '/', secure: false, config: { iceServers: [] }, debug: 0 } : { debug: 0 };

const peers = new Set();
const make = id => { const p = id ? new window.Peer(id, OPTS) : new window.Peer(OPTS); peers.add(p); p.on('close', () => peers.delete(p)); return p; };
addEventListener('pagehide', () => { for (const p of peers) p.destroy(); });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

const WHY = {
  'browser-incompatible': 'This browser can’t connect to the TV. Try Chrome, Edge, Safari or Firefox.',
  'peer-unavailable': 'No room with that code. Check the four letters on the TV.',
};
const why = e => WHY[e.type] || 'Can’t reach the matchmaking service. Check your internet connection.';

function stayUp(peer) {
  peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch { /* next time */ } }, 2000));
}
export const pack = m => JSON.stringify(m);
const unpack = d => { try { const m = typeof d === 'string' && d.length < 400000 ? JSON.parse(d) : null; return m && typeof m === 'object' ? m : null; } catch { return null; } };
const send = (c, m) => { if (c && c.open) try { c.send(pack(m)); } catch { /* closing */ } };

// timers in a worker keep going when the tab is in the background
export function steady(ms, f) {
  try {
    const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })));
    w.onmessage = f;
    w.onerror = () => { w.terminate(); setInterval(f, ms); };
    return () => w.terminate();
  } catch { const t = setInterval(f, ms); return () => clearInterval(t); }
}

// ---------- the host's side ----------
export class HostNet {
  // on: { ready(code), offline(), hello(m, link), msg(id, m), gone(id) }
  constructor(on, code) { this.on = on; this.links = new Map(); this.open(code); }
  open(want, tries = 0) {
    const code = want || newCode(), p = this.peer = make(PREFIX + code);
    let up = false;
    stayUp(p);
    p.on('open', () => { if (!up) { up = true; this.on.ready(code); } });
    p.on('connection', c => this.take(c));
    p.on('error', e => {
      if (up || this.closed) return;
      p.destroy();
      if (e.type === 'unavailable-id') {
        // after a refresh our old code can stay taken for a moment; hold out for it
        if (want && tries < 15) return void setTimeout(() => this.closed || this.open(want, tries + 1), 3000);
        return this.open(null);
      }
      this.on.offline(why(e));
      setTimeout(() => this.closed || this.open(want), 8000);
    });
  }
  take(c) {
    let id = 0;
    const drop = () => { if (id && this.links.get(id)?.c === c) { this.links.delete(id); if (!this.closed) this.on.gone(id); } };
    c.on('data', d => {
      const m = unpack(d);
      if (!m) return;
      if (!id) {
        if (m.t !== 'hello') return;
        const r = this.on.hello(m);
        if (r.no) { send(c, { t: 'end', why: r.no }); setTimeout(() => c.close(), 800); return; }
        id = r.id;
        const old = this.links.get(id);
        this.links.set(id, { c, seen: Date.now() });
        if (old && old.c !== c) { send(old.c, { t: 'end', why: 'You joined from somewhere else.' }); setTimeout(() => old.c.close(), 500); }
        r.then?.();
        return;
      }
      const l = this.links.get(id);
      if (!l || l.c !== c) return;
      l.seen = Date.now();
      if (m.t !== 'pong') this.on.msg(id, m);
    });
    c.on('close', drop);
    c.on('error', drop);
  }
  send(id, m) { send(this.links.get(id)?.c, m); }
  close(id) { const l = this.links.get(id); if (l) { this.links.delete(id); setTimeout(() => l.c.close(), 500); } }
  beat() {
    for (const [id, l] of [...this.links]) {
      if (Date.now() - l.seen > 16000) { this.links.delete(id); l.c.close(); this.on.gone(id); } else send(l.c, { t: 'ping' });
    }
  }
  end(m) { for (const id of this.links.keys()) this.send(id, m); this.closed = true; setTimeout(() => this.peer.destroy(), 400); }
}

// ---------- a guest's side ----------
export class GuestNet {
  // on: { msg(m), state('joining' | 'open' | 'lost'), fail(why) }
  constructor(code, hello, on) { Object.assign(this, { code, hello, on, tries: 0, ever: false }); this.connect(); this.stop = steady(2000, () => this.watch()); }
  connect() {
    if (this.closed) return;
    this.on.state(this.ever ? 'lost' : 'joining');
    this.peer?.destroy();
    const p = this.peer = make();
    this.began = Date.now();
    this.up = false;
    stayUp(p);
    p.on('error', e => {
      if (this.closed || this.peer !== p || this.up) return;
      if (!this.ever && (e.type === 'peer-unavailable' || e.type === 'browser-incompatible')) return this.fail(why(e));
      this.again();
    });
    p.on('open', () => {
      if (this.c && this.up) return;
      const c = this.c = p.connect(PREFIX + this.code, { reliable: true });
      c.on('open', () => send(c, { t: 'hello', ...this.hello }));
      c.on('data', d => {
        const m = unpack(d);
        if (!m || this.c !== c) return;
        this.seen = Date.now();
        if (m.t === 'ping') return send(c, { t: 'pong' });
        if (m.t === 'end') return this.fail(m.why);
        if (!this.up) { this.up = this.ever = true; this.tries = 0; this.on.state('open'); }
        this.on.msg(m);
      });
      c.on('close', () => { if (this.c === c && this.up) { this.up = false; this.again(); } });
    });
  }
  again() {
    if (this.closed || this.waiting) return;
    if (this.tries++ > (this.ever ? 20 : 2)) return this.fail(this.ever ? 'The TV is gone, so the room closed.' : 'Couldn’t reach the TV. If your phone is on mobile data, try the same Wi-Fi as the TV.');
    this.on.state(this.ever ? 'lost' : 'joining');
    this.waiting = setTimeout(() => { this.waiting = 0; this.connect(); }, 1500 + Math.random() * 1500);
  }
  watch() {
    if (this.closed || this.waiting) return;
    if (this.up ? Date.now() - this.seen > 14000 : Date.now() - this.began > 14000) { this.up = false; this.again(); }
  }
  send(m) { send(this.c, m); }
  fail(text) { if (this.closed) return; this.close(); this.on.fail(text); }
  close() { this.closed = true; clearTimeout(this.waiting); this.stop?.(); const p = this.peer; setTimeout(() => p?.destroy(), 300); }
}
