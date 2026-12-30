import { COLS, ROWS, winLine } from './four-rules.js';

// Zeichnet das Brett neu. opts: { active, onMove, animate }
export function drawFour(el, s, { active, onMove, animate }) {
  const win = winLine(s) || [];
  const cells = [];
  for (let r = ROWS - 1; r >= 0; r--) for (let c = 0; c < COLS; c++) {
    const i = c + r * COLS, who = s.cells[i];
    const cls = ['disc', who === 0 ? 'red' : 'yellow', win.includes(i) && 'win', i === s.last && 'last', i === s.last && animate && 'drop'].filter(Boolean).join(' ');
    cells.push(`<div class="hole" style="grid-column:${c + 1};grid-row:${ROWS - r}">${who < 0 ? '' : `<i class="${cls}" style="--fall:${ROWS - r}"></i>`}</div>`);
  }
  const names = ['Rot', 'Gelb'];
  const cols = Array.from({ length: COLS }, (_, c) => {
    const full = s.cells[c + (ROWS - 1) * COLS] >= 0;
    const have = Array.from({ length: ROWS }, (_, r) => s.cells[c + r * COLS]).filter(x => x >= 0).map(x => names[x]).join(', ') || 'leer';
    return `<button class="col" data-col="${c}" style="grid-column:${c + 1}" ${!active || full ? 'disabled' : ''} aria-label="Spalte ${c + 1}, von unten: ${have}"></button>`;
  }).join('');
  el.className = 'board four' + (active ? ' active side-' + s.turn : '');
  el.innerHTML = cells.join('') + cols;
  el.querySelectorAll('[data-col]').forEach(b => { b.onclick = () => onMove(Number(b.dataset.col)); });
}
