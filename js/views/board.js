// Brettspiele aus HTML-Elementen: Tic Tac Toe, Memory, Mancala, Mensch ärgere dich nicht
import { nextTo, strike, wait } from './kit.js';
import { buzz } from '../haptic.js';
import { winLine } from '../rules/ttt.js';
import { corner, GOAL, HOME, options, spot, TRACK } from '../rules/ludo.js';
import { cardsFor } from '../rules/memory.js';
import { NAMES, PICS } from './art.js';

export function ttt(el, { play }) {
  el.innerHTML = `<div class="board ttt">${'<button class="cell"></button>'.repeat(9)}</div>`;
  const cells = [...el.querySelectorAll('.cell')];
  const mark = side => (side ? '<svg viewBox="0 0 60 60" class="mk o"><circle cx="30" cy="30" r="19"/></svg>' : '<svg viewBox="0 0 60 60" class="mk x"><path d="M13 13l34 34"/><path d="M47 13 13 47"/></svg>');
  cells.forEach((c, i) => { c.onclick = () => play(i); });
  const show = s => { const l = winLine(s) || []; cells.forEach((c, i) => {
    if (c.dataset.v !== String(s.cells[i])) { c.dataset.v = s.cells[i]; c.innerHTML = s.cells[i] < 0 ? '' : mark(s.cells[i]); }
    c.classList.toggle('win', l.includes(i)); c.setAttribute('aria-label', `Feld ${i + 1}: ${['leer', 'Kreuz', 'Kreis'][s.cells[i] + 1]}`);
  }); };
  return { show, move: async (p, m, n) => { show(n); await wait(420); const w = winLine(n); if (w) { strike(el.firstChild, cells[w[0]], cells[w[2]]); await wait(600); } }, turn: (s, on) => cells.forEach((c, i) => { c.disabled = !on || s.cells[i] >= 0; }) };
}

export function memory(el, { side, play, n: players = 2 }) {
  el.innerHTML = `<div class="board mem${players > 2 ? ' many' : ''}">${Array.from({ length: cardsFor(players) }, (_, i) => `<button class="card" style="--i:${i};--t:${(i * 37) % 9 - 4}deg"><span class="flip"><i class="bk"></i><i class="fr"></i></span></button>`).join('')}</div>`;
  const cards = [...el.querySelectorAll('.card')];
  cards.forEach((c, i) => { c.onclick = () => play(i); });
  const face = (s, i, up) => { const c = cards[i]; if (up) c.querySelector('.fr').innerHTML = PICS[s.cards[i]]; c.classList.toggle('up', up); c.setAttribute('aria-label', up ? NAMES[s.cards[i]] : `Karte ${i + 1}, verdeckt`); };
  const show = s => cards.forEach((c, i) => { face(s, i, s.owner[i] >= 0 || i === s.open); c.classList.toggle('away', s.owner[i] >= 0); });
  // Paar gefunden: Beide Karten werden groß, treffen sich in der Mitte und fliegen zum Spieler.
  const win = async (pair, me) => {
    const box = el.firstChild.getBoundingClientRect();
    const runs = pair.map((i, k) => {
      const c = cards[i], r = c.getBoundingClientRect(), dx = box.left + box.width / 2 - r.left - r.width / 2 + (k ? .42 : -.42) * r.width * 1.5, dy = box.top + box.height / 2 - r.top - r.height / 2, t = k ? 8 : -8;
      c.style.zIndex = 5;
      return c.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(1.6) rotate(${t}deg)`, offset: .3, easing: 'ease-out' }, { transform: `translate(${dx}px,${dy}px) scale(1.7) rotate(${-t / 2}deg)`, offset: .65, easing: 'ease-in' }, { transform: `translate(${dx}px,${dy + (me ? 1 : -1) * box.height * .7}px) scale(.4)`, opacity: 0 }], { duration: 1150, fill: 'forwards' });
    });
    await wait(1150); for (const i of pair) { cards[i].classList.add('away'); cards[i].style.zIndex = ''; } runs.forEach(r => r.cancel());
  };
  return { show, turn: (s, on) => cards.forEach((c, i) => { c.disabled = !on || s.owner[i] >= 0 || i === s.open; }),
    async move(p, m, n) {
      face(n, m, true); await wait(480);
      if (!n.last) return;
      const [a, b] = n.last;
      if (n.owner[m] >= 0) { await win([a, b], n.owner[m] === side); } else { await wait(650); for (const i of [a, b]) nextTo(cards[i], 'no'); await wait(420); }
      show(n); await wait(250);
    } };
}

const STONES = ['#ea4f3b', '#ffd042', '#49a9e6', '#8fd08a', '#ef8fb0', '#f0e4ca'];
export function mancala(el, { side, play }) {
  const own = side * 7, foe = 7 - own;
  const pit = (i, cls = '') => `<button class="pit ${cls}" data-p="${i}"><span class="st"></span><b></b></button>`;
  el.innerHTML = `<div class="board manc">${pit(foe + 6, 'store foe')}<div class="rows">${[0, 1, 2, 3, 4, 5].map(k => pit(foe + 5 - k) + pit(own + k, 'own')).join('')}</div>${pit(own + 6, 'store own')}</div>`;
  const at = i => el.querySelector(`[data-p="${i}"]`);
  el.querySelectorAll('.pit').forEach(b => { b.onclick = () => play(Number(b.dataset.p)); });
  let now = null;
  const put = (i, n) => {
    const b = at(i), box = b.querySelector('.st');
    while (box.children.length > n) box.lastChild.remove();
    while (box.children.length < n) { const k = box.children.length, d = document.createElement('i'), a = k * 2.4, r = Math.sqrt(k) * (i % 7 === 6 ? 9 : 10); d.style.cssText = `background:${STONES[(k + i) % 6]};left:${50 + Math.cos(a) * r}%;top:${50 + Math.sin(a) * r * (i % 7 === 6 ? 1.6 : 1)}%`; box.append(d); }
    b.querySelector('b').textContent = n; b.setAttribute('aria-label', `${i % 7 === 6 ? 'Speicher' : 'Mulde'}, ${n} Steine`);
  };
  const paint = p => { p.forEach((n, i) => { if (!now || now[i] !== n) { put(i, n); if (now && n > now[i]) nextTo(at(i), 'bump'); } }); now = [...p]; };
  return { show: s => { now = null; paint(s.pits); }, turn: (s, on) => el.querySelectorAll('.pit').forEach(b => { const i = Number(b.dataset.p); b.disabled = !on || i % 7 === 6 || i < own || i > own + 5 || !s.pits[i]; }),
    async move(p, m, n, mine, rules) { const rec = []; rules.apply(p, m, rec); nextTo(at(m), 'lift'); for (const f of rec) { paint(f); await wait(rec.length > 14 ? 130 : 190); } await wait(200); } };
}

const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };
export function ludo(el, { side, play, n = 2 }) {
  // Das Brett ist so gedreht, dass die eigene Ecke immer oben links liegt.
  const seats = [...Array(n).keys()], turns = corner(side, n), pos = q => { let [x, y] = q; for (let i = 0; i < turns; i++) [x, y] = [y, 10 - x]; return [x, y]; }, start = i => { const k = seats.find(s => corner(s, n) * 10 === i); return k === undefined ? '' : 's' + k; }, css = q => { const [x, y] = pos(q); return `left:${x / 11 * 100}%;top:${y / 11 * 100}%`; };
  const cell = (q, cls) => `<i class="fd ${cls}" style="${css(q)}"></i>`;
  el.innerHTML = `<div class="board ludo">${TRACK.map((q, i) => cell(q, start(i))).join('')}${seats.map(k => GOAL[corner(k, n)].map(q => cell(q, 's' + k)).join('') + HOME[corner(k, n)].map(q => cell(q, 'h' + k)).join('')).join('')}
    ${seats.map(k => [0, 1, 2, 3].map(i => `<button class="man m${k}" data-k="${k}" data-i="${i}" aria-label="Figur ${i + 1}"><svg viewBox="0 0 40 48"><path d="M20 46C9 46 4 43 4 39c0-4 8-8 10-18h12c2 10 10 14 10 18 0 4-5 7-16 7z"/><circle cx="20" cy="13" r="11"/></svg></button>`).join('')).join('')}
    <button class="die" aria-label="Würfeln"><span>${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<i data-n="${n}"></i>`).join('')}</span></button></div>`;
  const men = seats.map(k => [...el.querySelectorAll(`.m${k}`)]), die = el.querySelector('.die');
  const face = n => { die.dataset.v = n; die.querySelectorAll('i').forEach(p => p.classList.toggle('on', (PIPS[n] || []).includes(Number(p.dataset.n)))); if (n) die.setAttribute('aria-label', `Würfel zeigt ${n}`); };
  const place = (k, i, p) => { const [x, y] = pos(spot(corner(k, n), p, i)); men[k][i].style.left = x / 11 * 100 + '%'; men[k][i].style.top = y / 11 * 100 + '%'; men[k][i].style.zIndex = Math.round(y * 2) + 5; };
  const show = s => { s.men.forEach((a, k) => a.forEach((p, i) => place(k, i, p))); face(s.die || s.rolled || 6); };
  let auto = 0;
  die.onclick = () => play('w');
  men[side].forEach((b, i) => { b.onclick = () => play(i); });
  men.forEach((a, k) => k !== side && a.forEach(b => { b.disabled = true; b.tabIndex = -1; }));
  return { show, destroy: () => clearTimeout(auto),
    turn(s, on) {
      clearTimeout(auto);
      const can = on && s.die ? options(s) : [];
      die.disabled = !on || !!s.die; die.classList.toggle('go', on && !s.die); die.dataset.t = s.turn;
      men[side].forEach((b, i) => { b.disabled = !can.includes(i); b.classList.toggle('can', can.includes(i)); });
      if (can.length === 1) auto = setTimeout(() => play(can[0]), 450);
    },
    async move(p, m, n) {
      buzz(10);
      if (m === 'w') {
        die.dataset.t = p.turn; die.classList.add('roll');
        for (let i = 0; i < 6; i++) { face(1 + (n.rolled + i * 2 + 1) % 6); await wait(75); }
        die.classList.remove('roll'); face(n.rolled); nextTo(die, 'land'); await wait(n.die ? 250 : 650);
        return;
      }
      const k = p.turn, from = p.men[k][m], to = n.men[k][m];
      for (let q = Math.max(from + 1, 0); q <= to; q++) { place(k, m, q); nextTo(men[k][m], 'hop'); await wait(170); }
      if (n.hit >= 0) { buzz(35); nextTo(men[n.hitBy][n.hit], 'hitt'); await wait(150); place(n.hitBy, n.hit, -1); await wait(400); }
      await wait(80);
    } };
}
