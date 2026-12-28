// Everything on screen. The host's own browser and every guest's browser draw
// the same way: from the view the host sends. Nothing here knows any game's rules.
import { GAMES, gameById } from './games/index.js';
import { Room, SAYS, CLOCKS, SEATS, cleanName } from './room.js';
import { HostNet, GuestNet, TableList, steady, CODE } from './net.js';
import { bySuit, byRank } from './core.js';

const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const app = $('#app'), dlg = $('#dlg');
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const store = (box, k, v) => { try { return v === undefined ? box.getItem(k) : v === null ? box.removeItem(k) : box.setItem(k, v); } catch { return null; } };

// h('div.a.b', { onclick, title }, ...children). Text is always text, never HTML.
function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.');
  const el = document.createElement(name);
  if (cls.length) el.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el[k] = v;
    else if (k === 'class') el.className += ' ' + v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(3).filter(k => k !== null && k !== undefined && k !== false && k !== ''));
  return el;
}
function icon(id) {
  const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  u.setAttribute('href', '#' + id);
  s.append(u);
  return s;
}

// ---------- state ----------
const A = {
  screen: 'home', room: null, view: null, me: 0, host: null, net: null, tables: undefined,
  sel: new Set(), sort: 'suit', num: null, says: false, sound: store(localStorage, 'deal.sound') !== 'off',
  name: store(localStorage, 'deal.name') || '', invited: null, wait: '', offline: '',
};
let token = store(sessionStorage, 'deal.token');
if (!token) store(sessionStorage, 'deal.token', token = crypto.getRandomValues(new Uint32Array(4)).join('-'));
const list = new TableList(rows => { A.tables = rows; if (A.screen === 'home') drawTables(); });

// ---------- small things ----------
let toastT;
function toast(text) {
  const t = $('#toast');
  t.textContent = text;
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), 3200);
}
let ac;
function noise(kind) {
  if (!A.sound) return;
  try {
    ac ||= new AudioContext();
    if (ac.state === 'suspended') ac.resume();
    const t = ac.currentTime, g = ac.createGain();
    g.connect(ac.destination);
    if (kind === 'card') {
      const b = ac.createBuffer(1, 1800, ac.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
      const s = ac.createBufferSource(), f = ac.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 2400; g.gain.value = 0.22;
      s.buffer = b; s.connect(f).connect(g); s.start(t);
    } else for (const [k, hz] of [[0, 523], [0.12, 784]]) {
      const o = ac.createOscillator(), e = ac.createGain();
      o.type = 'triangle'; o.frequency.value = hz;
      e.gain.setValueAtTime(0, t + k); e.gain.linearRampToValueAtTime(0.12, t + k + 0.02); e.gain.exponentialRampToValueAtTime(0.001, t + k + 0.35);
      o.connect(e).connect(g); o.start(t + k); o.stop(t + k + 0.4);
    }
  } catch { /* no audio here */ }
}
const nameAt = i => { const m = A.room.members.find(x => x.id === A.room.seats?.[i]); return m ? m.name : 'Someone'; };
const say = t => typeof t === 'string' ? t.replace(/\{(\d+)\}/g, (_, i) => nameAt(+i)) : t;
const isHost = () => !!A.host;
const send = m => A.host ? A.host.room.handle(A.me, m) : A.net?.send(m);

function ask(title, text, yes, act) {
  dlg.replaceChildren(h('h2', null, title), h('p', null, text), h('div.row', null,
    h('button.btn.main', { onclick: () => { dlg.close(); act(); } }, yes), h('button.btn', { onclick: () => dlg.close() }, 'Cancel')));
  dlg.showModal();
}
function showRules(id, startable) {
  const g = gameById(id);
  dlg.replaceChildren(h('h2', null, g.name), h('p', null, `${g.blurb} For ${g.min} to ${g.max} players.`), h('ul', null, g.rules.map(r => h('li', null, r))),
    h('div.row', null, startable && h('button.btn.main', { onclick: () => { dlg.close(); openTable(id); } }, 'Start a table'), h('button.btn', { onclick: () => dlg.close() }, 'Close')));
  dlg.showModal();
  dlg.scrollTop = 0;
}
dlg.addEventListener('click', e => { if (e.target === dlg) dlg.close(); });

// ---------- your record, and a game for each day ----------
// Kept in this browser only: games finished and won, and days in a row you won tonight's game.
const REC = 'deal.book', BOOK = (() => { try { return Object.assign({ g: {}, streak: 0, best: 0, last: 0, won: 0 }, JSON.parse(store(localStorage, REC) || '{}')); } catch { return { g: {}, streak: 0, best: 0, last: 0, won: 0 }; } })();
const DAILY = GAMES.filter(g => !g.free && g.id !== 'holdem'), dayNo = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const tonight = () => DAILY[(dayNo() * 7) % DAILY.length];
const streak = () => BOOK.last >= dayNo() - 1 ? BOOK.streak : 0;
const days = n => `${n} day${n === 1 ? '' : 's'}`;
function record(v) {                        // called once, when a game you're seated in ends
  const won = v.over.win.includes(v.seat), r = BOOK.g[v.id] ||= { p: 0, w: 0 }, today = dayNo();
  r.p++;
  A.note = '';
  if (won) {
    r.w++;
    if (v.id === tonight().id && BOOK.last !== today) {
      BOOK.streak = BOOK.last === today - 1 ? BOOK.streak + 1 : 1;
      BOOK.last = today;
      BOOK.best = Math.max(BOOK.best, BOOK.streak);
      A.note = BOOK.streak > 1 ? `That was tonight’s game. ${days(BOOK.streak)} in a row.` : 'That was tonight’s game. Win tomorrow’s to start a streak.';
    } else if (r.w === 1) A.note = `Your first win at ${gameById(v.id).name}.`;
    else if (r.w % 5 === 0) A.note = `That’s ${r.w} wins at ${gameById(v.id).name}.`;
  }
  store(localStorage, REC, JSON.stringify(BOOK));
}
function playTonight() {                    // straight to the table, against the house
  const g = tonight();
  openTable(g.id);
  for (let n = Math.max(g.min, Math.min(4, g.max)) - 1; n > 0; n--) send({ t: 'bot' });
  send({ t: 'start' });
}
function tonightCard() {
  const g = tonight(), done = BOOK.last === dayNo(), n = streak();
  return h('section.tonight', null, h('div', null, h('h2', null, `Tonight’s game: ${g.name}`),
    h('p', null, done ? `You won it${n > 1 ? `, ${days(n)} running` : ''}. A new one is dealt tomorrow.` : n ? `Win it to make it ${days(n + 1)} in a row.` : `${g.blurb} A different game every day.`)),
    h('button.btn', { class: done ? '' : 'main', onclick: playTonight }, done ? 'Play it again' : 'Play the house'));
}
function recordLine(id) { const r = BOOK.g[id]; return r ? h('i', null, `Won ${r.w} of ${r.p}`) : null; }

// ---------- getting in and out ----------
function keepName() {
  const v = cleanName($('#name')?.value ?? A.name);
  A.name = v;
  store(localStorage, 'deal.name', v);
}
function openTable(game, saved) {
  keepName();
  const room = new Room({
    send: (m, msg) => m.host ? queueMicrotask(() => got(msg)) : host.net.send(m.id, msg),
    saved: json => A.host === host && store(sessionStorage, 'deal.host', json),
    changed: () => {
      if (A.host !== host) return;               // already closed
      const { set } = room, people = room.members.filter(m => !m.bot).length;
      list.announce(set.listed && room.code && !A.offline ? { code: room.code, host: room.members.find(m => m.host).name, game: set.game, people, room: SEATS - people, playing: !!room.game && !room.game.s.over } : null);
    },
  });
  const host = A.host = { room };
  let want = null;
  if (saved) try { room.restore(saved); want = room.code; } catch { return home(); }
  A.me = saved ? room.members.find(m => m.host).id : room.join(A.name || 'Host', token, true).id;
  if (game) room.change({ game });
  host.net = new HostNet({
    ready: code => { A.offline = ''; room.code = code; history.replaceState(null, '', location.pathname + location.search + '#' + code); room.push(); },
    offline: text => { A.offline = text; room.push(); },
    hello: m => { try { const p = room.join(m.name, String(m.token).slice(0, 80)); return { id: p.id, then: () => room.push() }; } catch (e) { return { no: e.message }; } },
    msg: (id, m) => room.handle(id, m),
    gone: id => room.lost(id),
  }, want);
  let beats = 0;
  host.stop = steady(250, () => { room.tick(); if (++beats % 16 === 0) host.net.beat(); });
  list.watch(false);
  room.push();
}
function joinTable(code) {
  keepName();
  code = String(code).toUpperCase().trim();
  if (!CODE.test(code)) return toast('Table codes are four letters, like KQRT.');
  A.screen = 'wait';
  A.wait = `Finding table ${code}`;
  list.watch(false);
  store(sessionStorage, 'deal.guest', code);
  history.replaceState(null, '', location.pathname + location.search + '#' + code);
  A.net = new GuestNet(code, { name: A.name || 'Guest', token }, {
    msg: got,
    state: s => { A.link = s; if (A.room) draw(); else drawWait(); },
    fail: text => { home(); toast(text); },
  });
  drawWait();
}
function home() {
  A.host?.stop();
  A.net?.close();
  store(sessionStorage, 'deal.host', null);
  store(sessionStorage, 'deal.guest', null);
  Object.assign(A, { screen: 'home', host: null, net: null, room: null, view: null, invited: null, offline: '', link: null });
  A.sel.clear();
  list.announce(null);
  list.watch(true);
  history.replaceState(null, '', location.pathname + location.search);
  document.title = TITLE;
  if (dlg.open) dlg.close();
  drawHome();
}
const TITLE = document.title;
function leave() {
  const others = A.room?.members.some(m => !m.bot && m.id !== A.me && m.on);
  if (isHost()) return ask('Close this table?', others ? 'You’re the host, so the table closes for everyone when you leave.' : 'Your game will end.', 'Close the table', () => { A.host.net.end({ t: 'end', why: 'The host closed the table.' }); home(); });
  const go = () => { send({ t: 'leave' }); home(); };
  A.room?.playing && A.view?.seat >= 0 ? ask('Leave the table?', 'A house player will take over your cards.', 'Leave', go) : go();
}

// ---------- messages from the table ----------
function got(m) {
  if (m.t === 'oops') return toast(m.why);
  if (m.t === 'say') return bubble(m.from, SAYS[m.i]);
  if (m.t !== 'room' || !m.room || !Array.isArray(m.room.members)) return;
  const was = A.view;
  A.room = m.room;
  A.view = m.view;
  A.me = m.me;
  if (m.view?.clock) m.view.clock.end = performance.now() + m.view.clock.left;
  const fresh = !was || !m.view || was.id !== m.view.id;
  if (m.view?.over && was && !was.over && was.id === m.view.id && m.view.seat >= 0) record(m.view); else if (!m.view?.over) A.note = '';
  if (fresh) A.sel.clear();
  try { draw(); } catch (e) { console.error(e); return; }
  const mine = v => v && v.seat >= 0 && v.turns.includes(v.seat);
  if (m.view) {
    if (was && last(was.log) !== last(m.view.log)) noise('card');
    if (mine(m.view) && !mine(was)) { noise('turn'); $('#live').textContent = say(m.view.status); }
    document.title = mine(m.view) ? 'Your turn · Deal Me In' : TITLE;
  } else document.title = TITLE;
}
const last = a => a[a.length - 1];
function bubble(from, text) {
  const i = A.room?.seats ? A.room.seats.indexOf(from) : -1;
  const at = from === A.me ? $('.mine-line') : $(`[data-s="${i}"]`), who = A.room?.members.find(m => m.id === from);
  if (!at) return who && toast(`${who.name}: ${text}`);
  $('.bub', at)?.remove();
  const b = h('div.bub', { role: 'status' }, text);
  at.append(b);
  setTimeout(() => b.remove(), 3200);
}

// ---------- cards ----------
const NAMES = { T: '10', J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' }, SUIT = { S: 'spades', H: 'hearts', D: 'diamonds', C: 'clubs' };
const speak = c => c[0] === '?' ? 'Face-down card' : c[0] === 'X' ? (c[1] === 'R' ? 'Red joker' : 'Black joker') : `${NAMES[c[0]] || c[0]} of ${SUIT[c[1]]}`;
function card(c, props = {}, tag = 'div') {
  const down = c[0] === '?', joker = c[0] === 'X', red = !down && 'HDR'.includes(c[1]);
  const el = h(tag + '.card' + (down ? '.back' : red ? '.red' : ''), { 'data-c': c, ...(tag === 'div' ? { role: 'img' } : { type: 'button' }), 'aria-label': speak(c), ...props });
  if (down) return el;
  el.append(h('span.ix', null, joker ? '' : c[0] === 'T' ? '10' : c[0], icon(joker ? 'X' : c[1])));
  if (joker) el.append(h('span.jk', null, 'Joker'));
  else if ('JQK'.includes(c[0])) el.append(h('span.court', null, c[0]));
  else { const p = icon(c[1]); p.setAttribute('class', 'pip'); el.append(p); }
  return el;
}
const mini = c => card(c, { class: 'mini', 'data-c': null });

// ---------- home ----------
function drawHome() {
  const code = h('input', { type: 'text', id: 'code', maxlength: '4', placeholder: 'Four letters', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: A.invited || '' });
  const join = h('form.code', { onsubmit: e => { e.preventDefault(); joinTable(code.value); } },
    h('label.f', null, 'Table code', code), h('button.btn', { class: A.invited ? 'main' : '' }, 'Join'));
  const start = h('button.btn', { class: A.invited ? '' : 'main', onclick: () => openTable() }, 'Start a table');
  app.replaceChildren(h('main.home', null,
    h('header', null, h('a', { href: '../projects.html' }, 'codybutryn.com'), soundButton()),
    h('section.hero', null,
      h('div', null,
        h('h1.sign', null, 'Deal Me In'),
        h('p', null, 'Card games for up to 12 people, each on their own phone or computer. Short a few players? House players fill the empty seats.'),
        h('div.fan', { 'aria-hidden': 'true' }, ['TS0', 'JH0', 'QC0', 'KD0', 'AS0'].map(c => card(c, { 'data-c': null })))),
      h('div.seatme', null,
        A.invited && h('p', null, `You’re invited to table ${A.invited}. Add your name and join.`),
        h('label.f', null, 'Your name', h('input', { type: 'text', id: 'name', maxlength: '14', placeholder: 'What should people call you?', autocomplete: 'nickname', value: A.name })),
        A.invited ? [join, start] : [start, join],
        h('section.open', null, h('h2', null, 'Open tables'), h('div', { id: 'tables' })))),
    !A.invited && tonightCard(),
    h('section.menu', null, h('h2', null, 'What’s being dealt'),
      h('ul', null, GAMES.map(g => h('li', null, h('button', { onclick: () => showRules(g.id, true) }, h('b', null, g.name, recordLine(g.id)), h('span', null, g.blurb)))))),
    h('footer', null, 'Chips are for keeping score and can’t be bought or cashed in. Players’ browsers connect directly to each other, so people at your table may be able to see your IP address.')));
  drawTables();
}
function drawTables() {
  const box = $('#tables');
  if (!box) return;
  const rows = (A.tables || []).filter(r => gameById(r.game));
  box.replaceChildren(!rows.length
    ? h('p.quiet', null, A.tables === undefined ? 'Looking for open tables' : A.tables === null ? 'Can’t reach the table list right now. You can still join with a code.' : 'Nobody has an open table right now. Start one and list it so others can find you.')
    : h('ul', null, rows.map(r => h('li', null,
      h('div', null, h('b', null, `${cleanName(r.host) || 'Guest'}’s table`), h('span', null, `${gameById(r.game).name}, ${r.people} ${r.people > 1 ? 'people' : 'person'}${r.playing ? ', playing now' : ''}`)),
      h('button.btn.small', { disabled: !r.room, onclick: () => joinTable(r.code) }, r.room ? 'Join' : 'Full')))));
}
function drawWait() {
  if (A.screen !== 'wait') return;
  app.replaceChildren(h('main.wait', null, h('h1', { role: 'status' }, A.wait), h('p.quiet', null, 'This usually takes a few seconds.'), h('button.btn', { onclick: home }, 'Cancel')));
}
const soundButton = () => h('button.btn.plain', { 'aria-pressed': String(A.sound), onclick: e => {
  A.sound = !A.sound;
  store(localStorage, 'deal.sound', A.sound ? 'on' : 'off');
  e.currentTarget.textContent = A.sound ? 'Sound on' : 'Sound off';
  e.currentTarget.setAttribute('aria-pressed', String(A.sound));
  noise('turn');
} }, A.sound ? 'Sound on' : 'Sound off');

// ---------- waiting room ----------
function drawRoom() {
  const r = A.room, host = isHost(), g = gameById(r.game), set = m => send({ t: 'set', ...m });
  const playing = r.members.filter(m => !(g.free && m.bot)).length, short = g.min - playing;
  const pickOf = (label, of, val, key) => h('label.f', null, label, h('select', { disabled: !host, onchange: e => set({ [key]: of[e.target.selectedIndex][0] }) },
    of.map(([v, t]) => h('option', { selected: v === val }, t))));
  const focus = document.activeElement?.dataset?.f, y = scrollY;
  app.replaceChildren(h('main.room', null,
    h('div.bar', null, h('button.btn.plain', { onclick: leave }, host ? 'Close table' : 'Leave'), h('span.sp'), soundButton()),
    A.link === 'lost' && h('div.banner', { role: 'status' }, 'Lost the host. Reconnecting'),
    h('div.invite', null,
      h('strong', { 'aria-label': r.code ? 'Table code ' + [...r.code].join(' ') : 'No code yet' }, r.code || '····'),
      A.offline ? h('p', null, A.offline + ' You can still play against the house while we keep trying.')
        : h('p', null, r.code ? 'Send people the link, or have them type this code.' : 'Getting your table a code'),
      r.code && h('button.btn', { 'data-f': 'copy', onclick: invite }, navigator.share ? 'Share link' : 'Copy link')),
    h('div.cols', null,
      h('section', null, h('h2', null, `At the table: ${r.members.length} of ${SEATS}`),
        h('ul.people', null, r.members.map(m => h('li', null, h('b', null, m.name),
          h('span', null, [m.id === A.me && 'you', m.host && 'host', m.bot && 'house', !m.on && 'reconnecting'].filter(Boolean).join(', ')),
          host && !m.host && h('button.btn.plain.small', { 'aria-label': 'Remove ' + m.name, onclick: () => send({ t: 'kick', id: m.id }) }, 'Remove')))),
        host && r.members.length < SEATS && h('button.btn', { 'data-f': 'bot', onclick: () => send({ t: 'bot' }) }, 'Add a house player')),
      h('section', null, h('h2', null, host ? 'Pick a game' : 'The host is picking a game'),
        h('div.picks', null, GAMES.map(x => h('button', { 'data-f': 'g-' + x.id, 'aria-pressed': String(x.id === r.game), disabled: !host, onclick: () => set({ game: x.id }) }, x.name))),
        h('p.about', null, g.blurb + ' ', h('button', { onclick: () => showRules(g.id) }, 'How to play')),
        h('div.sets', null, g.opt && pickOf(g.opt.label, g.opt.of, r.opt, 'opt'), !g.free && pickOf('Time per turn', CLOCKS, r.clock, 'clock')),
        host && h('label.tick', null, h('input', { type: 'checkbox', 'data-f': 'listed', checked: r.listed, onchange: e => set({ listed: e.target.checked }) }),
          h('div', null, 'List this table so anyone can join', h('span', null, 'Strangers will see your name and game on the home page. Off means only people with the code.'))),
        g.free && r.members.some(m => m.bot) && h('p.about', null, 'House players sit this one out.'))),
    h('div.go', null, host
      ? h('button.btn.main', { 'data-f': 'go', disabled: short > 0, onclick: () => send({ t: 'start' }) }, short > 0 ? `${g.name} needs ${short} more` : 'Deal the cards')
      : h('span', { role: 'status' }, 'Waiting for the host to deal'))));
  if (focus) $(`[data-f="${focus}"]`)?.focus({ preventScroll: true });
  scrollTo(0, y);
}
async function invite() {
  const url = `https://${location.host}${location.pathname}#${A.room.code}`.replace(/^https:\/\/(localhost|127\.)/, 'http://$1');
  try {
    if (navigator.share) return await navigator.share({ title: 'Deal Me In', text: `Join my card table. The code is ${A.room.code}.`, url });
    await navigator.clipboard.writeText(url);
    toast('Link copied');
  } catch (e) { if (e.name !== 'AbortError') toast(`Send them this: ${url}`); }
}

// ---------- the table ----------
function draw() {
  const first = A.screen !== 'table';
  if (!A.view) { A.screen = 'room'; return drawRoom(); }
  A.screen = 'table';
  if (first || !$('.table')) {
    app.replaceChildren(h('main.table', null, h('div.bar'), h('section.seats', { 'aria-label': 'Players' }), h('section.felt', { 'aria-label': 'Table' }), h('section.me', { 'aria-label': 'Your hand' }), h('aside.log', { 'aria-label': 'What happened' })));
    A.memo = {};
    scrollTo(0, 0);
  }
  const v = A.view, before = new Map($$('.table [data-c]').map(e => [e.dataset.c, e.getBoundingClientRect()]));
  const there = new Set([...(v.hand?.cards || []), ...v.zones.filter(z => z.sel).flatMap(z => z.cards)]);
  for (const c of [...A.sel]) if (!there.has(c)) A.sel.delete(c);
  if (!v.num || A.num?.key !== v.num.a + v.num.min + v.num.max) A.num = v.num ? { key: v.num.a + v.num.min + v.num.max, v: v.num.v } : null;
  const names = A.room.members.map(m => [m.id, m.name, m.bot, m.on, m.away]);
  // only rebuild the parts that changed, so a slider isn't yanked out from under someone
  part('.bar', [v.id, A.room.code, A.link, A.offline, A.says], () => topBar(v));
  part('.seats', [v.seats, v.turns, v.seatAct, v.seat, names, [...A.sel]], () => seats(v));
  part('.felt', [v.zones, v.sum, v.over, v.hand?.any, names, [...A.sel]], () => felt(v));
  part('.me', [v.status, v.say, v.buttons, v.num, v.hand, v.mine, v.seat, v.turns, v.clock?.end, v.seats[v.seat], v.seatAct, names, A.sort, [...A.sel]], () => mePart(v));
  part('.log', [v.log, names], () => [...v.log].reverse().map(t => h('p', null, say(t))));
  $('.table').classList.toggle('many', v.seats.length > 6);
  $('.me').classList.toggle('up', v.turns.includes(v.seat));
  fit();
  glide(before, v);
}
function part(q, key, build) {
  const k = JSON.stringify(key);
  if (A.memo[q] === k) return;
  A.memo[q] = k;
  const box = $('.table>' + q), f = box.contains(document.activeElement) ? document.activeElement : null, tag = f && (f.dataset.f || f.dataset.c), y = box.scrollTop;
  box.replaceChildren(...[build()].flat(3).filter(Boolean));
  if (tag) $$('[data-f],[data-c]', box).find(e => (e.dataset.f || e.dataset.c) === tag)?.focus({ preventScroll: true });
  box.scrollTop = y;
}
const redraw = () => draw();

function topBar(v) {
  const g = gameById(v.id);
  return [
    h('button.btn.plain', { 'data-f': 'leave', onclick: leave }, isHost() ? 'Close' : 'Leave'),
    h('h1', null, g.name), A.room.code && h('span.room-code', { title: 'Table code' }, A.room.code), h('span.sp'),
    h('button.btn.plain', { 'data-f': 'rules', onclick: () => showRules(v.id) }, 'Rules'),
    h('button.btn.plain', { 'data-f': 'says', 'aria-expanded': String(A.says), onclick: () => { A.says = !A.says; redraw(); } }, 'Say'),
    isHost() && h('button.btn.plain', { 'data-f': 'end', onclick: () => ask('Change the game?', 'This hand ends now and everyone goes back to the waiting room.', 'End this game', () => send({ t: 'stop' })) }, 'New game'),
    A.says && h('div.says', null, SAYS.map((t, i) => h('button', { onclick: () => { A.says = false; send({ t: 'say', i }); redraw(); } }, t))),
  ];
}
function act(b, extra = {}) {
  const go = () => send({ t: 'act', a: b.a, v: b.v, cards: b.min ? [...A.sel] : undefined, ...extra });
  if (b.sure) return ask(b.label + '?', 'Every card goes back in the deck, for everyone.', b.label, go);
  go();
}
const picked = b => { const n = A.sel.size; return !b.min || n >= b.min && n <= (b.max || 99) && (!b.ok || [...A.sel].every(c => b.ok.includes(c))) && (b.ok || !A.view.hand?.any || [...A.sel].every(c => A.view.hand.cards.includes(c))); };
const most = v => v.hand?.any ? 99 : Math.max(1, ...v.buttons.map(b => b.max || 1), ...v.zones.map(z => z.max || 1));

function tap(c) {
  const v = A.view, main = v.buttons.find(b => b.main && b.min);
  if (most(v) === 1) {
    if (A.sel.has(c)) { if (main && picked(main)) return act(main); A.sel.clear(); } else { A.sel.clear(); A.sel.add(c); }
  } else A.sel.has(c) ? A.sel.delete(c) : A.sel.add(c);
  redraw();
}

function seats(v) {
  const n = v.seats.length, order = v.seat < 0 ? v.seats.map((_, i) => i) : Array.from({ length: n - 1 }, (_, k) => (v.seat + 1 + k) % n);
  return order.map(i => {
    const s = v.seats[i], m = A.room.members.find(x => x.id === A.room.seats[i]) || {}, can = v.seatAct && v.seatAct.to.includes(i);
    const ready = can && A.sel.size >= v.seatAct.min && (!v.seatAct.only || [...A.sel].every(c => v.seatAct.only.includes(c)));
    const state = m.bot ? 'House' : !m.on ? 'Reconnecting' : m.away ? 'Away' : null;
    return h((ready ? 'button' : 'div') + '.seat', {
      'data-s': String(i), class: (v.turns.includes(i) ? 'up ' : '') + (s.dim ? 'dim ' : '') + (s.grid ? 'g ' : '') + (m.bot ? 'bot' : ''),
      onclick: ready ? () => send({ t: 'act', a: v.seatAct.a, to: i, cards: [...A.sel] }) : null,
      'aria-label': ready ? `${v.seatAct.label} ${m.name}` : null,
    },
      h('div.nm', null, h('b', null, m.name || 'Empty'), s.n !== undefined && h('span.ct', { title: `${s.n} cards`, 'aria-label': `${s.n} cards` }, s.n)),
      h('div.ln', null, s.score !== undefined && h('span.sc', null, Number(s.score).toLocaleString('en-US'), h('i', null, ' ' + (v.scoreName || 'pts'))), s.note && h('span.nt', null, say(s.note)), s.tag && h('span.tg', null, s.tag), state && h('span.nt', { class: m.bot ? 'hs' : 'st' }, state)),
      s.hands?.length ? h('div.ms', null, s.hands.map(x => h('div', null, x.map(mini)))) : null,
      s.grid && h('div.gr', null, s.grid.map(mini)));
  });
}

function felt(v) {
  const kids = [];
  if (v.sum) kids.push(sumUp(v));
  const zs = v.sum ? v.zones.filter(z => z.keep) : v.zones;
  if (zs.length) kids.push(h('div.zones', null, zs.map(z => zone(v, z))));
  return kids;
}
function zone(v, z) {
  const canAct = z.act && (!z.min || A.sel.size >= z.min);
  const cls = [z.trick && 'trick', z.meld && 'meld', z.small && 'small', z.wide && 'wide', z.trick && z.cards.length > 5 && 'lots', z.hot && 'hot', z.flat && 'flat'].filter(Boolean).join(' ');
  const face = c => z.sel ? card(c, { class: A.sel.has(c) ? 'on' : '', 'aria-pressed': String(A.sel.has(c)), onclick: () => tap(c) }, 'button') : card(c);
  let body;
  if (z.big !== undefined) body = h('div.big', null, z.big);
  else if (z.back) body = z.n ? h('div.stack', null, card('?', { 'data-c': null })) : h('div.none');
  else {
    const cs = z.cards || [];
    body = h('div.cs', null, cs.map((c, i) => {
      const who = z.by && (z.trick || z.pile || z.wide) && z.by[z.trick && z.by.length === 1 ? 0 : i];
      return z.trick || z.pile && who >= 0 && z.by ? h('div.pl', { class: z.win === (z.by || [])[i] ? 'win' : '' }, face(c), who >= 0 && (z.trick && z.by.length === 1 && i ? null : h('span', null, nameAt(who)))) : face(c);
    }), z.slots ? Array.from({ length: z.slots - cs.length }, () => h('div.none')) : !cs.length && z.pile ? h('div.none') : null);
  }
  const label = z.label && h('span.lab', null, say(z.label) + (z.n !== undefined ? `: ${z.n}` : ''));
  return h((canAct ? 'button' : 'div') + '.zone', { class: cls, 'data-z': z.k, 'data-f': canAct ? 'z-' + z.k : null, onclick: canAct ? () => act({ a: z.act, v: z.v, min: z.min }) : null },
    body, z.suit && h('div.called', { class: 'HD'.includes(z.suit) ? 'red' : '' }, icon(z.suit), 'was called'), label);
}
function sumUp(v) {
  const s = v.sum, over = v.over, host = isHost(), won = over ? over.win.map(nameAt) : [];
  const names = won.length > 2 ? `${won.slice(0, -1).join(', ')} and ${won.at(-1)}` : won.join(' and ');
  return h('div.sumup', { role: 'status' },
    h('h2', null, over ? `${names} ${won.length > 1 ? 'tie for the win' : 'wins'}` : say(s.title)),
    over && A.note && h('p.note', null, A.note), over && h('p', null, say(s.title)), s.note && h('p', null, say(s.note)),
    h('div.row', null, over
      ? host ? [h('button.btn.main', { 'data-f': 'again', onclick: () => send({ t: 'start' }) }, 'Play again'), h('button.btn', { 'data-f': 'other', onclick: () => send({ t: 'stop' }) }, 'Pick another game')] : h('p', null, 'Waiting for the host to start the next one')
      : host ? h('button.btn.main', { 'data-f': 'next', onclick: () => send({ t: 'skip' }) }, 'Next hand') : h('p', null, 'Next hand is coming up')),
    s.board && h('div.mb', null, s.board.map(mini)),
    h('table', null, h('thead', null, h('tr', null, h('th', null, h('span.sr', null, 'Player')), s.cards && h('th', null, h('span.sr', null, 'Cards')), s.heads.map(x => h('th', { scope: 'col' }, x)))),
      h('tbody', null, s.rows.map(([i, ...cells]) => h('tr', { class: over && over.win.includes(i) ? 'w' : '' }, h('td', null, nameAt(i)), s.cards && h('td', null, h('div.cs', null, (s.cards[i] || []).map(mini))), cells.map(c => h('td', null, typeof c === 'number' ? c.toLocaleString('en-US') : c)))))));
}

function mePart(v) {
  const me = A.room.members.find(m => m.id === A.me) || {}, s = v.seats[v.seat], out = [];
  if (A.link === 'lost') out.push(h('div.banner', { role: 'status' }, 'Lost the host. Reconnecting'));
  if (me.away) out.push(h('div.banner', null, 'You were gone a while, so the house is playing your cards.', h('button.btn.small', { onclick: () => send({ t: 'back' }) }, 'I’m back')));
  if (!v.sum) out.push(h('div.stat', null, h('strong', null, say(v.status)), v.say && h('span', null, say(v.say))));
  else if (v.hand?.cards.length) out.push(h('div.stat', null, h('span', null, 'Your hand')));
  if (v.clock) {
    const bar = h('i'), left = Math.max(0, v.clock.end - performance.now());
    bar.animate([{ transform: `scaleX(${Math.min(1, left / v.clock.of)})` }, { transform: 'scaleX(0)' }], { duration: left, fill: 'forwards' });
    out.push(h('div.clock', { 'aria-hidden': 'true' }, bar));
  }
  const shown = v.hand?.any ? v.buttons.filter(b => !b.off && picked(b)) : v.buttons;      // the open table has too many to show at once
  if (shown.length || v.num) out.push(h('div.acts', null, v.num && number(v), shown.map(b => h('button.btn', {
    class: (b.main ? 'main ' : '') + (b.suit ? 'suit ' + ('HD'.includes(b.suit) ? 'red' : '') : ''), 'data-f': b.a + (b.v ?? ''), disabled: !!b.off || !picked(b),
    'aria-label': b.suit ? SUIT[b.suit] : null, onclick: () => act(b),
  }, b.suit ? icon(b.suit) : b.label))));
  if (v.mine) out.push(h('div.mygrid', null, v.mine.cards.map((c, i) => {
    const can = v.mine.act && (v.mine.only !== 'down' || c[0] === '?');
    return card(c, can ? { onclick: () => send({ t: 'act', a: v.mine.act, v: i }) } : {}, can ? 'button' : 'div');
  })));
  if (v.hand && v.seat >= 0) {
    const main = v.buttons.find(b => b.main && b.ok), cards = v.hand.sort ? (A.sort === 'suit' ? bySuit : byRank)(v.hand.cards) : v.hand.cards;
    out.push(h('div.hand', { class: v.hand.dim ? 'dim' : '' }, cards.map(c => v.hand.look ? card(c) : card(c, {
      class: [A.sel.has(c) && 'on', main && !v.hand.any && !main.ok.includes(c) && 'no', v.hand.fresh?.includes(c) && 'fresh', v.hand.hint?.includes(c) && 'hint'].filter(Boolean).join(' '),
      'aria-pressed': String(A.sel.has(c)), onclick: () => tap(c),
    }, 'button'))));
  }
  out.push(h('div.mine-line', null, v.seat < 0 ? 'You’re watching. You’ll be dealt in next game.' : [
    h('b', null, me.name), s.score !== undefined && h('span', null, `${Number(s.score).toLocaleString('en-US')} ${v.scoreName || 'pts'}`), s.tag && h('span', null, s.tag), s.note && h('span', null, say(s.note)),
    v.hand?.sort && v.hand.cards.length > 2 && h('button.btn', { 'data-f': 'sort', onclick: () => { A.sort = A.sort === 'suit' ? 'rank' : 'suit'; redraw(); } }, A.sort === 'suit' ? 'Sort by rank' : 'Sort by suit'),
  ]));
  return out;
}
function number(v) {
  const n = v.num, go = h('button.btn', { 'data-f': 'num', class: v.buttons.some(b => b.main) ? '' : 'main', onclick: () => send({ t: 'act', a: n.a, n: A.num.v }) });
  const slide = h('input', { type: 'range', 'data-f': 'range', 'aria-label': n.label, min: String(n.min), max: String(n.max), step: '1', value: String(A.num.v), oninput: () => {
    const raw = +slide.value;
    put(raw >= n.max ? n.max : raw <= n.min ? n.min : Math.max(n.min, Math.min(n.max, Math.round(raw / n.step) * n.step)));
  } });
  const put = x => { A.num.v = x; go.textContent = `${n.label} ${x.toLocaleString('en-US')}`; };
  put(A.num.v);
  return h('div.num', null, n.quick.map(([x, t]) => h('button.btn.small', { 'data-f': 'q' + t, onclick: () => { put(x); slide.value = x; } }, t)), n.max > n.min && slide, go);
}

// Lay the hand out in as few rows as keep every card tappable.
function fit() {
  const box = $('.hand');
  if (!box) return;
  const cards = $$('.card', box), n = cards.length;
  if (!n) return;
  const cw = cards[0].offsetWidth, W = box.clientWidth, least = Math.max(27, cw * 0.4);
  const per = Math.max(1, Math.floor((W - cw) / least) + 1), rows = Math.ceil(n / per), each = Math.ceil(n / rows);
  const step = each > 1 ? Math.min(cw + 6, (W - cw) / (each - 1)) : cw;
  box.style.setProperty('--step', step + 'px');
  if (box.dataset.rows === rows + '/' + each) return;
  box.dataset.rows = rows + '/' + each;
  const f = document.activeElement;
  box.replaceChildren(...Array.from({ length: rows }, (_, r) => h('div.rw', null, cards.slice(r * each, (r + 1) * each))));
  if (cards.includes(f)) f.focus({ preventScroll: true });
}
addEventListener('resize', () => { if (A.screen === 'table') fit(); });

// Slide cards from where they were, or from whoever played them.
function glide(before, v) {
  if (calm.matches || document.hidden) return;
  const from = el => {
    const z = el.closest('.zone'), k = z && v.zones.find(x => x.k === z.dataset.z);
    const who = k ? k.by?.[(k.cards || []).indexOf(el.dataset.c)] ?? k.by?.[0] ?? k.from : undefined;
    const src = who >= 0 ? (who === v.seat ? $('.mine-line') : $(`[data-s="${who}"]`)) : $('[data-z="draw"]') || $('.felt');
    return src?.getBoundingClientRect();
  };
  let k = 0;
  for (const el of $$('.table [data-c]')) {
    const now = el.getBoundingClientRect(), old = before.get(el.dataset.c), a = old || from(el);
    if (!a) continue;
    const dx = a.left + a.width / 2 - now.left - now.width / 2, dy = a.top + a.height / 2 - now.top - now.height / 2;
    if (Math.abs(dx) + Math.abs(dy) < 6) continue;
    el.animate([{ transform: `translate(${dx}px,${dy}px)`, ...(old ? {} : { opacity: 0.3 }) }, { transform: 'none', opacity: 1 }],
      { duration: 260, delay: old ? 0 : Math.min(k++ * 28, 400), easing: 'cubic-bezier(.2,.9,.3,1)', fill: 'backwards' });
  }
}
addEventListener('keydown', e => { if (e.key === 'Escape' && A.says) { A.says = false; redraw(); } });
addEventListener('beforeunload', e => { if (A.host && A.room?.members.some(m => !m.bot && !m.host && m.on)) e.preventDefault(); });

// ---------- start ----------
addEventListener('DOMContentLoaded', () => {
  const saved = store(sessionStorage, 'deal.host'), guest = store(sessionStorage, 'deal.guest'), code = location.hash.slice(1).toUpperCase();
  if (saved) return openTable(null, saved);
  if (guest && guest === code) return joinTable(guest);
  A.invited = CODE.test(code) ? code : null;
  drawHome();
  list.watch(true);
});
addEventListener('hashchange', () => { const c = location.hash.slice(1).toUpperCase(); if (A.screen === 'home' && CODE.test(c)) { A.invited = c; drawHome(); } });
