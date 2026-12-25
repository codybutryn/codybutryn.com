// Browser-to-browser connections (WebRTC, through PeerJS). There's no game
// server: the host's browser runs the table, and PeerJS's public service only
// introduces people to each other. The list of open tables works the same way.
// Whoever is around first keeps the list, and when they leave someone else does.

const PREFIX = 'cb-cards-1-', LIST_ID = PREFIX + 'list';
const LETTERS = 'BCDFGHJKLMNPQRSTVWXZ';
export const CODE = /^[BCDFGHJKLMNPQRSTVWXZ]{4}$/;
const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');

// for testing against a broker on your own machine: /cards/?broker=9000
const local = ['localhost', '127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('broker');
const OPTS = local ? { host: location.hostname, port: Number(local), path: '/', secure: false, config: { iceServers: [] }, debug: 0 } : { debug: 0 };

const peers = new Set();
const make = id => { const p = id ? new window.Peer(id, OPTS) : new window.Peer(OPTS); peers.add(p); p.on('close', () => peers.delete(p)); return p; };
addEventListener('pagehide', () => { for (const p of peers) p.destroy(); });
addEventListener('pageshow', e => { if (e.persisted) location.reload(); });

const WHY = {
  'browser-incompatible': 'This browser can’t connect to other players. Try Chrome, Edge, Safari or Firefox.',
  'peer-unavailable': 'No table with that code. Check it with whoever invited you.',
};
const why = e => WHY[e.type] || 'Can’t reach the matchmaking service. Check your internet connection.';

function stayUp(peer) {
  peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch { /* next time */ } }, 2000));
}
export const pack = m => JSON.stringify(m);
const unpack = d => { try { const m = typeof d === 'string' && d.length < 200000 ? JSON.parse(d) : null; return m && typeof m === 'object' ? m : null; } catch { return null; } };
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
        if (old && old.c !== c) { send(old.c, { t: 'end', why: 'You opened this table somewhere else.' }); setTimeout(() => old.c.close(), 500); }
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
    if (this.tries++ > (this.ever ? 20 : 2)) return this.fail(this.ever ? 'The host is gone, so the table closed.' : 'Couldn’t reach that table. The network one of you is on may block direct connections.');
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

// ---------- the list of open tables ----------
const tidy = e => e && CODE.test(e.code) ? {
  code: e.code, host: String(e.host ?? '').slice(0, 14), game: String(e.game ?? '').slice(0, 20),
  people: Math.min(12, Math.max(1, e.people | 0)), room: Math.min(12, Math.max(0, e.room | 0)), playing: !!e.playing,
} : null;

export class TableList {
  constructor(on) { this.on = on; this.mine = null; this.rows = new Map(); this.watching = false; this.mode = 'off'; steady(4000, () => this.beat()); }
  watch(yes) { this.watching = yes; this.wake(); }
  announce(e) {
    const a = pack(e), was = pack(this.mine);
    this.mine = e;
    if (a !== was) this.mode === 'client' ? send(this.c, { t: 'put', e }) : this.mode === 'keeper' ? this.tell() : 0;
    this.wake();
  }
  wake() {
    if (this.watching || this.mine) { if (this.mode === 'off') this.connect(); return; }
    if (this.mode === 'client') this.reset('off');       // a keeper carries on for everyone else
  }
  reset(mode) { this.mode = mode; clearTimeout(this.timer); const p = this.peer; this.peer = this.c = null; p?.destroy(); }
  retry(ms = 800) { this.reset('wait'); this.timer = setTimeout(() => { this.mode = 'off'; this.wake(); }, ms + Math.random() * 1500); }
  connect() {
    this.mode = 'connecting';
    const p = this.peer = make();
    this.timer = setTimeout(() => this.peer === p && this.mode === 'connecting' && this.claim(), 9000);
    p.on('error', e => {
      if (this.peer !== p || this.mode !== 'connecting') return;
      if (e.type === 'peer-unavailable') return this.claim();
      this.on(null);
      this.retry(8000);
    });
    p.on('open', () => {
      if (this.peer !== p || this.c) return;
      const c = this.c = p.connect(LIST_ID, { reliable: true });
      c.on('open', () => { clearTimeout(this.timer); this.mode = 'client'; this.seen = Date.now(); send(c, { t: 'put', e: this.mine }); });
      c.on('data', d => {
        const m = unpack(d);
        this.seen = Date.now();
        if (m && m.t === 'list' && Array.isArray(m.rows)) this.on(m.rows.slice(0, 100).map(tidy).filter(Boolean));
      });
      c.on('close', () => { if (this.c === c) this.retry(); });
    });
  }
  claim() {
    this.reset('claiming');
    const p = this.peer = make(LIST_ID);
    p.on('open', () => { if (this.peer === p && this.mode === 'claiming') { this.mode = 'keeper'; stayUp(p); this.rows.clear(); this.tell(); } });
    p.on('error', () => { if (this.peer === p && this.mode === 'claiming') this.retry(); });
    p.on('connection', c => {
      if (this.rows.size >= 80) return c.close();
      this.rows.set(c, { seen: Date.now(), e: null });
      c.on('data', d => {
        const m = unpack(d), r = this.rows.get(c);
        if (!m || !r) return;
        r.seen = Date.now();
        if (m.t === 'put') { r.e = tidy(m.e); r.new = true; this.tell(); }
      });
      const gone = () => { if (this.rows.delete(c)) this.tell(); };
      c.on('close', gone);
      c.on('error', gone);
    });
  }
  list() {
    const out = new Map();
    for (const e of [this.mine && tidy(this.mine), ...[...this.rows.values()].map(r => r.e)]) if (e) out.set(e.code, e);
    return [...out.values()].slice(0, 100);
  }
  tell() {
    clearTimeout(this.telling);
    this.telling = setTimeout(() => {
      if (this.mode !== 'keeper') return;
      const rows = this.list();
      for (const c of this.rows.keys()) send(c, { t: 'list', rows });
      this.on(rows);
    }, 250);
  }
  beat() {
    const now = Date.now();
    if (this.mode === 'keeper') {
      for (const [c, r] of [...this.rows]) if (now - r.seen > 20000) { this.rows.delete(c); c.close(); }
      this.tell();
    } else if (this.mode === 'client') {
      if (now - this.seen > 14000) this.retry(); else send(this.c, { t: 'hi' });
    }
  }
}
