import { bell, clamp, ints, pick } from './util.js';
// Brett 1000 × 1000. Steine: c = 0/1 Farbe der Seite, 2 = Königin. Zug = "x,dx,dy".
export const COIN = 23, STRIKER = 31, POCKET = 52, LINE = [815, 185], EACH = 6;
export const HOLES = [[48, 48], [952, 48], [48, 952], [952, 952]];
export function init() {
  const at = [[1, 0], [.5, .8660254], [-.5, .8660254], [-1, 0], [-.5, -.8660254], [.5, -.8660254]];
  const coins = [{ x: 500, y: 500, c: 2 }];
  at.forEach(([x, y], i) => coins.push({ x: 500 + x * 47, y: 500 + y * 47, c: i % 2 }));
  at.forEach(([x, y], i) => coins.push({ x: 500 - y * 81.5, y: 500 + x * 81.5, c: (i + 1) % 2 }));
  return { coins, turn: 0 };
}
export const free = (coins, x, y, r) => coins.every(k => (k.x - x) * (k.x - x) + (k.y - y) * (k.y - y) > (COIN + r) * (COIN + r));
export function shoot(coins, x, y, dx, dy, rec) {
  const all = [{ x, y, vx: dx * .33, vy: dy * .33, r: STRIKER, m: 2.4, s: true }, ...coins.map(k => ({ ...k, vx: 0, vy: 0, r: COIN, m: 1 }))];
  const sunk = [];
  for (let t = 0; t < 700; t++) {
    let moving = false;
    for (let sub = 0; sub < 2; sub++) {
      for (const b of all) {
        if (b.in) continue;
        b.x += b.vx / 2; b.y += b.vy / 2;
        if (b.x < b.r) { b.x = b.r; b.vx = -b.vx * .78; } else if (b.x > 1000 - b.r) { b.x = 1000 - b.r; b.vx = -b.vx * .78; }
        if (b.y < b.r) { b.y = b.r; b.vy = -b.vy * .78; } else if (b.y > 1000 - b.r) { b.y = 1000 - b.r; b.vy = -b.vy * .78; }
        for (const [hx, hy] of HOLES) if (!b.in && (b.x - hx) * (b.x - hx) + (b.y - hy) * (b.y - hy) < POCKET * POCKET * .8) { b.in = true; b.x = hx; b.y = hy; sunk.push(b); }
      }
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
        const p = all[i], q = all[j];
        if (p.in || q.in) continue;
        const ax = q.x - p.x, ay = q.y - p.y, min = p.r + q.r, dd = ax * ax + ay * ay;
        if (dd >= min * min || dd === 0) continue;
        const d = Math.sqrt(dd), nx = ax / d, ny = ay / d, k = (min - d) / (p.m + q.m);
        p.x -= nx * k * q.m; p.y -= ny * k * q.m; q.x += nx * k * p.m; q.y += ny * k * p.m;
        const rv = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
        if (rv <= 0) continue;
        const f = 1.88 * rv / (1 / p.m + 1 / q.m);
        p.vx -= f / p.m * nx; p.vy -= f / p.m * ny; q.vx += f / q.m * nx; q.vy += f / q.m * ny;
      }
    }
    for (const b of all) {
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (b.in || v <= .13) b.vx = b.vy = 0; else { b.vx *= (v - .13) / v; b.vy *= (v - .13) / v; moving = true; }
    }
    rec?.push(all.map(b => [b.x, b.y, !!b.in]));
    if (!moving) break;
  }
  return { all, sunk };
}
export function apply(s, m, rec) {
  const v = ints(m, [190, 810], [-100, 100], [-100, 100]);
  if (!v || v[1] * v[1] + v[2] * v[2] > 10200 || v[1] * v[1] + v[2] * v[2] < 16 || !free(s.coins, v[0], LINE[s.turn], STRIKER)) return null;
  const { all, sunk } = shoot(s.coins, v[0], LINE[s.turn], v[1], v[2], rec);
  const coins = all.slice(1).filter(b => !b.in).map(({ x, y, c }) => ({ x, y, c }));
  const foul = !!all[0].in, good = sunk.some(b => !b.s && (b.c === s.turn || b.c === 2));
  const own = coins.filter(k => k.c === s.turn).length;
  // Schlagstein versenkt: ein eigener Stein kommt zurück in die Mitte
  if (foul && own < EACH) {
    spots: for (let d = 0; d < 400; d += 24) for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]]) {
      if (free(coins, 500 + x * d, 500 + y * d, COIN)) { coins.push({ x: 500 + x * d, y: 500 + y * d, c: s.turn }); break spots; }
    }
  }
  return { coins, foul, turn: good && !foul ? s.turn : 1 - s.turn, by: s.turn };
}
export function result(s) {
  const left = [0, 1].map(c => s.coins.filter(k => k.c === c).length);
  if (left[0] && left[1]) return null;
  return { winner: !left[0] && !left[1] ? s.by : left[0] ? 1 : 0, why: 'coins' };
}
export const tally = (s, side) => { const n = s.coins.filter(k => k.c === side).length; return `noch ${n} ${n === 1 ? 'Stein' : 'Steine'}`; };
export function bot(s, level, r) {
  const y = LINE[s.turn], mine = s.coins.filter(k => k.c === s.turn);
  let best = null, top = -1e9;
  for (let i = 0; i < [14, 70, 260][level] || !best; i++) {
    const x = 190 + Math.floor(r() * 621);
    if (!free(s.coins, x, y, STRIKER)) continue;
    const k = pick(mine, r), h = pick(HOLES, r), d = Math.hypot(h[0] - k.x, h[1] - k.y) || 1;
    const gx = k.x - (h[0] - k.x) / d * 54 - x, gy = k.y - (h[1] - k.y) / d * 54 - y, g = Math.hypot(gx, gy) || 1, p = 35 + r() * 64;
    const m = [x, Math.round(gx / g * p), Math.round(gy / g * p)], n = apply(s, m.join());
    if (!n) continue;
    const count = (st, c) => st.coins.filter(q => q.c === c).length;
    const v = (count(s, s.turn) - count(n, s.turn)) * 10 - (count(s, 1 - s.turn) - count(n, 1 - s.turn)) * 7 - (n.foul ? 12 : 0) + (n.turn === s.turn ? 3 : 0) + r();
    if (v > top) { top = v; best = m; }
  }
  const e = [7, 2.5, .4][level];
  const [x, dx, dy] = best, l = Math.hypot(dx, dy), w = [dx + bell(r) * e, dy + bell(r) * e], q = l / (Math.hypot(...w) || 1);
  return [x, ...w.map(a => clamp(Math.trunc(a * q), -100, 100))].join();
}
