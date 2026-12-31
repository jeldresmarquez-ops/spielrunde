// Billard: blauer Tisch, Queue zum Drehen, Kraftleiste links, Feinrad rechts, Effet oben rechts.
// Hochkant steht der Tisch, im Querformat liegt er. Gerechnet wird immer auf 500 × 1000 (siehe rules/pool.js).
import { C, clamp, dot, ease, glide, label, play as film, rect, stage, touch, tween, wait } from './kit.js';
import { free, H, HOLES, kind, R, W } from '../rules/pool.js';

const RGB = [[250, 248, 240], [246, 196, 24], [30, 84, 196], [218, 42, 38], [104, 48, 160], [240, 116, 24], [22, 134, 70], [132, 28, 38], [24, 24, 28]];
const S = 60, glyph = {}, LIGHT = [-.42, -.56, .71];
// Ziffer als Punktraster
function digits(k) {
  if (glyph[k]) return glyph[k];
  const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'); x.font = `800 ${k > 9 ? 27 : 33}px system-ui,"Segoe UI",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(k, 24, 26);
  if (k === 6 || k === 9) x.fillRect(15, 41, 18, 3);
  return (glyph[k] = x.getImageData(0, 0, 48, 48).data);
}
// Eine rollende Kugel: Für jeden Bildpunkt wird ausgerechnet, welche Stelle der Kugel gerade vorne ist.
function paintBall(b) {
  const x = b.cv.getContext('2d'), img = b.img, d = img.data, m = b.m, k = b.k, base = RGB[k > 8 ? k - 8 : k], g = k ? digits(k) : null, r = S / 2;
  for (let j = 0, i = 0; j < S; j++) for (let a = 0; a < S; a++, i += 4) {
    const u = (a + .5 - r) / (r - 1), v = (j + .5 - r) / (r - 1), q = u * u + v * v; if (q >= 1.06) { d[i + 3] = 0; continue; }
    const z = Math.sqrt(Math.max(0, 1 - q)), X = m[0] * u + m[1] * v + m[2] * z, Y = m[3] * u + m[4] * v + m[5] * z, Z = m[6] * u + m[7] * v + m[8] * z;
    let c = k > 8 && Math.abs(Z) > .55 ? RGB[0] : base;
    if (k && Math.abs(X) > .85) { const gx = Math.floor((Y * Math.sign(X) / .53 + 1) * 24), gy = Math.floor((Z / .53 + 1) * 24), ink = gx >= 0 && gy >= 0 && gx < 48 && gy < 48 ? g[(gy * 48 + gx) * 4 + 3] / 255 : 0, w = 250 - 225 * ink; c = [w, w, w]; }
    if (!k && Math.abs(X) > .985) c = RGB[3];
    const l = u * LIGHT[0] + v * LIGHT[1] + z * LIGHT[2], f = .5 + .56 * Math.max(0, l), hot = Math.max(0, 2 * l * z - LIGHT[2]) ** 26 * 210;
    d[i] = c[0] * f + hot; d[i + 1] = c[1] * f + hot; d[i + 2] = c[2] * f + hot; d[i + 3] = q > .94 ? 255 * (1.06 - q) / .12 : 255;
  }
  x.putImageData(img, 0, 0);
}
function newBall(k) {
  const cv = document.createElement('canvas'); cv.width = cv.height = S; const b = { k, cv, img: cv.getContext('2d').createImageData(S, S), m: [0, 0, 1, 1, 0, 0, 0, 1, 0] };
  roll(b, (k * 37 % 11 - 5) * 1.6, (k * 53 % 9 - 4) * 1.6); paintBall(b); return b;
}
// m bildet Bildschirm auf Kugel ab. Rollen um dx, dy (Bildschirm) dreht die Kugel um die Achse quer dazu.
function roll(b, dx, dy) {
  const l = Math.hypot(dx, dy); if (l < .01) return false; const a = -l / R, x = -dy / l, y = dx / l, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  const r = [t * x * x + c, t * x * y, s * y, t * x * y, t * y * y + c, -s * x, -s * y, s * x, c], m = b.m;
  b.m = [0, 1, 2].flatMap(i => [0, 1, 2].map(j => m[i * 3] * r[j] + m[i * 3 + 1] * r[3 + j] + m[i * 3 + 2] * r[6 + j])); return true;
}

export function pool(el, { side, play, link }) {
  const aimAt = glide(); // Zielen des Gegners, geglättet
  let s = null, on = false, cue = [250, 770], ang = -Math.PI / 2, power = 0, grab = null, view = null, stick = null, spin = [0, 0], big = false, foe = null, told = 0, gone = [], wheel = 0, sent = '';
  const balls = {}, put = {}, wide = () => el.clientWidth > el.clientHeight * 1.12;
  // Aufteilung: o = linke obere Ecke der Spielfläche
  const L = () => (wide() ? { flat: true, o: [132, 130], bar: [18, 128, 58, 510], wheel: [1190, 128, 50, 240], tray: [1190, 392, 50, 250], spin: [1206, 50] } : { flat: false, o: [128, 134], bar: [14, 240, 60, 560], wheel: [682, 100, 48, 480], tray: [682, 606, 48, 560], spin: [698, 46] });
  let G = L(); const P = (x, y) => (G.flat ? [G.o[0] + H - y, G.o[1] + x] : [G.o[0] + x, G.o[1] + y]), back = (a, b) => (G.flat ? [b - G.o[1], H - (a - G.o[0])] : [a - G.o[0], b - G.o[1]]);
  const spot = () => (s.hand ? cue : (b => (b ? [b.x, b.y] : cue))(s.balls.find(b => !b.k)));
  const group = who => (s.own === null ? -1 : who === 0 ? s.own : 1 - s.own);
  // Kugel zeichnen und dabei passend zum zurückgelegten Weg rollen
  const ball = (ctx, k, x, y, z = 1) => {
    const b = balls[k] ||= newBall(k), [u, v] = P(x, y), old = put[k]; if (old && Math.hypot(u - old[0], v - old[1]) < 260 && roll(b, u - old[0], v - old[1])) paintBall(b); put[k] = [u, v];
    const r = R * z; ctx.fillStyle = '#0005'; ctx.beginPath(); ctx.ellipse(u + 4, v + 6, r, r * .95, 0, 0, 7); ctx.fill(); ctx.drawImage(b.cv, u - r - .5, v - r - .5, r * 2 + 1, r * 2 + 1);
  };
  const flatBall = (ctx, k, x, y, r) => { const b = balls['f' + k] ||= (o => { o.m = [0, 0, 1, 1, 0, 0, 0, 1, 0]; paintBall(o); return o; })(newBall(k)); ctx.drawImage(b.cv, x - r, y - r, r * 2, r * 2); };
  // Wohin rollt die Weiße: bis zur ersten Kugel oder zur Bande
  const ray = (x, y, u, v) => {
    let best = Math.min(u > 0 ? (W - R - x) / u : u < 0 ? (R - x) / u : 1e9, v > 0 ? (H - R - y) / v : v < 0 ? (R - y) / v : 1e9), hit = null;
    for (const b of s.balls) { if (!b.k) continue; const a = b.x - x, c = b.y - y, m = a * u + c * v, q = a * a + c * c - m * m; if (m <= 0 || q >= 4 * R * R) continue; const d = m - Math.sqrt(4 * R * R - q); if (d < best) { best = d; hit = b; } }
    return { d: Math.max(0, best), hit };
  };
  const drawStick = (ctx, x, y, u, v, pull) => {
    const [a, b] = P(x, y), [c, d] = P(x + u, y + v); ctx.save(); ctx.translate(a, b); ctx.rotate(Math.atan2(d - b, c - a)); const e = -R - 7 - pull, n = 430;
    const shape = (x0, x1, w0, w1, fill) => { ctx.beginPath(); ctx.moveTo(e - x0, -w0); ctx.lineTo(e - x1, -w1); ctx.lineTo(e - x1, w1); ctx.lineTo(e - x0, w0); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
    ctx.save(); ctx.translate(5, 9); shape(0, n, 3.6, 8, '#0004'); ctx.restore();
    const g = ctx.createLinearGradient(0, -7, 0, 7); g.addColorStop(0, '#fff3c8'); g.addColorStop(.45, '#d9b86a'); g.addColorStop(1, '#7c5a22'); shape(0, n, 3.4, 7.8, g);
    shape(0, 6, 3.4, 3.5, '#4aa7dc'); shape(6, 16, 3.5, 3.7, '#fffdf2'); shape(200, 214, 5.500, 5.700, '#2a1a10'); shape(290, 400, 6.500, 7.500, '#3a2413'); for (let i = 0; i < 6; i++) shape(298 + i * 17, 306 + i * 17, 6.500, 6.600, '#c79a3f'); shape(n - 12, n, 7.600, 7.800, '#f4e7c0'); ctx.restore();
  };
  const table = ctx => {
    const [ox, oy] = G.o, w = G.flat ? H : W, h = G.flat ? W : H;
    rect(ctx, ox - 40, oy - 34, w + 80, h + 80, 34, '#0008'); const wood = ctx.createLinearGradient(ox - 40, oy - 40, ox + 40, oy + h + 40); wood.addColorStop(0, '#a5353a'); wood.addColorStop(.5, '#6f1a22'); wood.addColorStop(1, '#8d272d');
    rect(ctx, ox - 40, oy - 40, w + 80, h + 80, 34, wood, '#2f0a0e', 4); rect(ctx, ox - 15, oy - 15, w + 30, h + 30, 10, '#1f6d95');
    const felt = ctx.createRadialGradient(ox + w / 2, oy + h / 2, 60, ox + w / 2, oy + h / 2, 620); felt.addColorStop(0, '#5bbbe0'); felt.addColorStop(1, '#2c86b3'); rect(ctx, ox, oy, w, h, 4, felt);
    ctx.strokeStyle = '#d6f3ff66'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(...P(0, 750)); ctx.lineTo(...P(W, 750)); ctx.stroke(); dot(ctx, ...P(250, 270), 4, '#d6f3ff66');
    for (const t of [125, 250, 375]) for (const e of [-28, H + 28]) dot(ctx, ...P(t, e), 3.6, '#f3e4c4'); for (const t of [125, 250, 375, 625, 750, 875]) for (const e of [-28, W + 28]) dot(ctx, ...P(e, t), 3.6, '#f3e4c4');
    for (const [x, y] of HOLES) { const q = P(x, y); dot(ctx, ...q, 31, '#8b9098', '#3c4048', 3); dot(ctx, ...q, 25.500, '#07080b'); }
  };
  const row = (ctx, who, x, y, right) => {
    const g = group(who), mine = who === side, act = s.turn === who; label(ctx, mine ? 'Du' : 'Gegner', x + (right ? 234 : 0), y - 33, 26, act ? '#fff' : '#9fb4cc', false, right ? 'right' : 'left');
    for (let i = 0; i < 7; i++) { const u = x + 14 + i * 34, k = g < 0 ? 0 : (g ? 9 : 1) + i; dot(ctx, u, y, 15, '#0a1220', act ? C.accent : '#3a4b66', 2); if (k && s.balls.some(b => b.k === k)) flatBall(ctx, k, u, y, 14); }
    if (g >= 0 && !s.balls.some(b => kind(b.k) === g)) flatBall(ctx, 8, x + 14, y, 14);
  };
  const st = stage(el, 740, 1190, (ctx, t, dt, B) => { seeFoe();
    const f = wide(); if (f !== G.flat || !st.done) { st.fit(f ? 1250 : 740, f ? 690 : 1190); G = L(); st.done = true; for (const k in put) delete put[k]; }
    const bg = ctx.createRadialGradient(st.w / 2, st.h / 2, 0, st.w / 2, st.h / 2, Math.max(B.w, B.h) * .7); bg.addColorStop(0, '#24406b'); bg.addColorStop(1, '#0b1424'); ctx.fillStyle = bg; ctx.fillRect(B.x0, B.y0, B.w, B.h); if (!s) return;
    row(ctx, side, 24, 64); row(ctx, 1 - side, G.flat ? 900 : 330, 64, true); table(ctx);
    // Fach mit den versenkten Kugeln
    { const [x, y, w, h] = G.tray; rect(ctx, x, y, w, h, w / 2, '#0a1220', '#5a6a84', 3); const q = Math.min(w - 8, (h - 10) / 8); gone.slice(-Math.floor((h - 10) / q)).forEach((k, i) => flatBall(ctx, k, x + w / 2, y + h - 6 - q * (i + .5), q / 2 - 1)); }
    { const [x, y, w, h] = G.wheel; ctx.save(); rect(ctx, x, y, w, h, 12, '#101b2e', '#5a6a84', 3); ctx.clip(); for (let i = -1; i < h / 14 + 1; i++) { const v = y + i * 14 + ((wheel * 1) % 14 + 14) % 14, e = Math.abs((v - y) / h - .5) * 2; ctx.globalAlpha = Math.max(.1, 1 - e * e); ctx.fillStyle = '#c8d6ea'; ctx.fillRect(x + 8, v, w - 16, 3); } ctx.restore(); }
    { const [x, y] = G.spin; dot(ctx, x, y, 31, '#0a1220', '#5a6a84', 3); dot(ctx, x, y, 25, '#f6f4ec'); dot(ctx, x + spin[0] * 1.8, y - spin[1] * 1.8, 6, '#e2352c'); }
    { const [x, y, w, h] = G.bar, live = on && !view, p = power / 100; rect(ctx, x, y, w, h, 14, '#0a1220', live ? C.accent : '#3a4b66', 3); const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#ffe14d'); g.addColorStop(.5, '#ff8a1f'); g.addColorStop(1, '#e02020'); ctx.globalAlpha = live ? .28 : .1; rect(ctx, x + 8, y + 8, w - 16, h - 16, 9, g); ctx.globalAlpha = 1; if (p) { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, 8 + (h - 16) * p); ctx.clip(); rect(ctx, x + 8, y + 8, w - 16, h - 16, 9, g); ctx.restore(); }
      const top = y + 12 + p * (h * .55), c = x + w / 2; rect(ctx, c - 5, top, 10, h * .4, 5, '#e3c474', '#5b3f16', 2); rect(ctx, c - 6, top + h * .27, 12, h * .13, 5, '#3a2413'); rect(ctx, c - 5, top, 10, 8, 3, '#4aa7dc');
      if (live && !p && s.n < 4) { ctx.globalAlpha = .6 + .4 * Math.sin(t * 5); label(ctx, '↓', c, y + h - 34, 40, '#fff', true); ctx.globalAlpha = 1; } }
    if (view) { view.f.forEach(([x, y, sunk], i) => { if (sunk && !view.sink[i]) view.sink[i] = t; const z = sunk ? 1 - (t - view.sink[i]) * 5 : 1; if (z > 0) ball(ctx, view.k[i], x, y, z); }); return; }
    const [x, y] = foe && !on && s.hand ? foe.at : spot(), bad = s.hand && !free(s, Math.round(x), Math.round(y)), u = Math.cos(ang), v = Math.sin(ang), aim = on ? [u, v, power] : foe && s.turn !== side ? [foe.u, foe.v, foe.p] : null;
    for (const b of s.balls) if (b.k) { if (on && s.own !== null) { const g = group(side), last = !s.balls.some(q => kind(q.k) === g); if (last ? b.k === 8 : kind(b.k) === g) dot(ctx, ...P(b.x, b.y), R + 5 + Math.sin(t * 5) * 1.5, null, '#ffffff8c', 2.5); } ball(ctx, b.k, b.x, b.y); }
    if (aim && !bad) {
      const [au, av] = aim, r = ray(x, y, au, av), gx = x + au * r.d, gy = y + av * r.d, seg = (a, b, w = 3.5) => { ctx.strokeStyle = '#fff'; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...P(...a)); ctx.lineTo(...P(...b)); ctx.stroke(); };
      ctx.globalAlpha = on ? 1 : .55; if (r.d > R) seg([x + au * R, y + av * R], [gx - au * R, gy - av * R]); dot(ctx, ...P(gx, gy), R, null, '#fff', 3.5);
      if (r.hit) { const n = [(r.hit.x - gx) / (2 * R), (r.hit.y - gy) / (2 * R)], c = au * n[0] + av * n[1], q = [au - n[0] * c, av - n[1] * c], e = Math.hypot(...q); seg([r.hit.x, r.hit.y], [r.hit.x + n[0] * (24 + 66 * c), r.hit.y + n[1] * (24 + 66 * c)]); if (e > .05) seg([gx + q[0] / e * R, gy + q[1] / e * R], [gx + q[0] / e * (R + 46 * e), gy + q[1] / e * (R + 46 * e)]); }
      ctx.globalAlpha = 1;
    }
    ball(ctx, 0, x, y);
    if (s.hand && on) { dot(ctx, ...P(x, y), 30 + Math.sin(t * 5) * 3, null, bad ? '#ff3b2e' : '#ffffffcc', 3); if (grab !== 'place' && !power) { const [a, b] = P(x, y); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(a + i * 46, b + j * 46); ctx.lineTo(a + i * 36 + j * 7, b + j * 36 + i * 7); ctx.lineTo(a + i * 36 - j * 7, b + j * 36 - i * 7); ctx.fill(); } } }
    if (stick) drawStick(ctx, x, y, ...stick); else if (aim && !bad && grab !== 'place') drawStick(ctx, x, y, aim[0], aim[1], aim[2] * 1.5);
    if (big) { ctx.fillStyle = '#050a14c8'; ctx.fillRect(B.x0, B.y0, B.w, B.h); const cx = st.w / 2, cy = st.h / 2, q = 170; const g = ctx.createRadialGradient(cx - 60, cy - 70, 20, cx, cy, q); g.addColorStop(0, '#fff'); g.addColorStop(1, '#c9c5b6'); dot(ctx, cx, cy, q, g); ctx.strokeStyle = '#0002'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - q, cy); ctx.lineTo(cx + q, cy); ctx.moveTo(cx, cy - q); ctx.lineTo(cx, cy + q); ctx.stroke(); dot(ctx, cx + spin[0] * 12, cy - spin[1] * 12, 22, '#e2352c', '#fff', 4); label(ctx, 'Wo triffst du die Weiße?', cx, cy - q - 46, 34, '#fff', true); label(ctx, 'Daneben tippen schließt', cx, cy + q + 46, 26, '#c8d6ea', true); }
    if (on && !link.bot && t - told > link.gap()) { const [a, b] = spot(), m = [Math.round(u * 1000), Math.round(v * 1000), Math.round(power), Math.round(a), Math.round(b)], k = m.join(); if (k !== sent) { sent = k; told = t; link.tell({ q: m }); } }
  });
  const inside = ([x, y, w, h], a, b, m = 0) => a > x - m && a < x + w + m && b > y - m && b < y + h + m;
  const turnTo = (a, b) => { const [x, y] = back(a, b), [u, v] = spot(); return Math.atan2(y - v, x - u); };
  let last = null, moved = 0, first = null;
  const setSpin = (a, b) => { let x = (a - st.w / 2) / 12, y = -(b - st.h / 2) / 12; const l = Math.hypot(x, y); if (l > 10) { x *= 10 / l; y *= 10 / l; } spin = [Math.trunc(x), Math.trunc(y)]; };
  touch(st, {
    down: (a, b) => {
      if (!on || view) return; first = last = [a, b]; moved = 0;
      if (big) { if (Math.hypot(a - st.w / 2, b - st.h / 2) > 190) big = false; else { grab = 'spin'; setSpin(a, b); } return; }
      if (Math.hypot(a - G.spin[0], b - G.spin[1]) < 44) { big = true; return; }
      if (inside(G.bar, a, b, 16)) { grab = 'power'; return; } if (inside(G.wheel, a, b, 12)) { grab = 'wheel'; return; }
      const [x, y] = back(a, b), [u, v] = spot(); grab = s.hand && Math.hypot(x - u, y - v) < 46 ? 'place' : 'aim';
    },
    move: (a, b, held) => {
      if (!held || !grab || !last) return; moved += Math.hypot(a - last[0], b - last[1]);
      if (grab === 'spin') setSpin(a, b);
      if (grab === 'power') power = clamp((b - first[1]) / (G.bar[3] * .62) * 100, 0, 100);
      if (grab === 'wheel') { wheel += b - last[1]; ang += (b - last[1]) * .0011; }
      if (grab === 'place') { const [x, y] = back(a, b); cue = [clamp(Math.round(x), R, W - R), clamp(Math.round(y), s.n ? R : 750, H - R)]; }
      if (grab === 'aim' && moved > 7) { let d = turnTo(a, b) - turnTo(...last); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; ang += d; }
      last = [a, b];
    },
    up: (a, b) => {
      const g = grab; grab = null; if (!on || a === null) { power = 0; return; }
      if (g === 'aim' && moved <= 7) ang = turnTo(a, b);
      if (g !== 'power') return; const p = Math.round(power); power = 0; if (p < 4) return;
      if (s.hand && !free(s, ...cue)) return st.note('Hier liegt eine Kugel', st.w / 2, st.h / 2, '#ff9db3', 44);
      on = false; stick = [Math.cos(ang), Math.sin(ang), p * 1.5]; play([...(s.hand ? cue : [0, 0]), Math.round(Math.cos(ang) * 1e4), Math.round(Math.sin(ang) * 1e4), p, ...spin].join());
    },
  });
  link.hear((x, c) => { const q = x?.q; if (!on && !view && Array.isArray(q) && q.length === 5 && q.every(Number.isFinite)) aimAt.push(c, q); });
  const seeFoe = () => { const q = !on && !view && !stick && aimAt.at(); if (!q) return; const l = Math.hypot(q[0], q[1]) || 1; foe = { u: q[0] / l, v: q[1] / l, p: clamp(q[2], 0, 100), at: [clamp(q[3], R, W - R), clamp(q[4], R, H - R)] }; };
  const sunkNow = n => [...Array(15).keys()].map(i => i + 1).filter(k => !n.balls.some(b => b.k === k));
  return { show: n => { s = n; gone = sunkNow(n); }, destroy: st.stop,
    turn(n, a) {
      const fresh = a && !on; s = n; on = a; if (!fresh) return; stick = foe = null; aimAt.clear(); power = 0; spin = [0, 0]; big = false; grab = null;
      if (n.hand && !free(n, ...cue)) { cue = [250, 770]; for (let i = 0; i < 60 && !free(n, ...cue); i++) cue = [60 + (i * 97) % 380, 780 + (i * 53) % 180]; }
      // Queue zeigt zu Beginn auf die nächste passende Kugel
      const [x, y] = spot(), g = group(side), mine = n.balls.filter(b => b.k && (g < 0 ? b.k !== 8 : kind(b.k) === g)), all = mine.length ? mine : n.balls.filter(b => b.k === 8);
      const t = n.n ? all.reduce((p, q) => (Math.hypot(q.x - x, q.y - y) < Math.hypot(p.x - x, p.y - y) ? q : p), all[0]) : { x: 250, y: 270 }; if (t) ang = Math.atan2(t.y - y, t.x - x);
    },
    async move(p, m, n, mine, rules) {
      const v = m.split(',').map(Number), l = Math.hypot(v[2], v[3]), u = [v[2] / l, v[3] / l], rec = [], pull = v[4] * 1.5; s = p; if (p.hand) cue = [v[0], v[1]];
      if (!mine) { const to = Math.atan2(u[1], u[0]), from = foe ? Math.atan2(foe.v, foe.u) : to + (link.bot ? .5 : 0); let d = to - from; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; foe = null; aimAt.clear(); if (Math.abs(d) > .002) await tween(link.bot ? 700 : 200, q => { const a = from + d * q; stick = [Math.cos(a), Math.sin(a), 0]; }, ease.inOut); if (link.bot) await tween(420, q => { stick = [...u, pull * q]; }, ease.inOut); }
      await tween(80, q => { stick = [...u, pull * (1 - q) - 5 * q]; }, ease.in); stick = null;
      rules.apply(p, m, rec); view = { f: rec[0], k: (p.hand ? [{ k: 0 }, ...p.balls.filter(b => b.k)] : p.balls).map(b => b.k), sink: {} };
      await film(rec, (f, i, old) => { view.f = f; if (old) f.forEach((b, j) => { if (b[2] && !old[j]?.[2]) { const k = view.k[j], c = RGB[k > 8 ? k - 8 : k]; st.burst(...P(b[0], b[1]), `rgb(${c})`, 20, 340, 500); if (k) gone = [...gone.filter(q => q !== k), k]; } }); }, 1.45);
      const X = st.w / 2, Y = st.h / 2;
      if (!n.end) { if (n.foul) st.note(mine ? 'Foul! Der Gegner darf setzen' : 'Foul! Du darfst die Weiße setzen', X, Y, '#ffc4cf', 38); else if (p.own === null && n.own !== null) st.note(`Du spielst die ${(side === 0 ? n.own : 1 - n.own) ? 'Halben' : 'Vollen'}`, X, Y, C.yellow, 50); else if (n.sunk.length && n.turn === p.turn) st.note('Nochmal!', X, Y, C.yellow, 64); }
      await wait(n.foul || n.sunk.length ? 900 : 200); s = n; view = null; cue = [250, 770]; delete put[0]; gone = [...gone.filter(k => !n.balls.some(b => b.k === k))];
    } };
}
