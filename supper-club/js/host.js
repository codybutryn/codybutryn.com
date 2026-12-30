// The TV runs the whole show. Phones only ever hold one "view" at a time and
// send back answers, so a phone that drops out can pick up where it was.
import { HostNet, steady } from './net.js';
import { FOLKS } from './folks.js';

export const MAX = 10;
export const clean = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanName = v => clean(v, 40).replace(/[{}<>]/g, '').trim().slice(0, 12);
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export class Stop extends Error {}

const read = (store, key, or) => { try { return JSON.parse(store.getItem(key)) ?? or; } catch { return or; } };
const write = (store, key, v) => { try { store.setItem(key, JSON.stringify(v)); } catch { /* private window or full */ } };

export class Host {
  constructor(on) {
    this.on = on;                    // { change(), clock(left, total), toss(person, what), offline(why), ready() }
    this.people = [];
    this.nextId = 1;
    this.n = Date.now() % 1e6;       // question numbers, never reused after a refresh
    this.timers = new Set();
    this.step = null;
    this.run = null;                 // the game being played
    this.after = null;               // results of the last one, until the next starts
    this.paused = false;
    this.set = { slow: false, aloud: false, ...read(localStorage, 'sc-settings', {}) };
    this.idle = () => ({ title: 'Eyes on the TV' });
    const saved = read(sessionStorage, 'sc-room', null);
    if (saved) {
      this.people = saved.people.map(p => ({ ...p, on: false, score: 0, gain: 0 }));
      this.nextId = saved.nextId;
    }
    this.net = new HostNet({
      ready: code => { this.code = code; this.save(); on.ready(); on.change(); },
      offline: why => on.offline(why),
      hello: m => this.hello(m),
      msg: (id, m) => this.msg(id, m),
      gone: id => { const p = this.get(id); if (p) { p.on = false; this.check(); this.changed(); } },
    }, saved?.code);
    let last = performance.now(), beats = 0;
    steady(200, () => {
      const now = performance.now(), dt = Math.min(now - last, 1500);
      last = now;
      if (++beats % 20 === 0) this.net.beat();
      if (this.paused) return;
      for (const t of [...this.timers]) { t.left -= dt; if (t.left <= 0 && this.timers.delete(t)) t.done(); }
      if (this.step?.timer) on.clock(Math.max(0, this.step.timer.left - GRACE), this.step.total);
    });
  }

  // ---------- people ----------
  get(id) { return this.people.find(p => p.id === id); }
  get here() { return this.people.filter(p => p.on); }
  get leader() { return this.people.find(p => p.on); }
  save() { write(sessionStorage, 'sc-room', { code: this.code, nextId: this.nextId, people: this.people.map(({ id, token, name, folk, wins, total }) => ({ id, token, name, folk, wins, total })) }); }

  freeName(name, not) {
    const base = cleanName(name) || 'Guest', taken = this.people.filter(p => p !== not).map(p => p.name.toLowerCase());
    let out = base;
    for (let k = 2; taken.includes(out.toLowerCase()); k++) out = `${base.slice(0, 9)} ${k}`;
    return out;
  }
  freeFolk(want, not) {
    const taken = this.people.filter(p => p !== not).map(p => p.folk), ok = i => Number.isInteger(i) && i >= 0 && i < FOLKS.length && !taken.includes(i);
    return ok(want) ? want : shuffle(FOLKS.map((_, i) => i).filter(i => ok(i) && !FOLKS[i].at))[0] ?? FOLKS.findIndex((_, i) => ok(i));
  }

  hello(m) {
    const token = clean(m.token, 40);
    if (token.length < 8) return { no: 'That phone couldn’t join. Refresh the page and try again.' };
    let p = this.people.find(q => q.token === token);
    if (!p) {
      if (this.people.length >= MAX) {
        const gone = this.people.find(q => !q.on);     // someone who left makes room
        if (!gone || this.run) return { no: 'This table is full. It seats ten.' };
        this.people = this.people.filter(q => q !== gone);
      }
      p = { id: this.nextId++, token, name: this.freeName(m.name), folk: this.freeFolk(m.folk), score: 0, gain: 0, wins: 0, total: 0 };
      this.people.push(p);
      p.fresh = true;
    } else if (!this.run && cleanName(m.name)) p.name = this.freeName(m.name, p);
    p.on = true;
    return { id: p.id, then: () => { this.save(); this.on.join?.(p, p.fresh); p.fresh = false; this.changed(); this.push(p); } };
  }

  remove(id) {
    this.net.send(id, { t: 'end', why: 'The host freed up your seat.' });
    this.net.close(id);
    this.people = this.people.filter(p => p.id !== id);
    this.save();
    this.check();
    this.changed();
  }

  // ---------- what each phone shows ----------
  viewFor(p) {
    const me = { name: p.name, folk: p.folk, score: p.score, code: this.code, paused: this.paused, mat: this.run?.mat || 'teal' };
    const s = this.step;
    if (s && s.who.has(p.id) && !s.done.has(p.id)) return { ...me, ...s.view(p), n: s.n, left: Math.max(0, s.timer.left - GRACE) };
    if (this.run) return { ...me, kind: 'wait', n: 0, ...(s ? { ...(s.done.has(p.id) ? { title: 'Got it', text: 'Waiting for everyone else.' } : { title: 'Sit tight', text: 'You’re in on the next one.' }), ...s.idle?.(p) } : this.idle(p)) };
    return {
      ...me, kind: 'lobby', n: 0, set: this.set, taken: this.people.filter(q => q !== p).map(q => q.folk), here: this.here.length,
      boss: this.leader === p, leader: this.leader?.name, after: this.after && { ...this.after, me: this.after.rows.findIndex(r => r.id === p.id) },
    };
  }
  push(p) { if (p.on) this.net.send(p.id, { t: 'view', v: this.viewFor(p) }); }
  pushAll() { for (const p of this.people) this.push(p); }
  tell(f) { this.idle = typeof f === 'function' ? f : () => f; this.pushAll(); }
  changed() { this.on.change(); if (!this.run) this.pushAll(); }

  msg(id, m) {
    const p = this.get(id), s = this.step;
    if (!p) return;
    if (m.t === 'a') {
      if (!s || m.n !== s.n || !s.who.has(id) || s.done.has(id)) return this.push(p);
      const r = s.take(p, m.v);
      if (typeof r === 'string') return this.net.send(id, { t: 'oops', n: s.n, text: r });
      if (r) { s.done.add(id); this.on.answered?.(p); }
      this.push(p);
      this.check();
    } else if (m.t === 'toss') {
      if (Date.now() - (p.tossed || 0) > 350) { p.tossed = Date.now(); this.on.toss(p, Math.min(3, Math.max(0, m.what | 0))); }
    } else if (m.t === 'me' && !this.run) {
      if (cleanName(m.name)) p.name = this.freeName(m.name, p);
      if (m.folk !== undefined) p.folk = this.freeFolk(m.folk, p);
      this.save();
      this.changed();
    } else if (p === this.leader) {
      if (m.t === 'start') this.on.start(String(m.game));
      else if (m.t === 'set' && !this.run) this.setting(m.key, m.on);
      else if (m.t === 'skip') this.skip();
      else if (m.t === 'pause') this.pause();
    }
  }
  setting(key, on) { if (key in this.set) { this.set[key] = !!on; write(localStorage, 'sc-settings', this.set); this.changed(); } }

  // ---------- time ----------
  timer(ms, done) { const t = { left: ms, done, kill: null }; this.timers.add(t); return t; }
  sleep(ms) { return new Promise((res, rej) => { if (!this.run) return rej(new Stop()); this.timer(ms, res).kill = rej; }); }
  skip() { if (this.paused) this.pause(); for (const t of [...this.timers]) if (this.timers.delete(t)) t.done(); }
  pause() { if (!this.run) return; this.paused = !this.paused; this.pushAll(); this.on.change(); }
  stop() { if (this.run) { this.paused = false; this.run = null; this.step = null; const all = [...this.timers]; this.timers.clear(); for (const t of all) t.kill?.(new Stop()); } }

  // Ask some people something. `view(p)` is what their phone shows, and
  // `take(p, value)` handles what they send: true = that's everything,
  // false = show them the view again, text = no good, and here's why.
  ask({ who, secs, view, take, idle }) {
    return new Promise((res, rej) => {
      if (!this.run) return rej(new Stop());
      const total = secs * 1000 * (this.set.slow ? 1.6 : 1);
      const s = this.step = { n: ++this.n, who: new Set(who.map(p => p.id)), done: new Set(), view, take, idle, total };
      s.finish = () => { if (this.step !== s) return; this.timers.delete(s.timer); this.step = null; this.on.clock(null); this.pushAll(); this.on.change(); res(); };
      s.timer = this.timer(total + GRACE, s.finish);
      s.timer.kill = rej;
      this.on.asking?.(s);
      this.pushAll();
      this.on.change();
      if (!who.length) s.finish();
    });
  }
  check() {
    const s = this.step;
    if (!s || s.ending) return;
    const waiting = [...s.who].map(id => this.get(id)).filter(p => p && p.on && !s.done.has(p.id));
    if (!waiting.length && s.done.size) { s.ending = true; s.timer.left = Math.min(s.timer.left, 450); }
  }

  award(p, points) { if (p) { points = Math.round(points); p.score += points; p.gain += points; } }
  // phones show what the last question was worth
  gains(note = () => '') {
    const got = new Map(this.people.map(p => [p.id, p.gain]));
    for (const p of this.people) p.gain = 0;
    this.tell(p => ({ title: got.get(p.id) ? `+${got.get(p.id).toLocaleString('en-US')}` : 'No points that time', text: note(p), gain: got.get(p.id) || 0 }));
    this.on.change();
  }

  // Deal out prompts nobody in this browser has seen lately.
  deal(deck, list, count, key = x => x) {
    const all = read(localStorage, 'sc-seen', {}), seen = new Set(all[deck] || []);
    let fresh = list.filter(x => !seen.has(key(x)));
    if (fresh.length < count) { for (const x of list) seen.delete(key(x)); fresh = list; }
    const out = shuffle(fresh).slice(0, count);
    all[deck] = [...seen, ...out.map(key)];
    write(localStorage, 'sc-seen', all);
    return out;
  }
}
const GRACE = 1800;                  // phones send what they have when time is up; leave room for it to arrive
