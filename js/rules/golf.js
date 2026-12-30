import { rng } from './util.js';
import { HOLES, strokes } from './strokes.js';
// Seitenansicht. Höhen alle 50 Einheiten, y nach unten. Loch und Teich liegen auf flachem Boden.
export const LENGTH = 2400, STEP = 50;
function course(r) {
  const n = LENGTH / STEP + 1, h = Array(n);
  let y = 520, slope = 0;
  for (let i = 0; i < n; i++) {
    if (i % 4 === 0) slope = (r() - .5) * 46;
    if (i > 4) y = Math.max(400, Math.min(620, y + slope));
    h[i] = y;
  }
  const cup = 28 + Math.floor(r() * 13), pond = 12 + Math.floor(r() * 9);
  for (let i = cup - 3; i <= cup + 3; i++) h[i] = h[cup - 3];
  for (let i = pond; i <= pond + 3; i++) h[i] = h[pond];
  return { h, hole: [cup * STEP, h[cup]], pond: [pond * STEP + 15, (pond + 3) * STEP - 15], start: [100, h[2]], wind: Math.round((r() - .5) * 10) };
}
export function ground(c, x) { const i = Math.max(0, Math.min(c.h.length - 2, Math.floor(x / STEP))), k = x / STEP - i; return c.h[i] + (c.h[i + 1] - c.h[i]) * k; }
export function shot(c, from, [dx, dy], rec) {
  let { x, y } = from, vx = dx * .16, vy = dy * .16, air = vy < -.5;
  y -= .1;
  for (let t = 0; t < 1500; t++) {
    if (air) { vy += .22; vx += c.wind * .0035; }
    x += vx; y += vy;
    if (x < 10) { x = 10; vx = -vx * .4; } else if (x > LENGTH - 10) { x = LENGTH - 10; vx = -vx * .4; }
    const i = Math.max(0, Math.min(c.h.length - 2, Math.floor(x / STEP))), g = ground(c, x);
    if (y >= g || !air) {
      if (y >= g && air && x > c.pond[0] && x < c.pond[1]) { rec?.push([x, g, 2]); return { x: from.x, y: from.y, in: false, wet: true }; }
      const rise = c.h[i + 1] - c.h[i], l = Math.sqrt(STEP * STEP + rise * rise), tx = STEP / l, ty = rise / l;
      let along = vx * tx + vy * ty, into = -vx * ty + vy * tx;
      if (air) { along *= .72; into = into > 1.6 ? -into * .38 : 0; air = into !== 0; }
      if (!air) {
        if (x > c.pond[0] && x < c.pond[1]) { rec?.push([x, g, 2]); return { x: from.x, y: from.y, in: false, wet: true }; }
        into = 0;
        along += ty * .1;
        const f = .075;
        if (Math.abs(along) <= f + .02 && Math.abs(ty) * .1 <= f + .02) { y = g; rec?.push([x, y, 0]); break; }
        along -= along > 0 ? f : -f;
        if (Math.abs(x - c.hole[0]) < 13 && Math.abs(along) < 7.5) { rec?.push([c.hole[0], c.hole[1], 1]); return { x: c.hole[0], y: c.hole[1], in: true }; }
      }
      vx = along * tx - into * ty; vy = along * ty + into * tx;
      y = g;
    }
    rec?.push([x, y, 0]);
  }
  return { x, y: ground(c, x), in: false };
}
export const { init, apply, result, tally, bot, total } = strokes({
  courses: seed => { const r = rng(seed); return Array.from({ length: HOLES }, () => course(r)); }, shot,
  far: (c, e) => Math.abs(e.x - c.hole[0]), tries: [30, 120, 500], wobble: [.09, .035, .008],
  aim: (c, b, r) => {
    const dir = c.hole[0] > b.x ? 1 : -1, near = Math.abs(c.hole[0] - b.x) < 260, a = near && r() < .6 ? 0 : .3 + r() * .8, p = near ? 5 + r() * 55 : 35 + r() * 64;
    return [dir * Math.cos(a) * p, -Math.sin(a) * p];
  },
});
