import { ints, pick, shuffle } from './util.js';
// Schiffe versenken auf 8 × 8. Erst stellt jeder auf ("p" + fünfmal Feld*2+hochkant), dann wird geschossen (Feld 0–63).
// Schiffe berühren sich nicht, auch nicht über Eck. Wer trifft, schießt noch einmal.
export const N = 8, SHIPS = [4, 3, 3, 2, 2];
export const cellsOf = (v, len) => { const c = v >> 1, x = c % N, y = Math.floor(c / N), down = v & 1; return (down ? y : x) + len > N ? null : Array.from({ length: len }, (_, i) => c + i * (down ? N : 1)); };
export const around = cells => { const out = new Set(); for (const c of cells) for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) { const x = c % N + dx, y = Math.floor(c / N) + dy; if (x >= 0 && y >= 0 && x < N && y < N) out.add(y * N + x); } return out; };
export function fleet(list) {
  const out = [], shut = new Set();
  for (let i = 0; i < SHIPS.length; i++) {
    const cells = cellsOf(list[i], SHIPS[i]);
    if (!cells || cells.some(c => shut.has(c))) return null;
    for (const c of around(cells)) shut.add(c);
    out.push(cells);
  }
  return out;
}
export function randomFleet(r) { for (;;) { const l = SHIPS.map(() => Math.floor(r() * 128)); if (fleet(l)) return l; } }
export const init = () => ({ fleets: [null, null], shots: [[], []], turn: 0 }); // shots[i]: Schüsse auf das Feld von Seite i
export const sunk = (f, shots) => (f || []).filter(s => s.every(c => shots.includes(c)));
export function apply(s, m) {
  if (typeof m === 'string') {
    const v = m[0] === 'p' && !s.fleets[s.turn] && ints(m.slice(1), ...SHIPS.map(() => [0, 127])), f = v && fleet(v);
    if (!f) return null;
    return { ...s, fleets: s.fleets.map((o, i) => (i === s.turn ? f : o)), turn: 1 - s.turn };
  }
  const foe = 1 - s.turn, shots = s.shots[foe];
  if (!s.fleets[0] || !s.fleets[1] || !Number.isInteger(m) || m < 0 || m >= N * N || shots.includes(m)) return null;
  const ship = s.fleets[foe].find(f => f.includes(m)), next = [...shots, m];
  // Rund um ein versenktes Schiff ist sicher Wasser.
  if (ship?.every(c => next.includes(c))) for (const c of around(ship)) if (!next.includes(c)) next.push(c);
  return { ...s, shots: s.shots.map((o, i) => (i === foe ? next : o)), turn: ship ? s.turn : foe, hit: ship ? (ship.every(c => next.includes(c)) ? 2 : 1) : 0 };
}
export const result = s => { for (const i of [0, 1]) if (s.fleets[i] && sunk(s.fleets[i], s.shots[i]).length === SHIPS.length) return { winner: 1 - i, why: 'fleet' }; return null; };
export const tally = (s, side) => { if (!s.fleets[side]) return 'stellt auf'; const n = SHIPS.length - sunk(s.fleets[side], s.shots[side]).length; return `noch ${n} ${n === 1 ? 'Schiff' : 'Schiffe'}`; };
// Der Bot schaut nur auf Treffer und Wasser, nie auf versteckte Schiffe.
export function bot(s, level, r) {
  if (!s.fleets[s.turn]) return 'p' + randomFleet(r).join();
  const foe = 1 - s.turn, f = s.fleets[foe], shots = s.shots[foe], down = sunk(f, shots), dead = new Set(down.flat());
  const free = [...Array(N * N).keys()].filter(c => !shots.includes(c)), hot = shots.filter(c => !dead.has(c) && f.some(x => x.includes(c)));
  if (r() < [.45, .12, 0][level]) return pick(free, r);
  const water = new Set(shots.filter(c => !hot.includes(c))), rest = SHIPS.filter((_, i) => !down.includes(f[i])), score = Array(N * N).fill(0);
  if (!hot.length && level < 2) return pick(level ? free.filter(c => (c % N + Math.floor(c / N)) % 2) : free, r) ?? pick(free, r);
  for (const len of rest) for (let v = 0; v < 128; v++) {
    const cells = cellsOf(v, len); if (!cells || cells.some(c => water.has(c))) continue;
    const n = cells.filter(c => hot.includes(c)).length; if (hot.length && !n) continue;
    for (const c of cells) score[c] += n ? 30 ** n : 1;
  }
  return shuffle(free, r).reduce((a, c) => (score[c] > score[a] ? c : a));
}
