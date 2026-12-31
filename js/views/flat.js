// Flache Spiele mit dicken schwarzen Linien: Tischtennis, Tiere stapeln, Fußball-Billard, Käsekästchen, Cornhole, Flappy Jump
import { C, clamp, dot, ease, frame, glide, label, lerp, play as film, poly, rect, stage, tenth, touch, tween, wait } from './kit.js';
import { buzz } from '../haptic.js';
import { BALL, BAT, FAST, LONG, OUT, path, WIDE } from '../rules/pong.js';
import { DROP, KINDS, topOf } from '../rules/animals.js';
import * as F from '../rules/soccer.js';
import { EDGES, N } from '../rules/boxes.js';
import * as K from '../rules/cornhole.js';
import { flappy as J } from '../rules/races.js';

export const DUO = ['#ff5f57', '#00c8ff'];
const INK = '#0b0b0e', DARK = ['#c9413a', '#0096c4'];
const fill = (ctx, B, c) => { ctx.fillStyle = c; ctx.fillRect(B.x0, B.y0, B.w, B.h); };
const oval = (ctx, x, y, a, b, c, turn = 0, stroke, lw = 3) => { ctx.beginPath(); ctx.ellipse(x, y, a, b, turn, 0, Math.PI * 2); if (c) { ctx.fillStyle = c; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } };
const text = (ctx, t, x, y, size, c = '#fff', align) => label(ctx, t, x, y, size, c, false, align);

export function pong(el, { side, play, link }) {
  // Netz bei y = 0, meine Hälfte unten (y > 0). mode: mine = Ball kommt zu mir, away = Ball fliegt weg, serve = Aufschlag
  let s = null, on = false, mode = '', b = null, t = 0, me = { x: 0, y: 215, vx: 0, vy: 0 }, want = [0, 215], foe = { x: 0, y: -215 }, foeTo = [0, -215], ball = null, rate = 1, told = 0, stop = false, held = false, trail = [], fix = 0; const foeAt = glide();
  const X = x => st.w / 2 + x, Y = y => st.h / 2 + y;
  const strike = p => {
    const v = clamp(Math.max(0, -me.vy) + Math.abs(me.vx) * .25, 0, 900), rally = s.rally;
    const lx = clamp(p.x * .3 + (p.x - me.x) * 1.5 + clamp(me.vx, -900, 900) * .1, -94, 94), ms = clamp(1040 - v * .72 - Math.min(rally, 18) * 13, FAST, 1100);
    const m = [clamp(p.x, -190, 190), clamp(p.y, 0, 290), lx, clamp(118 + v * .07 + (p.y - me.y) * -.4, 45, 183), ms].map(Math.round);
    on = false; st.burst(X(p.x), Y(p.y), '#fff', 8, 120); buzz(18); b = { x: m[0], y: m[1], lx: m[2], ly: m[3], ms: m[4] }; t = 0; rate = link.bot ? 1 : clamp(900 / (900 + link.rtt()), .65, 1); mode = 'away'; play(m.join());
  };
  const bat = (ctx, x, y, c, up) => {
    const d = up ? -1 : 1; ctx.save(); ctx.translate(x, y); dot(ctx, 9, 4, BAT + 3, '#0003');
    rect(ctx, -10, d > 0 ? 20 : -58, 20, 38, 1, INK); rect(ctx, -4.5, d > 0 ? 18 : -52, 9, 34, 0, c); dot(ctx, 0, 0, BAT, INK); dot(ctx, 0, 0, BAT - 6, c); ctx.beginPath(); ctx.arc(0, 0, BAT - 5, 0, 7); ctx.save(); ctx.clip(); ctx.fillStyle = INK; ctx.fillRect(-BAT, d * 15 - 3, BAT * 2, 6); ctx.restore(); ctx.restore();
  };
  const st = stage(el, 330, 580, (ctx, now, dt, B) => {
    const d = Math.min(dt, .034), ox = me.x, oy = me.y, l = Math.hypot(want[0] - ox, want[1] - oy), q = l ? Math.min(1, 2400 * d / l) : 0; me.x += (want[0] - ox) * q; me.y += (want[1] - oy) * q;
    if (d > 0) { me.vx = lerp(me.vx, (me.x - ox) / d, .5); me.vy = lerp(me.vy, (me.y - oy) / d, .5); }
    if (mode === 'mine' && b) {
      for (let i = 1; i <= 4 && on; i++) { t += d * 250; const p = ball = path(b, t), mx = lerp(ox, me.x, i / 4), my = lerp(oy, me.y, i / 4); if (p.k >= 1 && Math.hypot(p.x - mx, p.y - my) < BALL + BAT - 2) { strike(p); break; } if (p.dead || p.y > OUT) { on = false; mode = 'lost'; play('m'); } }
    } else if (mode === 'away' && b) { t += d * 1000 * rate; const p = path(b, t); ball = { ...p, x: -p.x, y: -p.y }; if (!link.bot && p.y > 205) rate = Math.max(.25, rate - d * 1.6); }
    else if (mode === 'serve') { ball = { x: 0, y: (on ? 1 : -1) * 150, h: 3 + Math.abs(Math.sin(now * 4)) * 9, k: 1 }; if (on && Math.hypot(me.x, me.y - 150) < BALL + BAT) strike({ x: 0, y: 150 }); }
    if (link.bot && mode !== 'swing') foeTo = mode === 'away' && ball ? [clamp(ball.x * .8, -110, 110), -212] : [foeTo[0] * .96, -212];
    if (!link.bot && now > fix) foeTo = foeAt.at() || foeTo; const quick = Math.min(1, d * (link.bot ? 14 : 34)); foe.x = lerp(foe.x, foeTo[0], quick); foe.y = lerp(foe.y, foeTo[1], quick);
    if (!link.bot && !stop && now - told > link.gap()) { told = now; link.tell({ h: [tenth(me.x), tenth(me.y)] }); }
    fill(ctx, B, '#fbd071'); const w = WIDE, h = LONG; rect(ctx, X(-w - 10), Y(-h - 10), 2 * w + 20, 2 * h + 20, 0, INK); rect(ctx, X(-w), Y(-h), 2 * w, 2 * h, 0, '#79cb3e'); ctx.fillStyle = '#fff'; ctx.fillRect(X(-5), Y(-h), 10, 2 * h);
    ctx.fillStyle = INK; ctx.fillRect(X(-w), Y(-7), 2 * w, 14); ctx.fillStyle = '#fff'; ctx.fillRect(X(-w), Y(-2), 2 * w, 4);
    if (s) { ctx.globalAlpha = .9; dot(ctx, B.x0, Y(0), 44, '#fff'); text(ctx, s.score[1 - side], B.x0 + 21, Y(-16), 22, DUO[1 - side]); dot(ctx, B.x0 + 21, Y(0), 2.5, '#474f5e'); text(ctx, s.score[side], B.x0 + 21, Y(17), 22, DUO[side]); ctx.globalAlpha = 1; }
    bat(ctx, X(foe.x), Y(foe.y), DUO[1 - side], true); bat(ctx, X(me.x), Y(me.y), DUO[side]);
    if (ball && mode) {
      const z = 1 + ball.h / 95, x = X(ball.x), y = Y(ball.y); ctx.globalAlpha = .2; dot(ctx, x + 5 + ball.h * .75, y + 2, BALL * .95, '#000'); trail.push([x, y]); if (trail.length > 8) trail.shift(); trail.forEach(([a, c], i) => { ctx.globalAlpha = i / 30; dot(ctx, a, c, BALL * i / 8, '#fff'); }); ctx.globalAlpha = 1;
      dot(ctx, x, y, (BALL + 2.5) * z, INK); dot(ctx, x, y, (BALL - 3.5) * z, '#fff');
    }
    if (on && mode === 'serve') { const u = .75 + .25 * Math.sin(now * 5); ctx.globalAlpha = u; label(ctx, 'Schlag den Ball mit dem Schläger', X(0), Y(82), 15.5, '#fff', true); ctx.globalAlpha = 1; }
  }, { tall: 1.3, wide: 1.4 });
  const at = (x, y) => { held = true; want = [clamp(x - st.w / 2, -150, 150), clamp(y - st.h / 2 - 26, 24, 262)]; };
  touch(st, { down: at, move: at });
  link.hear((x, c) => { const h = x?.h; if (Array.isArray(h) && h.length === 2 && h.every(Number.isFinite)) foeAt.push(c, [clamp(-h[0], -150, 150), clamp(-h[1], -262, -20)]); });
  const serve = () => { mode = 'serve'; b = null; trail = []; };
  return { show: n => { s = n; }, destroy: () => { stop = true; st.stop(); },
    turn(n, a) {
      s = n; if (a && on) return; on = a;
      if (!n.ball) { if (mode !== 'serve') serve(); } else if (a) { b = n.ball; t = 0; mode = 'mine'; } else if (mode !== 'away') { b = n.ball; t = 0; rate = 1; mode = 'away'; }
    },
    async move(p, m, n, mine) {
      if (m === 'm') {
        if (!mine) { rate = 1.1; for (let i = 0; i < 90 && !stop && b && path(b, t).y < 330; i++) await frame(); }
        st.note(mine ? 'Punkt für den Gegner' : 'Punkt für dich!', X(0), Y(0) - 40, mine ? '#ffd9d6' : '#fff', 25); mode = ''; ball = null; s = n; await wait(850); foeTo = [0, -215]; serve(); return;
      }
      if (mine) { s = n; return; }
      const v = m.split(',').map(Number), hit = [-v[0], -v[1]];
      if (p.ball && b && mode === 'away') { // warten, bis der Ball beim Gegner ist
        rate = link.bot ? 1 : 1.7; while (!stop && path(b, t).y < v[1] - 6 && path(b, t).k < 1.9) { if (path(b, t).k > .6) { foeTo = [hit[0], hit[1] - 14]; fix = performance.now() / 1000 + .16; } await frame(); }
      } else { mode = 'swing'; ball ||= { x: 0, y: -150, h: 4 }; if (link.bot) { foeTo = [0, -240]; await wait(500); } foeTo = [hit[0], hit[1] - 14]; fix = performance.now() / 1000 + .16; await wait(link.bot ? 170 : 40); }
      if (stop) return; st.burst(X(hit[0]), Y(hit[1]), '#fff', 7, 110); s = n; b = n.ball; t = 0; mode = 'mine'; trail = [];
    } };
}

// ---------- Tiere stapeln ----------
const LOOK = { elephant: '#9a9a9c', pig: '#ff9fb6', turtle: '#7fc05a', croc: '#4fae4c', giraffe: '#ffc640', hippo: '#a892c9', penguin: '#39404e', cat: '#ff9d45', bear: '#a86b3c' };
// Umriss mit runden Ecken
const trace = (ctx, p, r = 11) => { ctx.beginPath(); p.forEach((q, i) => { const cut = o => { const l = Math.hypot(o[0] - q[0], o[1] - q[1]), k = Math.min(r, l * .47) / l; return [q[0] + (o[0] - q[0]) * k, q[1] + (o[1] - q[1]) * k]; }, a = cut(p[(i + p.length - 1) % p.length]), b = cut(p[(i + 1) % p.length]); if (i) ctx.lineTo(...a); else ctx.moveTo(...a); ctx.quadraticCurveTo(...q, ...b); }); ctx.closePath(); };
export function beast(ctx, k, t = 0) { // zeichnet um den Schwerpunkt; Umriss = Form der Physik
  const p = KINDS[k], c = LOOK[k], [ox, oy] = p.move, blink = t % 4 < .14, eye = (x, y, r = 3) => (blink ? rect(ctx, x - r, y - .8, r * 2, 1.6, 1, INK) : dot(ctx, x, y, r, INK));
  const line = (d, w = 3, col = INK) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(new Path2D(d)); }, area = (d, col, lw = 0) => { const q = new Path2D(d); ctx.fillStyle = col; ctx.fill(q); if (lw) { ctx.strokeStyle = INK; ctx.lineWidth = lw; ctx.stroke(q); } };
  const tail = (d, w, col = c) => { line(d, w + 5); line(d, w, col); };
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  ctx.translate(-ox, -oy);
  if (k === 'elephant') tail('M42-12C48 0 44 10 45 22', 3.5); if (k === 'pig') tail('M32-8c8-1 9-10 3-9s-2 9 6 6', 2.5, '#e8748f'); if (k === 'giraffe') { tail('M28-4c8 6 5 14 6 20', 2.5, '#b9772a'); line('M-14-58l-2-7M-9-57l1-7', 3.5); } if (k === 'hippo') tail('M41-6c6 2 6 8 4 11', 2.5); if (k === 'bear') dot(ctx, 42, -8, 5, c, INK, 3);
  const q = p.map(([x, y]) => [x + ox, y + oy]); trace(ctx, q); ctx.fillStyle = c; ctx.fill(); ctx.save(); ctx.clip();
  ctx.fillStyle = '#ffffff30'; ctx.beginPath(); ctx.ellipse(0, Math.min(...q.map(v => v[1])) - 2, 60, 16, 0, 0, 7); ctx.fill();
  if (k === 'turtle') { area('M-26 2C-24-34 30-34 34 3Z', '#b9743a'); line('M-13 2-8-22M4 3V-28M21 3 15-22M-24-10h54', 3, '#8a5024'); line('M-29 3H36', 4); }
  if (k === 'croc') { area('M-60 4-36 3-24 8 60 6V24H-60Z', '#cfe59a'); line('M-20-12l5 6 5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6 5-6 5 6 5-5', 3, '#2f7a34'); }
  if (k === 'giraffe') { for (const [x, y, r] of [[2, -2, 6], [15, -5, 5], [22, 5, 5], [8, 8, 4], [-8, -20, 4.5], [-13, -34, 4], [-7, 2, 4.5], [24, 22, 4], [-10, 22, 4]]) dot(ctx, x, y, r, '#c57a26'); ctx.fillStyle = '#8a5024'; ctx.fillRect(-20, 44, 60, 10); }
  if (k === 'penguin') oval(ctx, -5, 10, 14, 27, '#fff'); if (k === 'cat') line('M0-12v9M9-12v9M-9-11v8M32-16h8M29-28h9', 4, '#d9742a'); if (k === 'hippo') oval(ctx, -44, 4, 14, 13, '#c9b7e2'); if (k === 'bear') oval(ctx, -44, 1, 11, 9, '#dba878');
  if (k === 'elephant') { line('M-46 12h8M-46 18h8M-45 24h8', 2, '#6d6d70'); line('M-16 32h.1M-9 32h.1M25 32h.1M32 32h.1', 4, '#e9e9ea'); }
  if (k === 'pig') line('M-22 27h12M13 27h12', 5, '#b75570'); ctx.restore();
  trace(ctx, q); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  if (k === 'elephant') { area('M-24-22C-8-30-2-14-8 2-14 6-24-2-24-22Z', '#7d7d80', 2.5); eye(-33, -9); }
  if (k === 'pig') { eye(-30, -7); area('M-42-3h5v11h-5z', '#e8748f', 2.5); line('M-21-29-14-21', 2.5); line('M-34 8q4 3 7 0', 2); }
  if (k === 'turtle') { eye(-38, -9, 2.6); line('M-44-3h7', 2); } if (k === 'croc') { dot(ctx, -28, -12, 4, '#fff', INK, 2); eye(-29, -12, 1.8); line('M-56 2l5-2 5 3 5-3 5 3 6-2', 2); dot(ctx, -55, -1, 1.3, INK); }
  if (k === 'giraffe') { eye(-19, -51, 2.6); line('M-30-43h7', 2); area('M-6-56 2-60 0-52Z', c, 2.5); } if (k === 'hippo') { eye(-31, -15); dot(ctx, -44, -5, 1.6, INK); dot(ctx, -39, -7, 1.6, INK); line('M-46 5q9 3 14-1', 2.2); }
  if (k === 'penguin') { eye(-7, -26, 2.8); area('M-14-27-26-20-14-19Z', '#ffa726', 2.5); line('M15-10c5 6 6 10 5 17', 3); area('M-20 36c0-6 8-6 14-4v4zM4 36c0-6 8-6 14-4v4z', '#ffa726', 2.5); }
  if (k === 'cat') { eye(-31, -13); eye(-20, -13); area('M-28-8h5l-2.500 3z', '#d9566b'); line('M-25.500-5v2M-33-6h-7M-33-3l-6 2', 1.6); } if (k === 'bear') { eye(-34, -9); dot(ctx, -46, -4, 3.4, INK); line('M-44 4q5 3 9 0', 2.2); dot(ctx, -27, -21, 2.4, '#7a4a26'); }
  ctx.restore();
}
export function animals(el, { side, play }) {
  el.innerHTML = '<div class="pad"></div><div class="keys fall"><button class="btn danger" data-d>FALLEN</button></div>';
  let s = null, on = false, x = 0, rot = 0, turnA = 0, film0 = null, top = 0, shake = 0; const bd = el.querySelector('button');
  const bent = (ctx, x, y, d) => { ctx.save(); ctx.translate(x, y); ctx.scale(d, d); for (const [c, w] of [[INK, 17], ['#fff', 8]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(-32, 10); ctx.quadraticCurveTo(-2, -30, 30, 6); ctx.moveTo(31, -14); ctx.lineTo(31, 8); ctx.lineTo(9, 8); ctx.stroke(); } ctx.restore(); };
  const st = stage(el.firstChild, 360, 420, (ctx, t, dt, B) => {
    if (!s) return; const H = st.h; fill(ctx, B, '#f79a7b'); const goal = topOf(s.bodies); top = lerp(top, goal, 1 - Math.exp(-dt * 4)); shake = Math.max(0, shake - dt * 3); const z = Math.min(1.12, (H - 60) / (265 - top));
    for (let i = 0; i < 5; i++) oval(ctx, (i * 97 + t * 6) % 460 - 50, 50 + i * 61, 34, 12, '#ffffff1f');
    ctx.save(); ctx.translate(180 + Math.sin(t * 70) * shake * 4, H - 44); ctx.scale(z, z);
    rect(ctx, -130, 0, 260, 24, 6, INK); rect(ctx, -126, 4, 252, 16, 3, '#86b324'); rect(ctx, -126, 4, 252, 6, 3, '#aed348');
    const one = (k, a, b, c, d) => { ctx.save(); ctx.transform(c, d, -d, c, a, b); beast(ctx, k, t + a); ctx.restore(); };
    if (film0) film0.f.forEach((b, i) => one(film0.k[i], ...b)); else {
      for (const b of s.bodies) one(b.k, b.x, b.y, b.c, b.s);
      if (s.lost < 0) { const a = turnA, px = on ? x : Math.sin(t * 1.5) * 30, py = goal - DROP; if (on) { ctx.setLineDash([2, 10]); ctx.strokeStyle = '#ffffffb0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(px, py + 40); ctx.lineTo(px, 0); ctx.stroke(); ctx.setLineDash([]); } ctx.globalAlpha = on ? 1 : .6; one(s.next, px, py, Math.cos(a), Math.sin(a)); ctx.globalAlpha = 1; }
    }
    ctx.restore(); text(ctx, `${s.n} ${s.n === 1 ? 'Tier' : 'Tiere'}`, 180, 20, 19); turnA = lerp(turnA, rot * Math.PI / 4, 1 - Math.exp(-dt * 16));
    if (on && !film0 && s.n < 2 && !x && !rot) { const y = Math.max(74, H * .16); bent(ctx, 180, y - 22, 1); text(ctx, 'Tippe auf den Bildschirm,', 180, y + 8, 18); text(ctx, 'um das Tier zu drehen!', 180, y + 29, 18); bent(ctx, 180, y + 60, -1); }
  }, { tall: 1.9 });
  let last = 0, way = 0; touch(st, { down: a => { last = a; way = 0; }, move: (a, b, h) => { if (h && on) { way += Math.abs(a - last); if (way > 6) x = clamp(Math.round(x + (a - last)), -140, 140); last = a; } }, up: a => { if (on && a !== null && way <= 6) rot++; } });
  const key = e => { if (!on || e.target.closest?.('input')) return; if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') x = clamp(x + (e.code === 'ArrowLeft' ? -5 : 5), -140, 140); else if (e.code === 'ArrowUp') rot++; else if (e.code === 'ArrowDown') bd.click(); else return; e.preventDefault(); }; addEventListener('keydown', key);
  bd.onclick = () => play(`${x},${rot % 8}`);
  return { show: n => { s = n; film0 = null; }, destroy: () => { st.stop(); removeEventListener('keydown', key); }, turn: (n, a) => { on = a; bd.disabled = !a; if (a) { x = 0; rot = 0; turnA = 0; } },
    async move(p, m, n, mine, rules) {
      if (!mine) { const [tx, r] = m.split(',').map(Number); on = true; await tween(650, q => { x = Math.round(tx * q); rot = Math.round(r * q); }, ease.inOut); await wait(200); on = false; }
      const rec = []; rules.apply(p, m, rec); const k = [...p.bodies.map(b => b.k), p.next]; film0 = { f: rec[0], k };
      let thud = 0; const land = rec.findIndex((f, i) => i > 3 && f.at(-1)[1] - rec[i - 1].at(-1)[1] < 1);
      await film(rec, (f, i) => { film0.f = f; if (i >= land && land > 0 && !thud) { thud = shake = 1; buzz(25); } }, 1.6);
      if (n.lost >= 0) { st.note('Umgekippt!', 180, 170, '#fff', 38); await wait(900); } s = n; if (n.lost < 0) film0 = null; await wait(150);
    } };
}

// ---------- Fußball-Billard ----------
const star = (ctx, x, y, r, turn, c) => poly(ctx, Array.from({ length: 10 }, (_, i) => { const a = turn - Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .46 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), c, c, r * .18);
export function soccer(el, { side, play }) {
  let s = null, on = false, sel = null, view = null, spin = 0, last = null;
  const O = [40, 84], P = (x, y) => (side ? [O[0] + F.W - x, O[1] + F.H - y] : [O[0] + x, O[1] + y]);
  const st = stage(el, 680, 1068, (ctx, t, dt, B) => {
    fill(ctx, B, '#2f5a1f'); const [x0, y0] = O;
    for (const [y, c] of [[y0 - F.DEEP - 8, DUO[1 - side]], [y0 + F.H + 4, DUO[side]]]) { const x = x0 + F.W / 2 - F.GOAL; rect(ctx, x - 9, y - 6, F.GOAL * 2 + 18, F.DEEP + 16, 8, INK); rect(ctx, x, y + 2, F.GOAL * 2, F.DEEP, 3, c); ctx.strokeStyle = '#ffffff66'; ctx.lineWidth = 2; ctx.beginPath(); for (let i = 1; i < 10; i++) { ctx.moveTo(x + i * 20, y + 2); ctx.lineTo(x + i * 20, y + F.DEEP); } for (let i = 1; i < 4; i++) { ctx.moveTo(x, y + i * 16); ctx.lineTo(x + F.GOAL * 2, y + i * 16); } ctx.stroke(); }
    rect(ctx, x0 - 10, y0 - 10, F.W + 20, F.H + 20, 16, INK); for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? '#6fbf38' : '#7dcf43'; ctx.fillRect(x0, y0 + i * 100, F.W, 100); }
    for (const [y, c] of [[y0 - 11, '#6fbf38'], [y0 + F.H - 1, '#6fbf38']]) { ctx.fillStyle = c; ctx.fillRect(x0 + F.W / 2 - F.GOAL, y, F.GOAL * 2, 12); }
    ctx.strokeStyle = '#ffffffc0'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(x0, y0 + 450); ctx.lineTo(x0 + F.W, y0 + 450); ctx.rect(x0 + 130, y0, 340, 130); ctx.rect(x0 + 130, y0 + F.H - 130, 340, 130); ctx.stroke(); dot(ctx, x0 + 300, y0 + 450, 88, null, '#ffffffc0', 6); dot(ctx, x0 + 300, y0 + 450, 9, '#ffffffc0');
    for (const [x, y] of [[-1, 0], [1, 0], [-1, 1], [1, 1]]) dot(ctx, x0 + 300 + x * F.GOAL, y0 + y * F.H, 11, '#fff', INK, 5); if (!s) return;
    const men = view ? view.f.slice(0, -1).map((p, i) => ({ x: p[0], y: p[1], c: view.c[i] })) : s.men, bp = view ? view.f.at(-1) : [s.ball.x, s.ball.y], pulse = .5 + .5 * Math.sin(t * 5);
    men.forEach((m, i) => { const [x, y] = P(m.x, m.y); dot(ctx, x + 6, y + 9, F.R, '#0003'); if (on && !sel && m.c === side) dot(ctx, x, y, F.R + 7 + pulse * 5, null, '#ffffffb0', 5); dot(ctx, x, y, F.R, INK); dot(ctx, x, y, F.R - 7, DUO[m.c]); star(ctx, x, y, 18, m.c === side ? 0 : Math.PI, '#fff'); });
    const [bx, by] = P(...bp); if (last) spin += Math.hypot(bx - last[0], by - last[1]) * .03; last = [bx, by]; dot(ctx, bx + 5, by + 7, F.BALL, '#0003'); dot(ctx, bx, by, F.BALL, '#fff', INK, 5); ctx.save(); ctx.beginPath(); ctx.arc(bx, by, F.BALL - 3, 0, 7); ctx.clip(); const pent = (x, y, r) => poly(ctx, Array.from({ length: 5 }, (_, i) => { const a = spin + i * Math.PI * .4; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }), INK); pent(bx, by, 8); for (let i = 0; i < 5; i++) { const a = spin + i * Math.PI * .4; pent(bx + Math.cos(a) * 20, by + Math.sin(a) * 20, 7.5); } ctx.restore();
    if (sel && sel.v) { const [x, y] = P(s.men[sel.i].x, s.men[sel.i].y), [u, v] = sel.v, l = Math.hypot(u, v); if (l > 5) { const a = u / l, b = v / l, n = F.R + 14 + l * 2.1, c = l > 75 ? '#ff4136' : l > 40 ? '#ffd23c' : '#fff', w = 13; poly(ctx, [[x + a * (F.R + 6) - b * w, y + b * (F.R + 6) + a * w], [x + a * n - b * w, y + b * n + a * w], [x + a * n - b * w * 2.1, y + b * n + a * w * 2.1], [x + a * (n + 36), y + b * (n + 36)], [x + a * n + b * w * 2.1, y + b * n - a * w * 2.1], [x + a * n + b * w, y + b * n - a * w], [x + a * (F.R + 6) + b * w, y + b * (F.R + 6) - a * w]], c, INK, 6); } }
    ctx.globalAlpha = .55; label(ctx, s.score[1 - side], x0 + F.W - 40, y0 + 414, 60, '#fff'); label(ctx, s.score[side], x0 + F.W - 40, y0 + 492, 60, '#fff'); ctx.globalAlpha = 1;
    if (on && !sel && s.n < 2) label(ctx, 'Scheibe zurückziehen und loslassen', x0 + 300, y0 + 350, 30, '#fff', true);
  });
  touch(st, {
    down: (a, b) => { if (!on) return; let best = -1, low = F.R * 1.7; s.men.forEach((m, i) => { if (m.c !== side) return; const [x, y] = P(m.x, m.y), d = Math.hypot(x - a, y - b); if (d < low) { low = d; best = i; } }); if (best >= 0) sel = { i: best, from: [a, b], v: null }; },
    move: (a, b, h) => { if (!sel || !h) return; let u = (sel.from[0] - a) / 2.3, v = (sel.from[1] - b) / 2.3; const l = Math.hypot(u, v); if (l > 100) { u *= 100 / l; v *= 100 / l; } sel.v = [u, v]; },
    up: a => { const q = sel; sel = null; if (!q?.v || a === null || !on) return; const v = q.v.map(Math.trunc); if (Math.hypot(...v) < 6) return; on = false; play([q.i, ...(side ? [-v[0], -v[1]] : v)].map(n => n + 0).join()); },
  });
  return { show: n => { s = n; view = null; }, destroy: st.stop, turn: (n, a) => { s = n; on = a; if (!a) sel = null; },
    async move(p, m, n, mine, rules) {
      const v = m.split(',').map(Number), rec = []; s = p;
      if (!mine) await tween(520, q => { sel = { i: v[0], v: (side ? [-v[1], -v[2]] : [v[1], v[2]]).map(x => x * q) }; }, ease.inOut); sel = null;
      rules.apply(p, m, rec); view = { f: rec[0], c: p.men.map(q => q.c) }; let shown = false;
      await film(rec, f => { view.f = f; const y = f.at(-1)[1]; if (n.goal >= 0 && !shown && (y < -8 || y > F.H + 8)) { shown = true; const g = n.goal === side, [a, b] = P(...f.at(-1)); st.burst(a, b, DUO[n.goal], 50, 520, 700); st.note(g ? 'Tor!' : 'Tor für den Gegner', 340, 520, '#fff', g ? 110 : 54); buzz([40, 50, 90]); } }, 1.35);
      await wait(n.goal >= 0 ? 1100 : 120); s = n; view = null; last = null;
    } };
}

// ---------- Käsekästchen ----------
export function boxes(el, { side, play, n: players = 2 }) {
  const [LINE, FILL] = players > 2 ? [['#ea4f3b', '#f5bd1c', '#35b56a', '#3f8fe8'], ['#c23a28', '#d19c08', '#23914f', '#2a6fc0']] : [DUO, DARK];
  let s = null, on = false, fly = null, pops = {}, hover = -1; const Q = 60, O = 30;
  const top = () => (st.h - 360) / 2 + O, ends = e => { const y0 = top(); if (e < 30) { const c = e % N, r = (e - c) / N; return [O + c * Q, y0 + r * Q, O + (c + 1) * Q, y0 + r * Q]; } const i = e - 30, c = i % 6, r = (i - c) / 6; return [O + c * Q, y0 + r * Q, O + c * Q, y0 + (r + 1) * Q]; };
  const bar = (ctx, [a, b, c, d], w, col) => { ctx.lineCap = 'butt'; ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.stroke(); ctx.lineCap = 'round'; };
  const st = stage(el, 360, 360, (ctx, t, dt, B) => {
    fill(ctx, B, '#ddd2ff'); const y0 = top(); if (!s) return;
    s.own.forEach((o, b) => { const x = O + b % N * Q, y = y0 + Math.floor(b / N) * Q; rect(ctx, x, y, Q, Q, 0, (b % N + Math.floor(b / N)) % 2 ? '#d3c6fb' : '#d9cdfe'); if (o < 0) return; const p = pops[b] ? Math.min(1, (t - pops[b]) * 4) : 1, k = p < 0 ? 0 : ease.back(p), z = Q * k; rect(ctx, x + (Q - z) / 2, y + (Q - z) / 2, z, z, 0, FILL[o]); if (k > .3) star(ctx, x + Q / 2, y + Q / 2, 13 * k, 0, '#ffffff8c'); });
    for (let e = 0; e < EDGES; e++) { const o = s.edges[e], q = ends(e); if (o < 0) bar(ctx, q, 13, on && e === hover ? LINE[side] + '99' : '#f1ebff'); }
    for (let e = 0; e < EDGES; e++) { const o = s.edges[e]; if (o >= 0) { const q = ends(e); bar(ctx, q, 13, LINE[o]); if (e === s.last && !fly) { ctx.globalAlpha = .35 + .35 * Math.sin(t * 5); bar(ctx, q, 5, '#fff'); ctx.globalAlpha = 1; } } }
    if (fly) { const [a, b, c, d] = ends(fly.e); bar(ctx, [a, b, lerp(a, c, fly.k), lerp(b, d, fly.k)], 13, LINE[fly.c]); }
    for (let r = 0; r <= N; r++) for (let c = 0; c <= N; c++) dot(ctx, O + c * Q, y0 + r * Q, 11, INK);
    if (on && s.edges.every(e => e < 0)) label(ctx, 'Tippe zwischen zwei Punkte', 180, y0 + 150, 20, '#fff', true);
  }, { tall: 1.7 });
  const near = (x, y) => { let best = -1, low = 24; for (let e = 0; e < EDGES; e++) { if (s.edges[e] >= 0) continue; const [a, b, c, d] = ends(e), u = clamp(x, a + 9 * (c > a), c - 9 * (c > a)), v = clamp(y, b + 9 * (d > b), d - 9 * (d > b)), q = Math.hypot(x - u, y - v); if (q < low) { low = q; best = e; } } return best; };
  touch(st, { down: (x, y) => { if (on) hover = near(x, y); }, move: (x, y) => { if (on) hover = near(x, y); }, up: (x, y) => { if (!on || x === null) { hover = -1; return; } const e = near(x, y); hover = -1; if (e >= 0) { on = false; play(e); } } });
  return { show: n => { s = n; }, destroy: st.stop, turn: (n, a) => { s = n; on = a; if (!a) hover = -1; },
    async move(p, m, n, mine) {
      s = p; fly = { e: m, k: 0, c: p.turn }; await tween(mine ? 180 : 280, k => { fly.k = k; }); fly = null; const t = performance.now() / 1000; n.got.forEach((b, i) => { pops[b] = t + i * .1; }); s = n;
      for (const b of n.got) st.burst(O + (b % N + .5) * Q, top() + (Math.floor(b / N) + .5) * Q, LINE[p.turn], 16, 150); if (n.got.length && !n.own.every(o => o >= 0) && mine) st.note(n.got.length > 1 ? 'Doppelt!' : 'Nochmal!', 180, top() + 150, '#fff', 34); await wait(n.got.length ? 420 : 140);
    } };
}

// ---------- Cornhole ----------
export function cornhole(el, { side, play, link }) {
  let s = null, on = false, view = null, throwing = null, v = null, from = null, idle = 0;
  const X = 230, Y = 40, bag = (ctx, x, y, c, z = 1, turn = 0) => {
    const r = K.BAG * z; ctx.save(); ctx.translate(x, y); ctx.rotate(turn); const shape = q => { ctx.beginPath(); ctx.moveTo(-q, -q); ctx.quadraticCurveTo(0, -q * .72, q, -q); ctx.quadraticCurveTo(q * .72, 0, q, q); ctx.quadraticCurveTo(0, q * .72, -q, q); ctx.quadraticCurveTo(-q * .72, 0, -q, -q); ctx.closePath(); };
    shape(r); ctx.fillStyle = DUO[c]; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 6 * z; ctx.stroke(); ctx.strokeStyle = DARK[c]; ctx.lineWidth = 3 * z; ctx.beginPath(); ctx.moveTo(-r * .5, -r * .2); ctx.quadraticCurveTo(0, 0, -r * .3, r * .5); ctx.moveTo(r * .2, -r * .5); ctx.quadraticCurveTo(r * .1, 0, r * .5, r * .3); ctx.stroke(); ctx.restore();
  };
  const angle = (b, i) => ((Math.round(b.x * 7 + b.y * 3) + i * 37) % 60 - 30) / 60;
  const st = stage(el, 460, 1130, (ctx, t, dt, B) => {
    fill(ctx, B, '#fbdca9'); ctx.fillStyle = '#e5c28f'; ctx.beginPath(); ctx.moveTo(X + 125, Y + 20); ctx.lineTo(X + 172, Y + 56); ctx.lineTo(X + 172, Y + 520); ctx.lineTo(X - 90, Y + 520); ctx.closePath(); ctx.fill(); if (!s) return;
    for (const x of [-70, 70]) rect(ctx, X + x - 17, Y - 34, 34, 34, 3, '#ffbe2e', INK, 9);
    rect(ctx, X - 128, Y - 8, 256, K.H + 16, 22, INK); ctx.save(); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(X - 119, Y + 1, 238, K.H - 2, 14) : ctx.rect(X - 119, Y + 1, 238, K.H - 2); ctx.clip(); ctx.fillStyle = '#ffbe2e'; ctx.fillRect(X - 120, Y, 240, K.H); ctx.fillStyle = '#35597a'; ctx.fillRect(X - 92, Y, 184, K.H); ctx.fillStyle = '#4ecbab'; ctx.fillRect(X - 70, Y, 140, K.H); ctx.restore();
    const [hx, hy] = K.HOLE, hx1 = X + hx, hy1 = Y + hy; dot(ctx, hx1, hy1, K.RING, '#8d5a44', INK, 7); ctx.save(); ctx.beginPath(); ctx.arc(hx1, hy1, K.RING - 4, 0, 7); ctx.clip(); dot(ctx, hx1 - 8, hy1 + 12, K.RING, '#5a2f26'); ctx.restore();
    const list = view ? view.f.map(([x, y, z], i) => ({ x, y, in: z === 1, out: z === 2, c: view.c[i] })) : s.bags;
    list.forEach((b, i) => { if (view?.hide && i === list.length - 1) return; if (b.in) { if (view) { view.sink[i] ??= t; const k = 1 - (t - view.sink[i]) * 5; if (k > 0) bag(ctx, X + b.x, Y + b.y, b.c, k, angle({ x: 1, y: 1 }, i)); } return; } ctx.globalAlpha = b.out ? .8 : 1; dot(ctx, X + b.x + 5, Y + b.y + 8, K.BAG * .95, '#0002'); bag(ctx, X + b.x, Y + b.y, b.c, 1, angle({ x: i * 9, y: i * 5 }, i)); ctx.globalAlpha = 1; });
    const p = K.start(s.seed, s.n), done = K.result(s);
    if (throwing) { const { k, a, b, c } = throwing, h = Math.sin(k * Math.PI), x = lerp(a[0], b[0], k), y = lerp(a[1], b[1], k); ctx.globalAlpha = .22; dot(ctx, X + x + h * 34, Y + y + h * 46, K.BAG * (1 + h * .5), '#000'); ctx.globalAlpha = 1; bag(ctx, X + x, Y + y, c, 1 + h * .95, k * 7); }
    else if (!done && !view) {
      const c = s.turn, u = v || [0, 0], px = X + p.x - u[0] * .5, py = Y + p.y - u[1] * .5;
      if (v && Math.hypot(...v) > 5) { const l = Math.hypot(...v), a = v[0] / l, b = v[1] / l, col = l > 88 ? '#ff4136' : l > 60 ? '#2fae5a' : '#fff', n = 44 + l * 2.3, w = 11; poly(ctx, [[px + a * 38 - b * w, py + b * 38 + a * w], [px + a * n - b * w, py + b * n + a * w], [px + a * n - b * w * 2.2, py + b * n + a * w * 2.2], [px + a * (n + 32), py + b * (n + 32)], [px + a * n + b * w * 2.2, py + b * n - a * w * 2.2], [px + a * n + b * w, py + b * n - a * w], [px + a * 38 + b * w, py + b * 38 - a * w]], col, INK, 6); }
      if (on && !v) dot(ctx, px, py, 42 + Math.sin(t * 5) * 5, null, '#ffffffd0', 6); dot(ctx, px + 5, py + 8, K.BAG, '#0002'); bag(ctx, px, py, c);
      if (on && !v && s.n < 4) label(ctx, 'Zurückziehen und loslassen', X, Y + p.y - 84, 26, '#fff', true);
    }
    // Säckchen, die noch übrig sind, und die Punkte
    const used = s.n % 8; for (const who of [side, 1 - side]) { const mineCount = K.EACH - Math.floor((used + (((s.n >> 3) % 2) === who ? 1 : 0)) / 2), x = who === side ? 40 : 420; for (let i = 0; i < mineCount; i++) bag(ctx, x, 640 + i * 46, who, .55, .1); label(ctx, K.points(s, who), x, 590, 46, '#fff', true); }
    label(ctx, s.n >= 24 ? 'Verlängerung' : `Runde ${Math.min(3, (s.n >> 3) + 1)} von 3`, X, Y + 545, 24, '#a9793f');
  });
  touch(st, {
    down: (a, b) => { if (on) { from = [a, b]; v = [0, 0]; } },
    move: (a, b, h) => { if (!from || !h) return; let u = (from[0] - a) / 2.6, w = (from[1] - b) / 2.6; const l = Math.hypot(u, w); if (l > 100) { u *= 100 / l; w *= 100 / l; } v = [u, w]; },
    up: a => { const q = v; v = from = null; if (!on || a === null || !q) return; const w = q.map(Math.trunc); if (w[1] > -12) return; on = false; play([w[0] + 0, w[1]].join()); },
  });
  return { show: n => { s = n; view = null; }, destroy: st.stop, turn: (n, a) => { s = n; on = a; if (!a) v = from = null; },
    async move(p, m, n, mine, rules) {
      const [dx, dy] = m.split(',').map(Number), a = K.start(p.seed, p.n), b = K.land(a, dx, dy), rec = []; s = p;
      if (!mine) { await tween(560, k => { v = [dx * k, dy * k]; }, ease.inOut); await wait(120); } v = null;
      rules.apply(p, m, rec); view = { f: rec[0], c: [...p.bags.map(q => q.c), p.turn], sink: {}, hide: true }; p.bags.forEach((q, i) => { if (q.in) view.sink[i] = -9; });
      throwing = { k: 0, a: [a.x, a.y], b: [b.x, b.y], c: p.turn }; await tween(720, k => { throwing.k = k; }, ease.line); throwing = null; view.hide = false; st.burst(X + b.x, Y + b.y, '#fff', 8, 140); buzz(20);
      let sunk = 0; await film(rec, (f, i, old) => { view.f = f; if (old) f.forEach((q, j) => { if (q[2] === 1 && old[j][2] !== 1) { sunk++; st.burst(X, Y + K.HOLE[1], DUO[view.c[j]], 26, 260); } }); }, 1.1);
      const [q, e] = [rec.at(-1).at(-1), n.last]; st.note(sunk ? (sunk > 1 ? `${sunk} im Loch!` : 'Im Loch! +3') : e ? '+1' : 'Daneben', X + clamp(q[0], -90, 90), Y + clamp(q[1], 60, 900) - 40, sunk ? '#ffe14d' : '#fff', sunk ? 52 : 40); await wait(sunk ? 950 : 600);
      if (n.clear) { view = { ...view }; s = { ...n }; st.note(`${n.score[side]} : ${n.score[1 - side]}`, X, Y + 300, '#fff', 84); await wait(1100); } s = n; view = null;
    } };
}

// ---------- Flappy Jump ----------
export function flappy(el, { side = 0 } = {}) {
  let st, live = true, tap = null, finish = null; const key = e => { if ((e.code === 'Space' || e.code === 'ArrowUp') && !e.target.closest?.('input')) { e.preventDefault(); if (!e.repeat) tap?.(); } };
  return { stop: () => { live = false; st?.stop(); removeEventListener('keydown', key); }, end: won => finish?.(won), run(seed, score, done, link = {}) {
    const hoop = J.hoops(seed), bird = c => ({ c, x: 0, y: 230, v: -300, n: 0, out: 0, wing: 0, turn: 0, hit: {} }), me = bird(side), foe = bird(1 - side); let acc = 0, over = false, told = -1, sent = 0, taps = 0, heard = 0, plan = null, step = 0, wait0 = .5, bend = {};
    const flap = b => { b.v = -J.UP; b.wing = 1; }, sx = x => st.w * .3 + x - me.x, crash = b => { b.out = 1; st.burst(sx(b.x), b.y, DUO[b.c], 36, 300); st.burst(sx(b.x), b.y, '#fff', 14, 200); };
    // Der Bot rechnet sich für jeden Ring einen Flugplan aus – bis er genug Ringe hat.
    const pilot = () => { if (foe.n >= link.goal) return; if (!plan || plan.n !== foe.n) { const { x, y, v, n } = foe; plan = { n: foe.n, list: J.plan({ x, y, v, n }, hoop(foe.n)) || [] }; step = 0; } if (plan.list.includes(step)) flap(foe); step++; };
    const ball = (ctx, b, t) => {
      const x = sx(b.x), y = b.y + (b.off || 0), r = J.R + 1, w = b.wing; ctx.save(); ctx.translate(x, y); const wing = d => { ctx.save(); ctx.translate(d * 11, -8); ctx.rotate(d * (-.5 + w * 1.15 + Math.sin(t * 9) * .12)); ctx.scale(d, 1); ctx.beginPath(); ctx.moveTo(0, 5); ctx.quadraticCurveTo(4, -15, 23, -14); ctx.quadraticCurveTo(26, -7, 20, -4); ctx.quadraticCurveTo(22, 1, 15, 3); ctx.quadraticCurveTo(12, 9, 0, 5); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 3.5; ctx.stroke(); ctx.restore(); };
      wing(1); ctx.save(); ctx.rotate(b.x * .02); dot(ctx, 0, 0, r, '#ff8a2a', INK, 4); ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.clip(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.moveTo(0, -r); ctx.lineTo(0, r); ctx.stroke(); dot(ctx, -r * 1.25, 0, r * .85, null, INK, 2.6); dot(ctx, r * 1.25, 0, r * .85, null, INK, 2.6); ctx.restore(); ctx.restore(); wing(-1); dot(ctx, 0, -r - 21, 6, DUO[b.c], INK, 3); ctx.restore();
    };
    st = stage(el, 300, J.H, (ctx, t, dt, B) => {
      if (live && !over) { acc += Math.min(dt, .05); if (wait0 > 0) { wait0 -= dt; if (wait0 <= 0) acc = 0; else acc = 0; } }
      while (acc >= J.DT && live && !over) {
        acc -= J.DT;
        if (!foe.out) { if (link.bot) pilot(); const e = J.step(foe, hoop(foe.n)); if (e === 'pass') { bend['f' + (foe.n - 1)] = 1; if (link.bot) link.botScore(foe.n); } if (link.bot && e === 'fail') { crash(foe); link.fell(foe.n); if (!live) break; } else if (e === 'fail') { foe.v = 0; foe.y = clamp(foe.y, 40, J.H - 40); if (foe.x > hoop(foe.n).x + hoop(foe.n).w) foe.n++; } if (!link.bot) foe.x = lerp(foe.x, me.x, .02); }
        const e = J.step(me, hoop(me.n)); if (e === 'pass') { const h = hoop(me.n - 1); bend[me.n - 1] = 1; st.burst(sx(h.x), h.y, '#fff', 12, 150); st.note('+1', sx(h.x), h.y - 46, '#fff', 26); buzz(18); } if (e === 'fail') { over = true; crash(me); }
      }
      foe.off = (foe.off || 0) * Math.exp(-dt * 9); for (const b of [me, foe]) b.wing = Math.max(0, b.wing - dt * 4.5); for (const k in bend) bend[k] = Math.max(0, bend[k] - dt * 3);
      fill(ctx, B, '#ffbe2e'); for (let i = 0; i < 9; i++) { const L = B.w + 200, x = B.x0 + (((i * 173 - me.x * (.12 + i % 3 * .08)) % L) + L) % L - 100, y = 40 + (i * 67) % 350; for (const [a, b, r] of [[0, 0, 18], [22, -8, 23], [46, 0, 17]]) dot(ctx, x + a, y + b, r, '#ffd267'); }
      ctx.fillStyle = INK; ctx.fillRect(B.x0, J.H - 6, B.w, 6 + B.y1 - J.H); ctx.fillStyle = '#a56a12'; ctx.fillRect(B.x0, J.H, B.w, B.y1 - J.H + 1);
      const first = Math.max(0, me.n - 3), list = []; for (let i = first; sx(hoop(i).x) < B.x1 + 80; i++) list.push(i);
      const half = (i, front) => { const h = hoop(i), a = Math.atan(h.s), r = h.w * Math.sqrt(1 + h.s * h.s) + 3, x = sx(h.x), y = h.y + (bend[i] || 0) * 7, col = i < me.n ? '#d9a03a' : i === me.n ? DUO[0] : '#f0837c'; for (const [c, w] of [[INK, 17], [col, 10]]) { ctx.beginPath(); ctx.ellipse(x, y, r, r * .3, a, front ? 0 : Math.PI, front ? Math.PI : 2 * Math.PI); ctx.strokeStyle = c; ctx.lineWidth = w; ctx.lineCap = 'butt'; ctx.stroke(); } };
      for (const i of list) half(i, false); if (!foe.out) { ctx.globalAlpha = .45; ball(ctx, foe, t); ctx.globalAlpha = 1; } if (!me.out) ball(ctx, me, t); for (const i of list) half(i, true); ctx.lineCap = 'round';
      label(ctx, me.n, st.w / 2, 40, 48, '#fff', true); if (me.n < 2 && !over) label(ctx, 'Tippen, um zu flattern', st.w / 2, J.H - 40, 21, '#fff', true);
      if (me.n !== told && !over && t - sent > .5) { told = me.n; sent = t; score(me.n); } if (over && live) { live = false; done(me.n); }
    }, { wide: 2.6 });
    finish = won => { if (won && !foe.out && live) crash(foe); live = false; };
    link.hear?.(x => { const f = x?.f; if (!Array.isArray(f) || f.length !== 3 || !f.every(Number.isFinite) || f[0] <= heard || foe.out) return; heard = f[0]; const y = clamp(f[1], J.R, J.H - J.R); foe.off = (foe.off || 0) + foe.y - y; foe.y = y; foe.n = Math.max(foe.n, clamp(Math.floor(f[2]), 0, me.n + 1)); flap(foe); });
    tap = () => { if (!live || over) return; wait0 = 0; flap(me); link.tell?.({ f: [++taps, Math.round(me.y), me.n] }); }; touch(st, { down: tap }); addEventListener('keydown', key);
  } };
}
