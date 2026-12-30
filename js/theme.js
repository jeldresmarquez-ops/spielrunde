// Farben der App: Hintergrund und Knöpfe. Die Spielfiguren behalten ihre Farben.
import { C } from './views/kit.js';
const hex = (h, s, l) => { const a = s * Math.min(l, 100 - l) / 1e4, f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return `#${f(0)}${f(8)}${f(4)}`; };
// Name, Farbton, Sättigung
export const GROUNDS = { nacht: ['Nacht', 236, 22], petrol: ['Petrol', 186, 47], blau: ['Blau', 220, 48], lila: ['Lila', 268, 38], beere: ['Beere', 325, 38], rot: ['Rot', 4, 42], gruen: ['Grün', 145, 38], schwarz: ['Schwarz', 0, 0] };
// Alle Knopffarben sind hell genug für dunkle Schrift.
export const ACCENTS = { mint: ['Mint', '#4be3ab'], orange: ['Orange', '#ffb454'], gelb: ['Gelb', '#ffe04a'], gruen: ['Grün', '#7fdc8c'], blau: ['Blau', '#83c1ff'], lila: ['Lila', '#c9a8ff'], rosa: ['Rosa', '#ff9fc6'], weiss: ['Weiß', '#f2efe8'] };
export const groundOf = id => { const [, h, s] = GROUNDS[id] || GROUNDS.nacht; return !GROUNDS[id] || id === 'nacht' ? { bg: '#0c0c14', sheet: '#11131c', panel: '#171b26', line: '#2a3442', shade: '#05060a', soft: '#a2b8b4' } : id === 'schwarz' ? { bg: '#0c0c0d', sheet: '#161618', panel: '#232326', line: '#3b3b40', shade: '#000000', soft: '#b5b5ba' } : id === 'petrol' ? { bg: '#0e2629', sheet: '#122f32', panel: '#17383b', line: '#2b5154', shade: '#0f292c', soft: '#a9c0bd' } : { bg: hex(h, s, 11), sheet: hex(h, s, 13.5), panel: hex(h, s - 3, 16.5), line: hex(h, s - 15, 25), shade: hex(h, s, 8.5), soft: hex(h, 15, 71) }; };
export const accentOf = id => (ACCENTS[id] || ACCENTS.mint)[1];
export function paintTheme({ ground, accent } = {}) {
  const v = { ...groundOf(ground), accent: accentOf(accent) };
  for (const k in v) { document.documentElement.style.setProperty(`--${k}`, v[k]); if (k in C) C[k] = v[k]; }
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', v.bg);
}
