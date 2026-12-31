// Gemeinsame Helfer der Spielregeln.
// Wichtig: Beide Handys rechnen jeden Zug selbst nach. Physik darf deshalb nur + - * / und sqrt
// benutzen (überall bitgenau gleich), kein Math.sin/cos/pow.
export const rng = seed => () => {
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
export const hash = str => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
export function shuffle(list, r) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// Wer hat am meisten? Zu dritt oder viert steht in tied, wer sich den ersten Platz teilt.
export function most(list, why) {
  const top = Math.max(...list), tied = list.flatMap((v, i) => (v === top ? [i] : []));
  return tied.length === 1 ? { winner: tied[0], why } : list.length > 2 ? { winner: -1, why, tied } : { winner: -1, why };
}
export const pick = (a, r) => a[Math.floor(r() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const bell = r => (r() + r() + r() + r() - 2) * 1.2; // ungefähr normalverteilt
// "12,-5" → [12, -5], wenn alle Werte ganze Zahlen im erlaubten Bereich sind
export function ints(m, ...ranges) {
  if (typeof m !== 'string' || m.length > 40) return null;
  const v = m.split(',').map(Number);
  return v.length === ranges.length && v.every((n, i) => Number.isInteger(n) && n >= ranges[i][0] && n <= ranges[i][1]) ? v : null;
}
// Alpha-Beta-Suche für Brettspiele: moves(s), apply(s, m), result(s), value(s, seite)
export function search({ moves, apply, result, value }, s, depth, me, alpha = -1e9, beta = 1e9) {
  const end = result(s);
  if (end) return end.winner < 0 ? 0 : end.winner === me ? 1e6 + depth : -1e6 - depth;
  if (!depth) return value(s, me);
  const max = s.turn === me;
  let best = max ? -1e9 : 1e9;
  for (const m of moves(s)) {
    const v = search({ moves, apply, result, value }, apply(s, m), depth - 1, me, alpha, beta);
    if (max) { best = Math.max(best, v); alpha = Math.max(alpha, v); } else { best = Math.min(best, v); beta = Math.min(beta, v); }
    if (alpha >= beta) break;
  }
  return best;
}
export function bestMove(game, s, depth, r, blur = 0) {
  let best = null, top = -1e12;
  for (const m of shuffle(game.moves(s), r)) {
    const v = search(game, game.apply(s, m), depth - 1, s.turn, blur ? -1e9 : top - 1) + bell(r) * blur;
    if (v > top) { top = v; best = m; }
  }
  return best;
}
