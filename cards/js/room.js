// One table. This runs only in the host's browser: it holds the real state of
// the game, checks every move, plays the house seats, and sends each person
// just what they're allowed to see.
import { gameById } from './games/index.js';
import { Oops, need, random, pick } from './core.js';

export const SEATS = 12;
export const SAYS = ['Nice one', 'Good game', 'Ouch', 'Ha!', 'Thanks', 'Sorry', 'Take your time', 'Your turn', 'No way', 'One more?'];
export const CLOCKS = [[0, 'No limit'], [20, '20 seconds'], [45, '45 seconds'], [90, '90 seconds']];
const HOUSE = ['Norb', 'Lois', 'Butch', 'Darlene', 'Gordy', 'Verna', 'Rollie', 'Bev', 'Delmar', 'Marge', 'Wally', 'Arlene'];
export const cleanName = v => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f{}<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);

export class Room {
  constructor({ send, saved, changed }) {
    Object.assign(this, { send, saved, changed, code: null, members: [], set: { game: 'crazy8', opt: null, clock: 45, listed: false }, game: null, nextId: 1, due: new Map(), pauseAt: 0, said: new Map() });
    this.set.opt = gameById('crazy8').opt.def;
  }

  // ---- people ----
  person(id) { return this.members.find(m => m.id === id); }
  seatOf(id) { return this.game ? this.game.seats.indexOf(id) : -1; }
  uniqueName(name, not) {
    const base = cleanName(name) || 'Guest', taken = this.members.filter(m => m !== not).map(m => m.name.toLowerCase());
    let out = base;
    for (let k = 2; taken.includes(out.toLowerCase()); k++) out = `${base.slice(0, 11)} ${k}`;
    return out;
  }
  join(name, token, host = false) {
    const back = this.members.find(m => !m.bot && m.token === token);
    if (back) {
      Object.assign(back, { on: true, away: false, miss: 0, goneAt: 0 });
      if (cleanName(name)) back.name = this.uniqueName(name, back);
      this.resetClock(this.seatOf(back.id));
      this.push();
      return back;
    }
    const person = { bot: false, on: true, away: false, miss: 0, host, token };
    // drop into a house seat if a game is going, so nobody has to sit and wait
    const seat = this.game && !this.game.s.over && this.game.seats.map(id => this.person(id)).find(m => m && m.bot);
    let m = seat;
    if (seat) Object.assign(seat, person, { left: false });
    else {
      need(this.members.length < SEATS || this.members.some(x => x.bot && this.seatOf(x.id) < 0), 'This table is full.');
      if (this.members.length >= SEATS) this.members.splice(this.members.findIndex(x => x.bot && this.seatOf(x.id) < 0), 1);
      m = { id: this.nextId++, ...person };
      this.members.push(m);
    }
    m.name = this.uniqueName(name, m);
    this.resetClock(this.seatOf(m.id));
    this.push();
    return m;
  }
  lost(id) {
    const m = this.person(id);
    if (!m || m.bot) return;
    m.on = false;
    m.goneAt = Date.now();
    this.resetClock(this.seatOf(id));
    this.push();
  }
  leave(id) {
    const m = this.person(id);
    if (!m || m.host) return;
    if (this.seatOf(id) >= 0) Object.assign(m, { bot: true, left: true, on: true, token: null, away: false });
    else this.members = this.members.filter(x => x !== m);
    this.resetClock(this.seatOf(id));
    this.push();
  }
  addBot() {
    need(this.members.length < SEATS, 'The table is full.');
    const taken = this.members.map(m => m.name);
    this.members.push({ id: this.nextId++, name: pick(HOUSE.filter(n => !taken.includes(n))) || 'House', bot: true, on: true });
  }

  // ---- messages ----
  handle(id, m) {
    const p = this.person(id);
    if (!p || !m || typeof m !== 'object') return;
    try {
      if (m.t === 'act') return this.play(id, m);
      if (m.t === 'say') {
        if (!SAYS[m.i] || Date.now() - (this.said.get(id) || 0) < 1200) return;
        this.said.set(id, Date.now());
        for (const x of this.members) if (!x.bot && x.on) this.send(x, { t: 'say', from: id, i: m.i });
        return;
      }
      if (m.t === 'back') { p.away = false; p.miss = 0; this.resetClock(this.seatOf(id)); return this.push(); }
      if (m.t === 'leave') return this.leave(id);
      if (!p.host) return;
      if (m.t === 'set') this.change(m);
      else if (m.t === 'bot') this.addBot();
      else if (m.t === 'kick') { const x = this.person(m.id); if (x && !x.host) { if (!x.bot) this.send(x, { t: 'end', why: 'The host removed you from the table.' }); this.leave(m.id); if (!this.game) this.members = this.members.filter(y => y !== x); } }
      else if (m.t === 'start') this.start();
      else if (m.t === 'stop') this.stop();
      else if (m.t === 'skip' && this.game && this.game.s.phase === 'sum') { this.pauseAt = 0; this.step(); return; }
      this.push();
    } catch (e) {
      if (!(e instanceof Oops)) console.error(e);
      this.send(p, { t: 'oops', why: e instanceof Oops ? e.message : 'That didn’t work. Try again.' });
    }
  }
  change(m) {
    if (this.game) return;
    const g = m.game && gameById(m.game);
    if (g) { this.set.game = g.id; this.set.opt = g.opt ? g.opt.def : null; }
    const of = gameById(this.set.game).opt;
    if ('opt' in m && of && of.of.some(o => o[0] === m.opt)) this.set.opt = m.opt;
    if ('clock' in m && CLOCKS.some(c => c[0] === m.clock)) this.set.clock = m.clock;
    if ('listed' in m) this.set.listed = !!m.listed;
  }

  // ---- the game ----
  start() {
    const g = gameById(this.set.game);
    if (this.game) { if (!this.game.s.over) return; this.stop(); }
    const seats = this.members.filter(m => !(g.free && m.bot)).slice(0, g.max);
    need(seats.length >= g.min, `${g.name} needs at least ${g.min} players. Add a house player or two.`);
    this.game = { id: g.id, seats: seats.map(m => m.id), s: g.setup(seats.length, this.set.opt) };
    this.due.clear();
    this.plan(-1);
  }
  stop() {
    this.game = null;
    this.due.clear();
    this.pauseAt = 0;
    this.members = this.members.filter(m => !m.left && (m.bot || m.on || m.host));
  }
  play(id, a, auto = false) {
    const { game } = this, seat = this.seatOf(id);
    need(game && seat >= 0, 'You’re watching this one. You’ll be dealt in next game.');
    const g = gameById(game.id);
    need(!game.s.over, 'This game is over.');
    need(g.free || g.active(game.s).includes(seat), 'It’s not your turn.');
    // work on a copy, so a refused move leaves nothing half done
    const s = structuredClone(game.s), pause = s.pause;
    s.pause = 0;
    g.act(s, seat, { a: a.a, v: a.v, n: a.n, to: a.to, cards: a.cards });
    const keep = !s.pause && pause && s.phase === game.s.phase;       // still inside the same countdown
    if (keep) s.pause = pause;
    game.s = s;
    if (!auto) { const p = this.person(id); p.miss = 0; p.away = false; }
    this.plan(seat, keep);
    this.push();
  }
  step() {
    const { game } = this;
    if (!game) return;
    const s = structuredClone(game.s);
    s.pause = 0;
    gameById(game.id).step(s);
    game.s = s;
    this.due.clear();
    this.plan(-1);
    this.push();
  }
  // Work out who the table is waiting for and for how long.
  plan(moved, keep = false) {
    const { game } = this, s = game.s, act = s.over ? [] : gameById(game.id).active(s);
    if (s.over) s.pause = 0;
    if (!keep) { this.pauseAt = s.pause ? Date.now() + s.pause : 0; this.pauseOf = s.pause || 0; }
    for (const i of [...this.due.keys()]) if (!act.includes(i)) this.due.delete(i);
    for (const i of act) if (!this.due.has(i) || i === moved) this.wait(i);
  }
  wait(i) {
    const m = this.person(this.game.seats[i]), s = this.game.s;
    const ms = m.bot || m.away ? (s.pause ? 900 + random() * s.pause * 0.6 : 800 + random() * 900) : s.pause ? Infinity : !m.on ? 9000 : this.set.clock ? this.set.clock * 1000 : Infinity;
    this.due.set(i, { at: Date.now() + ms, ms });
  }
  resetClock(i) { if (i >= 0 && this.due.has(i)) this.wait(i); }
  tick() {
    const now = Date.now(), { game } = this;
    if (!game) {
      const stay = this.members.filter(m => m.bot || m.on || m.host || now - m.goneAt < 30000);
      if (stay.length !== this.members.length) { this.members = stay; this.push(); }
      return;
    }
    if (this.pauseAt && now >= this.pauseAt) { this.pauseAt = 0; return this.step(); }
    for (const [i, d] of [...this.due]) if (now >= d.at) {
      const m = this.person(game.seats[i]);
      if (!m.bot && m.on && !m.away && ++m.miss > 1) m.away = true;
      this.due.set(i, { at: now + 2500, ms: 2500 });
      try { this.play(m.id, gameById(game.id).bot(game.s, i), true); } catch (e) { console.error('House move refused', e); }
      return;
    }
  }

  // ---- what people see ----
  push() {
    const g = this.game && gameById(this.game.id), s = this.game && this.game.s;
    const room = {
      code: this.code, ...this.set, playing: !!g && !s.over, seats: this.game ? this.game.seats : null,
      members: this.members.map(m => ({ id: m.id, name: m.name, bot: m.bot, on: m.on, host: !!m.host, away: !!m.away })),
    };
    for (const m of this.members) {
      if (m.bot || !m.on) continue;
      let view = null;
      if (g) {
        const seat = this.seatOf(m.id), act = s.over ? [] : g.active(s), d = this.due.get(seat) || this.due.get(act[0]);
        view = { ...g.view(s, seat), id: g.id, seat, turns: act, log: s.log.slice(-30), sum: s.over || s.phase === 'sum' ? s.sum : null, over: s.over || null };
        if (this.pauseAt) view.clock = { left: this.pauseAt - Date.now(), of: this.pauseOf };
        else if (d && isFinite(d.ms) && d.ms > 5000) view.clock = { left: d.at - Date.now(), of: d.ms };
      }
      this.send(m, { t: 'room', room, view, me: m.id });
    }
    this.saved?.(this.save());
    this.changed?.();
  }

  // ---- surviving a refresh ----
  save() { return JSON.stringify({ code: this.code, members: this.members, set: this.set, game: this.game, nextId: this.nextId }); }
  restore(json) {
    const d = JSON.parse(json);
    if (!d || !Array.isArray(d.members) || !gameById(d.set?.game)) throw new Error('Nothing to restore');
    Object.assign(this, { code: d.code, members: d.members, set: d.set, game: d.game, nextId: d.nextId });
    for (const m of this.members) if (!m.bot) { m.on = m.host; m.goneAt = Date.now(); }
    if (this.game) { if (this.game.s.phase === 'sum' || this.game.s.pause) this.game.s.pause ||= 4000; this.plan(-1); }
  }
}
