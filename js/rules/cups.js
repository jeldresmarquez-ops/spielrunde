import { bell, ints, pick } from './util.js';
// Tisch: x -100…100, y 0 (Werfer) … 300. Becher stehen als Dreieck auf der Gegenseite.
export const CUPS = [[-26, 262], [0, 262], [26, 262], [-13, 239], [13, 239], [0, 216]];
export const CUP_R = 12;
export const init = () => ({ cups: [Array(6).fill(1), Array(6).fill(1)], ball: 0, turn: 0 }); // cups[seite] = Becher dieser Seite
export function apply(s, m) {
  const v = ints(m, [-200, 200], [0, 420]);
  if (!v) return null;
  const foe = 1 - s.turn, cups = s.cups.map(c => [...c]);
  let hit = -1, near = CUP_R;
  CUPS.forEach(([x, y], i) => { const d = Math.sqrt((x - v[0]) * (x - v[0]) + (y - v[1]) * (y - v[1])); if (cups[foe][i] && d <= near) { near = d; hit = i; } });
  if (hit >= 0) cups[foe][hit] = 0;
  return { cups, hit, ball: 1 - s.ball, turn: s.ball ? foe : s.turn };
}
export const result = s => { const l = s.cups.findIndex(c => !c.includes(1)); return l < 0 ? null : { winner: 1 - l, why: 'cups' }; };
export const tally = (s, side) => `noch ${s.cups[1 - side].filter(Boolean).length} Becher`;
export function bot(s, level, r) {
  const [x, y] = pick(CUPS.filter((_, i) => s.cups[1 - s.turn][i]), r), e = [30, 16, 9][level];
  return [Math.round(x + bell(r) * e), Math.round(y + bell(r) * e)].join();
}
