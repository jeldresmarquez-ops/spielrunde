import { bell, clamp, ints } from './util.js';
// Bahn in cm: x -52…52, Kegel ab y 600. Zug = "startposition,richtung".
export const FRAMES = 5, BALL = 11;
export const PINS = [[0, 600], [-15, 626], [15, 626], [-30, 652], [0, 652], [30, 652], [-45, 678], [-15, 678], [15, 678], [45, 678]];
export const init = () => ({ rolls: [[[]], [[]]], up: Array(10).fill(1), turn: 0 });
export function roll(up, x, aim, rec) {
  const b = { x, y: 0, vx: aim / 100 * 2, vy: 13, r: BALL, m: 7 };
  const pins = PINS.map(([px, py], i) => ({ x: px, y: py, vx: 0, vy: 0, r: 6, m: 1.6, i, gone: !up[i], down: false }));
  let gutter = false;
  for (let t = 0; t < 420; t++) {
    b.x += b.vx; b.y += b.vy;
    if (!gutter && Math.abs(b.x) > 53 && b.y < 700) { gutter = true; b.x = b.x > 0 ? 60 : -60; b.vx = 0; }
    let moving = b.y < 740;
    const all = [b, ...pins.filter(p => !p.gone)];
    for (const p of all.slice(1)) {
      p.x += p.vx; p.y += p.vy;
      const v = Math.sqrt(p.vx * p.vx + p.vy * p.vy);
      if (v > .12) { const k = (v - .12) / v; p.vx *= k; p.vy *= k; moving = true; } else p.vx = p.vy = 0;
      if (Math.abs(p.x) > 85 || p.y > 760) p.gone = true;
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const p = all[i], q = all[j];
      if (gutter && i === 0) continue;
      const dx = q.x - p.x, dy = q.y - p.y, d = Math.sqrt(dx * dx + dy * dy), min = p.r + q.r;
      if (d >= min || d === 0) continue;
      const nx = dx / d, ny = dy / d, rv = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
      const push = (min - d) / (p.m + q.m);
      p.x -= nx * push * q.m; p.y -= ny * push * q.m; q.x += nx * push * p.m; q.y += ny * push * p.m;
      if (rv <= 0) continue;
      const f = 1.65 * rv / (1 / p.m + 1 / q.m);
      p.vx -= f / p.m * nx; p.vy -= f / p.m * ny; q.vx += f / q.m * nx; q.vy += f / q.m * ny;
      for (const k of [p, q]) if (k !== b && !k.down && k.vx * k.vx + k.vy * k.vy > .5) { k.down = true; k.r = 8; }
    }
    rec?.push({ b: [b.x, b.y], p: pins.map(p => (!up[p.i] || p.gone ? null : [p.x, p.y, p.down])) });
    if (!moving) break;
  }
  return pins.map(p => (up[p.i] && !p.down && !p.gone ? 1 : 0));
}
export function apply(s, m, rec) {
  const v = ints(m, [-40, 40], [-100, 100]);
  if (!v) return null;
  const up = roll(s.up, ...v, rec), n = s.up.filter(Boolean).length - up.filter(Boolean).length, clear = !up.includes(1);
  const rolls = s.rolls.map(f => f.map(x => [...x])), mine = rolls[s.turn], f = mine[mine.length - 1];
  f.push(n);
  const last = mine.length === FRAMES;
  const done = last ? f.length === 3 || (f.length === 2 && f[0] + f[1] < 10) : clear || f.length === 2;
  if (!done) return { rolls, up: clear ? Array(10).fill(1) : up, turn: s.turn, n, clear };
  if (rolls[1 - s.turn].length < FRAMES || !finished(rolls[1 - s.turn])) { if (rolls[1 - s.turn].at(-1).length) rolls[1 - s.turn].push([]); }
  return { rolls, up: Array(10).fill(1), turn: 1 - s.turn, n, clear };
}
const finished = r => { const f = r[FRAMES - 1]; return !!f && (f.length === 3 || (f.length === 2 && f[0] + f[1] < 10)); };
export function points(frames) {
  const flat = frames.flat();
  let at = 0, sum = 0;
  frames.forEach((f, i) => {
    if (i === FRAMES - 1) sum += f.reduce((a, b) => a + b, 0);
    else if (f[0] === 10) sum += 10 + (flat[at + 1] || 0) + (flat[at + 2] || 0);
    else { const n = (f[0] || 0) + (f[1] || 0); sum += n + (n === 10 ? flat[at + 2] || 0 : 0); }
    at += f.length;
  });
  return sum;
}
// Höchstens erreichbar, wenn ab jetzt alles umfällt
function best(frames) {
  const all = Array.from({ length: FRAMES }, (_, i) => [...(frames[i] || [])]);
  all.forEach((f, i) => {
    if (i < FRAMES - 1) { if (!f.length) f.push(10); else if (f.length === 1 && f[0] < 10) f.push(10 - f[0]); return; }
    if (f.length === 1 && f[0] < 10) f.push(10 - f[0]);
    while (f.length < 3 && !finished(all)) f.push(10);
  });
  return points(all);
}
export function result(s) {
  const [a, b] = s.rolls.map(points);
  // Schluss, sobald alle fertig sind oder einer nicht mehr einzuholen ist
  if (!s.rolls.every(finished) && a <= best(s.rolls[1]) && b <= best(s.rolls[0])) return null;
  return { winner: a === b ? -1 : a > b ? 0 : 1, why: 'pins' };
}
export const tally = (s, side) => `${points(s.rolls[side])} Punkte`;
export function bot(s, level, r) {
  let best = [0, 0], top = -1;
  for (let i = 0; i < [6, 25, 90][level]; i++) {
    const x = Math.round((r() * 2 - 1) * 40), t = PINS[Math.floor(r() * 10)];
    const aim = clamp(Math.round(((t[0] + bell(r) * 8 - x) / (t[1] / 13)) * 50), -100, 100);
    const n = -roll(s.up, x, aim).filter(Boolean).length;
    if (n > top || i === 0) { top = n; best = [x, aim]; }
  }
  return [best[0], clamp(Math.round(best[1] + bell(r) * [16, 7, 3][level]), -100, 100)].join();
}
