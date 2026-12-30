// The relish tray: everyone at the table is one of these. Each is drawn as two
// layers, color and line, printed slightly out of register like an old placemat.
const R = '#d5402f', G = '#4f8a45', L = '#a9c65a', M = '#f2b632', W = '#fffdf6', O = '#f08a4b', P = '#f3a9a0', B = '#2d6db5', T = '#c98a4b', D = '#1c2b4a';
const eyes = (x, y, gap = 13, r = 3.2) => `<g class="eyes"><circle cx="${x - gap / 2}" cy="${y}" r="${r}" class="ink"/><circle cx="${x + gap / 2}" cy="${y}" r="${r}" class="ink"/></g>`;
const smile = (x, y, w = 11, h = 6) => `<path d="M${x - w / 2} ${y}q${w / 2} ${h} ${w} 0"/>`;
const grin = (x, y, w = 14) => `<path d="M${x - w / 2} ${y}h${w}q-1 9 -${w / 2} 9t-${w / 2} -9z" class="ink"/>`;
const legs = (x, y, gap = 16) => `<path d="M${x - gap / 2} ${y}v9h-6M${x + gap / 2} ${y}v9h6"/>`;

// `at`: how many punches on your card before this one will sit with you
export const FOLKS = [
  { name: 'Olive', f: `<ellipse cx="50" cy="50" rx="25" ry="30" fill="${L}"/><circle cx="59" cy="29" r="8.5" fill="${R}"/>`,
    l: `<ellipse cx="50" cy="50" rx="25" ry="30"/><circle cx="59" cy="29" r="8.5"/>${eyes(47, 50)}${smile(47, 58)}${legs(50, 80)}<path d="M25 54l-9 7M75 54l9-8"/>` },
  { name: 'Pickle', f: `<rect x="32" y="14" width="36" height="67" rx="18" fill="${G}" transform="rotate(8 50 48)"/>`,
    l: `<rect x="32" y="14" width="36" height="67" rx="18" transform="rotate(8 50 48)"/><path d="M46 24l3 2M60 28l2 3M40 68l3 1M55 73l3-1M62 62l2-2M43 34l-2 2"/>${eyes(50, 45)}${grin(49, 53)}${legs(47, 80)}<path d="M31 52l-11-6M68 54l11 6"/>` },
  { name: 'Radish', f: `<path d="M50 30c22 0 29 14 26 27-3 14-15 20-26 31-11-11-23-17-26-31-3-13 4-27 26-27z" fill="${R}"/><path d="M39 74c6 5 8 9 11 14 3-5 6-9 11-14-7 3-15 3-22 0z" fill="${W}"/><path d="M50 30c-14-2-18-13-14-22 9 3 13 10 14 22zM50 30c0-10 5-20 15-23 3 11-3 21-15 23z" fill="${G}"/>`,
    l: `<path d="M50 30c22 0 29 14 26 27-3 14-15 20-26 31-11-11-23-17-26-31-3-13 4-27 26-27z"/><path d="M50 30c-14-2-18-13-14-22 9 3 13 10 14 22zM50 30c0-10 5-20 15-23 3 11-3 21-15 23z"/>${eyes(50, 52)}${smile(50, 60)}<path d="M25 58l-10-5M75 58l10-5"/>` },
  { name: 'Curd', f: `<path d="M25 40l14-14 20 3 17 14-1 22-15 16-25-2-13-15z" fill="${M}"/><path d="M75 65l-15 16-25-2-13-15 1-6c14 10 34 12 53 0z" fill="${O}" opacity=".45"/>`,
    l: `<path d="M25 40l14-14 20 3 17 14-1 22-15 16-25-2-13-15z"/><path d="M36 33l5-3M66 41l3 3M31 66l4 4"/>${eyes(49, 48)}${grin(49, 56)}${legs(47, 80)}<path d="M22 55l-9 6M76 53l9-7"/>` },
  { name: 'Cherry', f: `<circle cx="48" cy="57" r="25" fill="${R}"/><path d="M53 20c8-10 20-11 29-7-6 9-17 13-29 7z" fill="${G}"/>`,
    l: `<circle cx="48" cy="57" r="25"/><path d="M48 34c0-7 1-10 5-14 8-10 20-11 29-7-6 9-17 13-29 7M42 34q6 4 12 0"/>${eyes(48, 56)}${smile(48, 64)}${legs(48, 81)}<path d="M32 46q3-6 8-7" class="lite"/>` },
  { name: 'Shrimp', f: `<path d="M30 30C46 12 78 20 80 48c2 25-19 38-39 34-6-1-7-8-1-10 14-2 20-11 18-20-3-12-15-13-24-10-8 2-10-6-4-12z" fill="${P}"/><path d="M41 72l-17-3 5 9-7 7 19-3z" fill="${R}"/>`,
    l: `<path d="M30 30C46 12 78 20 80 48c2 25-19 38-39 34-6-1-7-8-1-10 14-2 20-11 18-20-3-12-15-13-24-10-8 2-10-6-4-12z"/><path d="M41 72l-17-3 5 9-7 7 19-3M63 22c-3 6-4 10-3 16M79 42c-7 0-12 2-17 6M77 62c-6-3-11-4-17-3M62 77c-2-5-5-7-9-9"/>${eyes(42, 31, 11)}<path d="M29 33c-9-3-14-10-15-18M33 27c-4-6-5-12-3-18"/>` },
  { name: 'Onion ring', f: `<path fill-rule="evenodd" d="M50 14c23 0 37 14 37 34S73 82 50 82 13 68 13 48s14-34 37-34zm0 14c-12 0-18 5-18 11s6 11 18 11 18-5 18-11-6-11-18-11z" fill="${M}"/>`,
    l: `<path d="M50 14c23 0 37 14 37 34S73 82 50 82 13 68 13 48s14-34 37-34z"/><ellipse cx="50" cy="39" rx="18" ry="11"/>${eyes(50, 60, 15)}${smile(50, 67)}<path d="M26 30l2 2M74 28l2 2M22 56l3 1M77 56l-3 2M50 20l3 1"/>${legs(50, 82)}` },
  { name: 'Lemon', f: `<path d="M12 40h76c0 24-16 40-38 40S12 64 12 40z" fill="${M}"/><path d="M20 40h60c0 19-13 31-30 31S20 59 20 40z" fill="#fbe08a"/>`,
    l: `<path d="M12 40h76c0 24-16 40-38 40S12 64 12 40z"/><path d="M20 40c0 19 13 31 30 31s30-12 30-31"/>${eyes(50, 50, 15)}${grin(50, 57, 13)}${legs(50, 79)}<path d="M30 40q2-14 10-18M40 22l-6-1M40 22l0 6"/>` },
  { name: 'Butter', at: 3, f: `<path d="M22 38l12-13h48l-9 13z" fill="#fbe08a"/><path d="M22 38h51v32H22z" fill="${M}"/><path d="M73 38l9-13v32l-9 13z" fill="${O}" opacity=".6"/><path d="M8 70h84l-9 11H17z" fill="${B}"/>`,
    l: `<path d="M22 38l12-13h48l-9 13zM22 38v32M73 38v32M82 25v32l-9 13M8 70h84l-9 11H17z"/>${eyes(48, 49, 15)}${smile(48, 57)}` },
  { name: 'Spud', at: 6, f: `<path d="M50 20c20-2 30 14 29 32-1 20-14 30-31 29-19-1-28-14-27-31 1-17 11-28 29-30z" fill="${T}"/><path d="M20 55l9-6 8 7 9-7 9 7 8-7 9 6 7-5c1 20-13 31-31 31-19-1-28-12-28-26z" fill="#cfd8e3"/>`,
    l: `<path d="M50 20c20-2 30 14 29 32-1 20-14 30-31 29-19-1-28-14-27-31 1-17 11-28 29-30z"/><path d="M20 55l9-6 8 7 9-7 9 7 8-7 9 6 7-5M34 70l5-4M52 76l-2-7M64 68l-4-3"/>${eyes(50, 37, 14)}${smile(50, 43, 9, 5)}<path d="M41 15q4-6 9-3 5-6 10-1l-2 7H43z" fill="${W}"/>` },
  { name: 'Walleye', at: 10, f: `<path d="M8 50c12-20 42-25 62-6l20-13c-4 12-4 24 0 37L70 56C50 74 20 70 8 50z" fill="${G}"/><path d="M12 55c14 8 34 9 58 1-20 18-48 14-58-1z" fill="${M}"/><path d="M34 32l14-15 10 17z" fill="${R}"/>`,
    l: `<path d="M8 50c12-20 42-25 62-6l20-13c-4 12-4 24 0 37L70 56C50 74 20 70 8 50zM34 32l14-15 10 17M42 38q8 12 0 24M53 45l3 3M56 53l3 2M8 50l12 3"/><circle cx="27" cy="43" r="7.5" fill="${W}"/><circle cx="28" cy="43" r="3.6" class="ink"/>` },
  { name: 'Hodag', at: 15, f: `<path d="M22 44c0-16 12-24 28-24s29 8 29 25c0 21-10 36-29 36S22 65 22 44z" fill="${G}"/><path d="M26 27L14 9c-1 12 2 22 9 29zM74 27L86 9c1 12-2 22-9 29z" fill="${W}"/><path d="M36 58h29l-4 12H40z" fill="${R}"/>`,
    l: `<path d="M22 44c0-16 12-24 28-24s29 8 29 25c0 21-10 36-29 36S22 65 22 44zM26 27L14 9c-1 12 2 22 9 29M74 27L86 9c1 12-2 22-9 29M42 20l3-9 5 8 5-8 3 9"/><path d="M36 58h29l-4 12H40z"/><path d="M40 58l3 6 3-6M55 58l3 6 3-6" fill="${W}"/>${eyes(50, 43, 18, 4)}<path d="M36 34l8 4M65 34l-8 4"/>${legs(50, 81)}` },
];

export const folk = (i, cls = '') => {
  const c = FOLKS[i] || FOLKS[0];
  return `<svg class="folk ${cls}" viewBox="0 0 100 100" aria-hidden="true"><g transform="translate(2.6 2.2)">${c.f}</g><g class="line" fill="none" stroke="${D}" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${c.l}</g></svg>`;
};

// things phones can toss at the TV
export const TOSSES = [
  { name: 'Cheese curd', svg: `<path d="M8 14l8-7 11 2 6 9-4 12-13 3-9-7z" fill="${M}"/>` },
  { name: 'Cherry', svg: `<circle cx="19" cy="25" r="10" fill="${R}"/><path d="M19 15c0-6 4-9 10-10" fill="none"/>` },
  { name: 'Napkin', svg: `<path d="M6 17l8-9 7 4 8-5 5 11-6 5 2 8-12-1-8 4-3-9z" fill="${W}"/>` },
  { name: 'Fish', svg: `<path d="M4 20c6-10 17-10 23-2l8-6v16l-8-6c-6 8-17 8-23-2z" fill="${B}"/><circle cx="11" cy="18" r="1.4" fill="${D}"/>` },
].map(t => ({ ...t, svg: `<svg viewBox="0 0 40 40" aria-hidden="true" stroke="${D}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${t.svg}</svg>` }));
