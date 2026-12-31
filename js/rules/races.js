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
// Flappy Jump: Ein Basketball mit Flügeln fliegt durch schräge Ringe. Er muss jeden Ring von oben nach unten durchqueren.
// Feld 460 hoch, alles in Bildpunkten und Sekunden. Beide fliegen gleich schnell nach rechts.
export const flappy = { race: true, unit: 'Ringe', one: 'Ring', time: 1e9, sudden: true, H: 460, R: 17, G: 1050, UP: 365, DT: 1 / 120,
  bot: (level, r) => ({ score: Math.max(2, Math.round([3, 8, 20][level] + bell(r) * [1.5, 3, 5][level])), time: 1e9 }),
  speed: n => Math.min(180, 105 + n * 1.8),
  hoops(seed) {
    const r = rng(seed), out = []; let at = 330, y = 250;
    return i => { while (out.length <= i) { const n = out.length; y = Math.max(150, Math.min(350, y + (r() * 2 - 1) * Math.min(125, 60 + n * 5))); const half = Math.max(44, 70 - n * .6), s = (r() * 2 - 1) * Math.min(.6, n * .04); out.push({ x: at, y, w: half / Math.sqrt(1 + s * s), s }); at += 265 + r() * 60 + Math.min(70, n * 3); } return out[i]; };
  },
  // Ein Rechenschritt. b: { x, y, v, n nächster Ring }. Gibt 'pass', 'fail' oder '' zurück.
  step(b, hoop, dt = 1 / 120) {
    const oy = b.y, ox = b.x; b.v += this.G * dt; b.y += b.v * dt; b.x += this.speed(b.n) * dt;
    if (b.y < this.R) { b.y = this.R; b.v = Math.max(0, b.v); }
    if (b.y > this.H - this.R) return 'fail';
    for (const k of [-1, 1]) { // Rand des Rings: Ball prallt ab
      const ax = b.x - hoop.x - k * hoop.w, ay = b.y - hoop.y - k * hoop.w * hoop.s, dd = ax * ax + ay * ay, min = this.R + 3;
      if (dd < min * min && dd) { const d = Math.sqrt(dd), ny = ay / d; if (b.v * ny < 0) b.v = -b.v * .45 * Math.abs(ny); b.y += ny * (min - d) * .6; }
    }
    const was = oy - hoop.y - (ox - hoop.x) * hoop.s, now = b.y - hoop.y - (b.x - hoop.x) * hoop.s;
    if (was < 0 && now >= 0 && Math.abs(b.x - hoop.x) < hoop.w) { b.n++; return 'pass'; }
    return b.x > hoop.x + hoop.w + this.R ? 'fail' : '';
  },
  // Flugplan für den Bot: Wann muss er flattern, um den nächsten Ring zu treffen? Liste von Schritten oder null.
  plan(b, hoop, every = 12) {
    const seen = new Set(), go = (p, t, list) => {
      const key = `${t}:${Math.round(p.y / 5)}:${Math.round(p.v / 30)}`; if (seen.has(key)) return null; seen.add(key);
      const want = hoop.y - (hoop.x - p.x > 120 ? 45 : 25), flap = p.y > want;
      for (const f of flap ? [true, false] : [false, true]) {
        const q = { ...p }; if (f) q.v = -this.UP; let end = '';
        for (let i = 0; i < every && !end; i++) end = this.step(q, hoop);
        const l = f ? [...list, t] : list; if (end === 'pass') { if (q.y < 370) return l; continue; } if (end === 'fail') continue;
        const e = go(q, t + every, l); if (e) return e;
      }
      return null;
    };
    return go(b, 0, []);
  } };
// Snake-Duell: Jeder hat sein eigenes Feld mit denselben Äpfeln. Jeder Apfel macht die Schlange des anderen länger.
export const snake = { race: true, unit: 'Äpfel', one: 'Apfel', time: 1e9, sudden: true, W: 15, H: 17,
  // Ab so vielen eigenen Äpfeln passt der Bot nicht mehr auf. Seinen Lauf rechnet die Anzeige.
  bot: (level, r) => ({ score: Math.max(2, Math.round([7, 16, 34][level] + bell(r) * [2, 4, 6][level])), time: 1e9 }),
  start: () => Array.from({ length: 4 }, (_, i) => ({ x: 7, y: 9 + i })),
  apples: seed => { const r = rng(seed); return body => { for (;;) { const x = Math.floor(r() * 15), y = Math.floor(r() * 17); if (body.length > 200 || !body.some(p => p.x === x && p.y === y)) return { x, y }; } }; },
  pace: t => Math.max(78, 185 - t * 1.05) };
