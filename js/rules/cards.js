import { pick, rng, shuffle } from './util.js';
// Letzte Karte: Farbe auf Farbe oder Zahl auf Zahl. Karte = Farbe * 13 + Wert (0–9, 10 Aussetzen, 11 +2), 52 Farbwahl, 53 +4.
// Zug: Karte; bei 52/53 zusätzlich 100 * (Wunschfarbe + 1). "d" = ziehen, "n" = gezogene Karte behalten.
export const color = c => (c > 51 ? -1 : Math.floor(c / 13)), worth = c => (c > 51 ? c : c % 13);
const DECK = [0, 1, 2, 3].flatMap(f => [0, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].flatMap(v => [v, v])].map(v => f * 13 + v)).concat([52, 52, 52, 52, 53, 53, 53, 53]);
export function init(seed, players = 2) {
  const deck = shuffle(DECK, rng(seed)), hands = Array.from({ length: players }, () => deck.splice(0, 7)), i = deck.findIndex(c => worth(c) < 10), [top] = deck.splice(i, 1);
  return { seed, deck, hands, pile: [top], want: color(top), turn: 0, drew: -1, n: 0 };
}
export const fits = (s, c) => c > 51 || color(c) === s.want || worth(c) === worth(s.pile.at(-1));
export const playable = s => (s.drew >= 0 ? [s.drew] : [...new Set(s.hands[s.turn])].filter(c => fits(s, c)));
function draw(s, side, n) {
  for (; n; n--) {
    if (!s.deck.length) { s.deck = shuffle(s.pile.slice(0, -1), rng(s.seed + s.n)); s.pile = s.pile.slice(-1); }
    if (!s.deck.length) return -1;
    s.hands[side].push(s.deck.pop());
  }
  return s.hands[side].at(-1);
}
export function apply(s, m) {
  const t = s.turn, all = s.hands.length, next = (t + 1) % all, n = { ...s, deck: [...s.deck], hands: s.hands.map(h => [...h]), pile: [...s.pile], drew: -1, n: s.n + 1, last: m, took: 0 };
  if (m === 'd') {
    if (s.drew >= 0) return null;
    const c = draw(n, t, 1); n.took = c < 0 ? 0 : 1;
    if (c >= 0 && fits(s, c)) n.drew = c; else n.turn = next;
    return n;
  }
  if (m === 'n') { if (s.drew < 0) return null; n.turn = next; return n; }
  if (!Number.isInteger(m) || m < 0) return null;
  const c = m % 100, wish = Math.floor(m / 100) - 1;
  if (c > 53 || (c > 51 ? wish < 0 || wish > 3 : m > 51) || !playable(s).includes(c)) return null;
  n.hands[t].splice(n.hands[t].lastIndexOf(c), 1); n.pile.push(c); n.want = c > 51 ? wish : color(c);
  const v = worth(c), plus = v === 11 ? 2 : v === 53 ? 4 : 0;
  if (plus) { draw(n, next, plus); n.took = plus; }
  n.turn = plus || v === 10 ? (t + 2) % all : next; // der Nächste setzt aus
  return n;
}
export const result = s => { const i = s.hands.findIndex(h => !h.length); return i < 0 ? null : { winner: i, why: 'cards' }; };
export const tally = (s, side) => { const n = s.hands[side].length; return n === 1 ? 'Letzte Karte!' : `noch ${n} Karten`; };
export function bot(s, level, r) {
  const me = s.hands[s.turn], can = playable(s), count = f => me.filter(c => color(c) === f).length;
  if (!can.length) return 'd';
  if (level === 0 && r() < .22) return s.drew >= 0 ? 'n' : 'd';
  const best = [0, 1, 2, 3].reduce((a, f) => (count(f) > count(a) ? f : a), 0), tight = s.hands[(s.turn + 1) % s.hands.length].length < 4;
  const rate = c => { const v = worth(c); return v === 53 ? (tight ? 30 : -6) : v === 52 ? -4 : (v > 9 ? (tight ? 25 : 6) : 3 + v / 9) + count(color(c)) * (level === 2 ? 1.6 : .6); };
  const c = level ? can.reduce((a, b) => (rate(b) > rate(a) ? b : a)) : pick(can, r);
  return c > 51 ? c + 100 * ((level ? best : Math.floor(r() * 4)) + 1) : c;
}
