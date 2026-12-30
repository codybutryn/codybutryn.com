// Names and home worlds, worked out from the design itself. Same alien, same name.
const A = ['Zib', 'Glor', 'Moo', 'Quib', 'Vex', 'Plo', 'Ondo', 'Krim', 'Boz', 'Yub', 'Snor', 'Fen', 'Dwee', 'Orlo', 'Tib', 'Wum'];
const B = ['bo', 'bit', 'nax', 'la', 'wick', 'zle', 'dee', 'mo', 'vik', 'nub', 'roo', 'lex', 'pip', 'tor'];
const TITLE = ['the Curious', 'the Early', 'the Lost', 'the Second', 'the Polite', 'the Hungry', 'the Unblinking', 'the Tall-ish', 'the Damp', 'the Punctual', 'of Aisle Nine', 'the Slightly Magnetic'];
const PLACE = ['Vell', 'Ombra', 'Tarn', 'Quill', 'Pellix', 'Low Dorn', 'Hesper', 'Nib', 'Ruune', 'Farrow', 'Ix', 'Big Sorrel'];
export function nameOf(d) {
  const h = [d.shape, d.eyes, d.gaze, d.mouth, d.top, d.arms, d.feet, d.skin, d.w, d.h, d.seed].reduce((a, v) => Math.imul(a ^ v + 11, 16777619) >>> 0, 2166136261);
  const first = A[h % A.length] + B[(h >>> 4) % B.length];
  const title = d.gaze === 1 ? 'the Drowsy' : d.gaze === 2 ? 'the Unamused' : d.arms === 3 ? 'the Helpful' : d.eyes > 4 ? 'the Watchful' : TITLE[(h >>> 9) % TITLE.length];
  return { name: `${first} ${title}`, from: `Visiting from ${PLACE[(h >>> 14) % PLACE.length]} ${1 + (h >>> 20) % 9}` };
}
