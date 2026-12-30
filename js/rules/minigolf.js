import { rng, shuffle } from './util.js';
import { HOLES, strokes } from './strokes.js';
export const W = 600, H = 900, BALL = 14, CUP = 24;
const box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
export const COURSES = [
  { out: box(100, 60, 500, 840), blocks: [box(220, 420, 380, 460)], start: [300, 770], hole: [300, 150] },
  { out: [[60, 60], [540, 60], [540, 300], [280, 300], [280, 840], [60, 840]], blocks: [], start: [170, 770], hole: [460, 180] },
  { out: box(80, 60, 520, 840), blocks: [box(80, 580, 350, 612), box(250, 330, 520, 362)], start: [300, 770], hole: [300, 150] },
  { out: box(80, 60, 520, 840), blocks: [], water: [200, 370, 400, 540], start: [300, 770], hole: [300, 160] },
  { out: box(100, 60, 500, 840), blocks: [[[300, 370], [380, 460], [300, 550], [220, 460]]], sand: [100, 200, 500, 290], start: [300, 770], hole: [300, 130] },
  { out: [[60, 60], [540, 60], [540, 840], [330, 840], [330, 300], [270, 300], [270, 840], [60, 840]], blocks: [], start: [165, 770], hole: [435, 760] },
  { out: box(80, 60, 520, 840), blocks: [box(80, 440, 255, 480), box(345, 440, 520, 480), box(250, 220, 350, 250)], start: [300, 770], hole: [300, 140] },
];
const edges = c => [c.out, ...c.blocks].flatMap(p => p.map((a, i) => [a, p[(i + 1) % p.length]]));
const inRect = (r, x, y) => !!r && x > r[0] && x < r[2] && y > r[1] && y < r[3];
export function shot(c, from, [dx, dy], rec) {
  let { x, y } = from, vx = dx * .2, vy = dy * .2;
  const lines = edges(c), [hx, hy] = c.hole;
  for (let t = 0; t < 700; t++) {
    for (let sub = 0; sub < 3; sub++) {
      x += vx / 3; y += vy / 3;
      for (const [[ax, ay], [bx, by]] of lines) {
        const ex = bx - ax, ey = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
        const nx = x - ax - ex * k, ny = y - ay - ey * k, dd = nx * nx + ny * ny;
        if (dd >= BALL * BALL || dd === 0) continue;
        const d = Math.sqrt(dd), ux = nx / d, uy = ny / d, vn = vx * ux + vy * uy;
        x += ux * (BALL - d); y += uy * (BALL - d);
        if (vn < 0) { vx -= 1.75 * vn * ux; vy -= 1.75 * vn * uy; }
      }
      if ((x - hx) * (x - hx) + (y - hy) * (y - hy) < CUP * CUP * .8 && vx * vx + vy * vy < 144) { rec?.push([hx, hy, 1]); return { x: hx, y: hy, in: true }; }
      if (inRect(c.water, x, y)) { rec?.push([x, y, 2]); return { x: from.x, y: from.y, in: false, wet: true }; }
    }
    const v = Math.sqrt(vx * vx + vy * vy), f = inRect(c.sand, x, y) ? .6 : .14;
    rec?.push([x, y, 0]);
    if (v <= f) break;
    vx *= (v - f) / v; vy *= (v - f) / v;
  }
  return { x, y, in: false };
}
// Weglänge bis zum Loch um die Hindernisse herum, damit der Bot nicht gegen Wände zielt
const fields = new Map();
function field(c) {
  const id = JSON.stringify([c.out, c.blocks, c.hole]);
  if (fields.has(id)) return fields.get(id);
  const N = 20, cols = W / N, rows = H / N, dist = Array(cols * rows).fill(1e9), lines = edges(c);
  const inside = (p, x, y) => { let q = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) q = !q; return q; };
  const open = dist.map((_, i) => {
    const x = (i % cols + .5) * N, y = (Math.floor(i / cols) + .5) * N;
    if (!inside(c.out, x, y) || c.blocks.some(b => inside(b, x, y)) || inRect(c.water, x, y)) return false;
    return lines.every(([[ax, ay], [bx, by]]) => { const ex = bx - ax, ey = by - ay, k = Math.max(0, Math.min(1, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))); return Math.hypot(x - ax - ex * k, y - ay - ey * k) > 11; });
  });
  const first = Math.floor(c.hole[0] / N) + Math.floor(c.hole[1] / N) * cols;
  dist[first] = 0;
  const queue = [first];
  while (queue.length) {
    const i = queue.shift();
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = i % cols + x, ny = Math.floor(i / cols) + y, j = nx + ny * cols, d = dist[i] + N * Math.hypot(x, y);
      if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && open[j] && d < dist[j] - .01) { dist[j] = d; queue.push(j); }
    }
  }
  const f = (x, y) => { let low = 1e6; for (const [a, b] of [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]]) { const v = dist[Math.floor((x + a) / N) + Math.floor((y + b) / N) * cols]; if (v < low) low = v; } return low; };
  fields.set(id, f);
  return f;
}
export const { init, apply, result, tally, bot, total } = strokes({
  courses: seed => shuffle(COURSES, rng(seed)).slice(0, HOLES), shot,
  far: (c, e) => field(c)(e.x, e.y), tries: [25, 150, 500], wobble: [.12, .035, .006],
  aim: (c, b, r, i) => {
    const straight = i % 3 === 0, a = straight ? Math.atan2(c.hole[1] - b.y, c.hole[0] - b.x) + (r() - .5) * .12 : r() * Math.PI * 2, p = 10 + r() * 89;
    return [Math.cos(a) * p, Math.sin(a) * p];
  },
});
