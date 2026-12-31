import { bell, clamp, ints, pick } from './util.js';
// Fußball-Billard. Feld 600 × 900, Seite 0 spielt nach oben. Zug = "scheibe,dx,dy": eine eigene Scheibe anstoßen.
export const W = 600, H = 900, R = 36, BALL = 21, POST = 9, GOAL = 100, DEEP = 62, EACH = 5, GOALS = 3, MAX = 70;
const POSTS = [[W / 2 - GOAL, 0], [W / 2 + GOAL, 0], [W / 2 - GOAL, H], [W / 2 + GOAL, H]];
const TEAM = [[300, 818], [140, 700], [460, 700], [215, 565], [385, 565]];
const setup = () => ({ men: [...TEAM.map(([x, y]) => ({ x, y, c: 0 })), ...TEAM.map(([x, y]) => ({ x: W - x, y: H - y, c: 1 }))], ball: { x: W / 2, y: H / 2 } });
export const init = () => ({ ...setup(), score: [0, 0], turn: 0, n: 0, goal: -1 });
export function shoot(s, i, dx, dy, rec) {
  const all = [...s.men.map(m => ({ ...m, vx: 0, vy: 0, r: R, m: 2.2 })), { ...s.ball, vx: 0, vy: 0, r: BALL, m: 1, ball: true }], ball = all.at(-1);
  all[i].vx = dx * .36; all[i].vy = dy * .36; let goal = -1;
  for (let t = 0; t < 520; t++) {
    let moving = false;
    for (let sub = 0; sub < 4; sub++) {
      for (const b of all) {
        if (!b.vx && !b.vy) continue;
        b.x += b.vx / 4; b.y += b.vy / 4;
        const net = b.ball && (b.y < 0 || b.y > H); // schon im Tor: nur noch das Netz bremst
        const x0 = net ? W / 2 - GOAL + b.r : b.r, x1 = net ? W / 2 + GOAL - b.r : W - b.r;
        if (b.x < x0) { b.x = x0; b.vx = -b.vx * .8; } else if (b.x > x1) { b.x = x1; b.vx = -b.vx * .8; }
        const open = b.ball && b.x > W / 2 - GOAL && b.x < W / 2 + GOAL, y0 = open ? -DEEP + b.r : b.r, y1 = open ? H + DEEP - b.r : H - b.r;
        if (b.y < y0) { b.y = y0; b.vy = -b.vy * (open ? .2 : .8); } else if (b.y > y1) { b.y = y1; b.vy = -b.vy * (open ? .2 : .8); }
        for (const [px, py] of POSTS) {
          const ax = b.x - px, ay = b.y - py, min = b.r + POST, dd = ax * ax + ay * ay; if (dd >= min * min || !dd) continue;
          const d = Math.sqrt(dd), nx = ax / d, ny = ay / d, v = b.vx * nx + b.vy * ny; b.x = px + nx * min; b.y = py + ny * min;
          if (v < 0) { b.vx -= 1.75 * v * nx; b.vy -= 1.75 * v * ny; }
        }
      }
      for (let a = 0; a < all.length; a++) for (let c = a + 1; c < all.length; c++) {
        const p = all[a], q = all[c], ax = q.x - p.x, ay = q.y - p.y, min = p.r + q.r, dd = ax * ax + ay * ay;
        if (dd >= min * min || !dd) continue;
        const d = Math.sqrt(dd), nx = ax / d, ny = ay / d, k = (min - d) / (p.m + q.m);
        p.x -= nx * k * q.m; p.y -= ny * k * q.m; q.x += nx * k * p.m; q.y += ny * k * p.m;
        const rv = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny; if (rv <= 0) continue;
        const f = 1.86 * rv / (1 / p.m + 1 / q.m);
        p.vx -= f / p.m * nx; p.vy -= f / p.m * ny; q.vx += f / q.m * nx; q.vy += f / q.m * ny;
      }
    }
    if (goal < 0) { if (ball.y < -BALL * .4) goal = 0; else if (ball.y > H + BALL * .4) goal = 1; }
    for (const b of all) {
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy), f = b.ball ? .1 : .19;
      if (v <= f) b.vx = b.vy = 0; else { const q = (v * .988 - f) / v; b.vx = q > 0 ? b.vx * q : 0; b.vy = q > 0 ? b.vy * q : 0; moving = true; }
    }
    rec?.push(all.map(b => [b.x, b.y]));
    if (!moving) break;
  }
  return { men: all.slice(0, -1).map(({ x, y, c }) => ({ x, y, c })), ball: { x: ball.x, y: ball.y }, goal };
}
export function apply(s, m, rec) {
  const v = ints(m, [0, EACH * 2 - 1], [-100, 100], [-100, 100]);
  if (!v || s.men[v[0]].c !== s.turn || v[1] * v[1] + v[2] * v[2] > 10200 || v[1] * v[1] + v[2] * v[2] < 16) return null;
  const e = shoot(s, v[0], v[1], v[2], rec), score = s.score.map((p, i) => p + (e.goal === i)), n = s.n + 1;
  if (e.goal >= 0) return { ...setup(), score, turn: 1 - e.goal, n, goal: e.goal }; // Wer das Tor kassiert, stößt an.
  return { ...e, score, turn: 1 - s.turn, n };
}
export function result({ score: [a, b], n }) {
  if (Math.max(a, b) >= GOALS) return { winner: a > b ? 0 : 1, why: 'goals' };
  return n >= MAX ? { winner: a === b ? -1 : a > b ? 0 : 1, why: 'goals' } : null;
}
export const tally = (s, side) => `${s.score[side]} ${s.score[side] === 1 ? 'Tor' : 'Tore'}`;
export function bot(s, level, r) {
  const me = s.turn, up = me ? 1 : -1, gy = me ? H : 0, mine = s.men.map((m, i) => i).filter(i => s.men[i].c === me);
  let best = null, top = -1e9;
  for (let i = 0; i < [5, 24, 80][level] || !best; i++) {
    const k = pick(mine, r), p = s.men[k], tx = W / 2 + (r() * 2 - 1) * GOAL * .8, d = Math.hypot(tx - s.ball.x, gy - s.ball.y) || 1;
    const ax = s.ball.x - (tx - s.ball.x) / d * (R + BALL) * r() - p.x, ay = s.ball.y - (gy - s.ball.y) / d * (R + BALL) * r() - p.y, l = Math.hypot(ax, ay) || 1, pw = 30 + r() * 69;
    const m = [k, Math.trunc(ax / l * pw), Math.trunc(ay / l * pw)], n = apply(s, m.join()); if (!n) continue;
    // Gefahr: Steht eine gegnerische Scheibe näher hinter dem Ball als meine?
    const near = c => Math.min(...n.men.filter(q => q.c === c).map(q => Math.hypot(q.x - n.ball.x, q.y - n.ball.y) + (c === me ? 1 : -1) * up * (n.ball.y - q.y) * .4));
    const v = n.goal === me ? 1e4 : n.goal >= 0 ? -1e4 : up * (n.ball.y - H / 2) + (near(1 - me) - near(me)) * .25 + r() * 20;
    if (v > top) { top = v; best = m; }
  }
  const e = [11, 4, .8][level], [k, dx, dy] = best, w = [dx + bell(r) * e, dy + bell(r) * e], q = Math.min(1, 99 / Math.hypot(...w));
  const out = [k, ...w.map(a => clamp(Math.trunc(a * q), -100, 100))]; return (out[1] * out[1] + out[2] * out[2] < 16 ? best : out).join();
}
