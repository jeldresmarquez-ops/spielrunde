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
