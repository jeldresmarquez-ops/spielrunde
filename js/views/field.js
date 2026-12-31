// Carrom, Minigolf, Golf
import { arrow, C, clamp, dot, ease, label, lerp, play as film, poly, rect, SIDE, slingshot, stage, touch, tween, wait, scene } from './kit.js';
import { COIN, free, HOLES, LINE, STRIKER } from '../rules/carrom.js';
import { BALL, CUP } from '../rules/minigolf.js';
import { ground, LENGTH, STEP } from '../rules/golf.js';

export function carrom(el, { side, play }) {
  let s = null, on = false, x = 500, view = null, who = side, drag = false;
  const F = (a, b) => (side ? [1000 - a, 1000 - b] : [a, b]);
  const coin = (ctx, a, b, c, z = 1) => { const [u, v] = F(a, b), col = c === 2 ? '#d23b4b' : c ? '#f7ecd4' : '#332a26', r = COIN * z; dot(ctx, u + 2, v + 5, r, '#0004'); dot(ctx, u, v, r, col, c === 1 ? '#c9b48c' : c === 2 ? '#8f1f30' : '#15100e', 3); dot(ctx, u, v, r * .55, null, c === 1 ? '#c9b48c' : '#fff4', 3); };
  const st = stage(el, 1080, 1190, (ctx, t, dt, B) => {
    scene(ctx, B, '#5a3114'); ctx.translate(40, 40); rect(ctx, -40, -40, 1080, 1080, 50, '#1f140e', C.accent, 8); rect(ctx, 0, 0, 1000, 1000, 12, '#a47746');
    for (const y of LINE) { rect(ctx, 190, y - 26, 620, 52, 26, null, '#a86a34', 4); for (const a of [190, 810]) dot(ctx, a, y, 26, '#c9523b', '#a86a34', 4); for (const q of [[y - 26, 190, 52, 620]]) { rect(ctx, q[0], q[1], q[2], q[3], 26, null, '#a86a34', 4); } }
    dot(ctx, 500, 500, 130, null, '#a86a34', 5); dot(ctx, 500, 500, 28, null, '#c9523b', 5);
    for (const [a, b] of HOLES) dot(ctx, a, b, 46, '#1b1210', '#4d2c15', 8);
    if (!s) return;
    if (view) { for (let i = view.f.length; i--;) { const [a, b, sunk] = view.f[i]; if (sunk && !view.sink[i]) view.sink[i] = t; const z = sunk ? Math.max(0, 1 - (t - view.sink[i]) * 4) : 1; if (z <= 0) continue; if (i) coin(ctx, a, b, view.c[i - 1], z); else striker(ctx, a, b, view.who, z); } } else {
      for (const k of s.coins) coin(ctx, k.x, k.y, k.c);
      if (s.turn === side || !on) { const ok = free(s.coins, x, LINE[s.turn], STRIKER), px = s.turn === side ? x : 500; striker(ctx, px, LINE[s.turn], s.turn, 1, s.turn === side && !ok); }
      if (on && sling.v) { const [a, b] = F(x, LINE[side]), [u, v] = sling.v; arrow(ctx, a, b, u * 4, v * 4, Math.hypot(u, v) / 100); }
    }
    if (on) { rect(ctx, 150, 1062, 700, 56, 28, C.panel, C.line, 4); const [a] = F(x, 0); dot(ctx, a, 1090, 38, C.accent, '#fff', 5); poly(ctx, [[a - 24, 1090], [a - 12, 1078], [a - 12, 1102]], C.ink); poly(ctx, [[a + 24, 1090], [a + 12, 1078], [a + 12, 1102]], C.ink); }
  });
  function striker(ctx, a, b, w, z, bad) { const [u, v] = F(a, b); dot(ctx, u + 3, v + 7, STRIKER * z, '#0004'); dot(ctx, u, v, STRIKER * z, bad ? '#ff3b2e' : '#49a9e6', '#fff', 5); dot(ctx, u, v, 11 * z, w ? '#f7ecd4' : '#332a26'); }
  const at = (a, b) => [a - 40, b - 40], slide = a => { x = clamp(Math.round(F(a - 40, 0)[0]), 190, 810); };
  touch(st, { down: (a, b) => { if (on && at(a, b)[1] > 1020) { drag = true; slide(a); } }, move: (a, b, h) => { if (drag && h) slide(a); }, up: () => { drag = false; } });
  const sling = slingshot(st, { can: (a, b) => on && at(a, b)[1] < 1020, reach: 360, fire: v => { const [a, b] = side ? [-v[0], -v[1]] : v; if (!play(`${x},${a},${b}`)) st.note('Hier liegt ein Stein', 540, 700, '#fff', 60); } });
  return { show: n => { s = n; view = null; }, destroy: st.stop, turn: (n, a) => { on = a; },
    async move(p, m, n, mine, rules) {
      const rec = []; rules.apply(p, m, rec); who = p.turn;
      view = { f: rec[0], c: p.coins.map(k => k.c), sink: {}, who }; let last = 0;
      await film(rec, (f, i, old) => { view.f = f; if (old) f.forEach((b, j) => { if (b[2] && !old[j]?.[2]) { const [a, c] = F(b[0], b[1]); st.burst(a + 40, c + 40, j ? C.yellow : C.red, 18, 420, 500); last++; } }); }, 1.15);
      if (n.foul) st.note('Schlagstein versenkt!', 540, 540, '#ff9d8c', 66); else if (last && n.turn === p.turn) st.note('Nochmal!', 540, 540, C.yellow, 90);
      await wait(last || n.foul ? 700 : 200); s = n; view = null; x = 500;
    } };
}

export function minigolf(el, { side, play }) {
  let s = null, on = false, fly = null, fade = 0;
  const st = stage(el, 600, 900, (ctx, t, dt, B) => {
    scene(ctx, B, '#14452c');
    if (!s) return; const c = s.courses[s.hole], trace = p => { ctx.beginPath(); p.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
    ctx.save(); trace(c.out); ctx.lineWidth = 34; ctx.strokeStyle = '#161a24'; ctx.stroke(); ctx.lineWidth = 9; ctx.strokeStyle = C.accent; ctx.stroke(); ctx.fillStyle = '#1f6b43'; ctx.fill(); ctx.clip();
    ctx.fillStyle = '#ffffff10'; for (let y = 0; y < 900; y += 80) ctx.fillRect(0, y, 600, 40);
    const zone = (r, a) => rect(ctx, r[0], r[1], r[2] - r[0], r[3] - r[1], 18, a);
    if (c.sand) zone(c.sand, '#ead08f'); if (c.water) { zone(c.water, '#3f95d6'); ctx.strokeStyle = '#ffffff66'; ctx.lineWidth = 4; for (let i = 0; i < 4; i++) { const y = c.water[1] + 28 + i * 38, x = c.water[0] + 30 + (Math.sin(t + i) + 1) * 40; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + 18, y - 10, x + 36, y); ctx.stroke(); } }
    ctx.restore();
    for (const b of c.blocks) { poly(ctx, b.map(([x, y]) => [x, y + 7]), '#5a3418'); poly(ctx, b, '#b67a47', '#7a4a26', 5); }
    const [hx, hy] = c.hole; dot(ctx, hx, hy, CUP, '#143a24', '#2f7a43', 5); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, hy - 92); ctx.stroke();
    const w = Math.sin(t * 3) * 6; ctx.beginPath(); ctx.moveTo(hx + 3, hy - 92); ctx.quadraticCurveTo(hx + 30, hy - 88 + w, hx + 58, hy - 72 + w); ctx.quadraticCurveTo(hx + 28, hy - 62 - w, hx + 3, hy - 52); ctx.fillStyle = C.red; ctx.fill();
    [1 - side, side].forEach(i => { const b = fly?.i === i ? fly : s.balls[i]; if (b.done && !(fly?.i === i)) return; const z = b.z ?? 1; dot(ctx, b.x + 3, b.y + 5, BALL * z, '#0004'); dot(ctx, b.x, b.y, BALL * z, SIDE[i], '#fff', 3); if (on && i === side) dot(ctx, b.x, b.y, 24 + Math.sin(t * 5) * 4, null, '#ffffffaa', 4); });
    if (on && sling.v) { const b = s.balls[side], [u, v] = sling.v; arrow(ctx, b.x, b.y, u * 2.4, v * 2.4, Math.hypot(u, v) / 100); }
    label(ctx, `Bahn ${s.hole + 1} von 3`, 300, 26, 32, C.text, true); fade = Math.max(0, fade - dt * 2); if (fade) { ctx.globalAlpha = Math.min(1, fade); ctx.fillStyle = C.bg; ctx.fillRect(B.x0, B.y0, B.w, B.h); ctx.globalAlpha = 1; }
  });
  const sling = slingshot(st, { can: () => on, reach: 230, fire: v => play(v.join()) });
  return { show: n => { if (s && n.hole !== s.hole) fade = 1; s = n; fly = null; }, destroy: st.stop, turn: (n, a) => { on = a; },
    async move(p, m, n, mine, rules) {
      const rec = [], i = p.turn; rules.apply(p, m, rec);
      await film(rec, f => { fly = { i, x: f[0], y: f[1] }; }, 1.1); const [x, y, f] = rec.at(-1);
      if (f === 1) { st.burst(x, y, C.yellow, 26, 260); st.note('Eingelocht!', x, y - 110, C.yellow, 52); }
      if (f === 2) { st.burst(x, y, '#8fd0ff', 26, 220); st.note('Wasser! +1', x, y - 40, '#bfe4ff', 48); }
      if (f) await tween(300, q => { fly = { i, x, y, z: 1 - q }; });
      await wait(f ? 700 : 150); this.show(n);
    } };
}

export function golf(el, { side, play }) {
  const Z = .75; let s = null, on = false, fly = null, cam = [0, 0], fade = 0;
  const lift = () => (st.h - 560) * .62 / Z;
  const st = stage(el, 600, 560, (ctx, t, dt, B) => {
    if (!s) return; const W = st.w, H = st.h, VW = W / Z; const c = s.courses[s.hole], me = fly || s.balls[on ? side : s.turn], tx = clamp(me.x - VW * (c.hole[0] > me.x ? .31 : .69), 0, LENGTH - VW), ty = Math.min(0, me.y - 160), q = 1 - Math.exp(-dt * (fly ? 9 : 4)); cam = [lerp(cam[0], tx, q), lerp(cam[1], ty, q)];
    ctx.save(); scene(ctx, B, '#16305c'); for (let i = 0; i < 46; i++) dot(ctx, B.x0 + ((i * 149 - cam[0] * .06) % B.w + B.w) % B.w, B.y0 + (i * 61.7) % (B.h * .62), .8 + i % 3 * .6, i % 4 ? '#ffffff8c' : '#ffffffe0');
    for (let i = 0; i < 9; i++) { const x = ((i * 330 + t * c.wind * 6 - cam[0] * .4) % 2400 + 2400) % 2400 - 200, y = 70 + (i * 53) % 130 - cam[1] * .3; for (const [a, b, r] of [[0, 0, 22], [24, -8, 27], [52, 0, 20]]) { dot(ctx, x + a, y + b, r, '#22314f'); } }
    ctx.save(); ctx.scale(Z, Z); ctx.translate(-cam[0], lift() - cam[1]);
    ctx.beginPath(); ctx.moveTo(-900, 4000); ctx.lineTo(-900, c.h[0]); c.h.forEach((y, i) => ctx.lineTo(i * STEP, y)); ctx.lineTo(LENGTH + 900, c.h.at(-1)); ctx.lineTo(LENGTH + 900, 4000); ctx.closePath(); ctx.fillStyle = '#12382a'; ctx.fill(); ctx.strokeStyle = C.accent; ctx.lineWidth = 6; ctx.stroke();
    const [a, b] = c.pond, py = c.h[Math.round((a - 15) / STEP)]; rect(ctx, a, py - 4, b - a, 34, 14, '#3f95d6'); ctx.strokeStyle = '#fff8'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 3; i++) { const x = a + 18 + i * 34 + Math.sin(t * 2 + i) * 6; ctx.moveTo(x, py + 6); ctx.lineTo(x + 18, py + 6); } ctx.stroke();
    const [hx, hy] = c.hole; rect(ctx, hx - 13, hy - 4, 26, 26, 5, '#143a24'); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, hy - 110); ctx.stroke(); const w = Math.sin(t * 4) * 5, d = c.wind < 0 ? -1 : 1; poly(ctx, [[hx, hy - 110], [hx + d * 52, hy - 94 + w], [hx, hy - 76]], C.red);
    [1 - side, side].forEach(i => { const k = fly?.i === i ? fly : s.balls[i]; if (k.done && fly?.i !== i) return; const gy = ground(c, k.x); ctx.beginPath(); ctx.ellipse(k.x, gy, 11, 4, 0, 0, 7); ctx.fillStyle = '#0003'; ctx.fill(); dot(ctx, k.x, k.y - 9 * (k.z ?? 1), 10 * (k.z ?? 1), SIDE[i], '#fff', 3); });
    if (on && sling.v) { const k = s.balls[side], [u, v] = sling.v; arrow(ctx, k.x, k.y - 9, u * 2.2, v * 2.2, Math.hypot(u, v) / 100); }
    ctx.restore();
    // Übersichtskarte
    const mx = x => 20 + x / LENGTH * (W - 40); rect(ctx, 10, 10, W - 20, 50, 14, '#0c0c14cc'); ctx.beginPath(); c.h.forEach((y, i) => ctx.lineTo(mx(i * STEP), 26 + (y - 400) * .11)); ctx.strokeStyle = '#83cf86'; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = '#49a9e6'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(mx(a), 26 + (py - 400) * .11); ctx.lineTo(mx(b), 26 + (py - 400) * .11); ctx.stroke(); poly(ctx, [[mx(hx), 16], [mx(hx) + 14, 22], [mx(hx), 28]], C.red); s.balls.forEach((k, i) => { const z = fly?.i === i ? fly : k; if (!k.done) dot(ctx, mx(z.x), 24 + (ground(c, z.x) - 400) * .11, 6, SIDE[i], '#fff', 2); });
    label(ctx, `Loch ${s.hole + 1} von 3`, 20, 82, 24, '#fff', true, 'left'); label(ctx, c.wind ? `Wind ${c.wind < 0 ? '←' : '→'} ${Math.abs(c.wind)}` : 'Kein Wind', W - 20, 82, 24, '#fff', true, 'right');
    if (on && !sling.v) { ctx.globalAlpha = .7 + .3 * Math.sin(t * 3); label(ctx, `Zurückziehen und loslassen, noch ${Math.round(Math.abs(hx - s.balls[side].x) / 8)} m`, W / 2, H - 26, 24, '#fff', true); }
    fade = Math.max(0, fade - dt * 1.6); if (fade) { ctx.globalAlpha = Math.min(1, fade); ctx.fillStyle = C.bg; ctx.fillRect(B.x0, B.y0, B.w, B.h); } ctx.restore();
  }, { tall: 2.200, wide: 2.600 });
  const sling = slingshot(st, { can: () => on, reach: 230, fire: v => play(v.join()) });
  const scr = (x, y) => [(x - cam[0]) * Z, (y - cam[1] + lift()) * Z];
  return { show: n => { if (s && n.hole !== s.hole) { fade = 1; cam = [0, 0]; } s = n; fly = null; }, destroy: st.stop, turn: (n, a) => { on = a; },
    async move(p, m, n, mine, rules) {
      const rec = [], i = p.turn; rules.apply(p, m, rec); fly = { i, ...p.balls[i] }; await wait(mine ? 0 : 500); st.burst(...scr(fly.x, fly.y), '#83cf86', 8, 120);
      await film(rec, f => { fly = { i, x: f[0], y: f[1] }; }, 1.25); const [x, y, f] = rec.at(-1), [a, b] = scr(x, y);
      if (f === 1) { st.burst(a, b, C.yellow, 30, 260); st.note('Eingelocht!', a, b - 100, C.yellow, 44); } if (f === 2) { st.burst(a, b, '#8fd0ff', 30, 240); st.note('Wasser! +1', a, b - 60, '#dff2ff', 40); }
      if (f) await tween(300, q => { fly = { i, x, y, z: 1 - q }; }); await wait(f ? 800 : 350); this.show(n);
    } };
}
