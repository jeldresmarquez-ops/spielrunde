// Wettlauf-Spiele. run(seed, punkte => …, endstand => …) startet, stop() bricht ab.
import { C, clamp, dot, frame, label, nextTo, rect, sprite, stage, touch } from './kit.js';
import { BOMB, JUICE, NAMES, PICS } from './art.js';
import { fruit as F, gravity as G, identico as I, math as M } from '../rules/races.js';

const bar = '<div class="time"><i></i></div>';
function clock(el, seconds, end) {
  const i = el.querySelector('.time i'), t0 = performance.now(); let live = true;
  (async () => { while (live) { const left = 1 - (performance.now() - t0) / 1000 / seconds; i.style.transform = `scaleX(${Math.max(0, left)})`; i.classList.toggle('low', left < .2); if (left <= 0) { live = false; end(); return; } await frame(); } })();
  return () => { live = false; };
}
const floatText = (el, text, good) => { const f = document.createElement('b'); f.className = 'plus' + (good ? '' : ' bad'); f.textContent = text; el.append(f); setTimeout(() => f.remove(), 800); };

export function math(el) {
  let halt = () => {}, keys = [];
  const key = e => { const i = Number(e.key) - 1; if (keys[i] && !document.querySelector('dialog')) keys[i].click(); }; // PC: Tasten 1–4
  return { stop: () => { halt(); removeEventListener('keydown', key); }, run(seed, score, done) {
    const next = M.questions(seed); let n = 0, q, lock = false;
    el.innerHTML = `<div class="race">${bar}<div class="sum" role="status"></div><div class="ans">${'<button></button>'.repeat(4)}</div></div>`;
    const sum = el.querySelector('.sum'); keys = [...el.querySelectorAll('.ans button')];
    const ask = () => { q = next(); lock = false; sum.textContent = q.text; nextTo(sum, 'in'); keys.forEach((b, i) => { b.textContent = q.choices[i]; b.className = ''; }); };
    keys.forEach((b, i) => { b.onclick = () => { if (lock) return; lock = true; const ok = q.choices[i] === q.value; b.className = ok ? 'yes' : 'no'; if (ok) score(++n); else keys[q.choices.indexOf(q.value)].className = 'yes'; floatText(el.firstChild, ok ? '+1' : 'Falsch', ok); setTimeout(ask, ok ? 180 : 1100); }; });
    addEventListener('keydown', key); ask(); halt = clock(el, M.time, () => { lock = true; keys.forEach(b => { b.disabled = true; }); done(n); });
  } };
}
const SEATS = [[50, 50], [50, 18], [81, 41], [69, 78], [31, 78], [19, 41]];
export function identico(el) {
  let halt = () => {};
  return { stop: () => halt(), run(seed, score, done) {
    const next = I.cards(seed); let n = 0, c, lock = false;
    el.innerHTML = `<div class="race">${bar}<div class="disks"><div class="disk"></div><div class="disk b"></div></div></div>`; const disks = [...el.querySelectorAll('.disk')];
    const deal = () => { c = next(); lock = false; disks.forEach((d, k) => { d.innerHTML = (k ? c.b : c.a).map((p, i) => `<button data-k="${p.k}" aria-label="${NAMES[p.k]}" style="left:${SEATS[i][0]}%;top:${SEATS[i][1]}%;--z:${p.size};--t:${p.turn}deg">${PICS[p.k]}</button>`).join(''); nextTo(d, 'in'); }); };
    el.firstChild.onclick = e => { const b = e.target.closest('[data-k]'); if (!b || lock) return; lock = true; const ok = Number(b.dataset.k) === c.both; if (ok) { el.querySelectorAll(`[data-k="${c.both}"]`).forEach(x => x.classList.add('yes')); score(++n); floatText(el.firstChild, '+1', true); setTimeout(deal, 330); } else { b.classList.add('no'); setTimeout(() => { b.classList.remove('no'); lock = false; }, 900); } };
    deal(); halt = clock(el, I.time, () => { lock = true; el.firstChild.onclick = null; done(n); });
  } };
}
export function fruit(el) {
  let st, halt = () => {}; const gx = 520;
  return { stop: () => { halt(); st?.stop(); }, run(seed, score, done) {
    el.innerHTML = `<div class="race">${bar}<div class="pad"></div></div>`; const all = F.throws(seed), flying = []; let k = 0, n = 0, t = 0, over = false, blade = [], red = 0;
    st = stage(el.querySelector('.pad'), 360, 480, (ctx, now, dt, B) => {
      if (!over) t += dt; ctx.fillStyle = '#6d4426'; ctx.fillRect(B.x0, B.y0, B.w, B.h); ctx.fillStyle = '#5c3820'; for (let y = 58; y < B.h; y += 62) ctx.fillRect(B.x0, B.y0 + y, B.w, 4);
      while (!over && k < all.length && all[k].t <= t) { const a = all[k++]; flying.push({ ...a, y: 510, a: 0, cut: false }); }
      for (let i = flying.length; i--;) { const f = flying[i]; f.x += f.vx * dt; f.y -= f.vy * dt; f.vy -= gx * dt; f.a += f.spin * dt; if (f.y > 560 && f.vy < 0) { flying.splice(i, 1); continue; } const pic = f.kind < 0 ? BOMB : PICS[f.kind], [fx, fy] = map(f);
        if (!f.cut) sprite(ctx, pic, fx, fy, 74, f.a); else { f.off += dt * 90; for (const d of [-1, 1]) { ctx.save(); ctx.translate(fx - Math.sin(f.dir) * f.off * d, fy + Math.cos(f.dir) * f.off * d); ctx.rotate(f.dir); ctx.beginPath(); ctx.rect(-60, d < 0 ? -60 : 0, 120, 60); ctx.clip(); sprite(ctx, pic, 0, 0, 74, f.a - f.dir); ctx.restore(); } } }
      blade = blade.filter(b => now - b[2] < .14); if (blade.length > 1) for (let i = 1; i < blade.length; i++) { ctx.strokeStyle = '#fff'; ctx.lineWidth = i / blade.length * 9; ctx.beginPath(); ctx.moveTo(blade[i - 1][0], blade[i - 1][1]); ctx.lineTo(blade[i][0], blade[i][1]); ctx.stroke(); }
      red = Math.max(0, red - dt * 2); if (red) { ctx.fillStyle = `rgba(234,79,59,${red * .5})`; ctx.fillRect(B.x0, B.y0, B.w, B.h); } label(ctx, n, st.w / 2, 34, 40, '#fff', true);
    }, { tall: 2, wide: 2.500 });
    // Flugbahnen sind für 360 × 480 berechnet und werden auf den ganzen Bildschirm gestreckt.
    const map = f => [f.x / 360 * st.w, st.h - (480 - f.y) / 480 * st.h];
    const slice = (x, y) => { const p = blade.at(-1); blade.push([x, y, performance.now() / 1000]); if (!p || over) return; const dx = x - p[0], dy = y - p[1], l = dx * dx + dy * dy; if (l < 4) return;
      for (const f of flying) { if (f.cut) continue; const [fx, fy] = map(f), q = clamp(((fx - p[0]) * dx + (fy - p[1]) * dy) / l, 0, 1); if (Math.hypot(fx - p[0] - dx * q, fy - p[1] - dy * q) > 33) continue; f.cut = true; f.dir = Math.atan2(dy, dx); f.off = 2;
        if (f.kind < 0) { n = Math.max(0, n - 3); red = 1; st.burst(fx, fy, '#ff8a34', 30, 260); st.note('−3', fx, fy, '#ff9d8c', 36); } else { n++; st.burst(fx, fy, JUICE[f.kind], 14, 170); } score(n); } };
    touch(st, { down: (x, y) => { blade = [[x, y, performance.now() / 1000]]; }, move: (x, y, h) => { if (h) slice(x, y); }, up: () => { blade = []; } });
    halt = clock(el, F.time, () => { over = true; done(n); });
  } };
}
export function gravity(el) {
  let st, live = true, tap = null; const key = e => { if (e.code === 'Space') { e.preventDefault(); tap?.(); } };
  return { stop: () => { live = false; st?.stop(); removeEventListener('keydown', key); }, end: () => { live = false; }, run(seed, score, done) {
    const list = G.course(seed), TOP = 60, BOT = 400, PX = 34, X = 96, S = 34; let m = 0, y = BOT - S, v = 0, dir = 1, over = 0, told = 0, spin = 0, ghosts = [];
    // Gerechnet wird in einem 340 hohen Gang; gezeichnet wird er so hoch wie der Bildschirm (sy).
    const V = q => TOP + (q - TOP) * (st.h - 120 - S) / (BOT - TOP - S);
    st = stage(el, 480, 460, (ctx, t, dt, B) => {
      const W = B.x1, top = TOP, bot = st.h - 60, tall = bot - top;
      if (!over && live) for (let sub = 0; sub < 3; sub++) { const d = dt / 3; m += G.speed(m) * d; v += dir * 3300 * d; y += v * d; if (y > BOT - S) { y = BOT - S; v = 0; } if (y < TOP) { y = TOP; v = 0; } for (const o of list) { const a = X + (o.at - m) * PX, w = o.w * PX, h = o.h * (BOT - TOP); if (a > X + S - 5 || a + w < X + 5) continue; const oy = o.up ? TOP : BOT - h; if (y + S - 4 > oy && y + 4 < oy + h) { over = t; st.burst(X + 17, V(y) + 17, C.yellow, 40, 330); break; } } if (over) break; }
      ctx.fillStyle = '#142c44'; ctx.fillRect(B.x0, B.y0, B.w, B.h); ctx.save(); const L = B.w + 40; for (let i = 0; i < 40; i++) dot(ctx, B.x0 + ((i * 83 - m * (6 + i % 3 * 5)) % L + L) % L - 20, top + 20 + (i * 47.300) % (tall - 40), 1.5 + i % 3, '#ffffff3a');
      ctx.fillStyle = '#7fd0c4'; ctx.fillRect(B.x0, top - 14, B.w, 14); ctx.fillRect(B.x0, bot, B.w, 14); ctx.fillStyle = '#4e9d92'; for (let x = B.x0 - 34 - (m * PX) % 34; x < W; x += 34) { ctx.fillRect(x, top - 14, 16, 14); ctx.fillRect(x, bot, 16, 14); }
      for (const o of list) { const a = X + (o.at - m) * PX, w = o.w * PX, h = o.up ? V(TOP + o.h * (BOT - TOP) - 4) - top + 4 : bot - (V(BOT - o.h * (BOT - TOP) + 4 - S) + S - 4); if (a > W || a + w < B.x0) continue; rect(ctx, a, o.up ? top - 6 : bot - h, w, h + 6, 8, C.red, '#b93322', 4); }
      spin += ((dir > 0 ? 0 : Math.PI) - spin) * Math.min(1, dt * 14); ghosts.push(y); if (ghosts.length > 8) ghosts.shift();
      if (!over) { ghosts.forEach((g, i) => { ctx.globalAlpha = i / 24; rect(ctx, X - (8 - i) * 7, V(g), S, S, 9, C.yellow); }); ctx.globalAlpha = 1; ctx.save(); ctx.translate(X + S / 2, V(y) + S / 2); ctx.rotate(spin); rect(ctx, -17, -17, S, S, 9, C.yellow, '#d39d12', 3); dot(ctx, 5, -4, 5, '#fff'); dot(ctx, 7, -4, 2.5, C.ink); const l = v ? 0 : Math.sin(m * 3) * 6; ctx.strokeStyle = '#d39d12'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-6, 17); ctx.lineTo(-6 + l, 23); ctx.moveTo(6, 17); ctx.lineTo(6 - l, 23); ctx.stroke(); ctx.restore(); }
      ctx.restore(); label(ctx, `${Math.floor(m)} m`, st.w / 2, 26, 32, '#fff', true); if (m < 16 && !over) label(ctx, 'Tippen dreht die Schwerkraft um', st.w / 2, st.h - 24, 22, C.text, true);
      const z = Math.floor(m); if (z !== told && !over) { told = z; score(z); } if (over && live) { live = false; done(Math.floor(m)); }
    }, { tall: 2.200, wide: 1.500 });
    tap = () => { if (!over && !v) { dir = -dir; st.burst(X + 17, dir > 0 ? V(y) : V(y) + S, '#7fd0c4', 5, 60); } }; touch(st, { down: tap }); addEventListener('keydown', key);
  } };
}
