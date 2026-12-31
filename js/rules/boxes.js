import { most, pick } from './util.js';
// Käsekästchen: 5 × 5 Kästchen, 60 Striche. 0–29 waagerecht (Zeile × 5 + Spalte), 30–59 senkrecht (Zeile × 6 + Spalte).
export const N = 5, EDGES = 60;
export const sidesOf = b => { const c = b % N, r = (b - c) / N; return [r * N + c, (r + 1) * N + c, 30 + r * 6 + c, 31 + r * 6 + c]; };
const BOX = Array.from({ length: N * N }, (_, b) => sidesOf(b)), NEAR = Array.from({ length: EDGES }, (_, e) => BOX.flatMap((q, b) => (q.includes(e) ? [b] : [])));
export const init = (seed, players = 2) => ({ n: players, edges: Array(EDGES).fill(-1), own: Array(N * N).fill(-1), turn: 0, last: -1, got: [] });
export function apply(s, m) {
  if (!Number.isInteger(m) || m < 0 || m >= EDGES || s.edges[m] >= 0) return null;
  const edges = [...s.edges], own = [...s.own]; edges[m] = s.turn;
  const got = NEAR[m].filter(b => BOX[b].every(e => edges[e] >= 0)); for (const b of got) own[b] = s.turn;
  return { n: s.n, edges, own, turn: got.length ? s.turn : (s.turn + 1) % s.n, last: m, got };
}
const count = (s, side) => s.own.filter(o => o === side).length;
export const result = s => (s.own.includes(-1) ? null : most(Array.from({ length: s.n }, (_, i) => count(s, i)), 'boxes'));
export const tally = (s, side) => { const n = count(s, side); return `${n} Kästchen`; };
const open = (f, b) => BOX[b].reduce((n, e) => n + !f[e], 0);
// So viele Kästchen holt der Nächste sofort, wenn er alles nimmt
function eat(f) {
  let n = 0;
  for (let go = true; go;) { go = false; for (let b = 0; b < BOX.length; b++) if (open(f, b) === 1) { const e = BOX[b].find(x => !f[x]); f[e] = 1; n += NEAR[e].filter(q => !open(f, q)).length; go = true; } }
  return n;
}
export function bot(s, level, r) {
  const f = s.edges.map(e => (e >= 0 ? 1 : 0)), free = f.flatMap((v, i) => (v ? [] : [i]));
  const take = free.filter(e => NEAR[e].some(b => open(f, b) === 1)), safe = free.filter(e => !NEAR[e].some(b => open(f, b) === 2));
  if (r() < [.35, .06, 0][level]) return pick(free, r);
  if (take.length) {
    // Stark: Am Ende einer langen Kette zwei Kästchen liegen lassen, dann muss der andere die nächste öffnen.
    if (level === 2 && s.n === 2 && !safe.length) {
      const all = eat([...f]), rest = free.length;
      if (all === 2 && rest > 4) for (const e of free) { if (take.includes(e)) continue; const g = [...f]; g[e] = 1; if (eat([...g]) === 2 && NEAR[e].some(b => open(f, b) === 2) && NEAR[e].every(b => open(f, b) <= 2)) return e; }
    }
    return pick(take, r);
  }
  if (safe.length) return pick(safe, r);
  if (!level) return pick(free, r);
  let best = free[0], low = 99;
  for (const e of free) { const g = [...f]; g[e] = 1; const n = eat(g) + r() * .5; if (n < low) { low = n; best = e; } }
  return best;
}
