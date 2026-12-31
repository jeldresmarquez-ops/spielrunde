import { bell, clamp, ints } from './util.js';
// Billard (8-Ball). Tisch 500 × 1000. Kugeln: k = Nummer, 0 = Weiße, 1–7 Volle, 8, 9–15 Halbe.
// Zug = "x,y,dx,dy,kraft,ex,ey"; x,y nur, wenn die Weiße gesetzt werden darf (sonst 0,0). ex,ey = Effet von -10 bis 10
// (ex > 0: rechts, ey > 0: Nachläufer, ey < 0: Rückläufer). Nur + - * / und sqrt, siehe util.js.
export const R = 15, W = 500, H = 1000, HOLE = 29, HOLES = [[-1, -1], [501, -1], [-8, 500], [508, 500], [-1, 1001], [501, 1001]], MAX = 140;
export function init() {
  const balls = [{ k: 0, x: 250, y: 770 }], order = [1, 9, 2, 10, 8, 3, 11, 4, 12, 5, 13, 6, 14, 7, 15];
  let i = 0;
  for (let row = 0; row < 5; row++) for (let c = 0; c <= row; c++) balls.push({ k: order[i++], x: 250 + (c - row / 2) * 31, y: 270 - row * 27 });
  return { balls, turn: 0, hand: true, own: null, n: 0, end: null };
}
export const kind = k => (k === 8 || !k ? -1 : k < 8 ? 0 : 1);
export const free = (s, x, y) => x >= R && x <= W - R && y >= (s.n ? R : 750) && y <= H - R && s.balls.every(b => !b.k || (b.x - x) * (b.x - x) + (b.y - y) * (b.y - y) > 4 * R * R + 4);
export function shoot(balls, dx, dy, p, rec, ex = 0, ey = 0) {
  const all = balls.map(b => ({ ...b, vx: 0, vy: 0 })), cue = all.find(b => !b.k), l = Math.sqrt(dx * dx + dy * dy), sunk = [];
  let first = -1, bank = false, sx = 0, sy = 0, side = ex / 10;
  cue.vx = dx / l * p * .42; cue.vy = dy / l * p * .42;
  for (let t = 0; t < 900; t++) {
    let moving = false;
    for (let sub = 0; sub < 4; sub++) {
      for (const b of all) {
        if (b.in || (!b.vx && !b.vy)) continue;
        b.x += b.vx / 4; b.y += b.vy / 4;
        for (const [hx, hy] of HOLES) if (!b.in && (b.x - hx) * (b.x - hx) + (b.y - hy) * (b.y - hy) < HOLE * HOLE) { b.in = true; b.x = hx; b.y = hy; b.vx = b.vy = 0; sunk.push(b.k); }
        if (b.in) continue;
        const wx = b.x < R ? 1 : b.x > W - R ? -1 : 0, wy = b.y < R ? 1 : b.y > H - R ? -1 : 0;
        // Seiteneffet: Die Bande lenkt die Weiße ab.
        if (!b.k && side && (wx || wy)) { const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy) * .42 * side; if (wx) b.vy -= wx * v; else b.vx += wy * v; side *= .5; }
        if (b.x < R) { b.x = R; b.vx = -b.vx * .82; bank = true; } else if (b.x > W - R) { b.x = W - R; b.vx = -b.vx * .82; bank = true; }
        if (b.y < R) { b.y = R; b.vy = -b.vy * .82; bank = true; } else if (b.y > H - R) { b.y = H - R; b.vy = -b.vy * .82; bank = true; }
      }
      for (let i = 0; i < all.length; i++) {
        const a = all[i]; if (a.in) continue;
        for (let j = i + 1; j < all.length; j++) {
          const b = all[j]; if (b.in) continue;
          const ax = b.x - a.x; if (ax > 30 || ax < -30) continue;
          const ay = b.y - a.y, dd = ax * ax + ay * ay;
          if (dd >= 4 * R * R || !dd) continue;
          const d = Math.sqrt(dd), nx = ax / d, ny = ay / d, k = (2 * R - d) / 2;
          a.x -= nx * k; a.y -= ny * k; b.x += nx * k; b.y += ny * k;
          const rv = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
          if (first < 0 && (!a.k || !b.k)) { first = a.k || b.k; const v = Math.sqrt(cue.vx * cue.vx + cue.vy * cue.vy); sx = dx / l * v * ey * .0052; sy = dy / l * v * ey * .0052; }
          if (rv <= 0) continue;
          const f = rv * .975;
          a.vx -= f * nx; a.vy -= f * ny; b.vx += f * nx; b.vy += f * ny;
        }
      }
    }
    if (sx || sy) { if (!cue.in) { cue.vx += sx; cue.vy += sy; } sx *= .92; sy *= .92; if (sx * sx + sy * sy < 1e-5) sx = sy = 0; }
    for (const b of all) {
      const v = Math.sqrt(b.vx * b.vx + b.vy * b.vy);
      if (b.in || v <= .09) b.vx = b.vy = 0; else { const q = (v * .991 - .045) / v; b.vx *= q; b.vy *= q; moving = true; }
    }
    rec?.push(all.map(b => [b.x, b.y, !!b.in]));
    if (!moving) break;
  }
  return { all, sunk, first, bank };
}
export const left = (s, side) => (s.own === null ? 7 : s.balls.filter(b => kind(b.k) === (side === 0 ? s.own : 1 - s.own)).length);
export function apply(s, m, rec) {
  const v = ints(m, [0, W], [0, H], [-10000, 10000], [-10000, 10000], [3, 100], [-10, 10], [-10, 10]);
  if (!v || (!v[2] && !v[3])) return null;
  let balls = s.balls;
  if (s.hand) { if (!free(s, v[0], v[1])) return null; balls = [{ k: 0, x: v[0], y: v[1] }, ...balls.filter(b => b.k)]; } else if (v[0] || v[1]) return null;
  const { all, sunk, first } = shoot(balls, v[2], v[3], v[4], rec, v[5], v[6]), t = s.turn;
  const mine = s.own === null ? -1 : t === 0 ? s.own : 1 - s.own, last = s.own !== null && !left(s, t); // jetzt ist die Acht dran
  const foul = sunk.includes(0) || first < 0 || (last ? first !== 8 : first === 8 || (mine >= 0 && kind(first) !== mine));
  const n = { balls: all.filter(b => !b.in).map(({ k, x, y }) => ({ k, x, y })), turn: t, hand: foul, own: s.own, n: s.n + 1, end: null, foul, sunk };
  // Fällt die Acht schon beim Anstoß, kommt sie zurück auf den Tisch.
  if (sunk.includes(8) && !s.n) { let y = 270; while (n.balls.some(b => (b.x - 250) * (b.x - 250) + (b.y - y) * (b.y - y) < 4 * R * R)) y += 6; n.balls.push({ k: 8, x: 250, y }); }
  else if (sunk.includes(8)) { n.end = last && !foul ? { winner: t, why: 'eight' } : { winner: 1 - t, why: 'early' }; return n; }
  const hit = sunk.filter(k => k && k !== 8);
  if (s.own === null && hit.length && !foul) { const g = kind(hit[0]); n.own = t === 0 ? g : 1 - g; }
  const now = n.own === null ? -1 : t === 0 ? n.own : 1 - n.own;
  if (foul || !hit.some(k => now < 0 || kind(k) === now)) n.turn = 1 - t;
  if (n.n >= MAX) { const a = left(n, 0), b = left(n, 1); n.end = { winner: a === b ? -1 : a < b ? 0 : 1, why: 'balls' }; }
  return n;
}
export const result = s => s.end;
export const tally = (s, side) => { if (s.own === null) return 'noch offen'; const g = (side === 0 ? s.own : 1 - s.own) ? 'Halbe' : 'Volle', n = left(s, side); return n ? `${g}, noch ${n}` : 'Nur noch die Acht'; };
export function bot(s, level, r) {
  const t = s.turn, mine = s.own === null ? -1 : t === 0 ? s.own : 1 - s.own, last = s.own !== null && !left(s, t);
  const aims = s.balls.filter(b => b.k && (last ? b.k === 8 : b.k !== 8 && (mine < 0 || kind(b.k) === mine)));
  let spot = s.balls.find(b => !b.k);
  if (s.hand) for (let i = 0; i < 400; i++) { const x = 20 + Math.floor(r() * 460), y = s.n ? 20 + Math.floor(r() * 960) : 760 + Math.floor(r() * 200); if (free(s, x, y)) { spot = { x, y }; break; } }
  const at = s.hand ? [spot.x, spot.y] : [0, 0];
  const say = (x, y, p) => { const l = Math.hypot(x, y) || 1; return [...at, Math.round(x / l * 9990), Math.round(y / l * 9990) || 1, clamp(Math.round(p), 3, 100), 0, 0].join(); };
  if (!s.n) return say(250 - spot.x + bell(r) * 6, 270 - spot.y, 92 + r() * 8);
  // Für jede Kugel und jedes Loch: Wohin muss die Weiße, damit die Kugel hineinrollt?
  const ideas = [];
  for (const b of aims) {
    ideas.push({ x: b.x - spot.x, y: b.y - spot.y, cost: 900 });
    for (const [hx, hy] of HOLES) {
      const d = Math.hypot(hx - b.x, hy - b.y), gx = b.x - (hx - b.x) / d * 2 * R, gy = b.y - (hy - b.y) / d * 2 * R, l = Math.hypot(gx - spot.x, gy - spot.y) || 1;
      const cut = ((gx - spot.x) * (hx - b.x) + (gy - spot.y) * (hy - b.y)) / l / d;
      if (cut > .2) ideas.push({ x: gx - spot.x, y: gy - spot.y, cost: (d + l) / cut });
    }
  }
  ideas.sort((a, b) => a.cost - b.cost);
  const e = [.05, .016, .002][level], tries = [5, 22, 70][level];
  let best = null, top = -1e9;
  for (let i = 0; i < tries; i++) {
    const k = ideas[i % ideas.length]; if (!k) break;
    const m = say(k.x, k.y, 28 + r() * 60), n = apply(s, m); if (!n) continue;
    const v = n.end ? (n.end.winner === t ? 1e4 : -1e4) : (n.foul ? -60 : 0) + (n.turn === t ? 40 : 0) + (s.own === null ? 0 : (left(s, t) - left(n, t)) * 25 - (left(s, 1 - t) - left(n, 1 - t)) * 20) + r() * 3;
    if (v > top) { top = v; best = m; }
  }
  if (!best) return say(250 - spot.x || 1, 500 - spot.y, 50);
  const b = best.split(',').map(Number), a = bell(r) * e;
  return say(b[2] - b[3] * a, b[3] + b[2] * a, b[4]);
}
