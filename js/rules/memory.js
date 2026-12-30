import { pick, rng, shuffle } from './util.js';
export const CARDS = 20;
export function init(seed) {
  const r = rng(seed), kinds = shuffle([...Array(20).keys()], r).slice(0, CARDS / 2);
  return { cards: shuffle([...kinds, ...kinds], r), owner: Array(CARDS).fill(-1), open: -1, last: null, pairs: [0, 0], turn: 0, seen: [] };
}
// Zug = Karte aufdecken. Nach zwei Karten entscheidet sich, ob man weitermachen darf.
export function apply(s, m) {
  if (!Number.isInteger(m) || s.owner[m] !== -1 || m === s.open) return null;
  const seen = [...s.seen.filter(x => x !== m), m];
  if (s.open < 0) return { ...s, open: m, last: null, seen };
  const n = { ...s, open: -1, last: [s.open, m], seen };
  if (s.cards[m] === s.cards[s.open]) {
    n.owner = [...s.owner]; n.owner[m] = n.owner[s.open] = s.turn;
    n.pairs = s.pairs.map((p, i) => p + (i === s.turn));
  } else n.turn = 1 - s.turn;
  return n;
}
export const result = ({ pairs: [a, b] }) => (a + b === CARDS / 2 || a > CARDS / 4 || b > CARDS / 4 ? { winner: a === b ? -1 : a > b ? 0 : 1, why: 'pairs' } : null);
export const tally = (s, side) => `${s.pairs[side]} ${s.pairs[side] === 1 ? 'Paar' : 'Paare'}`;
export function bot(s, level, r) {
  const free = s.owner.flatMap((o, i) => (o < 0 && i !== s.open ? [i] : []));
  const known = s.seen.slice(-[3, 7, 20][level]).filter(i => free.includes(i) && r() < [.6, .85, 1][level]);
  if (s.open >= 0) {
    const hit = known.find(i => s.cards[i] === s.cards[s.open]);
    if (hit !== undefined) return hit;
  } else {
    const a = known.find(i => known.some(j => j !== i && s.cards[i] === s.cards[j]));
    if (a !== undefined) return a;
  }
  const fresh = free.filter(i => !s.seen.includes(i));
  return pick(fresh.length ? fresh : free, r);
}
