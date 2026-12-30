import { bestMove, pick } from './util.js';
// Felder 0–5 gehören Seite 0, 6 ist ihr Speicher; 7–12 Seite 1, 13 ihr Speicher.
export const init = () => ({ pits: Array.from({ length: 14 }, (_, i) => (i % 7 === 6 ? 0 : 4)), turn: 0 });
const sum = (p, side) => p.slice(side * 7, side * 7 + 6).reduce((a, b) => a + b, 0);
export function apply(s, m, rec) {
  if (!Number.isInteger(m) || m < s.turn * 7 || m > s.turn * 7 + 5 || !s.pits[m]) return null;
  const p = [...s.pits], store = s.turn * 7 + 6, skip = 13 - s.turn * 7;
  let n = p[m], i = m;
  p[m] = 0; rec?.push([...p]);
  while (n) { i = (i + 1) % 14; if (i === skip) continue; p[i]++; n--; rec?.push([...p]); }
  if (i !== store && Math.floor(i / 7) === s.turn && p[i] === 1 && p[12 - i]) { p[store] += 1 + p[12 - i]; p[i] = p[12 - i] = 0; rec?.push([...p]); }
  if (!sum(p, 0) || !sum(p, 1)) {
    for (const side of [0, 1]) { p[side * 7 + 6] += sum(p, side); p.fill(0, side * 7, side * 7 + 6); }
    rec?.push([...p]);
  }
  return { pits: p, turn: i === store ? s.turn : 1 - s.turn };
}
// Mehr als die Hälfte der 48 Steine kann niemand mehr einholen.
export const result = ({ pits: p }) => (p[6] <= 24 && p[13] <= 24 && sum(p, 0) + sum(p, 1) ? null : { winner: p[6] === p[13] ? -1 : p[6] > p[13] ? 0 : 1, why: 'stones' });
export const tally = (s, side) => `${s.pits[side * 7 + 6]} ${s.pits[side * 7 + 6] === 1 ? 'Stein' : 'Steine'}`;
const brain = { moves: s => [5, 4, 3, 2, 1, 0].map(i => i + s.turn * 7).filter(i => s.pits[i]), apply, result, value: (s, me) => s.pits[me * 7 + 6] - s.pits[13 - me * 7] };
export const bot = (s, level, r) => (r() < [.5, .1, 0][level] ? pick(brain.moves(s), r) : bestMove(brain, s, [1, 3, 8][level], r));
