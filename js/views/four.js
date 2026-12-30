import { COLS, ROWS, winLine } from '../rules/four.js';
import { ease, nextTo, strike, tween, wait } from './kit.js';
export function four(el, { side, play }) {
  const spots = []; for (let r = ROWS - 1; r >= 0; r--) for (let c = 0; c < COLS; c++) spots.push(c + r * COLS);
  el.innerHTML = `<div class="board four">${spots.map(i => `<div class="hole" data-h="${i}" style="grid-column:${i % COLS + 1};grid-row:${ROWS - Math.floor(i / COLS)}"></div>`).join('')}${Array.from({ length: COLS }, (_, c) => `<button class="col" data-col="${c}" style="grid-column:${c + 1}"><i class="disc ${side ? 'yellow' : 'red'}"></i></button>`).join('')}</div>`;
  const hole = i => el.querySelector(`[data-h="${i}"]`), cols = [...el.querySelectorAll('.col')], board = el.firstChild;
  cols.forEach((b, c) => { b.onclick = () => play(c); });
  const show = s => { const win = winLine(s) || []; s.cells.forEach((w, i) => { hole(i).innerHTML = w < 0 ? '' : `<i class="disc ${w ? 'yellow' : 'red'}${win.includes(i) ? ' win' : ''}${i === s.last ? ' last' : ''}" style="--i:${win.indexOf(i)}"></i>`; }); };
  return { show, turn: (s, on) => { board.classList.toggle('active', on); cols.forEach((b, c) => { const full = s.cells[c + 35] >= 0; b.disabled = !on || full; b.setAttribute('aria-label', `Spalte ${c + 1}${full ? ', voll' : ''}`); }); },
    async move(p, m, n) {
      show(n); const d = hole(n.last).firstChild, rows = ROWS - Math.floor(n.last / COLS), step = board.clientHeight / ROWS; d.classList.remove('win');
      await tween(260 + rows * 75, k => { d.style.transform = `translateY(${-(1 - k) * rows * step}px)`; }, ease.bounce);
      nextTo(board, 'thud'); show(n); const w = winLine(n); if (w) { await wait(150); strike(board, hole(Math.min(...w)), hole(Math.max(...w))); } await wait(w ? 900 : 120);
    } };
}
