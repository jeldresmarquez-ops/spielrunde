import { bell, clamp, ints } from './util.js';
// Tischtennis von oben. Jeder rechnet den Ball auf seiner eigenen Seite. Ein Schlag ist ein Zug
// "x,y,lx,ly,ms" aus Sicht des Schlagenden: Ort des Schlags (y = Abstand vom Netz), Aufsprung drüben, Zeit bis dahin.
// "m" = nicht erwischt. Jede Tischhälfte ist 100 × 2 breit und 200 tief.
export const LONG = 200, WIDE = 100, BALL = 11, BAT = 31, OUT = 275, FAST = 380;
export const init = () => ({ score: [0, 0], ball: null, rally: 0, turn: 0 });
export function apply(s, m) {
  if (m === 'm') {
    if (!s.ball) return null;
    const score = s.score.map((p, i) => p + (i !== s.turn));
    return { score, ball: null, rally: 0, turn: Math.floor((score[0] + score[1]) / 2) % 2 };
  }
  const v = ints(m, [-190, 190], [0, 290], [-94, 94], [30, 185], [FAST, 1500]);
  return v && { score: s.score, ball: { x: v[0], y: v[1], lx: v[2], ly: v[3], ms: v[4] }, rally: s.rally + 1, turn: 1 - s.turn };
}
// Ball nach t Millisekunden aus Sicht des Empfängers: x, y (Abstand vom Netz, negativ = noch drüben), Höhe, k (ab 1 aufgesprungen)
export function path(b, t) {
  const k = t / b.ms, top = 26 + b.ms * .05, u = (k - 1) / .95;
  return { x: -(b.x + (b.lx - b.x) * k), y: -b.y + (b.ly + b.y) * k, h: k < 1 ? 14 * (1 - k) + top * 4 * k * (1 - k) : Math.max(0, top * .75 * 4 * u * (1 - u)), k, dead: u >= 1 };
}
export function result({ score: [a, b] }) {
  return Math.max(a, b) >= 7 && (Math.abs(a - b) > 1 || Math.max(a, b) >= 11) ? { winner: a > b ? 0 : 1, why: 'points' } : null;
}
export const tally = (s, side) => `${s.score[side]} ${s.score[side] === 1 ? 'Punkt' : 'Punkte'}`;
export function bot(s, level, r) {
  let x = 0, y = 178;
  if (s.ball) {
    let t = s.ball.ms * 1.08, p = path(s.ball, t);
    while (p.y < 188 && p.k < 1.8) p = path(s.ball, t += 12);
    x = p.x; y = p.y;
    const far = Math.abs(x) / 150, fast = 1 - (s.ball.ms - FAST) / 700;
    if (r() < [.1, .03, .005][level] + far * far * [.4, .24, .12][level] + Math.max(0, fast) * [.4, .28, .17][level]) return 'm';
  }
  const lx = level ? (x > 0 ? 1 : -1) * [0, 38, 62][level] * (r() < .7 ? 1 : -1) + bell(r) * 26 : bell(r) * 42;
  const ms = [1050, 850, 690][level] - Math.min(s.rally, 14) * [10, 16, 18][level] + bell(r) * 70;
  return [clamp(x, -190, 190), clamp(y, 0, 290), clamp(lx, -92, 92), clamp(125 + bell(r) * 30, 40, 180), clamp(ms, FAST, 1500)].map(Math.round).join();
}
