import { pick, rng } from './util.js';
const line = (x0, y0, x1, y1) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); return Array.from({ length: n }, (_, i) => [x0 + (x1 - x0) / n * i, y0 + (y1 - y0) / n * i]); };
const corners = [[0, 4], [4, 4], [4, 0], [6, 0], [6, 4], [10, 4], [10, 6], [6, 6], [6, 10], [4, 10], [4, 6], [0, 6], [0, 4]];
export const TRACK = corners.slice(1).flatMap((c, i) => line(...corners[i], ...c));
// Vier Ecken im Uhrzeigersinn; zu zweit sitzt man sich gegenüber (Ecke 0 und 2).
export const GOAL = [[1, 2, 3, 4].map(x => [x, 5]), [1, 2, 3, 4].map(y => [5, y]), [9, 8, 7, 6].map(x => [x, 5]), [9, 8, 7, 6].map(y => [5, y])];
export const HOME = [[[0.5, 0.5], [2, 0.5], [0.5, 2], [2, 2]], [[8, 0.5], [9.5, 0.5], [8, 2], [9.5, 2]], [[8, 8], [9.5, 8], [8, 9.5], [9.5, 9.5]], [[0.5, 8], [2, 8], [0.5, 9.5], [2, 9.5]]];
export const corner = (side, n) => (n === 2 ? side * 2 : side);
// Fortschritt einer Figur: -1 Haus, 0–39 Rundweg (ab eigenem Start), 40–43 Ziel
export const spot = (c, p, i) => (p < 0 ? HOME[c][i] : p > 39 ? GOAL[c][p - 40] : TRACK[(p + c * 10) % 40]);
const field = (side, p, n) => (p < 0 || p > 39 ? -1 : (p + corner(side, n) * 10) % 40);
export const init = (seed, players = 2) => ({ seed, n: 0, men: Array.from({ length: players }, () => [0, -1, -1, -1]), die: 0, tries: 0, turn: 0 });
export function options(s) {
  const mine = s.men[s.turn];
  return [0, 1, 2, 3].filter(i => {
    if (mine[i] < 0 && s.die !== 6) return false;
    const to = mine[i] < 0 ? 0 : mine[i] + s.die;
    return to < 44 && !mine.includes(to);
  });
}
export function apply(s, m) {
  if (m === 'w') {
    if (s.die) return null;
    const n = { ...s, n: s.n + 1, die: 1 + Math.floor(rng(s.seed + s.n * 7919)() * 6), rolled: 0 };
    n.rolled = n.die;
    if (options(n).length) return n;
    // Steht nichts auf dem Rundweg, darf man dreimal würfeln.
    const stuck = s.men[s.turn].every(p => p < 0 || p > 39);
    n.die = 0;
    if (n.rolled === 6 || (stuck && s.tries < 2)) n.tries = n.rolled === 6 ? 0 : s.tries + 1;
    else { n.turn = (s.turn + 1) % s.men.length; n.tries = 0; }
    return n;
  }
  if (!s.die || !options(s).includes(m)) return null;
  const men = s.men.map(a => [...a]), from = men[s.turn][m], to = from < 0 ? 0 : from + s.die;
  men[s.turn][m] = to;
  let hit = -1, hitBy = -1; const all = men.length, at = field(s.turn, to, all);
  if (at >= 0) for (let k = 0; k < all; k++) if (k !== s.turn) { const i = men[k].findIndex(p => field(k, p, all) === at); if (i >= 0) { hit = i; hitBy = k; men[k][i] = -1; } }
  return { ...s, men, die: 0, tries: 0, hit, hitBy, turn: s.die === 6 ? s.turn : (s.turn + 1) % all };
}
export const result = s => { const w = s.men.findIndex(a => a.every(p => p > 39)); return w < 0 ? null : { winner: w, why: 'home' }; };
export const tally = (s, side) => `${s.men[side].filter(p => p > 39).length} von 4 im Ziel`;
export function bot(s, level, r) {
  if (!s.die) return 'w';
  const list = options(s), mine = s.men[s.turn], all = s.men.length, foe = s.men.flatMap((a, k) => (k === s.turn ? [] : a.map(p => ({ p, f: field(k, p, all) })).filter(q => q.f >= 0)));
  if (r() < [.7, .2, 0][level]) return pick(list, r);
  const danger = p => (p < 0 || p > 39 ? 0 : foe.filter(q => { const d = (field(s.turn, p, all) - q.f + 40) % 40; return d > 0 && d <= 6; }).length);
  const worth = i => {
    const from = mine[i], to = from < 0 ? 0 : from + s.die;
    const hit = to < 40 && foe.find(q => q.f === field(s.turn, to, all))?.p;
    return (hit === undefined || hit === false ? 0 : 40 + hit) + (from < 0 ? 25 : 0) + (to > 39 && from < 40 ? 22 : 0) + (danger(from) - danger(to)) * (8 + from / 3) + from / 10;
  };
  return list.sort((a, b) => worth(b) - worth(a))[0];
}
