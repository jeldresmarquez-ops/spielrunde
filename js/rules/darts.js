import { bell, ints } from './util.js';
export const RING = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
export const R = { bull: 38, outer: 95, t0: 582, t1: 629, d0: 953, d1: 1000 }; // Radien, 1000 = Rand des Doppelrings
const START = 301;
export function hit(x, y) {
  const d = Math.sqrt(x * x + y * y);
  if (d > R.d1) return { points: 0, label: 'Daneben' };
  if (d <= R.bull) return { points: 50, label: 'Volltreffer 50' };
  if (d <= R.outer) return { points: 25, label: '25' };
  const n = RING[Math.floor(((Math.atan2(x, -y) / Math.PI * 180 + 369) % 360) / 18)];
  if (d >= R.t0 && d <= R.t1) return { points: 3 * n, label: `Dreifach ${n}` };
  if (d >= R.d0) return { points: 2 * n, label: `Doppel ${n}` };
  return { points: n, label: String(n) };
}
export const init = () => ({ left: [START, START], begin: START, dart: 0, stuck: [], turn: 0 });
export function apply(s, m) {
  const v = ints(m, [-1600, 1600], [-1600, 1600]);
  if (!v) return null;
  const h = hit(...v), left = [...s.left], rest = left[s.turn] - h.points;
  const n = { ...s, left, stuck: [...(s.dart ? s.stuck : []), v], dart: s.dart + 1, label: h.label, bust: rest < 0 };
  left[s.turn] = rest < 0 ? s.begin : rest; // zu viel geworfen: Runde zählt nicht
  if (rest && (rest < 0 || n.dart === 3)) { n.turn = 1 - s.turn; n.dart = 0; n.begin = left[n.turn]; }
  return n;
}
export const result = s => { const w = s.left.indexOf(0); return w < 0 ? null : { winner: w, why: 'zero' }; };
export const tally = (s, side) => `noch ${s.left[side]}`;
const centre = (n, d) => { const a = RING.indexOf(n) * 18 / 180 * Math.PI; return [Math.sin(a) * d, -Math.cos(a) * d]; };
export function bot(s, level, r) {
  const left = s.left[s.turn];
  let aim = level === 0 ? [0, 0] : centre(20, 605);
  if (left <= 20) aim = centre(left, 780);
  else if (left <= 40) aim = left % 2 ? centre(1, 780) : centre(left / 2, 976);
  else if (left <= 60) aim = left % 3 ? centre(20, 780) : centre(left / 3, 605);
  const e = [330, 160, 62][level];
  return aim.map(a => Math.max(-1600, Math.min(1600, Math.round(a + bell(r) * e)))).join();
}
