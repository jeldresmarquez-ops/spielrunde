// Billard, Air Hockey, Snake-Duell
import { C, clamp, dot, ease, frame, label, lerp, play as film, poly, rect, scene, SIDE, stage, touch, tween, wait } from './kit.js';
import { free, H, HOLES, kind, R, W } from '../rules/pool.js';
import { before, DEPTH, GOAL, HALF, MALLET, PUCK, track } from '../rules/hockey.js';
import { snake as S } from '../rules/races.js';

const BALL = ['#fdfaf0', '#f2c31b', '#2563c9', '#dc3b2c', '#6d3aa8', '#ee7d22', '#1f8f4d', '#8c2430', '#16171d'];
export function pool(el, { side, play }) {
  let s = null, on = false, cue = [250, 770], aim = null, from = null, place = false, view = null, stick = null;
  const ball = (ctx, k, x, y, z = 1) => {
    const r = R * z, col = BALL[k > 8 ? k - 8 : k]; dot(ctx, x + 3, y + 5, r, '#0006'); dot(ctx, x, y, r, k > 8 ? BALL[0] : col);
    if (k > 8) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.clip(); ctx.fillStyle = col; ctx.fillRect(x - r, y - r * .56, r * 2, r * 1.12); ctx.restore(); }
    if (k) { dot(ctx, x, y, r * .55, '#fff'); label(ctx, k, x, y + .8, r * .8, '#111'); } dot(ctx, x - r * .35, y - r * .4, r * .18, '#fffb');
  };
  const spot = () => (s.hand ? cue : (b => [b.x, b.y])(s.balls.find(b => !b.k)));
  // Wohin rollt die Weiße: bis zur ersten Kugel oder zur Bande
  const ray = (x, y, u, v) => {
    let best = Math.min(u > 0 ? (W - R - x) / u : u < 0 ? (R - x) / u : 1e9, v > 0 ? (H - R - y) / v : v < 0 ? (R - y) / v : 1e9), hit = null;
    for (const b of s.balls) { if (!b.k) continue; const a = b.x - x, c = b.y - y, m = a * u + c * v, q = a * a + c * c - m * m; if (m <= 0 || q >= 4 * R * R) continue; const d = m - Math.sqrt(4 * R * R - q); if (d < best) { best = d; hit = b; } }
    return { d: Math.max(0, best), hit };
  };
  const drawStick = (ctx, x, y, u, v, back) => { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(v, u)); rect(ctx, -R - 8 - back - 330, -5, 330, 10, 5, '#c98d4e', '#5b3517', 2); rect(ctx, -R - 8 - back - 330, -6, 110, 12, 6, '#2b1a12'); rect(ctx, -R - 14 - back, -5, 8, 10, 2, '#8fd0ff'); ctx.restore(); };
  const st = stage(el, 570, 1070, (ctx, t, dt, B) => {
    scene(ctx, B, '#0d4536'); ctx.translate(35, 35); rect(ctx, -34, -34, 568, 1068, 44, '#1a120e', C.accent, 5); rect(ctx, -12, -12, 524, 1024, 16, '#0c4a3a'); rect(ctx, 0, 0, W, H, 6, '#12664f');
    ctx.strokeStyle = '#ffffff26'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 750); ctx.lineTo(W, 750); ctx.stroke(); dot(ctx, 250, 270, 5, '#ffffff40');
    for (const [x, y] of HOLES) dot(ctx, x, y, 27, '#050507', '#4be3ab66', 4);
    if (!s) return;
    if (view) { view.f.forEach(([x, y, sunk], i) => { if (sunk && !view.sink[i]) view.sink[i] = t; const z = sunk ? 1 - (t - view.sink[i]) * 5 : 1; if (z > 0) ball(ctx, view.k[i], x, y, z); }); return; }
    for (const b of s.balls) if (b.k) { if (on && s.own !== null) { const g = side === 0 ? s.own : 1 - s.own, last = !s.balls.some(q => kind(q.k) === g); if (last ? b.k === 8 : kind(b.k) === g) dot(ctx, b.x, b.y, R + 5 + Math.sin(t * 5) * 1.5, null, `${C.accent}99`, 3); } ball(ctx, b.k, b.x, b.y); }
    const [x, y] = spot(), bad = s.hand && !free(s, Math.round(x), Math.round(y)); if (s.hand && on) dot(ctx, x, y, 30 + Math.sin(t * 5) * 4, bad ? '#ff3b2e44' : '#ffffff1c', bad ? '#ff3b2e' : C.accent, 3);
    ball(ctx, 0, x, y);
    if (aim) {
      const [u, v, p] = aim, r = ray(x, y, u, v), gx = x + u * r.d, gy = y + v * r.d;
      ctx.strokeStyle = '#ffffffb0'; ctx.lineWidth = 3; ctx.setLineDash([4, 12]); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(gx, gy); ctx.stroke(); ctx.setLineDash([]); dot(ctx, gx, gy, R, null, '#fff', 3);
      if (r.hit) { const a = (r.hit.x - gx) / (2 * R), b = (r.hit.y - gy) / (2 * R); ctx.strokeStyle = C.yellow; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(r.hit.x, r.hit.y); ctx.lineTo(r.hit.x + a * 90, r.hit.y + b * 90); ctx.stroke(); }
      drawStick(ctx, x, y, u, v, p * .9); const c = p > 75 ? C.red : p > 40 ? C.yellow : C.accent; rect(ctx, 150, 1007, 200, 16, 8, '#0009'); rect(ctx, 150, 1007, 2 * p, 16, 8, c);
    } else if (stick) drawStick(ctx, x, y, stick[0], stick[1], stick[2]); else if (on) label(ctx, s.hand ? 'Weiße verschieben oder zurückziehen und loslassen' : 'Zurückziehen und loslassen', 250, 1016, 20, C.text, true);
  });
  touch(st, {
    down: (a, b) => { if (!on) return; const x = a - 35, y = b - 35, [u, v] = spot(); if (s.hand && Math.hypot(x - u, y - v) < 48) place = true; else from = [x, y]; },
    move: (a, b, held) => {
      if (!held) return; const x = a - 35, y = b - 35;
      if (place) cue = [clamp(Math.round(x), R, W - R), clamp(Math.round(y), s.n ? R : 750, H - R)];
      else if (from) { const u = from[0] - x, v = from[1] - y, l = Math.hypot(u, v); aim = l < 14 ? null : [u / l, v / l, clamp((l - 8) / 3.4, 3, 100)]; }
    },
    up: a => {
      const go = aim; aim = from = null; if (place) { place = false; return; } if (!go || a === null || !on) return;
      if (s.hand && !free(s, ...cue)) return st.note('Hier liegt eine Kugel', 285, 520, '#ff9db3', 44);
      on = false; stick = [go[0], go[1], go[2] * .9]; play([...(s.hand ? cue : [0, 0]), Math.round(go[0] * 1000), Math.round(go[1] * 1000), Math.round(go[2])].join());
    },
  });
  return { show: n => { s = n; }, destroy: st.stop,
    turn: (n, a) => { s = n; on = a; stick = null; if (n.hand && !place && !free(n, ...cue)) { cue = [250, 770]; for (let i = 0; i < 60 && !free(n, ...cue); i++) cue = [60 + (i * 97) % 380, 780 + (i * 53) % 180]; } },
    async move(p, m, n, mine, rules) {
      const v = m.split(',').map(Number), l = Math.hypot(v[2], v[3]), u = [v[2] / l, v[3] / l], rec = []; s = p; if (p.hand) cue = [v[0], v[1]];
      const back = v[4] * .9; if (!mine) await tween(520, q => { stick = [...u, back * q]; }, ease.inOut); await tween(90, q => { stick = [...u, back * (1 - q)]; }, ease.in); stick = null;
      rules.apply(p, m, rec); view = { f: rec[0], k: (p.hand ? [{ k: 0 }, ...p.balls.filter(b => b.k)] : p.balls).map(b => b.k), sink: {} };
      await film(rec, (f, i, old) => { view.f = f; if (old) f.forEach((b, j) => { if (b[2] && !old[j]?.[2]) st.burst(b[0] + 35, b[1] + 35, BALL[view.k[j] % 8] || '#fff', 22, 380, 500); }); }, 1.5);
      if (!n.end) { if (n.foul) st.note(mine ? 'Foul! Der Gegner darf setzen' : 'Foul! Du darfst die Weiße setzen', 285, 500, '#ff9db3', 34); else if (p.own === null && n.own !== null) st.note(`Du spielst die ${(side === 0 ? n.own : 1 - n.own) ? 'Halben' : 'Vollen'}`, 285, 500, C.yellow, 44); else if (n.sunk.length && n.turn === p.turn) st.note('Nochmal!', 285, 500, C.yellow, 60); }
      await wait(n.foul || n.sunk.length ? 900 : 200); s = n; view = null;
    } };
}

export function hockey(el, { side, play, link }) {
  // Bildschirm: Mitte 0/0, meine Hälfte unten (y > 0). mode: mine = ich rechne den Puck, away = er ist beim Gegner
  let s = null, on = false, mode = '', puck = null, me = { x: 0, y: 118, vx: 0, vy: 0 }, want = [0, 118], foe = { x: 0, y: -118 }, foeTo = [0, -118], path = [], at = 0, live = null, told = 0, trail = [], shake = 0, stop = false, held = false;
  const lim = 100 - MALLET;
  const send = () => { const m = [clamp(Math.round(puck.x), -89, 89), clamp(Math.round(puck.vx), -900, 900), clamp(Math.round(-puck.vy), 60, 900)]; on = false; leaveTo({ x: m[0], vx: m[1], vy: m[2] }); play(m.join()); };
  const leaveTo = p => { path = track(p, HALF).frames.map(([a, b]) => [-a, -b]); at = 0; live = null; mode = 'away'; };
  const step = d => {
    puck.x += puck.vx * d; puck.y += puck.vy * d; const w = 100 - PUCK, f = 1 - .22 * d; puck.vx *= f; puck.vy *= f;
    if (puck.x < -w) { puck.x = -w; puck.vx = Math.abs(puck.vx) * .92; } else if (puck.x > w) { puck.x = w; puck.vx = -Math.abs(puck.vx) * .92; }
    if (puck.y > HALF - PUCK && Math.abs(puck.x) > GOAL - 4 && puck.y < HALF) { puck.y = HALF - PUCK; puck.vy = -Math.abs(puck.vy) * .9; }
    const a = puck.x - me.x, b = puck.y - me.y, l = Math.hypot(a, b), r = PUCK + MALLET;
    if (l < r) {
      const nx = l ? a / l : 0, ny = l ? b / l : -1, v = (puck.vx - me.vx) * nx + (puck.vy - me.vy) * ny; puck.x = me.x + nx * r; puck.y = me.y + ny * r;
      if (v < 0) { puck.vx -= 1.75 * v * nx; puck.vy -= 1.75 * v * ny; const q = Math.hypot(puck.vx, puck.vy), top = 620; if (q > top) { puck.vx *= top / q; puck.vy *= top / q; } if (v < -60) { st.burst(X(puck.x), Y(puck.y), C.accent, 5, 60); shake = Math.min(1, -v / 700); } }
      puck.x = clamp(puck.x, -w, w); if (puck.y > HALF - PUCK && Math.abs(puck.x) > GOAL - 4) puck.y = HALF - PUCK;
    }
    if (puck.y < 0) return send();
    if (puck.y > HALF + PUCK) { on = false; mode = ''; play('m'); }
  };
  const X = x => st.w / 2 + x, Y = y => st.h / 2 + y;
  const mallet = (ctx, x, y, c, dark) => { dot(ctx, x, y + 4, MALLET, '#0008'); dot(ctx, x, y, MALLET, dark, c, 2.5); dot(ctx, x, y, 10, c); dot(ctx, x - 2, y - 3, 5, '#ffffff55'); };
  const st = stage(el, 224, 334, (ctx, t, dt, B) => {
    const d = Math.min(dt, .034), ox = me.x, oy = me.y, l = Math.hypot(want[0] - ox, want[1] - oy), q = l ? Math.min(1, 1300 * d / l) : 0; me.x += (want[0] - ox) * q; me.y += (want[1] - oy) * q;
    if (d > 0) { me.vx = lerp(me.vx, (me.x - ox) / d, .6); me.vy = lerp(me.vy, (me.y - oy) / d, .6); }
    if (on && mode === 'mine') for (let i = 0; i < 8 && on; i++) step(d / 8);
    if (mode === 'away') { if (live) { puck ||= { x: 0, y: -60 }; puck.x = lerp(puck.x, live[0], Math.min(1, d * 16)); puck.y = lerp(puck.y, live[1], Math.min(1, d * 16)); } else if (path.length) { at = Math.min(path.length - 1, at + d * 60); const p = path[Math.floor(at)]; puck = { x: p[0], y: link.bot ? p[1] : Math.max(p[1], -124) }; } }
    if (link.bot && mode !== 'strike') foeTo = [clamp((puck?.x || 0) * .6, -60, 60), -122];
    foe.x = lerp(foe.x, foeTo[0], Math.min(1, d * 13)); foe.y = lerp(foe.y, foeTo[1], Math.min(1, d * 13));
    if (!link.bot && t - told > (on || mode === 'mine' ? .12 : .3) && !stop) { told = t; link.tell({ h: [Math.round(me.x), Math.round(me.y), ...(on && puck ? [Math.round(puck.x), Math.round(puck.y)] : [])] }); }
    scene(ctx, B, '#123c5e'); ctx.save(); shake = Math.max(0, shake - d * 4); ctx.translate(st.w / 2 + Math.sin(t * 90) * shake * 2, st.h / 2);
    rect(ctx, -106, -156, 212, 312, 18, '#0b1220', C.line, 3); rect(ctx, -100, -150, 200, 300, 13, '#111d33');
    ctx.fillStyle = '#ffffff12'; for (let x = -90; x <= 90; x += 20) for (let y = -140; y <= 140; y += 20) ctx.fillRect(x - .7, y - .7, 1.4, 1.4);
    ctx.strokeStyle = '#ffffff40'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-100, 0); ctx.lineTo(100, 0); ctx.stroke(); dot(ctx, 0, 0, 26, null, '#ffffff40', 1.5);
    for (const [y, c, o] of [[-150, SIDE[1 - side], -1], [150, SIDE[side], 1]]) { rect(ctx, -GOAL, y - 4, GOAL * 2, 8, 4, c); ctx.globalAlpha = .18 + .1 * Math.sin(t * 3); ctx.beginPath(); ctx.arc(0, y, 40, o > 0 ? Math.PI : 0, o > 0 ? 2 * Math.PI : Math.PI); ctx.fillStyle = c; ctx.fill(); ctx.globalAlpha = 1; }
    if (puck && mode) { trail.push([puck.x, puck.y]); if (trail.length > 9) trail.shift(); trail.forEach(([x, y], i) => { ctx.globalAlpha = i / 26; dot(ctx, x, y, PUCK * i / 9, C.accent); }); ctx.globalAlpha = 1; dot(ctx, puck.x, puck.y + 3, PUCK, '#0008'); dot(ctx, puck.x, puck.y, PUCK, '#e9fff6', C.accent, 3); dot(ctx, puck.x, puck.y, 5, null, `${C.accent}aa`, 2); }
    mallet(ctx, foe.x, foe.y, SIDE[1 - side], '#4a1626'); mallet(ctx, me.x, me.y, SIDE[side], '#4a1626');
    if (s) { ctx.globalAlpha = .5; label(ctx, s.score[1 - side], 84, -18, 26, SIDE[1 - side]); label(ctx, s.score[side], 84, 20, 26, SIDE[side]); ctx.globalAlpha = 1; }
    if (on && s && !s.puck && !held) label(ctx, 'Zieh deinen Schläger gegen den Puck', 0, 40, 9.5, C.text, true);
    ctx.restore();
  });
  const track2 = (x, y) => { want = [clamp(x - st.w / 2, -lim, lim), clamp(y - st.h / 2 - 8, MALLET - 6, HALF - MALLET)]; };
  touch(st, { down: (x, y) => { held = true; track2(x, y); }, move: (x, y) => { held = true; track2(x, y); } });
  link.hear(x => { const h = x?.h; if (!Array.isArray(h) || (h.length !== 2 && h.length !== 4) || !h.every(Number.isFinite)) return; const c = v => clamp(-v, -150, 150); foeTo = [clamp(-h[0], -lim, lim), clamp(-h[1], -HALF, 0)]; if (h.length === 4 && mode === 'away') live = [clamp(-h[2], -89, 89), c(h[3])]; });
  return { show: n => { s = n; }, destroy: () => { stop = true; st.stop(); },
    turn(n, a) {
      s = n; if (a && on) return; on = a;
      if (a) { mode = 'mine'; live = null; puck = n.puck ? { x: -n.puck.x, y: 1, vx: -n.puck.vx, vy: n.puck.vy } : { x: 0, y: 62, vx: 0, vy: 0 }; if (!n.puck) { held = false; trail = []; } }
      else if (n.turn !== side && !n.puck) { mode = 'away'; path = []; live = null; puck = { x: 0, y: -62 }; trail = []; }
      else if (n.turn !== side && mode !== 'away' && n.puck) leaveTo(n.puck); // App neu geöffnet
    },
    async move(p, m, n, mine) {
      if (m === 'm') {
        if (!mine && link.bot) while (!stop && at < path.length - 1) await frame();
        const y = mine ? HALF : -HALF; st.burst(X(clamp(puck?.x || 0, -30, 30)), Y(y), mine ? '#ff6f91' : C.yellow, 40, 190); shake = 1; mode = ''; puck = null; trail = []; s = n;
        st.note(mine ? 'Tor für den Gegner' : 'Tor!', X(0), Y(0) - 20, mine ? '#ff9db3' : C.yellow, mine ? 17 : 34); await wait(1100); return;
      }
      if (mine) { s = n; return; }
      if (link.bot) {
        const cut = path.findIndex(q => q[1] <= -DEPTH), end = cut < 0 ? path.length - 1 : cut, back = before(n.puck, DEPTH).map(([a, b]) => [-a, -b]);
        while (!stop && path.length && at < end) { if (at > end - 14) { mode = 'away'; foeTo = [back[0][0], back[0][1] - 24]; foe.x = lerp(foe.x, foeTo[0], .2); foe.y = lerp(foe.y, foeTo[1], .2); } await frame(); }
        if (stop) return; mode = 'strike'; const from = puck || { x: 0, y: -62 }; const wait0 = path.length ? 60 : 420; foeTo = [back[0][0], back[0][1] - 26]; await tween(wait0, q => { puck = { x: lerp(from.x, back[0][0], q), y: lerp(from.y, back[0][1], q) }; });
        foeTo = [back[0][0], back[0][1] - 6]; st.burst(X(puck.x), Y(puck.y), SIDE[1 - side], 6, 70); const t0 = performance.now();
        for (;;) { const i = Math.floor((performance.now() - t0) * .06); if (i >= back.length || stop) break; puck = { x: back[i][0], y: back[i][1] }; if (i > 8) foeTo = [back[0][0] * .6, -122]; await frame(); }
      } else { mode = 'strike'; const a = puck || { x: 0, y: -60 }, b = [-n.puck.x, 0]; await tween(clamp(Math.abs(a.y) * 1.6, 40, 160), q => { puck = { x: lerp(a.x, b[0], q), y: lerp(a.y, b[1], q) }; }, ease.line); }
      s = n;
    } };
}

export function snake(el, { side }) {
  let st, live = true, finish = null, key = null;
  const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
  return { stop: () => { live = false; st?.stop(); removeEventListener('keydown', key); }, end: won => finish?.(won), run(seed, score, done, link = {}) {
    const make = (c, next) => { const body = S.start(); return { c, body, dir: [0, -1], grow: 0, n: 0, next, food: next(body), out: 0, pop: 0 }; };
    const me = make(SIDE[side], S.apples(seed)), foe = make(SIDE[1 - side], S.apples(seed)), turns = [], Q = 22, X0 = 15, Y0 = 138;
    let time = 0, gap = 0, over = false, seenFoe = 0, sent = 0, shown = -1, toldAt = 0, hint = 0;
    const hits = (o, x, y) => x < 0 || y < 0 || x >= S.W || y >= S.H || o.body.some((p, i) => i < o.body.length - (o.grow ? 0 : 1) && p.x === x && p.y === y);
    const step = o => {
      const x = o.body[0].x + o.dir[0], y = o.body[0].y + o.dir[1]; if (hits(o, x, y)) { o.out = 1; return false; }
      o.body.unshift({ x, y }); if (o.grow) o.grow--; else o.body.pop();
      if (x === o.food.x && y === o.food.y) { o.n++; o.grow++; o.food = o.next(o.body); return true; } return false;
    };
    // Der Bot sucht den kürzesten Weg zum Apfel und achtet auf genug Platz – bis er genug Äpfel hat.
    const room = (x, y) => { const seen = new Set([y * 15 + x]), line = [[x, y]]; while (line.length && seen.size < 90) { const [a, b] = line.shift(); for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = a + u, d = b + v, k = d * 15 + c; if (!seen.has(k) && !hits(foe, c, d)) { seen.add(k); line.push([c, d]); } } } return seen.size; };
    const think = () => {
      const h = foe.body[0], all = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([a, b]) => a !== -foe.dir[0] || b !== -foe.dir[1]), dist = ([a, b]) => Math.abs(h.x + a - foe.food.x) + Math.abs(h.y + b - foe.food.y);
      if (foe.n >= link.goal && Math.random() < .12) return; const ok = all.filter(([a, b]) => !hits(foe, h.x + a, h.y + b)); if (!ok.length) return;
      const need = Math.min(foe.body.length + 4, 60); ok.sort((a, b) => (room(h.x + b[0], h.y + b[1]) >= need) - (room(h.x + a[0], h.y + a[1]) >= need) || dist(a) - dist(b)); foe.dir = ok[0];
    };
    const worm = (ctx, o, x0, y0, q, t) => {
      rect(ctx, x0 - 3, y0 - 3, S.W * q + 6, S.H * q + 6, q * .4, '#0b0e18', o === me ? C.accent : '#ff6f91', o === me ? 3 : 2);
      if (q > 10) { ctx.fillStyle = '#ffffff10'; for (let i = 0; i < S.W * S.H; i++) ctx.fillRect(x0 + (i % S.W + .5) * q - 1, y0 + (Math.floor(i / S.W) + .5) * q - 1, 2, 2); }
      const f = o.food; if (f) { const r = q * (.36 + Math.sin(t * 6) * .04); dot(ctx, x0 + (f.x + .5) * q, y0 + (f.y + .5) * q, r * 1.7, '#ff4b3f2e'); dot(ctx, x0 + (f.x + .5) * q, y0 + (f.y + .5) * q, r, '#ff4b3f'); if (q > 10) { ctx.strokeStyle = '#8fd08a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x0 + (f.x + .5) * q, y0 + (f.y + .15) * q); ctx.lineTo(x0 + (f.x + .7) * q, y0 + f.y * q - 1); ctx.stroke(); } }
      ctx.globalAlpha = o.out ? .35 : 1; const p = o.body.map(b => [x0 + (b.x + .5) * q, y0 + (b.y + .5) * q]); if (!p.length) { ctx.globalAlpha = 1; return; }
      ctx.lineCap = ctx.lineJoin = 'round'; for (const [w, c] of [[q * .86, `${o.c}44`], [q * .68, o.c]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); p.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); if (p.length === 1) ctx.lineTo(p[0][0] + .1, p[0][1]); ctx.stroke(); }
      const [a, b] = p[0]; dot(ctx, a, b, q * .42, o.c); if (q > 10) for (const k of [-1, 1]) { const u = a + o.dir[0] * 3 + o.dir[1] * k * 5, v = b + o.dir[1] * 3 + o.dir[0] * k * 5; dot(ctx, u, v, 3.6, '#fff'); dot(ctx, u + o.dir[0], v + o.dir[1], 1.8, C.ink); } ctx.globalAlpha = 1;
    };
    const crash = o => { const [x, y] = o === me ? [X0 + (o.body[0].x + .5) * Q, Y0 + (o.body[0].y + .5) * Q] : [70, 60]; st.burst(x, y, o.c, 40, 260); };
    st = stage(el, 360, 548, (ctx, t, dt, B) => {
      if (!over && live) {
        time += dt; gap += dt * 1000; hint += dt;
        while (gap > S.pace(time) && !over && live) {
          gap -= S.pace(time); while (turns.length) { const d = turns.shift(); if (d[0] !== -me.dir[0] || d[1] !== -me.dir[1]) { if (d[0] !== me.dir[0] || d[1] !== me.dir[1]) { me.dir = d; break; } } }
          if (link.bot && !foe.out) { think(); if (step(foe)) { link.botScore(foe.n); me.grow++; st.note('Du wächst!', 180, Y0 + 40, '#ff9db3', 22); } if (foe.out) { crash(foe); link.fell(foe.n); if (!live) break; } }
          if (step(me)) { foe.grow++; st.burst(X0 + (me.body[0].x + .5) * Q, Y0 + (me.body[0].y + .5) * Q, '#ff6a4d', 14, 130); st.note('Gegner wächst!', 180, Y0 + 40, C.accent, 20); }
          if (me.out) { over = true; crash(me); }
        }
        if (!link.bot) { const f = link.foe(); if (f > seenFoe) { me.grow += f - seenFoe; seenFoe = f; st.note('Du wächst!', 180, Y0 + 40, '#ff9db3', 22); } foe.n = seenFoe; if (t - toldAt > .22) { toldAt = t; link.tell({ s: me.body.map(p => p.y * 15 + p.x), a: me.food.y * 15 + me.food.x }); } }
        if (me.n !== shown && t - sent > .55) { sent = t; shown = me.n; score(me.n); }
      }
      scene(ctx, B, '#173a2c'); worm(ctx, foe, 15, 8, 7, t); worm(ctx, me, X0, Y0, Q, t);
      label(ctx, 'Gegner', 140, 24, 15, C.soft, false, 'left'); label(ctx, foe.n, 140, 52, 32, foe.c, false, 'left'); label(ctx, 'Du', 250, 24, 15, C.soft, false, 'left'); label(ctx, me.n, 250, 52, 32, me.c, false, 'left');
      label(ctx, 'Dein Apfel macht den', 140, 84, 13, C.soft, false, 'left'); label(ctx, 'Gegner länger.', 140, 101, 13, C.soft, false, 'left');
      if (hint < 3.5) label(ctx, 'Wische, um zu lenken', 180, Y0 + 250, 24, '#fff', true);
      if (over && live) { live = false; done(me.n); }
    }, { tall: 1.05 });
    finish = won => { if (won && !foe.out && live) { foe.out = 1; crash(foe); } live = false; };
    link.hear?.(x => { const ok = v => Number.isInteger(v) && v >= 0 && v < 255; if (!Array.isArray(x?.s) || x.s.length > 255 || !x.s.every(ok) || !ok(x.a)) return; const p = v => ({ x: v % 15, y: Math.floor(v / 15) }); foe.body = x.s.map(p); foe.food = p(x.a); });
    const turn = d => { if (turns.length < 3) turns.push(d); }; let a = null;
    touch(st, { down: (x, y) => { a = [x, y]; }, up: () => { a = null; }, move: (x, y, held) => { if (!held || !a) return; const u = x - a[0], v = y - a[1]; if (Math.max(Math.abs(u), Math.abs(v)) < 16) return; turn(Math.abs(u) > Math.abs(v) ? [Math.sign(u), 0] : [0, Math.sign(v)]); a = [x, y]; } });
    key = e => { const d = DIRS[e.key]; if (d && !e.target.closest?.('input')) { e.preventDefault(); if (!e.repeat) turn(d); } }; addEventListener('keydown', key);
  } };
}
