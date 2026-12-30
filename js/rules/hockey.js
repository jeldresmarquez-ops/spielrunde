import { bell, clamp, ints } from './util.js';
// Air Hockey. Jeder rechnet den Puck in seiner eigenen Hälfte. Fliegt er über die Mittellinie, ist das ein Zug:
// "x,vx,vy" aus Sicht des Schützen (vy > 0 = zum Gegner). "m" = Tor kassiert.
// Eigene Hälfte: x von -100 bis 100, y von 0 (Mitte) bis 150 (eigene Torlinie).
export const HALF = 150, GOAL = 36, PUCK = 11, MALLET = 17, GOALS = 7;
export const init = () => ({ score: [0, 0], puck: null, turn: 0 });
export function apply(s, m) {
  if (m === 'm') return { score: s.score.map((p, i) => p + (i !== s.turn)), puck: null, turn: s.turn };
  const v = ints(m, [-100, 100], [-900, 900], [60, 900]);
  return v && { score: s.score, puck: { x: v[0], vx: v[1], vy: v[2] }, turn: 1 - s.turn };
}
export const result = ({ score: [a, b] }) => (Math.max(a, b) >= GOALS ? { winner: a > b ? 0 : 1, why: 'points' } : null);
export const tally = (s, side) => `${s.score[side]} ${s.score[side] === 1 ? 'Tor' : 'Tore'}`;
// Weg des Pucks durch die Hälfte des Empfängers (60 Bilder pro Sekunde). goal = ginge ohne Abwehr ins Tor.
export function track({ x, vx, vy }, depth = HALF) {
  const f = [[-x, 0]]; let a = -x, b = 0, u = -vx, v = vy;
  for (let i = 0; i < 240; i++) {
    a += u / 60; b += v / 60; const w = 100 - PUCK;
    if (a < -w) { a = -2 * w - a; u = -u; } else if (a > w) { a = 2 * w - a; u = -u; }
    f.push([a, b]);
    if (b >= depth) break;
  }
  return { frames: f, goal: b >= HALF - 1 && Math.abs(a) < GOAL - 5 };
}
// Rückwärts von der Mittellinie bis zum Schläger, der diesen Schuss abgegeben hat
export const before = ({ x, vx, vy }, depth) => track({ x: -x, vx, vy }, depth).frames.map(([a, b]) => [a, b]).reverse();
export const DEPTH = 104;
export function bot(s, level, r) {
  const { puck } = s; let x = bell(r) * 30;
  if (puck) {
    const t = track(puck), speed = Math.hypot(puck.vx, puck.vy), end = t.frames.find(p => p[1] >= DEPTH) || t.frames.at(-1); x = end[0];
    if (t.goal && r() < clamp([.3, .14, .05][level] + (speed - 250) / 500 * [.5, .34, .22][level], .04, .9)) return 'm';
  }
  // Ziel im gegnerischen Tor, gerade oder über die Bande
  const w = 100 - PUCK, bank = level && r() < .45 ? (r() < .5 ? 1 : -1) : 0, aim = bell(r) * [75, 32, 20][level], goal = bank ? bank * 2 * w - aim : aim;
  const far = HALF + DEPTH, len = Math.hypot(goal - x, far), sp = [230, 320, 410][level] + bell(r) * 40, vx = (goal - x) / len * sp, vy = far / len * sp;
  let c = x + vx * DEPTH / vy, u = vx; if (c > w) { c = 2 * w - c; u = -u; } else if (c < -w) { c = -2 * w - c; u = -u; }
  return [clamp(Math.round(c), -89, 89), Math.round(u), Math.round(vy)].join();
}
