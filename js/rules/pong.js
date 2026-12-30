import { bell, clamp, ints } from './util.js';
// Tischtennis: Jeder Schlag ist ein Zug "ziel,tempo", "m" = verfehlt. x aus Sicht von Seite 0.
export const init = () => ({ score: [0, 0], ball: null, rally: 0, turn: 0 });
export const flight = s => Math.max(480, 1250 - s.ball.v * 4 - s.rally * 22);
export function apply(s, m) {
  if (m === 'm') {
    if (!s.ball) return null;
    const score = s.score.map((p, i) => p + (i !== s.turn));
    return { score, ball: null, rally: 0, turn: Math.floor((score[0] + score[1]) / 2) % 2 };
  }
  const v = ints(m, [-100, 100], [0, 100]);
  return v && { score: s.score, ball: { from: s.ball ? s.ball.to : 0, to: v[0], v: v[1] }, rally: s.rally + 1, turn: 1 - s.turn };
}
export function result({ score: [a, b] }) {
  return Math.max(a, b) >= 7 && (Math.abs(a - b) > 1 || Math.max(a, b) >= 11) ? { winner: a > b ? 0 : 1, why: 'points' } : null;
}
export const tally = (s, side) => `${s.score[side]} ${s.score[side] === 1 ? 'Punkt' : 'Punkte'}`;
export function bot(s, level, r) {
  if (s.ball) {
    const way = Math.abs(s.ball.to - s.ball.from) / 200, fast = 1 - (flight(s) - 480) / 770;
    if (r() < [.16, .05, .01][level] + way * [.3, .2, .1][level] + fast * [.3, .2, .12][level]) return 'm';
  }
  const from = s.ball ? s.ball.to : 0;
  const to = level === 0 ? bell(r) * 45 : (from > 0 ? -1 : 1) * [0, 45, 70][level] + bell(r) * 35;
  return [Math.round(clamp(to, -95, 95)), Math.round(clamp([15, 40, 65][level] + bell(r) * 20, 0, 100))].join();
}
