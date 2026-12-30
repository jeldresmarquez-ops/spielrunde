import { ints, pick, rng } from './util.js';
// Tiere stapeln: kleine Starrkörper-Physik. Jedes Tier ist ein konvexes Vieleck (y nach unten).
export const KINDS = {
  elephant: [[-34, -22], [-20, -30], [18, -30], [34, -20], [34, 26], [-34, 26]],
  pig: [[-26, -8], [-15, -20], [15, -20], [26, -8], [26, 8], [18, 20], [-18, 20], [-26, 8]],
  turtle: [[-30, 14], [-24, -4], [-10, -16], [10, -16], [24, -4], [30, 14]],
  croc: [[-48, -9], [-30, -13], [44, -9], [48, 0], [44, 12], [-44, 12]],
  bear: [[-20, -30], [20, -30], [27, -4], [24, 30], [-24, 30], [-27, -4]],
  penguin: [[-9, -28], [9, -28], [17, -8], [17, 28], [-17, 28], [-17, -8]],
  hippo: [[-38, -14], [-26, -22], [26, -22], [38, -12], [38, 22], [-34, 22]],
  cat: [[-22, -20], [22, -20], [24, 0], [20, 22], [-20, 22], [-24, 0]],
};
const NAMES = Object.keys(KINDS), H = .7071067811865476;
export const TURN = [[1, 0], [H, H], [0, 1], [-H, H], [-1, 0], [-H, -H], [0, -1], [H, -H]];
export const BASE = { w: 130, top: 0 }, LIMIT = 24, DROP = 70;
const FLOOR = [[-130, 0], [130, 0], [130, 40], [-130, 40]];
const MASS = {};
for (const k of NAMES) { // Fläche, Trägheit; Vielecke auf den Schwerpunkt verschieben
  let a = 0, cx = 0, cy = 0, p = KINDS[k];
  const each = f => p.forEach((u, i) => { const v = p[(i + 1) % p.length]; f(u, v, u[0] * v[1] - u[1] * v[0]); });
  each((u, v, c) => { a += c / 2; cx += (u[0] + v[0]) * c / 6; cy += (u[1] + v[1]) * c / 6; });
  p = KINDS[k] = p.map(([x, y]) => [x - cx / a, y - cy / a]);
  let j = 0;
  each((u, v, c) => { j += c * (u[0] * u[0] + u[0] * v[0] + v[0] * v[0] + u[1] * u[1] + u[1] * v[1] + v[1] * v[1]) / 12; });
  MASS[k] = { im: 1000 / a, ii: 1000 / j };
}
const world = b => b.k ? KINDS[b.k].map(([x, y]) => [b.x + x * b.c - y * b.s, b.y + x * b.s + y * b.c]) : FLOOR;
function axis(A, B) {
  let best = -1e9, at = 0;
  for (let i = 0; i < A.length; i++) {
    const [x, y] = A[i], [u, w] = A[(i + 1) % A.length], l = Math.sqrt((u - x) * (u - x) + (w - y) * (w - y)), nx = (w - y) / l, ny = (x - u) / l;
    let low = 1e9;
    for (const p of B) { const d = (p[0] - x) * nx + (p[1] - y) * ny; if (d < low) low = d; }
    if (low > best) { best = low; at = i; }
    if (best > 0) break;
  }
  return [best, at];
}
function touch(A, B) { // Berührpunkte, Normale zeigt von A nach B
  const [sa, ia] = axis(A, B); if (sa > 0) return [];
  const [sb, ib] = axis(B, A); if (sb > 0) return [];
  const flip = sb > sa + .1, R = flip ? B : A, I = flip ? A : B, i = flip ? ib : ia;
  const p = R[i], q = R[(i + 1) % R.length], l = Math.sqrt((q[0] - p[0]) * (q[0] - p[0]) + (q[1] - p[1]) * (q[1] - p[1])), tx = (q[0] - p[0]) / l, ty = (q[1] - p[1]) / l, nx = ty, ny = -tx;
  let low = 1e9, k = 0;
  for (let j = 0; j < I.length; j++) {
    const u = I[j], v = I[(j + 1) % I.length], m = Math.sqrt((v[0] - u[0]) * (v[0] - u[0]) + (v[1] - u[1]) * (v[1] - u[1])), d = ((v[1] - u[1]) * nx - (v[0] - u[0]) * ny) / m;
    if (d < low) { low = d; k = j; }
  }
  let u = I[k], v = I[(k + 1) % I.length];
  const along = z => (z[0] - p[0]) * tx + (z[1] - p[1]) * ty;
  const cut = (g, h, at) => { const a = along(g), b = along(h), f = (at - a) / (b - a); return [g[0] + (h[0] - g[0]) * f, g[1] + (h[1] - g[1]) * f]; };
  for (const [at, sign] of [[0, 1], [l, -1]]) {
    const a = (along(u) - at) * sign, b = (along(v) - at) * sign;
    if (a < 0 && b < 0) return [];
    if (a < 0) u = cut(u, v, at); else if (b < 0) v = cut(u, v, at);
  }
  return [u, v].map(z => ({ x: z[0], y: z[1], d: -((z[0] - p[0]) * nx + (z[1] - p[1]) * ny), nx: flip ? -nx : nx, ny: flip ? -ny : ny })).filter(z => z.d >= 0);
}
export const topOf = bodies => Math.min(0, ...bodies.flatMap(b => world(b).map(p => p[1])));
export function settle(start, rec) {
  const floor = { x: 0, y: 0, c: 1, s: 0, vx: 0, vy: 0, w: 0, im: 0, ii: 0 };
  const bodies = start.map(b => ({ ...b, vx: 0, vy: b.vy || 0, w: 0, ...MASS[b.k] })), all = [floor, ...bodies];
  let calm = 0;
  for (let t = 0; t < 540; t++) {
    for (const b of bodies) b.vy += .16;
    const shapes = all.map(world), hits = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const A = all[i], B = all[j];
      if (i && (A.x - B.x) * (A.x - B.x) + (A.y - B.y) * (A.y - B.y) > 11000) continue;
      for (const c of touch(shapes[i], shapes[j])) {
        const ax = c.x - A.x, ay = c.y - A.y, bx = c.x - B.x, by = c.y - B.y, k = (nx, ny) => { const ra = ax * ny - ay * nx, rb = bx * ny - by * nx; return 1 / (A.im + B.im + ra * ra * A.ii + rb * rb * B.ii); };
        hits.push({ ...c, A, B, ax, ay, bx, by, mn: k(c.nx, c.ny), mt: k(-c.ny, c.nx), pn: 0, pt: 0, bias: Math.min(2, .18 * Math.max(0, c.d - .4)) });
      }
    }
    for (let it = 0; it < 18; it++) for (const h of hits) {
      const { A, B, ax, ay, bx, by, nx, ny } = h;
      const push = (x, y) => { A.vx -= x * A.im; A.vy -= y * A.im; A.w -= (ax * y - ay * x) * A.ii; B.vx += x * B.im; B.vy += y * B.im; B.w += (bx * y - by * x) * B.ii; };
      let rx = B.vx - B.w * by - A.vx + A.w * ay, ry = B.vy + B.w * bx - A.vy - A.w * ax;
      const pn = Math.max(0, h.pn + h.mn * (h.bias - rx * nx - ry * ny)), dn = pn - h.pn;
      h.pn = pn; push(dn * nx, dn * ny);
      rx = B.vx - B.w * by - A.vx + A.w * ay; ry = B.vy + B.w * bx - A.vy - A.w * ax;
      const lim = .75 * h.pn, pt = Math.max(-lim, Math.min(lim, h.pt - h.mt * (rx * -ny + ry * nx))), dt = pt - h.pt;
      h.pt = pt; push(dt * -ny, dt * nx);
    }
    let fast = 0;
    for (const b of bodies) {
      b.vx *= .995; b.vy *= .999; b.w *= .985;
      b.x += b.vx; b.y += b.vy;
      const c = b.c - b.s * b.w, s = b.s + b.c * b.w, l = Math.sqrt(c * c + s * s);
      b.c = c / l; b.s = s / l;
      fast = Math.max(fast, Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.w) * 30);
    }
    rec?.push(bodies.map(b => [b.x, b.y, b.c, b.s]));
    if (bodies.some(b => b.y > 170)) return { fell: true, bodies };
    calm = fast < .25 ? calm + 1 : 0;
    if (calm > 24) break;
  }
  return { fell: false, bodies };
}
const slim = ({ k, x, y, c, s }) => ({ k, x, y, c, s });
export const init = seed => ({ seed, n: 0, next: NAMES[Math.floor(rng(seed)() * NAMES.length)], bodies: [], lost: -1, turn: 0 });
export function apply(s, m, rec) {
  const v = ints(m, [-140, 140], [0, 7]);
  if (!v) return null;
  const [c, sn] = TURN[v[1]];
  const e = settle([...s.bodies, { k: s.next, x: v[0], y: topOf(s.bodies) - DROP, c, s: sn }], rec), n = s.n + 1;
  return { seed: s.seed, n, next: NAMES[Math.floor(rng(s.seed + n * 104729)() * NAMES.length)], bodies: e.bodies.map(slim), lost: e.fell ? s.turn : -1, turn: 1 - s.turn };
}
export const result = s => (s.lost >= 0 ? { winner: 1 - s.lost, why: 'fell' } : s.n >= LIMIT ? { winner: -1, why: 'tower' } : null);
export function bot(s, level, r) {
  let best = null, low = 1e9;
  for (let i = 0; i < [2, 8, 26][level]; i++) {
    const m = [Math.round((r() * 2 - 1) * 90), pick([0, 0, 0, 4, 2, 6, 1], r)], n = apply(s, m.join());
    const b = n.bodies.at(-1), v = n.lost >= 0 ? 1e6 : -topOf(n.bodies) + Math.abs(b.x) * .3;
    if (v < low) { low = v; best = m; }
  }
  return [Math.max(-140, Math.min(140, Math.round(best[0] + (r() - .5) * [60, 18, 0][level]))), best[1]].join();
}
