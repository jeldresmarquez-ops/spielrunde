import { bell, clamp } from './util.js';
// Nagel einschlagen: Zug = Treffgenauigkeit 0–100. Wer zuerst versenkt hat, gewinnt.
export const FULL = 100;
export const init = () => ({ deep: [0, 0], hits: [0, 0], turn: 0 });
export const force = q => (q < 20 ? 0 : q >= 96 ? 34 : Math.round(q * q / 380));
export function apply(s, m) {
  if (!Number.isInteger(m) || m < 0 || m > 100) return null;
  const deep = [...s.deep], hits = [...s.hits];
  deep[s.turn] = Math.min(FULL, deep[s.turn] + force(m)); hits[s.turn]++;
  return { deep, hits, turn: 1 - s.turn };
}
// Beide bekommen gleich viele Schläge.
export function result({ deep: [a, b], hits }) {
  if (hits[0] !== hits[1] || (a < FULL && b < FULL)) return null;
  return { winner: a === b ? -1 : a > b ? 0 : 1, why: 'nail' };
}
export const tally = (s, side) => `${s.deep[side]} % drin`;
export const bot = (s, level, r) => Math.round(clamp([58, 76, 90][level] + bell(r) * [26, 16, 9][level], 0, 100));
