// Spiele, bei denen beide gleichzeitig dieselbe Aufgabe lösen; mehr Punkte gewinnen.
import { bell, pick, rng, shuffle } from './util.js';
const race = (unit, time, mean, spread) => ({ race: true, unit, one: { Punkte: 'Punkt', Paare: 'Paar', Früchte: 'Frucht' }[unit] || unit, time, bot: (level, r) => ({ score: Math.max(1, Math.round(mean[level] + bell(r) * spread[level])), time: typeof time === 'number' ? time : time(level, r) }) });
export const math = { ...race('Punkte', 45, [9, 17, 28], [3, 3, 4]),
  questions(seed) {
    const r = rng(seed);
    let n = 0;
    return () => {
      const hard = Math.min(3, Math.floor(n++ / 6)), op = pick(hard ? ['+', '-', '·', '·', ':'] : ['+', '-', '·'], r), top = [12, 30, 60, 99][hard];
      let a = 2 + Math.floor(r() * top), b = 2 + Math.floor(r() * top), v;
      if (op === '·') { a = 2 + Math.floor(r() * (7 + hard * 2)); b = 2 + Math.floor(r() * 8); v = a * b; }
      else if (op === ':') { v = 2 + Math.floor(r() * 9); b = 2 + Math.floor(r() * 8); a = v * b; }
      else if (op === '-') { if (a < b) [a, b] = [b, a]; v = a - b; } else v = a + b;
      const wrong = shuffle([1, 2, 3, 10, -1, -2, -3, -10].filter(d => v + d >= 0), r).slice(0, 3).map(d => v + d);
      return { text: `${a} ${op} ${b}`, value: v, choices: shuffle([v, ...wrong], r) };
    };
  } };
export const identico = { ...race('Paare', 45, [9, 16, 25], [2, 3, 4]),
  cards(seed) {
    const r = rng(seed);
    return () => {
      const s = shuffle([...Array(20).keys()], r), both = s[0], place = () => ({ turn: Math.floor(r() * 8) * 45, size: .72 + r() * .28 });
      return { both, a: shuffle([both, ...s.slice(1, 6)], r).map(k => ({ k, ...place() })), b: shuffle([both, ...s.slice(6, 11)], r).map(k => ({ k, ...place() })) };
    };
  } };
export const fruit = { ...race('Früchte', 40, [22, 40, 58], [6, 6, 6]),
  // Alle Würfe im Voraus: Zeit (s), Start-x, Seitwärts- und Höhentempo, Sorte (-1 = Bombe)
  throws(seed) {
    const r = rng(seed), out = [];
    let t = .3;
    while (t < 38.2) {
      const n = 1 + Math.floor(r() * (t < 10 ? 2 : t < 25 ? 3 : 4));
      for (let i = 0; i < n; i++) {
        const x = 50 + r() * 260;
        out.push({ t: t + i * .12, x, vx: (180 - x) * (.2 + r() * .5), vy: 560 + r() * 130, kind: r() < .13 ? -1 : Math.floor(r() * 10), spin: (r() - .5) * 6 });
      }
      t += .75 + r() * .6;
    }
    return out;
  } };
// sudden: Wer zuerst scheitert, verliert sofort – der andere muss nicht zu Ende spielen.
export const gravity = { ...race('Meter', (level, r) => 0, [140, 330, 620], [50, 80, 110]), sudden: true,
  // In Metern: at Position, up = an der Decke, w Breite; hole = Loch, sonst Block mit Höhe h.
  // Zwischen zwei Hindernissen bleibt immer genug Zeit, um die Seite zu wechseln.
  course(seed) {
    const r = rng(seed), out = [];
    let at = 26;
    while (at < 1500) {
      const up = r() < .5, hole = r() < .55, fast = gravity.speed(at), w = hole ? fast * (.32 + r() * .3) : 1.4 + r() * 2.2;
      out.push({ at, up, hole, w, h: hole ? 0 : .16 + r() * .26 });
      at += w + fast * .65 + r() * 7;
    }
    return out;
  },
  speed: m => Math.min(23, 9 + m * .016) };
// Der Bot läuft genauso schnell wie der Spieler und scheitert nach seiner Strecke.
const plain = gravity.bot;
gravity.bot = (level, r) => { const { score } = plain(level, r); let t = 0; for (let m = 0; m < score; m += 5) t += 5 / gravity.speed(m); return { score, time: t }; };
// Snake-Duell: Jeder hat sein eigenes Feld mit denselben Äpfeln. Jeder Apfel macht die Schlange des anderen länger.
export const snake = { race: true, unit: 'Äpfel', one: 'Apfel', time: 1e9, sudden: true, W: 15, H: 17,
  // Ab so vielen eigenen Äpfeln passt der Bot nicht mehr auf. Seinen Lauf rechnet die Anzeige.
  bot: (level, r) => ({ score: Math.max(2, Math.round([7, 16, 34][level] + bell(r) * [2, 4, 6][level])), time: 1e9 }),
  start: () => Array.from({ length: 4 }, (_, i) => ({ x: 7, y: 9 + i })),
  apples: seed => { const r = rng(seed); return body => { for (;;) { const x = Math.floor(r() * 15), y = Math.floor(r() * 17); if (body.length > 200 || !body.some(p => p.x === x && p.y === y)) return { x, y }; } }; },
  pace: t => Math.max(78, 185 - t * 1.05) };
