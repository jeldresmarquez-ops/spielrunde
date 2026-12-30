// Turnier: mehrere zufällige Spiele hintereinander im selben Raum. Beide Handys kommen aus Code und Nummer auf dieselbe Reihenfolge.
import { RULES } from './rules/index.js';
import { hash, rng, shuffle } from './rules/util.js';
export const SIZES = [3, 5, 7], EXTRA = 3; // Steht es am Ende gleich, gibt es bis zu drei Entscheidungsspiele.
const LONG = ['chess', 'ludo', 'checkers']; // dauern zu lange für ein Turnier
const lists = {};
// cup: { n Spiele, no Nummer, start erste Runde, first gewünschtes erstes Spiel, log Sieger der fertigen Spiele }
export function cupGames(code, { n, no, first }) {
  const key = `${code}:${no}:${n}:${first}`;
  return lists[key] ||= (() => { const all = shuffle(Object.keys(RULES).filter(id => !LONG.includes(id) && id !== first), rng(hash('turnier:' + key))); return (first ? [first, ...all] : all).slice(0, n + EXTRA); })();
}
export const cupGame = (code, cup, round) => cupGames(code, cup)[round - cup.start];
export const goodCup = c => !!c && typeof c === 'object' && SIZES.includes(c.n) && Number.isInteger(c.no) && c.no > 0 && Number.isInteger(c.start) && c.start > 0
  && (c.first === '' || Object.hasOwn(RULES, c.first)) && Array.isArray(c.log) && c.log.length < c.n + EXTRA && c.log.every(w => [-1, 0, 1].includes(w));
export const newCup = (n, first = '') => ({ n, no: 1, start: 1, first, log: [] });
export const points = log => [0, 1].map(p => log.filter(w => w === p).length);
// Vorbei nach n Spielen, wenn einer führt, spätestens nach den Entscheidungsspielen
export function cupEnd({ n }, log) {
  const [a, b] = points(log);
  return log.length < n || (a === b && log.length < n + EXTRA) ? null : { winner: a === b ? -1 : a > b ? 0 : 1 };
}
