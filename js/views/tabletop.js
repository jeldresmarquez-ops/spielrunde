// Schiffe versenken, Dame, Letzte Karte
import { C, clamp, dot, ease, label, lerp, poly, rect, scene, SIDE, stage, touch, tween, wait } from './kit.js';
import { cellsOf, fleet, N, randomFleet, SHIPS, sunk } from '../rules/ships.js';
import { options } from '../rules/checkers.js';
import { color, playable, worth } from '../rules/cards.js';

const button = (ctx, [x, y, w, h], text, main) => { rect(ctx, x, y + 5, w, h, 16, main ? '#0d4a36' : '#05060a'); rect(ctx, x, y, w, h, 16, main ? C.accent : C.panel, main ? null : C.line, 2); label(ctx, text, x + w / 2, y + h / 2 + 1, 18, main ? '#04120d' : C.text); };
const inside = ([x, y, w, h], a, b) => a >= x && a <= x + w && b >= y && b <= y + h;

export function ships(el, { side, play }) {
  let s = null, on = false, list = randomFleet(Math.random), ready = false, drag = null, k = 0, goal = 0, shot = null, flash = 0;
  const setup = () => !s || !s.fleets[side], big = () => [12, 34, 336], small = () => { const z = Math.min(210, st.h - 418); return [180 - z / 2, 406, z]; };
  const mix = (a, b, q) => a.map((v, i) => lerp(v, b[i], q)), foeBox = () => mix(big(), small(), k), myBox = () => (setup() ? big() : mix(small(), big(), k));
  const MIX = [24, 396, 150, 48], GO = [186, 396, 150, 48];
  const ship = (ctx, [x, y, z], cells, fill, line, dx = 0, dy = 0) => {
    const q = z / N, a = cells[0], b = cells.at(-1), x0 = x + a % N * q + dx, y0 = y + (a >> 3) * q + dy, w = (b % N - a % N + 1) * q, h = ((b >> 3) - (a >> 3) + 1) * q, p = q * .12;
    rect(ctx, x0 + p, y0 + p, w - 2 * p, h - 2 * p, q * .36, fill, line, Math.max(1.5, q * .06));
    for (let i = 0; i < cells.length; i++) dot(ctx, x0 + (w > h ? i * q : 0) + q / 2, y0 + (h > w ? i * q : 0) + q / 2, q * .13, '#0005');
  };
  const board = (ctx, box, who, t) => {
    const [x, y, z] = box, q = z / N, mine = who === side;
    rect(ctx, x - 4, y - 4, z + 8, z + 8, q * .3, '#0a1a2c', mine ? C.accent : '#ff6f91', 2.5);
    for (let c = 0; c < 64; c++) { const w = .5 + .5 * Math.sin(t * 1.6 + c % N * .8 + (c >> 3) * 1.3); rect(ctx, x + c % N * q + 1.2, y + (c >> 3) * q + 1.2, q - 2.4, q - 2.4, q * .16, `rgba(56,140,200,${.16 + w * .1})`); }
    if (!s) return;
    const f = s.fleets[who], shots = s.shots[who], down = sunk(f, shots), over = [0, 1].some(i => s.fleets[i] && sunk(s.fleets[i], s.shots[i]).length === SHIPS.length);
    for (const cells of f || []) { const dead = down.includes(cells); if (mine || dead || over) ship(ctx, box, cells, dead ? '#5b2430' : mine ? '#5d7488' : '#3c4a5c', dead ? '#ff6f91' : '#cfe3f2'); }
    for (const c of shots) {
      const a = x + (c % N + .5) * q, b = y + ((c >> 3) + .5) * q, hit = f?.some(v => v.includes(c));
      if (hit) { const g = 1 + Math.sin(t * 9 + c) * .12; dot(ctx, a, b, q * .34 * g, '#ff6a3d55'); dot(ctx, a, b, q * .22 * g, '#ff7a45'); dot(ctx, a, b, q * .1, '#ffe08a'); } else dot(ctx, a, b, q * .1, '#d6ecff');
    }
  };
  const st = stage(el, 360, 560, (ctx, t, dt, B) => {
    scene(ctx, B, '#10395c'); k += (goal - k) * Math.min(1, dt * 7);
    if (setup()) {
      label(ctx, 'Stell deine Schiffe auf', 180, 15, 19, C.text, true); const box = big(); board(ctx, box, side, t);
      const good = !drag?.moved || fleet(list.map((v, i) => (i === drag.i ? drag.to : v)));
      list.forEach((v, i) => { if (drag?.moved && drag.i === i) { const c = drag.to >= 0 && cellsOf(drag.to, SHIPS[i]); if (c) ship(ctx, box, c, good ? '#4be3ab99' : '#ff4b3f99', '#fff'); } else ship(ctx, box, cellsOf(v, SHIPS[i]), '#5d7488', '#cfe3f2'); });
      if (ready) label(ctx, 'Gleich geht es los', 180, 420, 20, C.accent, true); else { button(ctx, MIX, 'Mischen'); button(ctx, GO, 'Fertig', true); label(ctx, 'Ziehen verschiebt, Tippen dreht', 180, 470, 16, C.soft, true); }
      return;
    }
    const a = foeBox(), b = myBox(), far = a[2] < b[2] ? [[a, 1 - side], [b, side]] : [[b, side], [a, 1 - side]];
    for (const [box, who] of far) board(ctx, box, who, t);
    label(ctx, k < .5 ? 'Gegner: Tippe auf ein Feld' : 'Deine Flotte wird beschossen', 180, 15, 17, k < .5 ? '#ff9db3' : C.accent, true);
    const [x, y, z] = small(); label(ctx, k < .5 ? 'Deine Flotte' : 'Gegner', 180, y + z + 14 > st.h - 4 ? y - 14 : y - 14, 13, C.soft, true);
    if (shot) { const box = shot.who === side ? b : a, q = box[2] / N, u = box[0] + (shot.c % N + .5) * q, v = box[1] + ((shot.c >> 3) + .5) * q; dot(ctx, u, v, q * (.3 + (1 - shot.k) * 2.4), null, '#fff', 3); dot(ctx, u, v - (1 - shot.k) * 90, q * (.16 + (1 - shot.k) * .25), '#fff'); }
    if (flash > 0) { ctx.globalAlpha = flash; ctx.fillStyle = '#ff5a3d'; ctx.fillRect(B.x0, B.y0, B.w, B.h); ctx.globalAlpha = 1; flash -= dt * 1.6; }
  }, { tall: 1.35 });
  const cell = ([x, y, z], a, b) => { const c = Math.floor((a - x) / z * N), r = Math.floor((b - y) / z * N); return c >= 0 && r >= 0 && c < N && r < N ? r * N + c : -1; };
  const go = () => { if (on && ready && setup()) { on = false; play('p' + list.join()); } };
  touch(st, {
    down: (a, b) => {
      if (!setup()) { if (!on) return; const c = cell(foeBox(), a, b); if (c >= 0 && k < .3 && !s.shots[1 - side].includes(c)) { on = false; play(c); } return; }
      if (ready) return;
      if (inside(MIX, a, b)) { list = randomFleet(Math.random); return; }
      if (inside(GO, a, b)) { ready = true; return go(); }
      const c = cell(big(), a, b), i = list.findIndex((v, j) => cellsOf(v, SHIPS[j]).includes(c));
      if (i >= 0) drag = { i, at: cellsOf(list[i], SHIPS[i]).indexOf(c), from: c, to: list[i], moved: false };
    },
    move: (a, b, held) => {
      if (!drag || !held) return; const c = cell(big(), a, b); if (c < 0 || (c === drag.from && !drag.moved)) return; drag.moved = true;
      const down = list[drag.i] & 1, len = SHIPS[drag.i], x = clamp(c % N - (down ? 0 : drag.at), 0, down ? N - 1 : N - len), y = clamp((c >> 3) - (down ? drag.at : 0), 0, down ? N - len : N - 1); drag.to = (y * N + x) * 2 + down;
    },
    up: () => {
      if (!drag) return; const { i, moved, to, at } = drag, put = v => { const l = list.map((o, j) => (j === i ? v : o)); return fleet(l) && (list = l, true); }; drag = null;
      if (moved) { if (!put(to)) st.note('Hier liegt schon ein Schiff', 180, 220, '#ff9db3', 17); return; }
      const c = cellsOf(list[i], SHIPS[i])[at], down = 1 - (list[i] & 1);
      for (const d of [at, 0, 1, 2, 3]) { const x = c % N - (down ? 0 : d), y = (c >> 3) - (down ? d : 0); if (d < SHIPS[i] && x >= 0 && y >= 0 && put((y * N + x) * 2 + down)) return; }
      st.note('Hier ist kein Platz zum Drehen', 180, 220, '#ff9db3', 18);
    },
  });
  return { show: n => { s = n; goal = n.turn === side ? 0 : 1; k = goal; }, destroy: st.stop, turn: (n, a) => { s = n; on = a; goal = n.turn === side ? 0 : 1; go(); },
    async move(p, m, n, mine) {
      if (typeof m === 'string') { s = n; await wait(mine ? 250 : 400); return; }
      goal = mine ? 0 : 1; if (Math.abs(k - goal) > .1) await wait(450);
      shot = { c: m, who: mine ? 1 - side : side, k: 0 }; await tween(360, q => { shot.k = q; }, ease.in);
      const box = mine ? foeBox() : myBox(), q = box[2] / N, x = box[0] + (m % N + .5) * q, y = box[1] + ((m >> 3) + .5) * q; shot = null; s = n;
      st.burst(x, y, n.hit ? '#ff8a45' : '#9fd8ff', n.hit === 2 ? 46 : n.hit ? 24 : 14, n.hit ? 230 : 150);
      if (n.hit === 2) flash = .35;
      st.note(n.hit === 2 ? 'Versenkt!' : n.hit ? 'Treffer!' : 'Wasser', x, Math.max(60, y - 20), n.hit ? (mine ? C.yellow : '#ff9db3') : '#cfeaff', n.hit === 2 ? 36 : 26);
      await wait(n.hit === 2 ? 1000 : n.hit ? 550 : 800);
    } };
}

export function checkers(el, { side, play }) {
  let s = null, on = false, sel = -1, can = [], fly = null, gone = null;
  const Q = 45, pos = i => { const j = side ? 63 - i : i; return [(j % 8 + .5) * Q, ((j >> 3) + .5) * Q + 8]; };
  const man = (ctx, x, y, p, z = 1, up = 0) => {
    const c = (p - 1) % 2, col = SIDE[c], edge = c ? '#a87908' : '#8f2417', r = 17 * z;
    dot(ctx, x, y + 6 + up, r, '#0007'); dot(ctx, x, y + 4 - up, r, edge); dot(ctx, x, y - up, r, col); dot(ctx, x, y - up, r * .68, null, '#0003', 2.5); dot(ctx, x, y - up, r, null, '#fff5', 1.5);
    if (p > 2) poly(ctx, [[-9, 6], [-10, -5], [-4, 0], [0, -8], [4, 0], [10, -5], [9, 6]].map(([a, b]) => [x + a * z, y - up + b * z]), '#fff', '#0005', 1.5);
  };
  const st = stage(el, 360, 384, (ctx, t, dt, B) => {
    scene(ctx, B, '#4a1d2a'); rect(ctx, -3, 5, 366, 366, 8, '#12131c', C.accent, 3);
    for (let i = 0; i < 64; i++) { const [x, y] = pos(i); ctx.fillStyle = (i % 8 + (i >> 3)) % 2 ? '#2a2f42' : '#8d94a8'; ctx.fillRect(x - Q / 2, y - Q / 2, Q + .3, Q + .3); }
    if (!s) return;
    if (s.last && !fly) for (const i of s.last) { const [x, y] = pos(i); ctx.fillStyle = '#ffffff1f'; ctx.fillRect(x - Q / 2, y - Q / 2, Q, Q); }
    const glow = .55 + .45 * Math.sin(t * 5);
    if (on) { if (sel < 0) for (const i of new Set(can.map(o => o.i))) { const [x, y] = pos(i); ctx.globalAlpha = glow; dot(ctx, x, y, 21, null, C.accent, 4); ctx.globalAlpha = 1; } else for (const o of can) if (o.i === sel) { const [x, y] = pos(o.to); dot(ctx, x, y, 12 + glow * 3, o.over >= 0 ? '#ff5a45aa' : `${C.accent}aa`); } }
    s.b.forEach((p, i) => { if (!p || fly?.i === i || gone?.i === i) return; man(ctx, ...pos(i), p, 1, i === sel && on ? 5 + glow * 3 : 0); });
    if (gone) { ctx.globalAlpha = 1 - gone.k; man(ctx, ...pos(gone.i), gone.p, 1 + gone.k * .6); ctx.globalAlpha = 1; }
    if (fly) { const [a, b] = pos(fly.i), [c, d] = pos(fly.to); man(ctx, lerp(a, c, fly.k), lerp(b, d, fly.k), fly.p, 1 + Math.sin(fly.k * Math.PI) * .25, Math.sin(fly.k * Math.PI) * 16); }
  });
  touch(st, { down: (a, b) => {
    if (!on) return; const x = Math.floor(a / Q), y = Math.floor((b - 8) / Q); if (x < 0 || y < 0 || x > 7 || y > 7) return;
    const i = side ? 63 - y * 8 - x : y * 8 + x;
    if (sel >= 0 && can.some(o => o.i === sel && o.to === i)) { on = false; return play(sel * 64 + i); }
    if (can.some(o => o.i === i)) sel = i; else { if (s.b[i] && (s.b[i] - 1) % 2 === side) st.note(can[0]?.over >= 0 ? 'Du musst schlagen' : 'Dieser Stein ist blockiert', 180, 180, '#fff', 24); if (s.must < 0) sel = -1; }
  } });
  return { show: n => { s = n; }, destroy: st.stop, turn: (n, a) => { s = n; on = a; can = a ? options(n) : []; const men = [...new Set(can.map(o => o.i))]; sel = men.length === 1 ? men[0] : -1; },
    async move(p, m, n) {
      const i = m >> 6, to = m & 63; s = p; sel = -1; fly = { i, to, p: p.b[i], k: 0 };
      await tween(330, k => { fly.k = k; }, ease.inOut);
      if (n.over >= 0) { const [x, y] = pos(n.over); st.burst(x, y, SIDE[1 - p.turn], 20, 170); gone = { i: n.over, p: p.b[n.over], k: 0 }; s = { ...n, last: null }; fly = null; await tween(260, k => { gone.k = k; }); gone = null; }
      s = n; fly = null; if (n.crown) { const [x, y] = pos(to); st.burst(x, y, C.yellow, 26, 200); st.note('Dame!', x, y - 20, C.yellow, 30); await wait(500); } await wait(120);
    } };
}

const HUES = ['#e2483a', '#eeb018', '#2fa562', '#2f7fdc'], EDGE = ['#8f2417', '#96690a', '#17633a', '#174c8c'], WORD = ['Rot', 'Gelb', 'Grün', 'Blau'];
export function cards(el, { side, play, n: all = 2, names = [] }) {
  let s = null, on = false, wild = -1, fly = null, spin = 0;
  const W = 54, H = 80;
  const quad = (ctx, x, y, r) => HUES.forEach((c, i) => { ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, i * Math.PI / 2, (i + 1) * Math.PI / 2); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); });
  const card = (ctx, x, y, c, z = 1, turn = 0, glow = null) => {
    ctx.save(); ctx.translate(x, y); ctx.rotate(turn); ctx.scale(z, z); rect(ctx, -W / 2, -H / 2 + 4, W, H, 9, '#0006');
    if (c < 0) { rect(ctx, -W / 2, -H / 2, W, H, 9, '#171b26', C.accent, 2.5); rect(ctx, -6, -18, 12, 36, 3, C.accent); rect(ctx, -18, -6, 36, 12, 3, C.accent); ctx.restore(); return; }
    const f = color(c), v = worth(c);
    rect(ctx, -W / 2, -H / 2, W, H, 9, f < 0 ? '#14161f' : HUES[f], glow || '#ffffffd0', glow ? 4 : 2.5);
    ctx.save(); ctx.rotate(-.35); ctx.beginPath(); ctx.ellipse(0, 0, 21, 30, 0, 0, 7); ctx.fillStyle = f < 0 ? '#2a2f42' : EDGE[f]; ctx.fill(); ctx.restore();
    if (v === 10) { dot(ctx, 0, 0, 13, null, '#fff', 5); ctx.beginPath(); ctx.moveTo(-9, 9); ctx.lineTo(9, -9); ctx.stroke(); }
    else if (v === 52) quad(ctx, 0, 0, 17); else if (v === 53) { quad(ctx, 0, 0, 19); label(ctx, '+4', 0, 1, 24, '#fff', true); }
    else label(ctx, v === 11 ? '+2' : v, 0, 1, v === 11 ? 27 : 36, '#fff', true);
    ctx.restore();
  };
  // Plätze der anderen in Spielreihenfolge oben nebeneinander
  const others = Array.from({ length: all - 1 }, (_, i) => (side + 1 + i) % all), room = 360 / (all - 1), seat = p => { const i = others.indexOf(p); return i < 0 ? [180, st.h - 60] : [room * (i + .5), all > 2 ? 40 : 34]; };
  const mid = () => (st.h - 40) * (all > 2 ? .45 : .4), hand = () => {
    const list = s.hands[side].map((c, i) => ({ c, i })).sort((a, b) => a.c - b.c), per = list.length > 24 ? 12 : 8, rows = Math.ceil(list.length / per) || 1;
    return list.map((o, j) => { const r = Math.floor(j / per), n = r === rows - 1 ? list.length - r * per : per, q = Math.min(48, 298 / Math.max(1, n - 1)); return { ...o, x: 180 + (j % per - (n - 1) / 2) * q, y: st.h - 50 - (rows - 1 - r) * 50 }; });
  };
  const DECK = () => [112, mid()], PILE = () => [226, mid()], KEEP = () => [110, mid() + 62, 140, 42], box = i => [180 + (i % 2 ? 4 : -84), mid() - 84 + (i > 1 ? 88 : 0), 80, 80];
  const st = stage(el, 360, 500, (ctx, t, dt, B) => {
    scene(ctx, B, '#3b1f5c'); if (!s) return; spin += dt; const [dx, dy] = DECK(), [px, py] = PILE(), can = on ? playable(s) : [], pulse = .5 + .5 * Math.sin(t * 5);
    const over = s.hands.some(h => !h.length);
    for (const p of others) {
      const foe = s.hands[p], [cx, cy] = seat(p), two = all === 2, q = Math.min(two ? 26 : 12, (room - (two ? 70 : 44)) / Math.max(1, foe.length - 1));
      if (!two && s.turn === p && !over) { ctx.globalAlpha = .35 + pulse * .3; rect(ctx, cx - room / 2 + 5, cy - 36, room - 10, 100, 14, '#ffffff22', C.accent, 2.5); ctx.globalAlpha = 1; }
      foe.forEach((c, i) => { const u = i - (foe.length - 1) / 2; card(ctx, cx + u * q, cy + (two ? Math.abs(u) * Math.abs(u) * .25 : 0), over ? c : -1, two ? .72 : .58, u * .02); });
      if (!two) { label(ctx, foe.length, cx, cy + 1, 22, '#fff', true); label(ctx, [...(names[p] || '')].slice(0, 11).join(''), cx, cy + 45, 14, s.turn === p ? C.accent : C.soft, true); }
    }
    for (let i = 2; i >= 0; i--) if (s.deck.length > i) card(ctx, dx - i * 2, dy - i * 3, -1, 1.05);
    if (on && !can.length) { ctx.globalAlpha = pulse; rect(ctx, dx - 33, dy - 48, 66, 90, 12, null, C.accent, 4); ctx.globalAlpha = 1; label(ctx, 'Zieh eine Karte', dx, dy + 62, 16, C.accent, true); }
    const g = ctx.createRadialGradient(px, py, 20, px, py, 82); g.addColorStop(0, HUES[s.want]); g.addColorStop(1, HUES[s.want] + '00'); ctx.globalAlpha = .55 + pulse * .2; ctx.fillStyle = g; ctx.fillRect(px - 82, py - 82, 164, 164); ctx.globalAlpha = 1;
    s.pile.slice(-3).forEach((c, i, a) => card(ctx, px, py, c, 1.12, i === a.length - 1 ? .04 : ((c * 37 + i) % 7 - 3) * .09));
    if (color(s.pile.at(-1)) < 0) label(ctx, WORD[s.want], px, py + 62, 18, HUES[s.want], true);
    for (const o of hand()) { const ok = can.includes(o.c) && (s.drew < 0 || o.i === s.hands[side].length - 1); card(ctx, o.x, o.y - (ok ? 9 + pulse * 3 : 0), o.c, 1, 0, ok ? '#fff' : null); if (on && !ok) { rect(ctx, o.x - W / 2, o.y - H / 2, W, H, 9, '#0a0a1180'); } }
    if (on && s.drew >= 0) button(ctx, KEEP(), 'Behalten');
    if (fly) card(ctx, lerp(fly.a[0], fly.b[0], fly.k), lerp(fly.a[1], fly.b[1], fly.k) - Math.sin(fly.k * Math.PI) * 26, fly.c, lerp(fly.z || 1, 1.1, fly.k), fly.k * 6.32);
    if (wild >= 0) { ctx.fillStyle = '#07070cc8'; ctx.fillRect(B.x0, B.y0, B.w, B.h); label(ctx, 'Welche Farbe willst du?', 180, mid() - 108, 22, '#fff', true); HUES.forEach((c, i) => { const b = box(i); rect(ctx, b[0], b[1], b[2], b[3], 18, c, '#fff', 3); label(ctx, WORD[i], b[0] + 40, b[1] + 41, 18, '#fff', true); }); }
  }, { tall: 1.4 });
  touch(st, { down: (a, b) => {
    if (!on) return;
    if (wild >= 0) { const i = HUES.findIndex((_, j) => inside(box(j), a, b)), c = wild; wild = -1; if (i >= 0) { on = false; play(c + 100 * (i + 1)); } return; }
    if (s.drew >= 0 && inside(KEEP(), a, b)) { on = false; return play('n'); }
    const [dx, dy] = DECK(); if (s.drew < 0 && Math.abs(a - dx) < 40 && Math.abs(b - dy) < 54) { on = false; return play('d'); }
    const o = hand().reverse().find(q => Math.abs(a - q.x) < W / 2 && b > q.y - H / 2 - 12 && b < q.y + H / 2 + 8); if (!o) return;
    if (!playable(s).includes(o.c)) return st.note(s.drew >= 0 ? 'Nur die gezogene Karte passt' : 'Passt nicht', s.drew >= 0 ? 180 : o.x, o.y - 66, '#ff9db3', 20);
    if (o.c > 51) wild = o.c; else { on = false; play(o.c); }
  } });
  return { show: n => { s = n; }, destroy: st.stop, turn: (n, a) => { s = n; on = a; wild = -1; },
    async move(p, m, n, mine) {
      s = p; const top = seat(p.turn), next = (p.turn + 1) % all, take = seat(next), low = [180, st.h - 60];
      if (m === 'd') { if (n.took) { fly = { a: DECK(), b: mine ? low : top, c: -1, k: 0 }; await tween(330, k => { fly.k = k; }); fly = null; } s = n; await wait(mine ? 160 : 260); return; }
      if (m === 'n') { s = n; await wait(200); return; }
      const c = m % 100, from = mine ? hand().find(o => o.c === c) : null, t = p.turn, hands = p.hands.map(h => [...h]); hands[t].splice(hands[t].lastIndexOf(c), 1); s = { ...p, hands };
      fly = { a: from ? [from.x, from.y] : top, b: PILE(), c, k: 0, z: mine ? 1 : .72 }; await tween(380, k => { fly.k = k; }); fly = null;
      s = { ...n, hands }; const [x, y] = PILE(); st.burst(x, y, HUES[n.want], 16, 150);
      if (n.took) { st.note(`+${n.took} für ${next === side ? 'dich' : all > 2 ? names[next] : 'den Gegner'}`, 180, mid() - 74, next === side ? '#ff9db3' : C.yellow, 26); for (let i = 0; i < n.took; i++) { fly = { a: DECK(), b: take, c: -1, k: 0 }; await tween(170, k => { fly.k = k; }); } fly = null; }
      else if (worth(c) === 10) st.note('Aussetzen!', 180, mid() - 74, '#fff', 28); else if (c === 52) st.note(WORD[n.want], 180, mid() - 74, HUES[n.want], 32);
      if (n.hands[t].length === 1) st.note('Letzte Karte!', mine ? 180 : top[0], mine ? st.h - 130 : 98, C.yellow, 28);
      s = n; await wait(n.took || worth(c) > 9 ? 650 : 260);
    } };
}
