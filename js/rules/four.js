import { bestMove, pick } from './util.js';
// Vier gewinnt: 7 Spalten × 6 Reihen, Feld = Spalte + 7 × Reihe (Reihe 0 ist unten). Zug = Spalte 0–6.
export const COLS = 7, ROWS = 6;
export const init = () => ({ cells: Array(42).fill(-1), turn: 0, last: -1 });
export function apply(s, col) {
  if (!Number.isInteger(col) || col < 0 || col >= COLS) return null;
  for (let r = 0; r < ROWS; r++) {
    const i = col + r * COLS;
    if (s.cells[i] < 0) {
      const cells = [...s.cells];
      cells[i] = s.turn;
      return { cells, turn: 1 - s.turn, last: i };
    }
  }
  return null;
}
export function winLine(s) {
  if (s.last < 0) return null;
  const c0 = s.last % COLS, r0 = Math.floor(s.last / COLS), who = s.cells[s.last];
  for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
    const line = [s.last];
    for (const dir of [1, -1]) {
      for (let c = c0 + dc * dir, r = r0 + dr * dir; c >= 0 && c < COLS && r >= 0 && r < ROWS && s.cells[c + r * COLS] === who; c += dc * dir, r += dr * dir) line.push(c + r * COLS);
    }
    if (line.length >= 4) return line;
  }
  return null;
}
export function result(s) {
  if (winLine(s)) return { winner: 1 - s.turn, why: 'four' };
  return s.cells.every(c => c >= 0) ? { winner: -1, why: 'full' } : null;
}

const ORDER = [3, 2, 4, 1, 5, 0, 6];
const LINES = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
  const e = c + 3 * dc, f = r + 3 * dr;
  if (e < COLS && f >= 0 && f < ROWS) LINES.push([0, 1, 2, 3].map(k => c + k * dc + (r + k * dr) * COLS));
}
const brain = {
  moves: s => ORDER.filter(c => s.cells[c + 35] < 0), apply, result,
  value(s, me) {
    let v = 0;
    for (const l of LINES) {
      let a = 0, b = 0;
      for (const i of l) { if (s.cells[i] === me) a++; else if (s.cells[i] >= 0) b++; }
      if (!b) v += [0, 1, 6, 30][a]; else if (!a) v -= [0, 1, 6, 30][b];
    }
    return v;
  },
};
export const bot = (s, level, r) => (level === 0 && r() < .3 ? pick(brain.moves(s), r) : bestMove(brain, s, [2, 4, 7][level], r, [25, 4, 0][level]));
