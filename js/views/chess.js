import { inCheck, legal, name, text } from '../rules/chess.js';
import { nextTo, wait } from './kit.js';

const BASE = '<path d="M11.5 35.2h22c1 0 1.7.8 1.7 1.7v2.9H9.8v-2.9c0-1 .7-1.7 1.7-1.7z"/>';
const SHAPES = {
  p: `<path d="M22.5 10.2a5.4 5.4 0 0 0-3.3 9.7c-2.2 1-3.4 2.4-3.7 4.1h4.3c-.3 4.700-2.300 8.200-6 11.200h17.400c-3.700-3-5.700-6.500-6-11.200h4.300c-.3-1.700-1.500-3.100-3.700-4.100a5.400 5.400 0 0 0-3.300-9.700z"/>${BASE}`,
  r: `<path d="M11.500 9h5v3.500h3.500V9h5v3.500h3.500V9h5v8l-3.500 3v11.700l3 3.500h-21l3-3.500V20l-3.500-3z"/><path class="line" d="M15.500 20h14M15.500 31.500h14"/>${BASE}`,
  n: `<path d="M13.500 35.200c0-7.200 7.600-9.700 8.300-15.200-1.900 2.200-4.200 3-6.300 4-1.300 2.200-3.800 2.400-5.300.4-1-1.300-.8-2.700.1-4.100 2-3 2.600-7.400 6.400-9.700l.3-4.400 3.900 3.300c8.300.2 12.600 7.200 12.600 16 0 3.900-.5 6.700-1.200 9.700z"/><circle class="dot" cx="17.600" cy="14.800" r="1.300"/><path class="line" d="M25.500 13c3 3 4.200 7.500 4.100 13"/>${BASE}`,
  b: `<circle cx="22.500" cy="8" r="2.600"/><path d="M22.500 10.800c-5.200 3.700-8 7.700-8 12 0 2.900 1.500 5 3.600 6.500l-2.600 5.900h14l-2.600-5.900c2.100-1.500 3.600-3.600 3.600-6.500 0-4.300-2.800-8.300-8-12z"/><path class="line" d="M22.500 16v7.500M18.800 19.500h7.400M17.500 29.300h10"/>${BASE}`,
  q: `<path d="M8.500 14.500 13 30l-.7 5.200h20.400L32 30l4.500-15.500-7.200 8.300-1.600-12.300-5.200 11-5.200-11-1.600 12.300z"/><circle cx="8.300" cy="13" r="2.400"/><circle cx="17" cy="9" r="2.400"/><circle cx="28" cy="9" r="2.400"/><circle cx="36.700" cy="13" r="2.400"/><path class="line" d="M13 30h19"/>${BASE}`,
  k: `<path class="cross" d="M22.500 4v9M18.800 7.200h7.400"/><path d="M22.500 12.500c-2.700 0-4.300 1.900-4.300 4.400-3.600-2.600-10.200-1.500-10.200 4.600 0 3.800 3 6 4.700 8.500l-.4 5.200h20.400l-.4-5.200c1.700-2.500 4.700-4.700 4.700-8.500 0-6.100-6.600-7.200-10.200-4.600 0-2.500-1.600-4.400-4.300-4.400z"/><path class="line" d="M22.500 17.500V30M12.700 30h19.600"/>${BASE}`,
};
export const piece = (t, side) => `<svg class="pc ${side ? 'black' : 'white'}" viewBox="0 0 45 45" aria-hidden="true">${SHAPES[t]}</svg>`;
const WORDS = { p: 'Bauer', r: 'Turm', n: 'Springer', b: 'Läufer', q: 'Dame', k: 'König' };
const isWhite = p => p === p.toUpperCase();

// Zeichnet das Brett neu. opts: { active, side, onMove, animate }
function draw(el, s, { active = false, side, onMove, animate = false, taken = '' }) {
  let picked = -1;
  el.className = 'board chess' + (active ? ' active' : '');

  const paint = moving => {
    const moves = legal(s), targets = new Set(moves.filter(m => m[0] === picked).map(m => m[1]));
    const danger = inCheck(s) ? s.board.indexOf(s.turn ? 'k' : 'K') : -1;
    el.innerHTML = Array.from({ length: 64 }, (_, n) => {
      const i = side ? 63 - n : n, x = i % 8, y = i >> 3, p = s.board[i];
      const cls = ['sq', (x + y) % 2 && 'dark', s.last?.includes(i) && 'last', i === picked && 'picked', i === danger && 'danger',
        targets.has(i) && (p === '.' && !(i === s.ep && s.board[picked].toLowerCase() === 'p') ? 'go' : 'take')].filter(Boolean).join(' ');
      const says = name(i) + (p === '.' ? '' : ` ${WORDS[p.toLowerCase()]} ${isWhite(p) ? 'weiß' : 'schwarz'}`) + (targets.has(i) ? ', möglicher Zug' : '');
      let shift = '';
      if (moving && s.last && s.last[1] === i) {
        const f = s.last[0], d = side ? -1 : 1;
        shift = ` class="slide" style="--dx:${(f % 8 - x) * 108.7 * d}%;--dy:${((f >> 3) - y) * 108.7 * d}%"`;
      }
      return `<button class="${cls}" data-i="${i}" aria-label="${says}">${n % 8 === 0 ? `<b class="rank">${8 - y}</b>` : ''}${n > 55 ? `<b class="file">${'abcdefgh'[x]}</b>` : ''}${p === '.' ? '' : `<span${shift}>${piece(p.toLowerCase(), isWhite(p) ? 0 : 1)}</span>`}${i === danger ? '<u class="sweat"><i></i><i></i><i></i></u>' : ''}${moving && taken && s.last[1] === i ? `<span class="taken">${piece(taken.toLowerCase(), isWhite(taken) ? 0 : 1)}</span>` : ''}</button>`;
    }).join('');
  };

  el.onclick = e => {
    const sq = e.target.closest('[data-i]');
    if (!sq || !active) return;
    const i = Number(sq.dataset.i);
    const hits = legal(s).filter(m => m[0] === picked && m[1] === i);
    if (hits.length === 1) return onMove(text(hits[0]));
    if (hits.length) return choose(hits);
    const p = s.board[i];
    picked = i !== picked && p !== '.' && isWhite(p) === (side === 0) ? i : -1;
    paint(false);
  };

  const choose = hits => {
    const box = document.createElement('div');
    box.className = 'promo';
    box.innerHTML = `<p>Umwandeln in</p><div>${hits.map(m => `<button data-p="${m[2]}" aria-label="${WORDS[m[2]]}">${piece(m[2], side)}</button>`).join('')}</div>`;
    box.onclick = e => {
      e.stopPropagation();
      const b = e.target.closest('[data-p]');
      if (b) onMove(text(hits.find(m => m[2] === b.dataset.p)));
      else { picked = -1; paint(false); }
    };
    el.append(box);
  };
  paint(animate);
}

export function chess(el, { side, play }) {
  const box = document.createElement('div'); el.replaceChildren(box);
  return { show: s => draw(box, s, { side }), turn: (s, on) => draw(box, s, { side, active: on, onMove: play }),
    async move(p, m, n) {
      const taken = p.board[n.last[1]] === '.' ? '' : p.board[n.last[1]];
      draw(box, n, { side, animate: true, taken });
      await wait(taken ? 520 : 400); if (inCheck(n)) { nextTo(box, 'thud'); await wait(250); }
    } };
}
