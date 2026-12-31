import { bell, clamp, ints, rng } from './util.js';
// Cornhole: Brett 240 × 480 mit Loch. 3 Durchgänge mit je 4 Säckchen. Loch = 3 Punkte, Brett = 1 Punkt.
// Zug = "dx,dy" (Wurfrichtung und Kraft). Die Säckchen rutschen nach und schieben andere an.
export const W = 120, H = 480, HOLE = [0, 98], RING = 37, BAG = 27, EACH = 4, ROUNDS = 3, MORE = 2;
const FAR = [880, 940, 1000, 940, 880];
export const start = (seed, n) => ({ x: Math.round((rng(seed + Math.floor(n / 2) * 7919)() * 2 - 1) * 95), y: FAR[Math.floor(n / (EACH * 2))] });
export const init = seed => ({ seed, bags: [], score: [0, 0], n: 0, turn: 0, last: 0 });
export const land = (p, dx, dy) => ({ x: p.x + dx * 3, y: p.y + dy * 9.6 });
export function slide(bags, from, dx, dy, rec) {
  const p = land(from, dx, dy), l = Math.sqrt((p.x - from.x) * (p.x - from.x) + (p.y - from.y) * (p.y - from.y)) || 1;
  const all = [...bags.map(b => ({ ...b, vx: 0, vy: 0 })), { ...p, c: -1, vx: (p.x - from.x) / l * 5.2, vy: (p.y - from.y) / l * 5.2 }];
  const off = b => b.x < -W || b.x > W || b.y < 0 || b.y > H;
  if (off(all.at(-1))) { all.at(-1).out = 1; all.at(-1).vx *= .4; all.at(-1).vy *= .4; } // daneben, liegt im Gras
  for (let t = 0; t < 260; t++) {
    let moving = false;
    for (const b of all) {
      if (b.in || (!b.vx && !b.vy)) continue;
      b.x += b.vx; b.y += b.vy;
      if (!b.out && off(b)) b.out = 1;
      const ax = b.x - HOLE[0], ay = b.y - HOLE[1];
      if (!b.out && ax * ax + ay * ay < 29 * 29) { b.in = 1; b.x = HOLE[0]; b.y = HOLE[1]; b.vx = b.vy = 0; }
    }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j]; if (a.in || b.in || a.out || b.out) continue;
      const ax = b.x - a.x, ay = b.y - a.y, dd = ax * ax + ay * ay, min = BAG * 1.75; if (dd >= min * min) continue;
      const d = Math.sqrt(dd) || 1, nx = dd ? ax / d : 0, ny = dd ? ay / d : 1, k = (min - d) * .12; a.x -= nx * k; a.y -= ny * k; b.x += nx * k; b.y += ny * k;
      if (k > .06) { b.vx += b.vx || b.vy ? 0 : nx * .13; b.vy += b.vx || b.vy ? 0 : ny * .13; }
      const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny; if (rv <= 0) continue;
      a.vx -= rv * .55 * nx; a.vy -= rv * .55 * ny; b.vx += rv * .55 * nx; b.vy += rv * .55 * ny;
    }
    for (const b of all) { const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy); if (v <= .13) b.vx = b.vy = 0; else { b.vx *= (v - .13) / v; b.vy *= (v - .13) / v; moving = true; } }
    rec?.push(all.map(b => [b.x, b.y, b.in ? 1 : b.out ? 2 : 0]));
    if (!moving) break;
  }
  return all;
}
const worth = b => (b.in ? 3 : b.out ? 0 : 1);
export const points = (s, side) => s.score[side] + s.bags.reduce((a, b) => a + (b.c === side ? worth(b) : 0), 0);
export function apply(s, m, rec) {
  const v = ints(m, [-100, 100], [-100, -5]); if (!v || v[0] * v[0] + v[1] * v[1] > 10200) return null;
  const all = slide(s.bags, start(s.seed, s.n), v[0], v[1], rec), n = s.n + 1;
  const bags = all.map(b => ({ x: b.x, y: b.y, c: b.c < 0 ? s.turn : b.c, ...(b.in ? { in: 1 } : b.out ? { out: 1 } : {}) })), next = { seed: s.seed, bags, score: s.score, n, turn: 1 - s.turn, last: worth(bags.at(-1)) };
  // Durchgang vorbei: Punkte aufschreiben, Brett räumen, der andere fängt an.
  if (n % (EACH * 2) === 0) { next.score = [0, 1].map(i => points({ ...next }, i)); next.bags = []; next.turn = (n / (EACH * 2)) % 2; next.clear = true; }
  return next;
}
export function result(s) {
  const [a, b] = s.score, k = s.n / (EACH * 2);
  return Number.isInteger(k) && k >= ROUNDS && (a !== b || k >= ROUNDS + MORE) ? { winner: a === b ? -1 : a > b ? 0 : 1, why: 'points' } : null;
}
export const tally = (s, side) => { const n = points(s, side); return `${n} ${n === 1 ? 'Punkt' : 'Punkte'}`; };
export function bot(s, level, r) {
  const p = start(s.seed, s.n), me = s.turn; let best = null, top = -1e9;
  for (let i = 0; i < [4, 14, 50][level] || !best; i++) {
    const y = HOLE[1] + 105 + bell(r) * 45, x = HOLE[0] + (p.x - HOLE[0]) * (y - HOLE[1]) / (p.y - HOLE[1]) + bell(r) * 24, m = [clamp(Math.round((x - p.x) / 3), -90, 90), clamp(Math.round((y - p.y) / 9.6), -96, -5)], n = apply(s, m.join()); if (!n) continue;
    const v = points(n, me) - points(n, 1 - me) + r() * .1; if (v > top) { top = v; best = m; }
  }
  const e = [11, 6, 2.2][level], w = [best[0] + bell(r) * e, best[1] + bell(r) * e], q = Math.min(1, 100 / Math.hypot(...w));
  return [clamp(Math.trunc(w[0] * q), -100, 100), clamp(Math.trunc(w[1] * q), -100, -5)].join();
}
