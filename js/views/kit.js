// Werkzeuge für alle gezeichneten Spiele.
import { buzz } from '../haptic.js';
export const C = { bg: '#0e2629', panel: '#17383b', line: '#2b5154', text: '#f5f0e3', soft: '#a9c0bd', accent: '#ffb454', red: '#ea4f3b', yellow: '#ffd042', blue: '#2467b0', light: '#e6ddc8', dark: '#6a998c', ink: '#2c2522' };
export const SIDE = [C.red, C.yellow];
export const FONT = 'ui-rounded,"SF Pro Rounded",system-ui,"Segoe UI",sans-serif';
export const tenth = v => Math.round(v * 10) / 10;
export const lerp = (a, b, k) => a + (b - a) * k;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wait = ms => new Promise(r => setTimeout(r, ms));
export const ease = { out: k => 1 - (1 - k) ** 3, inOut: k => (k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), in: k => k * k, line: k => k,
  back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2,
  bounce: k => { const n = 7.5625, d = 2.75; if (k < 1 / d) return n * k * k; if (k < 2 / d) return n * (k -= 1.5 / d) * k + .75; if (k < 2.5 / d) return n * (k -= 2.25 / d) * k + .9375; return n * (k -= 2.625 / d) * k + .984375; } };
// Läuft auch weiter, wenn das Fenster im Hintergrund ist (dort pausiert requestAnimationFrame).
export const frame = () => new Promise(r => { let done = false; const go = () => { if (!done) { done = true; r(performance.now()); } }; requestAnimationFrame(go); setTimeout(go, 60); });
export async function tween(ms, f, e = ease.out) {
  const t0 = performance.now();
  for (;;) { const k = Math.min(1, (performance.now() - t0) / ms); f(e(k), k); if (k === 1) return; await frame(); }
}
// Zeichenfläche mit fester logischer Größe. draw(ctx, sekunden, dt) läuft bei jedem Bild.
// Die Fläche füllt immer den ganzen Platz. w × h ist der sichere Bereich in der Mitte; tall/wide: dieser Bereich
// wächst mit (st.w, st.h), sonst bleibt er gleich. draw bekommt B = sichtbarer Ausschnitt für Hintergründe.
export function stage(el, w0, h0, draw, { tall = 1, wide = 1 } = {}) {
  let w = w0, h = h0, k1 = 1, B = { x0: 0, y0: 0, x1: w, y1: h, w, h };
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  cv.className = 'cv';
  el.replaceChildren(cv);
  const measure = () => {
    const cw = cv.clientWidth || w0, ch = cv.clientHeight || h0; k1 = Math.min(cw / w0, ch / h0);
    w = Math.min(cw / k1, w0 * wide); h = Math.min(ch / k1, h0 * tall);
    const x0 = (w - cw / k1) / 2, y0 = (h - ch / k1) / 2;
    B = { x0, y0, x1: x0 + cw / k1, y1: y0 + ch / k1, w: cw / k1, h: ch / k1 };
    return [cw, ch];
  };
  measure();
  let live = true, last = performance.now();
  const sparks = [], notes = [];
  (async () => {
    while (live) {
      const now = await frame();
      if (!live) return;
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      const d = Math.min(3, window.devicePixelRatio || 1), [W, H] = measure().map(v => Math.round(v * d));
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const k = k1 * d, base = () => ctx.setTransform(k, 0, 0, k, -B.x0 * k, -B.y0 * k);
      base(); ctx.clearRect(B.x0, B.y0, B.w, B.h); ctx.lineCap = ctx.lineJoin = 'round';
      draw(ctx, now / 1000, dt, B);
      base(); ctx.globalAlpha = 1;
      for (let i = sparks.length; i--;) {
        const s = sparks[i]; s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += s.g * dt;
        if (s.t > s.life) { sparks.splice(i, 1); continue; }
        ctx.globalAlpha = 1 - s.t / s.life; ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (1 - .5 * s.t / s.life), 0, 7); ctx.fill();
      }
      for (let i = notes.length; i--;) {
        const n = notes[i]; n.t += dt;
        if (n.t > 1.3) { notes.splice(i, 1); continue; }
        const pop = n.t < .25 ? ease.back(n.t / .25) : 1;
        ctx.save(); ctx.globalAlpha = n.t > .9 ? (1.3 - n.t) / .4 : 1; ctx.translate(n.x, n.y - n.t * 22); ctx.scale(pop, pop);
        label(ctx, n.text, 0, 0, n.size, n.c, true); ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  })();
  return { cv, fit: (a, b) => { if (a !== w0 || b !== h0) { w0 = a; h0 = b; measure(); } }, get w() { return w; }, get h() { return h; }, get box() { return B; },
    at: e => { const b = cv.getBoundingClientRect(); return [(e.clientX - b.left) / b.width * B.w + B.x0, (e.clientY - b.top) / b.height * B.h + B.y0]; },
    burst: (x, y, c, n = 14, v = 130, g = 260) => { if (n > 5) buzz(Math.min(45, 6 + n)); for (let i = 0; i < n; i++) { const a = Math.random() * 7, s = v * (.3 + Math.random()); sparks.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .3, g, c, r: 2 + Math.random() * 3, t: 0, life: .4 + Math.random() * .4 }); } },
    note: (text, x, y, c = C.text, size = 26) => notes.push({ text, x: clamp(x, 60, w - 60), y, c, size, t: 0 }),
    stop: () => { live = false; } };
}
export function label(ctx, text, x, y, size, color, outline, align = 'center') {
  ctx.font = `800 ${size}px ${FONT}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (outline) { ctx.lineWidth = size / 5; ctx.strokeStyle = '#07070cdd'; ctx.lineJoin = 'round'; ctx.strokeText(text, x, y); }
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
// Dunkler Hintergrund mit farbigem Schein und LED-Raster
let grid;
export function scene(ctx, B, color) {
  if (!grid) { const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 48; x.fillStyle = '#ffffff16'; x.beginPath(); x.arc(24, 24, 3, 0, 7); x.fill(); grid = ctx.createPattern(c, 'repeat'); }
  const cx = B.x0 + B.w / 2, cy = B.y0 + B.h / 2, g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(B.w, B.h) * .62), k = B.w / Math.max(12, Math.round(B.w * 16 / Math.min(B.w, B.h))) / 48;
  g.addColorStop(0, color); g.addColorStop(1, C.lit ? '#1c2630' : '#0a0a11'); if (C.lit) { ctx.fillStyle = color; ctx.fillRect(B.x0, B.y0, B.w, B.h); ctx.globalAlpha = .55; } ctx.fillStyle = g; ctx.fillRect(B.x0, B.y0, B.w, B.h); ctx.globalAlpha = 1;
  grid.setTransform(new DOMMatrix([k, 0, 0, k, B.x0, B.y0])); ctx.fillStyle = grid; ctx.fillRect(B.x0, B.y0, B.w, B.h);
}
export function dot(ctx, x, y, r, fill, stroke, lw = 2) {
  ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
export function rect(ctx, x, y, w, h, r, fill, stroke, lw = 2) {
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
export function poly(ctx, pts, fill, stroke, lw = 2) {
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
// Finger/Maus. down(x,y), move(x,y), up(x,y); gibt eine Funktion zum Abmelden zurück.
export function touch(st, { down, move, up }) {
  let id = null;
  const h = {
    pointerdown: e => { if (id !== null) return; id = e.pointerId; try { st.cv.setPointerCapture(id); } catch { /* egal */ } e.preventDefault(); down?.(...st.at(e)); },
    pointermove: e => { if (e.pointerId === id || (id === null && e.pointerType === 'mouse')) move?.(...st.at(e), id !== null); },
    pointerup: e => { if (e.pointerId === id) { id = null; up?.(...st.at(e)); } },
    pointercancel: e => { if (e.pointerId === id) { id = null; up?.(null); } },
  };
  for (const k in h) st.cv.addEventListener(k, h[k]);
}
// Zurückziehen und loslassen: liefert Vektor mit Länge 0–100 (Gegenrichtung des Fingers).
export function slingshot(st, { can, reach = 130, fire, min = 6 }) {
  const s = { v: null, from: null };
  touch(st, {
    down: (x, y) => { if (can(x, y)) { s.from = [x, y]; s.v = [0, 0]; } },
    move: (x, y) => {
      if (!s.from) return;
      let a = (s.from[0] - x) / reach * 100, b = (s.from[1] - y) / reach * 100;
      const l = Math.hypot(a, b); if (l > 100) { a *= 100 / l; b *= 100 / l; }
      s.v = [a, b];
    },
    up: x => { const v = s.v; s.v = s.from = null; if (x !== null && v && can(st.w / 2, st.h / 2) && Math.hypot(...v) >= min) fire(v.map(Math.trunc)); },
  });
  return s;
}
// Zielpfeil, dessen Farbe die Kraft zeigt
export function arrow(ctx, x, y, dx, dy, power) {
  const l = Math.hypot(dx, dy); if (l < 3) return;
  const c = power > .75 ? C.red : power > .4 ? C.accent : '#9fe0b0', ux = dx / l, uy = dy / l;
  ctx.strokeStyle = c; ctx.lineWidth = 5; ctx.setLineDash([1, 10]); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + dx, y + dy); ctx.stroke(); ctx.setLineDash([]);
  const ex = x + dx, ey = y + dy; poly(ctx, [[ex + ux * 14, ey + uy * 14], [ex - uy * 9, ey + ux * 9], [ex + uy * 9, ey - ux * 9]], c);
}
// Zwischenbild: Punkte [x, y] oder [x, y, Zustand] und Körper [x, y, cos, sin]. Große Sprünge bleiben Sprünge.
const between = (a, b, k) => {
  if (!a || !b) return a;
  if (Array.isArray(a)) {
    if (typeof a[0] !== 'number') return a.map((q, i) => between(q, b[i], k));
    if (a.length !== b.length || Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 120) return a;
    return a.map((v, i) => (i === 2 && a.length === 3 ? v : v + (b[i] - v) * k));
  }
  return Object.fromEntries(Object.keys(a).map(q => [q, between(a[q], b[q], k)]));
};
// Aufgezeichnete Physikbilder abspielen (60 Bilder = 1 Sekunde × tempo), weich auf jedem Bildschirm
export async function play(frames, f, speed = 1) {
  const t0 = performance.now(), last = frames.length - 1;
  for (let old = -1; ;) {
    const at = Math.min(last, (performance.now() - t0) * .06 * speed), i = Math.floor(at);
    f(i < last ? between(frames[i], frames[i + 1], at - i) : frames[i], i, frames[old] || null); old = i;
    if (i >= last) return;
    await frame();
  }
}
// Bewegungen des Gegners glätten: Seine Punkte kommen ungleichmäßig an. Gezeigt werden sie einen Moment später, dafür gleichmäßig.
// push(Uhr des Senders, Werte); at() = Werte für jetzt oder null. Die Verzögerung passt sich der Leitung an.
export function glide() {
  let list = [], off = Infinity, late = 0, gap = 50, delay = 70, seen = 0;
  return {
    get empty() { return !list.length; }, clear() { list = []; },
    push(c, v) {
      const now = performance.now(), o = now - c, prev = list.at(-1);
      if (prev && c <= prev.c) return;
      const dt = prev ? c - prev.c : 0; if (dt > 1500) list = [];
      off = Math.min(o, off + dt * .005); late = Math.max(o - off, late - dt * .03); if (dt && dt < 400) gap += (dt - gap) * .15;
      list.push({ c, v }); if (list.length > 40) list.shift();
    },
    at() {
      if (!list.length) return null;
      const now = performance.now(), el = Math.min(100, now - seen); seen = now;
      const to = Math.max(25, Math.min(300, late * .9 + gap * 1.15)); delay += Math.max(-.08 * el, Math.min(.2 * el, to - delay));
      const t = now - off - delay; while (list.length > 2 && list[1].c <= t) list.shift();
      const [a, b] = list; if (!b) return a.v; if (t <= a.c) return a.v;
      const k = Math.min((t - a.c) / (b.c - a.c), 1 + 60 / (b.c - a.c)); // kurz weiterlaufen lassen, wenn etwas fehlt
      return a.v.map((q, i) => q + (b.v[i] - q) * k);
    },
  };
}
const images = {};
export function image(svg) {
  if (!images[svg]) { const i = new Image(); i.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" ')); images[svg] = i; }
  return images[svg];
}
export function sprite(ctx, svg, x, y, size, turn = 0) {
  const i = image(svg); if (!i.complete || !i.naturalWidth) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.drawImage(i, -size / 2, -size / 2, size, size); ctx.restore();
}
export const nextTo = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
// Strich durch die Gewinnreihe
export function strike(board, a, b) {
  if (board.querySelector('.strike')) return;
  const m = e => [e.offsetLeft + e.offsetWidth / 2, e.offsetTop + e.offsetHeight / 2], [x1, y1] = m(a), [x2, y2] = m(b), l = Math.hypot(x2 - x1, y2 - y1) || 1, k = a.offsetWidth * .22 / l;
  board.insertAdjacentHTML('beforeend', `<svg class="strike" viewBox="0 0 ${board.clientWidth} ${board.clientHeight}"><path pathLength="1" d="M${x1 - (x2 - x1) * k} ${y1 - (y2 - y1) * k}L${x2 + (x2 - x1) * k} ${y2 + (y2 - y1) * k}"/></svg>`);
}
