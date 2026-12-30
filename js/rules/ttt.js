import { bestMove, pick } from './util.js';
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export const init = () => ({ cells: Array(9).fill(-1), turn: 0 });
export function apply(s, m) {
  if (!Number.isInteger(m) || s.cells[m] !== -1) return null;
  const cells = [...s.cells];
  cells[m] = s.turn;
  return { cells, turn: 1 - s.turn };
}
export const winLine = s => LINES.find(l => s.cells[l[0]] >= 0 && l.every(i => s.cells[i] === s.cells[l[0]])) || null;
export function result(s) {
  const l = winLine(s);
  return l ? { winner: s.cells[l[0]], why: 'three' } : s.cells.includes(-1) ? null : { winner: -1, why: 'full' };
}
const brain = { moves: s => s.cells.flatMap((c, i) => (c < 0 ? [i] : [])), apply, result, value: () => 0 };
export const bot = (s, level, r) => (r() < [.55, .2, 0][level] ? pick(brain.moves(s), r) : bestMove(brain, s, 9, r));
