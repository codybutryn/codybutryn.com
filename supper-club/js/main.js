import { CODE } from './net.js';
import { FACTS } from './facts.js';
import { FOLKS, folk } from './folks.js';
import { GAMES } from './games.js';
import { esc, blank } from './text.js';

const $ = (s, el = document) => el.querySelector(s), root = $('#app'), door = $('#door');
const get = (k, or) => { try { return JSON.parse(localStorage.getItem(k)) ?? or; } catch { return or; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private window */ } };

async function tv() {
  door.remove(); root.hidden = false;
  const [{ TV }, sound] = await Promise.all([import('./tv.js'), import('./sound.js')]);
  sound.wake();
  window.club = new TV(root);
}
async function phone(code, name) {
  door.remove(); root.hidden = false;
  put('sc-name', name);
  const { Phone } = await import('./phone.js'), want = get('sc-folk', null);
  history.replaceState(null, '', `#${code}`);
  new Phone(root, code, name, want ?? undefined);
}

// ---------- today's fish story, for one ----------
const DAY = 864e5, today = Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / DAY);
function daily() {
  const box = $('#daily'), s = { day: 0, streak: 0, best: 0, right: 0, played: 0, ...get('sc-daily', {}) };
  // adding facts changes the order, so anyone who has played today keeps the question they answered
  const fact = (s.day === today && FACTS.find(f => s.q ? f[1] === s.q : [f[2], ...f[4]].includes(s.pick))) || FACTS[(today * 37) % FACTS.length];
  // same order for everybody, all day
  let seed = today * 7919;
  const opts = [fact[2], ...fact[4]].map(t => [((seed = (seed * 1103515245 + 12345) % 2147483648) >> 8) % 1000, t]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  const draw = () => {
    const done = s.day === today, live = s.streak && s.day >= today - 1 ? s.streak : 0;
    box.innerHTML = `<p class="topic">${fact[0]}</p><p class="q">${blank(fact[1])}</p><div class="opts">${opts.map((o, i) => `<button data-o="${i}" ${done ? 'disabled' : ''} class="${done ? (o === fact[2] ? 'right' : o === s.pick ? 'wrong' : '') : ''}">${esc(o.toUpperCase())}</button>`).join('')}</div>
      <p class="note" role="status">${done ? `${s.pick === fact[2] ? 'You got it.' : `It was “${esc(fact[2])}.”`} ${live > 1 ? `${live} days in a row. ` : ''}${s.right} right out of ${s.played}. A new one shows up tomorrow.` : live ? `You’re on a ${live}-day run.` : 'One is true. Three are lies.'}</p>`;
  };
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-o]');
    if (!b || s.day === today) return;
    s.pick = opts[+b.dataset.o]; s.q = fact[1];
    s.streak = s.day === today - 1 ? s.streak + 1 : 1;
    s.day = today; s.played++; s.best = Math.max(s.best, s.streak);
    if (s.pick === fact[2]) s.right++;
    put('sc-daily', s);
    draw();
  });
  draw();
}

// ---------- the front door ----------
const code = $('#code'), name = $('#name'), say = $('#say');
name.value = get('sc-name', '');
$('#cast').innerHTML = FOLKS.map((_, i) => folk(i)).join('');
$('#games').innerHTML = GAMES.map(g => `<li data-mat="${g.color}">${folk(g.art)}<h3>${g.name}</h3><p>${g.pitch}</p><small>${g.min === 1 ? 'Any number' : `${g.min} or more`}, about ${g.mins} minutes</small></li>`).join('');
code.addEventListener('input', () => { code.value = code.value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4); });
$('#join').addEventListener('submit', e => {
  e.preventDefault();
  say.textContent = !CODE.test(code.value) ? 'The code is the four letters on the TV.' : !name.value.trim() ? 'Put in a name so people know who to blame.' : '';
  if (!say.textContent) phone(code.value, name.value.trim()); else (CODE.test(code.value) ? name : code).focus();
});
$('#host').addEventListener('click', tv);
daily();

const want = decodeURIComponent(location.hash.slice(1)).toUpperCase();
if (CODE.test(want)) { code.value = want; document.body.classList.add('invited'); name.focus(); }
let room = null;
try { room = JSON.parse(sessionStorage.getItem('sc-room')); } catch { /* none */ }
if (room && !CODE.test(want)) tv();
