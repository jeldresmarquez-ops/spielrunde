import { bestMove, pick } from './util.js';
// Dame auf 8 × 8: Schlagen ist Pflicht, Steine ziehen und schlagen vorwärts, Damen fliegen.
// Felder 0–63 von oben links. Zug = von * 64 + nach. b: 0 leer, 1/2 Stein Seite 0/1, 3/4 Dame. must = dieser Stein schlägt weiter.
export const init = () => ({ b: Array.from({ length: 64 }, (_, i) => { const y = i >> 3; return (i % 8 + y) % 2 === 0 || y === 3 || y === 4 ? 0 : y < 3 ? 2 : 1; }), turn: 0, must: -1, calm: 0 });
const own = (p, side) => p > 0 && (p - 1) % 2 === side, WAYS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
// Alle Züge eines Steins: [nach, geschlagen oder -1]
function from(b, i, side, hits) {
  const out = [], king = b[i] > 2, x0 = i % 8, y0 = i >> 3;
  for (const [dx, dy] of WAYS) {
    if (!king && dy !== (side ? 1 : -1)) continue;
    let x = x0 + dx, y = y0 + dy, over = -1;
    for (let n = 1; x >= 0 && y >= 0 && x < 8 && y < 8; n++, x += dx, y += dy) {
      const c = y * 8 + x;
      if (!b[c]) { if (over >= 0 || !hits) out.push([c, over]); if (!king) break; }
      else { if (!hits || over >= 0 || own(b[c], side)) break; if (!king && n > 1) break; over = c; }
    }
  }
  return out;
}
export function options(s) {
  const men = s.must >= 0 ? [s.must] : s.b.flatMap((p, i) => (own(p, s.turn) ? [i] : []));
  const list = hits => men.flatMap(i => from(s.b, i, s.turn, hits).map(([to, over]) => ({ i, to, over })));
  const hits = list(true);
  return hits.length || s.must >= 0 ? hits : list(false);
}
export const moves = s => options(s).map(o => o.i * 64 + o.to);
export function apply(s, m) {
  const o = Number.isInteger(m) && options(s).find(k => k.i * 64 + k.to === m);
  if (!o) return null;
  const b = [...s.b], man = b[o.i] < 3, crown = man && (o.to >> 3) === (s.turn ? 7 : 0);
  b[o.to] = crown ? b[o.i] + 2 : b[o.i]; b[o.i] = 0; if (o.over >= 0) b[o.over] = 0;
  const more = o.over >= 0 && !crown && from(b, o.to, s.turn, true).length > 0;
  return { b, turn: more ? s.turn : 1 - s.turn, must: more ? o.to : -1, calm: man || o.over >= 0 ? 0 : s.calm + 1, last: [o.i, o.to], over: o.over, crown };
}
export function result(s) {
  if (!s.b.some(p => own(p, s.turn))) return { winner: 1 - s.turn, why: 'taken' };
  if (!options(s).length) return { winner: 1 - s.turn, why: 'blocked' };
  return s.calm >= 30 ? { winner: -1, why: 'quiet' } : null;
}
export const tally = (s, side) => { const n = s.b.filter(p => own(p, side)).length; return `${n} ${n === 1 ? 'Stein' : 'Steine'}`; };
const value = (s, me) => s.b.reduce((a, p, i) => { if (!p) return a; const side = (p - 1) % 2, y = i >> 3, v = p > 2 ? 290 : 100 + (side ? y : 7 - y) * 4 + (y === (side ? 0 : 7) ? 9 : 0) + (i % 8 > 1 && i % 8 < 6 ? 3 : 0); return a + (side === me ? v : -v); }, 0);
const brain = { moves, apply, result, value };
export const bot = (s, level, r) => { const all = moves(s); return all.length === 1 ? all[0] : r() < [.35, .05, 0][level] ? pick(all, r) : bestMove(brain, s, [1, 3, 6][level], r); };
