// Geschicklichkeitsspiele auf der Zeichenfläche: Darts, Cup Pong, Hammerschlag, Tischtennis, Bowling
import { arrow, C, clamp, dot, ease, frame, label, lerp, play as film, poly, rect, SIDE, slingshot, stage, touch, tween, wait } from './kit.js';
import { R, RING } from '../rules/darts.js';
import { CUPS } from '../rules/cups.js';
import { FULL, force } from '../rules/hammer.js';
import { flight } from '../rules/pong.js';
import { PINS } from '../rules/bowling.js';

const hint = (ctx, text, x, y, t) => { ctx.globalAlpha = .65 + .3 * Math.sin(t * 3); label(ctx, text, x, y, 16, C.text, true); ctx.globalAlpha = 1; };

export function darts(el, { play }) {
  const cx = 200, k = .118; let cy = 170;
  let s = null, on = false, high = null, fly = null, shake = 0, from = 0;
  // Erst hält man den linken Regler an (Höhe), dann den unteren (Seite).
  const slide = () => Math.round(Math.sin((performance.now() / 1000 - from) * (high === null ? 2.7 : 3.1) - 1.57) * 1150);
  const dart = (ctx, x, y, z, c) => {
    ctx.save(); ctx.translate(x, y); ctx.scale(z, z); ctx.rotate(.5);
    rect(ctx, -1.5, 0, 3, 16, 1, '#c9d3d8'); rect(ctx, -3, 14, 6, 18, 2, C.ink);
    poly(ctx, [[0, 30], [-9, 40], [-9, 54], [0, 46], [9, 54], [9, 40]], c, '#0004', 1); ctx.restore();
  };
  const st = stage(el, 360, 400, (ctx, t, dt, B) => {
    const H = st.h; cy = Math.max(170, H * .42);
    ctx.fillStyle = '#4a2a22'; ctx.fillRect(B.x0, B.y0, B.w, B.h); ctx.fillStyle = '#56322a'; for (let a = 0; a < B.w; a += 60) ctx.fillRect(B.x0 + a, B.y0, 56, B.h);
    dot(ctx, cx, cy, 154, '#2b1713');
    shake = Math.max(0, shake - dt * 5);
    ctx.save(); ctx.translate(Math.sin(t * 90) * shake * 3, 0);
    dot(ctx, cx, cy + 5, 149, '#0005'); dot(ctx, cx, cy, 148, '#1b1614');
    const seg = (a, b, i, c) => { const w = Math.PI / 20, m = i * Math.PI / 10 - Math.PI / 2; ctx.beginPath(); ctx.arc(cx, cy, b * k, m - w, m + w); ctx.arc(cx, cy, a * k, m + w, m - w, true); ctx.fillStyle = c; ctx.fill(); };
    RING.forEach((n, i) => {
      const e = i % 2;
      seg(R.outer, R.t0, i, e ? C.light : '#2a2421'); seg(R.t1, R.d0, i, e ? C.light : '#2a2421');
      seg(R.t0, R.t1, i, e ? '#3f8f5a' : C.red); seg(R.d0, R.d1, i, e ? '#3f8f5a' : C.red);
      const m = i * Math.PI / 10; label(ctx, n, cx + Math.sin(m) * 133, cy - Math.cos(m) * 133, 14, C.text);
    });
    dot(ctx, cx, cy, R.outer * k, '#3f8f5a'); dot(ctx, cx, cy, R.bull * k, C.red);
    if (s) for (const [x, y] of s.stuck) dart(ctx, cx + x * k, cy + y * k, .8, C.accent);
    ctx.restore();
    if (fly) dart(ctx, fly.x, fly.y, fly.z, C.accent);
    if (s) for (let i = 0; i < 3; i++) { ctx.globalAlpha = i < 3 - s.dart ? 1 : .2; dart(ctx, 44 + i * 22, H - 60, .8, C.accent); } ctx.globalAlpha = 1;
    const L = 1150 * k, knob = (x, y, v) => { rect(ctx, x, y, v ? 14 : L * 2, v ? L * 2 : 14, 7, '#0008', '#fff5', 2); };
    knob(22, cy - L, true); knob(cx - L, cy + 158, false);
    if (on) {
      const y = cy + (high ?? slide()) * k, x = high === null ? null : cx + slide() * k;
      ctx.lineWidth = 3; ctx.strokeStyle = high === null ? '#fff' : C.accent; ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(cx + 150, y); ctx.stroke(); rect(ctx, 15, y - 7, 28, 14, 7, high === null ? '#fff' : C.accent, '#0005', 2);
      if (x !== null) { ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(x, cy - 150); ctx.lineTo(x, cy + 156); ctx.stroke(); rect(ctx, x - 7, cy + 151, 14, 28, 7, '#fff', '#0005', 2); }
      hint(ctx, high === null ? 'Tippe für die Höhe' : 'Tippe für die Seite', 200, H - 26, t);
    }
  }, { tall: 1.9 });
  touch(st, { down: () => { if (!on) return; if (high === null) { high = slide(); from = performance.now() / 1000; } else { const x = slide(), y = high; on = false; high = null; play(`${x},${y}`); } } });
  return { show: n => { s = n; }, destroy: st.stop, turn: (n, a) => { on = a; high = null; from = performance.now() / 1000; },
    async move(p, m, n) {
      const [x, y] = m.split(',').map(Number), ex = cx + x * k, ey = cy + y * k;
      s = { ...p, stuck: p.dart ? p.stuck : [], dart: p.dart + 1 };
      await tween(300, q => { fly = { x: lerp(180, ex, q), y: lerp(st.h + 30, ey, q) - Math.sin(q * Math.PI) * 40, z: lerp(2.4, .8, q) }; }, ease.line);
      fly = null; shake = 1; s = { ...n, dart: p.dart + 1 };
      st.burst(ex, ey, C.accent, 8, 70);
      st.note(n.bust ? 'Zu viel!' : n.label, ex, clamp(ey - 30, 40, 330), n.bust || n.label === 'Daneben' ? '#ff9d8c' : C.yellow, 28);
      await wait(n.turn !== p.turn ? 1100 : 550); s = { ...n, dart: n.dart };
    } };
}

export function cups(el, { side, play }) {
  let s = null, on = false, ball = null, gone = null;
  const proj = (x, y, z = 0) => { const d = 1 / (1 + y / 300 * .9), q = (d - .5263) / .4737; return [180 + x * 1.42 * d, 120 + (st.h - 155) * q - z * d, d]; };
  const target = (v, t) => [clamp(v[0] * 1.1, -150, 150) + Math.sin(t * 2.9) * 13, clamp(85 - v[1] * 2.5, 0, 400) + Math.cos(t * 2.3) * 13];
  const cup = (ctx, x, y, c, lift = 0, a = 1) => {
    const [px, py, d] = proj(x, y), r = 17 * d, h = 38 * d; ctx.globalAlpha = a; ctx.save(); ctx.translate(px, py - lift);
    ctx.beginPath(); ctx.ellipse(0, 3 * d, r * .85, r * .34, 0, 0, 7); ctx.fillStyle = '#0003'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-r, -h); ctx.lineTo(-r * .74, 0); ctx.quadraticCurveTo(0, r * .5, r * .74, 0); ctx.lineTo(r, -h); ctx.closePath(); ctx.fillStyle = c; ctx.fill();
    ctx.strokeStyle = '#fff5'; ctx.lineWidth = 2 * d; ctx.beginPath(); ctx.moveTo(-r * .87, -h * .5); ctx.quadraticCurveTo(0, -h * .5 + r * .4, r * .87, -h * .5); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, -h, r, r * .38, 0, 0, 7); ctx.fillStyle = '#fff'; ctx.fill(); ctx.beginPath(); ctx.ellipse(0, -h, r * .82, r * .28, 0, 0, 7); ctx.fillStyle = '#7a1f14'; ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
  };
  const st = stage(el, 360, 470, (ctx, t, dt, B) => {
    const H = st.h; ctx.fillStyle = '#123f31'; ctx.fillRect(B.x0, B.y0, B.w, B.h); for (let i = 0; i < 6; i++) dot(ctx, B.x0 + B.w * (i + .5) / 6, B.y0 + 10, 26, '#ffd98a14');
    const P = (x, y) => proj(x, y).slice(0, 2);
    poly(ctx, [P(-112, -8), P(112, -8), P(112, 312), P(-112, 312)].map(([x, y]) => [x, y + 12]), '#0f3a2c');
    poly(ctx, [P(-112, -8), P(112, -8), P(112, 312), P(-112, 312)], '#2f7d5b', '#e9f2ea', 4);
    ctx.strokeStyle = '#ffffff55'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(...P(0, -8)); ctx.lineTo(...P(0, 312)); ctx.moveTo(...P(-112, 150)); ctx.lineTo(...P(112, 150)); ctx.stroke();
    if (!s) return;
    const things = [];
    CUPS.forEach(([x, y], i) => {
      if (s.cups[1 - side][i]) things.push([y, () => cup(ctx, x, y, SIDE[1 - side])]);
      if (s.cups[side][i]) things.push([300 - y, () => cup(ctx, -x, 300 - y, SIDE[side])]);
    });
    if (gone) things.push([gone.y, () => cup(ctx, gone.x, gone.y, gone.c, gone.k * 70, 1 - gone.k)]);
    if (ball) things.push([ball.y, () => { const [x0, y0, d0] = proj(ball.x, ball.y); dot(ctx, x0, y0, 6 * d0, '#0004'); const [x, y, d] = proj(ball.x, ball.y, ball.z); dot(ctx, x, y, 9 * d, '#fff', '#cfd8d3', 1.5); }]);
    things.sort((a, b) => b[0] - a[0]).forEach(q => q[1]());
    if (on && !ball) {
      if (sling.v && Math.hypot(...sling.v) > 5) {
        const [x, y] = target(sling.v, t), [px, py, d] = proj(x, y);
        ctx.beginPath(); ctx.ellipse(px, py, 15 * d, 7 * d, 0, 0, 7); ctx.strokeStyle = C.accent; ctx.lineWidth = 4; ctx.stroke();
        ctx.setLineDash([1, 10]); ctx.lineWidth = 4; ctx.strokeStyle = '#fffa'; ctx.beginPath(); ctx.moveTo(180, H - 25); ctx.quadraticCurveTo((180 + px) / 2, py - 90, px, py); ctx.stroke(); ctx.setLineDash([]);
      } else hint(ctx, 'Nach unten ziehen und loslassen', 180, 60, t);
      dot(ctx, 180, H - 23 + Math.sin(t * 4) * 3, 11, '#fff', '#cfd8d3', 2);
      for (let i = 0; i < 2 - s.ball; i++) dot(ctx, 24 + i * 22, 24, 8, '#fff');
    }
  }, { tall: 1.9 });
  const sling = slingshot(st, { can: () => on && !ball, reach: 170, fire: v => { if (v[1] < 0) play(target(v, performance.now() / 1000).map(Math.round).join()); } });
  return { show: n => { s = n; }, destroy: st.stop, turn: (n, a) => { on = a; },
    async move(p, m, n) {
      const me = p.turn === side; let [x, y] = m.split(',').map(Number);
      const flip = q => (me ? q : [-q[0], 300 - q[1]]), end = flip([x, y]), from = flip([0, -30]);
      await tween(780, q => { ball = { x: lerp(from[0], end[0], q), y: lerp(from[1], end[1], q), z: Math.sin(q * Math.PI) * 150 + (1 - q) * 30 + (n.hit >= 0 ? q * 36 : 0) }; }, ease.line);
      const [sx, sy] = proj(...end);
      if (n.hit >= 0) {
        const c = flip(CUPS[n.hit]); s = n; ball = null; st.burst(sx, sy - 30, '#fff', 16, 120); st.note('Treffer!', sx, sy - 60, C.yellow);
        await tween(500, q => { gone = { x: c[0], y: c[1], c: SIDE[1 - p.turn], k: q }; }); gone = null;
      } else {
        const dx = end[0] * .35, dy = me ? 60 : -60;
        await tween(520, q => { ball = { x: end[0] + dx * q, y: end[1] + dy * q, z: Math.abs(Math.sin(q * Math.PI * 1.5)) * 40 * (1 - q) }; }, ease.line);
        ball = null; s = n;
      }
      await wait(250);
    } };
}

export function hammer(el, { side, play }) {
  let s = null, on = false, swing = [0, 0], deep = [0, 0], shake = 0, frozen = null;
  const pos = t => Math.sin(t * (2.9 + (s ? s.hits[side] * .22 : 0)));
  const X = [110, 250], off = () => (st.h - 420) * .42, st = stage(el, 360, 420, (ctx, t, dt, B) => {
    const o = off(), H = st.h; ctx.fillStyle = '#2f3b42'; ctx.fillRect(B.x0, B.y0, B.w, B.h); ctx.fillStyle = '#ffffff08'; for (let y = B.y0; y < B.y1; y += 44) ctx.fillRect(B.x0, y, B.w, 3);
    ctx.fillStyle = '#5a3a22'; ctx.fillRect(B.x0, 296 + o, B.w, B.h); ctx.fillStyle = '#6d4829'; ctx.fillRect(B.x0, 296 + o, B.w, 12);
    shake = Math.max(0, shake - dt * 4); ctx.save(); ctx.translate(0, o + Math.sin(t * 80) * shake * 5);
    rect(ctx, 20, 218, 320, 84, 16, '#8a5730'); rect(ctx, 20, 218, 320, 22, 11, '#b67a47');
    ctx.strokeStyle = '#6d4222'; ctx.lineWidth = 3; ctx.beginPath(); for (const [x, y, w] of [[40, 262, 90], [160, 256, 60], [240, 270, 80], [80, 284, 120], [250, 290, 40]]) { ctx.moveTo(x, y); ctx.lineTo(x + w, y); } ctx.stroke();
    [side, 1 - side].forEach((who, i) => {
      const x = X[i], up = 78 * (1 - deep[who] / FULL), y = 226 - up;
      rect(ctx, x - 4, y, 8, up + 2, 1, '#b9c6cc'); rect(ctx, x - 13, y - 5, 26, 7, 3, '#e3eaed'); dot(ctx, x, 262, 8, SIDE[who], '#0004');
      const a = -1.05 + swing[i] * 1.05, len = 92; // Drehpunkt rechts neben dem Nagel
      ctx.save(); ctx.translate(x + len, y - 24); ctx.rotate(-a * -1); ctx.translate(-len, 0);
      rect(ctx, 0, -6, len, 12, 6, '#d39a5b'); rect(ctx, -17, -24, 34, 48, 7, '#6d7f88'); rect(ctx, -17, 14, 34, 10, 4, '#93a5ad'); ctx.restore();
    });
    ctx.restore();
    if (on || frozen !== null) {
      const g = ctx.createLinearGradient(30, 0, 330, 0); for (const [q, c] of [[0, C.red], [.3, C.accent], [.44, '#63c07a'], [.5, '#c9ffd6'], [.56, '#63c07a'], [.7, C.accent], [1, C.red]]) g.addColorStop(q, c);
      ctx.save(); ctx.translate(0, H - 420); rect(ctx, 30, 344, 300, 26, 13, g, '#fff3', 3); const p = frozen ?? pos(t), x = 180 + p * 144;
      poly(ctx, [[x, 372], [x - 11, 392], [x + 11, 392]], '#fff'); rect(ctx, x - 3, 338, 6, 38, 3, '#fff');
      if (on) hint(ctx, 'Tippe, wenn der Zeiger in der Mitte ist', 180, 324, t); ctx.restore();
    }
  }, { tall: 1.9 });
  touch(st, { down: () => { if (!on) return; on = false; frozen = pos(performance.now() / 1000); play(Math.round(100 * (1 - Math.abs(frozen)))); } });
  return { show: n => { s = n; deep = [...n.deep]; }, destroy: st.stop, turn: (n, a) => { on = a; frozen = null; },
    async move(p, m, n) {
      const who = p.turn, i = who === side ? 0 : 1, f = force(m);
      await tween(260, q => { swing[i] = -.25 * q; }); await tween(130, q => { swing[i] = -.25 + 1.25 * q; }, ease.in);
      shake = f / 34; const y = 226 + off() - 78 * (1 - p.deep[who] / FULL);
      st.burst(X[i], y, f > 25 ? C.yellow : '#fff', 6 + f, 80 + f * 5);
      st.note(f === 0 ? 'Daneben!' : m >= 96 ? 'Volltreffer!' : f > 18 ? 'Stark!' : `+${f} %`, X[i], 100 + off(), f ? C.yellow : '#ff9d8c');
      await tween(110, q => { deep[who] = lerp(p.deep[who], n.deep[who], q); }); s = n;
      await wait(180); await tween(320, q => { swing[i] = 1 - q; }, ease.inOut); await wait(250);
    } };
}

export function pong(el, { side, play }) {
  let s = null, on = false, me = 0, vel = 0, foe = 0, ball = null, run = 0, trail = [];
  const flip = side ? -1 : 1, Y = d => lerp(st.h - 75, 105, d), SX = (x, d) => 180 + x * lerp(1.45, .82, d);
  // k: 0 = Schläger, 1 = Gegenseite. Ball springt einmal auf dem Tisch auf.
  const high = k => (k < .64 ? Math.sin((k / .64 * .8 + .2) * Math.PI) * 46 : Math.sin((k - .64) / .5 * Math.PI) * 34);
  const bat = (ctx, x, d, c) => { const z = lerp(1, .6, d), y = Y(d); ctx.save(); ctx.translate(SX(x, d), y); ctx.scale(z, z); rect(ctx, -6, 14, 12, 34, 5, '#c98d4e'); ctx.beginPath(); ctx.ellipse(0, 0, 29, 27, 0, 0, 7); ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#0003'; ctx.stroke(); ctx.restore(); };
  const st = stage(el, 360, 500, (ctx, t, dt, B) => {
    const H = st.h; ctx.fillStyle = '#1c4f5a'; ctx.fillRect(B.x0, B.y0, B.w, B.h); ctx.fillStyle = '#17434d'; ctx.fillRect(B.x0, B.y0, B.w, 70 - B.y0);
    const q = (x, d) => [180 + x * lerp(1.5, .85, d), Y(d)];
    poly(ctx, [q(-108, .04), q(108, .04), q(108, .96), q(-108, .96)].map(([x, y]) => [x, y + 12]), '#0a1c30'); poly(ctx, [q(-108, .04), q(108, .04), q(108, .96), q(-108, .96)], '#2a68a8', '#fff', 4);
    ctx.strokeStyle = '#ffffff88'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(...q(0, .04)); ctx.lineTo(...q(0, .96)); ctx.stroke();
    if (ball && ball.d < .5) foe = lerp(foe, 0, dt * 2); else if (ball) foe = lerp(foe, ball.x, dt * 8);
    bat(ctx, foe, 1.02, SIDE[1 - side]);
    const net = () => { const [a, y] = q(-116, .5), [b] = q(116, .5); rect(ctx, a, y - 24, b - a, 26, 2, '#ffffff33', '#fff', 2); };
    const drawBall = () => { if (!ball) return; const x = SX(ball.x, ball.d), y = Y(ball.d), z = lerp(1, .62, ball.d); if (ball.d > -.05 && ball.d < 1.05) { ctx.beginPath(); ctx.ellipse(x, y, 8 * z, 4 * z, 0, 0, 7); ctx.fillStyle = '#0005'; ctx.fill(); } trail.push([x, y - ball.h * z]); if (trail.length > 7) trail.shift(); trail.forEach(([a, b], i) => { ctx.globalAlpha = i / 22; dot(ctx, a, b, 9 * z * i / 7, '#fff'); }); ctx.globalAlpha = 1; dot(ctx, x, y - ball.h * z, 9 * z, '#fff', '#d5dde2', 1.5); };
    if (ball && ball.d > .5) { drawBall(); net(); } else net();
    bat(ctx, me, 0, SIDE[side]);
    if (ball && ball.d <= .5) drawBall();
    if (on && s && !s.ball) { dot(ctx, SX(me, 0), Y(0) - 38 - Math.abs(Math.sin(t * 4)) * 12, 9, '#fff'); hint(ctx, 'Tippe zum Aufschlag', 180, H - 18, t); }
    if (s) { label(ctx, s.score[side], 26, H - 28, 34, SIDE[side]); label(ctx, s.score[1 - side], 32, 96, 34, SIDE[1 - side]); }
    vel *= Math.exp(-dt * 9);
  }, { tall: 1.9 });
  const track = x => { const v = clamp((x - 180) / 1.45, -115, 115); vel = clamp(vel + (v - me) * 1.4, -100, 100); me = v; };
  touch(st, { down: x => track(x), move: x => track(x), up: () => { if (on && s && !s.ball) { on = false; play(`${Math.round(clamp(-me * .7, -90, 90)) * flip},20`); } } });
  const fly = async (from, to, ms, toMe, end, token) => {
    let t = 0, last = performance.now();
    while (t < end) { const now = await frame(); if (token !== run) return false; t += Math.min(60, now - last) / ms; last = now; const k = Math.min(t, end); ball = { x: lerp(from, to, k), d: toMe ? 1 - k : k, h: k > 1 ? high(1) * (1 - (k - 1) * 4) : high(k) }; }
    return true;
  };
  return { show: n => { s = n; if (!n.ball) ball = null; }, destroy: () => { run++; st.stop(); },
    async turn(n, a) {
      s = n; on = a; const token = ++run;
      if (!a || !n.ball) return;
      const from = n.ball.from * flip, to = n.ball.to * flip;
      if (!await fly(from, to, flight(n), true, 1, token)) return;
      if (Math.abs(me - to) < 27) {
        const steer = (to - me) / 27 * 85 + vel * .5;
        st.burst(SX(to, 0), Y(0) - 14, C.accent, 7, 80); on = false;
        play(`${Math.round(clamp(steer, -96, 96)) * flip},${Math.round(clamp(22 + Math.abs(vel) * .7 + n.rally * 1.5, 0, 100))}`);
      } else { if (!await fly(from, to, flight(n), true, 1.2, token) && token !== run) return; on = false; play('m'); }
    },
    async move(p, m, n, mine) {
      const token = ++run;
      if (m === 'm') {
        if (!mine && p.ball) { const f = p.ball.from * flip, to = p.ball.to * flip; let k = 1; await tween(180, q => { k = 1 + q * .2; ball = { x: lerp(f, to, k), d: k, h: 20 * (1 - q) }; }, ease.line); foe = to > 0 ? to - 45 : to + 45; }
        st.note(mine ? 'Punkt für den Gegner' : 'Punkt für dich!', 180, st.h * .52, mine ? '#ff9d8c' : C.yellow, 26); ball = null; trail = []; s = n; await wait(800);
      } else if (mine) { s = n; await fly(n.ball.from * flip, n.ball.to * flip, flight(n), false, 1, token); } else { foe = n.ball.from * flip; st.burst(SX(foe, 1), Y(1) - 10, C.accent, 5, 60); s = n; }
    } };
}

export function bowling(el, { side, play }) {
  let s = null, on = false, x = 0, held = false, view = null, card = null;
  const proj = (a, y, z = 0) => { const k = 1 / (1 + y / 700 * 1.5), q = (k - .4) / .6; return [180 + a * 2.5 * k, 130 + (st.h - 155) * q - z * 2.5 * k, k]; };
  const swing = t => Math.round(48 * Math.sin(t * 2.3));
  const pin = (ctx, a, y, down) => {
    const [px, py, k] = proj(a, y), z = k * 2.5; ctx.save(); ctx.translate(px, py); if (down) { ctx.translate(0, -4 * z); ctx.rotate(1.45 + (a % 3) * .3); }
    ctx.beginPath(); ctx.ellipse(0, 0, 7 * z, 2.5 * z, 0, 0, 7); ctx.fillStyle = '#0003'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(-3.5 * z, 0); ctx.bezierCurveTo(-9 * z, -12 * z, -6 * z, -18 * z, -3 * z, -25 * z); ctx.bezierCurveTo(-7 * z, -38 * z, 7 * z, -38 * z, 3 * z, -25 * z); ctx.bezierCurveTo(6 * z, -18 * z, 9 * z, -12 * z, 3.5 * z, 0); ctx.closePath(); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.strokeStyle = '#cdbfa8'; ctx.lineWidth = 1; ctx.stroke();
    rect(ctx, -3.6 * z, -25 * z, 7.2 * z, 2.4 * z, 0, C.red); ctx.restore();
  };
  const st = stage(el, 360, 480, (ctx, t, dt, B) => {
    const H = st.h; ctx.fillStyle = '#20244f'; ctx.fillRect(B.x0, B.y0, B.w, B.h); ctx.fillStyle = '#2b3067'; ctx.fillRect(B.x0, 64, B.w, 46);
    const P = (a, y) => proj(a, y).slice(0, 2);
    poly(ctx, [P(-68, -20), P(68, -20), P(68, 720), P(-68, 720)], '#1c2326'); poly(ctx, [P(-53, -20), P(53, -20), P(53, 720), P(-53, 720)], '#dba869');
    ctx.strokeStyle = '#b98547'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let a = -42; a < 53; a += 10.6) { ctx.moveTo(...P(a, -20)); ctx.lineTo(...P(a, 720)); } ctx.stroke();
    for (const a of [-30, -15, 0, 15, 30]) { const y = 230 - Math.abs(a) * 2; poly(ctx, [P(a, y + 24), P(a - 3, y), P(a + 3, y)], '#8a5730'); }
    const up = view ? view.p : s ? PINS.map((p, i) => (s.up[i] ? [...p, false] : null)) : [];
    const list = up.filter(Boolean).map(p => [p[1], () => pin(ctx, ...p)]), b = view ? view.b : [x, 0];
    if (b[1] < 735) list.push([b[1], () => { const [px, py, k] = proj(...b), r = 11 * 2.5 * k; ctx.beginPath(); ctx.ellipse(px, py, r, r * .35, 0, 0, 7); ctx.fillStyle = '#0004'; ctx.fill(); const c = SIDE[view ? view.who : on ? side : s?.turn ?? side]; dot(ctx, px, py - r, r, c, '#0003', 2); const a = b[1] * .09; for (const [u, v] of [[-.3, -.35], [.1, -.45], [-.02, -.1]]) if (Math.cos(a) > -.2) dot(ctx, px + u * r, py - r + v * r * Math.cos(a), r * .11, '#0009'); dot(ctx, px - r * .35, py - r * 1.4, r * .16, '#fff6'); }]);
    list.sort((p, q) => q[0] - p[0]).forEach(q => q[1]());
    if (on && !view) { const a = swing(t) / 100 * 2, [ax, ay] = P(x, 25), [bx, by] = P(x + a * 330 / 13, 330); arrow(ctx, ax, ay, bx - ax, by - ay, .5); if (!held) hint(ctx, 'Schieben, zielen, loslassen', 180, H - 10, t); }
    // Anzeigetafel
    const z = card || s; if (!z) return;
    [side, 1 - side].forEach((who, row) => { for (let f = 0; f < 5; f++) { const r = z.rolls[who][f], X0 = 34 + f * 64, Y0 = 6 + row * 27; rect(ctx, X0, Y0, 60, 24, 6, z.turn === who && f === z.rolls[who].length - 1 ? '#2b6266' : C.panel); if (r) { const txt = r.map((n, i) => (n === 10 && (i === 0 || f === 4) ? 'X' : i === 1 && r[0] + n === 10 && r[0] !== 10 ? '/' : n || '–')); label(ctx, txt.join('  '), X0 + 30, Y0 + 13, 14, C.text); } } dot(ctx, 17, 18 + row * 27, 7, SIDE[who]); });
  }, { tall: 1.9 });
  const set = a => { x = clamp(Math.round((a - 180) / 2.5), -40, 40); };
  touch(st, { down: a => { if (on) { held = true; set(a); } }, move: (a, b, h) => { if (held && h) set(a); }, up: a => { if (!held) return; held = false; if (a !== null && on) play(`${x},${swing(performance.now() / 1000)}`); } });
  return { show: n => { s = n; card = null; view = null; }, destroy: st.stop, turn: (n, a) => { on = a; if (a) x = 0; else held = false; },
    async move(p, m, n, mine, rules) {
      const rec = []; rules.apply(p, m, rec); let hits = 0;
      await film(rec, f => { view = { ...f, who: p.turn }; const h = f.p.filter(q => q && q[2]).length; if (h > hits) { const [a, b] = proj(f.b[0], Math.min(690, f.b[1])); st.burst(a, b - 20, '#fff', 4, 110); hits = h; } });
      card = { rolls: n.rolls, turn: p.turn };
      const first = p.up.every(Boolean); st.note(n.clear ? (first ? 'Strike!' : 'Spare!') : n.n ? `${n.n} Kegel` : 'Daneben', 180, 230, n.clear ? C.yellow : C.text, n.clear ? 46 : 32);
      if (n.clear) st.burst(180, 170, C.yellow, 40, 240);
      await wait(1000); view = null; card = null; s = n;
    } };
}
