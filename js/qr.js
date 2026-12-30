// QR-Codes erzeugen und lesen, ohne fremde Bausteine und ohne Internet.
// Feld m[y][x]: true = dunkel. Unterstützt die Größen 1 bis 20.
const PER = { // Prüfwörter je Block
  L: [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28],
  M: [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26],
  Q: [0, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30],
  H: [0, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28] };
const BLOCKS = {
  L: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8],
  M: [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16],
  Q: [0, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20],
  H: [0, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25] };
const LEVEL = { L: 1, M: 0, Q: 3, H: 2 }, MAX = 20;
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = x << 1 ^ (x & 128 ? 285 : 0); }
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0), div = (a, b) => (a ? EXP[LOG[a] + 255 - LOG[b]] : 0);
const MASKS = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];
const formatBits = (level, mask) => { const d = LEVEL[level] << 3 | mask; let r = d; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; return (d << 10 | r) ^ 0x5412; };
const FORMATS = Object.keys(LEVEL).flatMap(level => MASKS.map((_, mask) => ({ level, mask, bits: formatBits(level, mask) })));
// Plätze der 15 Formatbits, Bit 0 zuerst, beide Kopien
const formatSpots = n => [Array.from({ length: 15 }, (_, i) => (i < 6 ? [8, i] : i < 8 ? [8, i + 1] : i === 8 ? [7, 8] : [14 - i, 8])), Array.from({ length: 15 }, (_, i) => (i < 8 ? [n - 1 - i, 8] : [8, n - 15 + i]))];
function aligns(v) {
  if (v < 2) return [];
  const count = Math.floor(v / 7) + 2, step = Math.floor((v * 8 + count * 3 + 5) / (count * 4 - 4)) * 2, out = [6];
  for (let p = v * 4 + 10; out.length < count; p -= step) out.splice(1, 0, p);
  return out;
}
const frames = {};
function frame(v) { // feste Muster; used = kein Datenfeld
  if (frames[v]) return frames[v];
  const n = 17 + 4 * v, m = Array.from({ length: n }, () => Array(n).fill(false)), used = Array.from({ length: n }, () => Array(n).fill(false));
  const set = (x, y, d) => { if (x >= 0 && y >= 0 && x < n && y < n) { m[y][x] = d; used[y][x] = true; } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y < 5; y++) for (let x = -4; x < 5; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  const a = aligns(v), l = a.length - 1;
  a.forEach((cx, i) => a.forEach((cy, j) => { if ((i === 0 && j === 0) || (i === 0 && j === l) || (i === l && j === 0)) return; for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) set(cx + x, cy + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }));
  for (const list of formatSpots(n)) for (const [x, y] of list) set(x, y, false);
  set(8, n - 8, true);
  if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >> 11) * 0x1f25; const bits = v << 12 | r; for (let i = 0; i < 18; i++) { const d = (bits >> i & 1) === 1, p = n - 11 + i % 3, q = Math.floor(i / 3); set(p, q, d); set(q, p, d); } }
  const path = [];
  for (let right = n - 1, up = true; right > 0; right -= 2, up = !up) { if (right === 6) right = 5; for (let k = 0; k < n; k++) for (const x of [right, right - 1]) { const y = up ? n - 1 - k : k; if (!used[y][x]) path.push([x, y]); } }
  return frames[v] = { n, m, path };
}
function layout(v, level) { // Aufteilung in Blöcke
  const total = frame(v).path.length >> 3, blocks = BLOCKS[level][v], ec = PER[level][v], short = Math.floor(total / blocks), more = total % blocks;
  return { total, ec, data: Array.from({ length: blocks }, (_, i) => short - ec + (i >= blocks - more ? 1 : 0)) };
}

// ---------- Erzeugen ----------
function remainder(data, ec) {
  let g = [1];
  for (let i = 0; i < ec; i++) g = [...g, 0].map((c, k) => c ^ (k ? mul(g[k - 1], EXP[i]) : 0));
  const r = [...data, ...Array(ec).fill(0)];
  for (let i = 0; i < data.length; i++) { const f = r[i]; if (f) g.forEach((c, k) => { r[i + k] ^= mul(c, f); }); }
  return r.slice(data.length);
}
function penalty(m) {
  const n = m.length; let p = 0, dark = 0;
  for (const at of [(a, b) => m[a][b], (a, b) => m[b][a]]) for (let a = 0; a < n; a++) {
    let run = 0, bits = 0;
    for (let b = 0; b < n; b++) {
      const d = at(a, b); run = b && d === at(a, b - 1) ? run + 1 : 1; if (run === 5) p += 3; else if (run > 5) p++;
      bits = (bits << 1 | (d ? 1 : 0)) & 2047; if (b > 9 && (bits === 0b10111010000 || bits === 0b00001011101)) p += 40;
    }
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { if (m[y][x]) dark++; if (x && y && m[y][x] === m[y - 1][x] && m[y][x] === m[y][x - 1] && m[y][x] === m[y - 1][x - 1]) p += 3; }
  return p + Math.floor(Math.abs(dark * 20 / n / n - 10)) * 10;
}
export function encode(text, level = 'M') {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1, l;
  for (; ; v++) { if (v > MAX) throw new Error('zu lang'); l = layout(v, level); if (l.data.reduce((a, b) => a + b) * 8 >= 4 + (v > 9 ? 16 : 8) + bytes.length * 8) break; }
  const cap = l.data.reduce((a, b) => a + b), bits = [], add = (val, len) => { for (let i = len; i--;) bits.push(val >> i & 1); };
  add(4, 4); add(bytes.length, v > 9 ? 16 : 8); for (const b of bytes) add(b, 8);
  add(0, Math.min(4, cap * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const words = []; for (let i = 0; i < bits.length; i += 8) words.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  for (let pad = 236; words.length < cap; pad ^= 253) words.push(pad);
  let at = 0; const data = l.data.map(k => words.slice(at, at += k)), check = data.map(d => remainder(d, l.ec)), out = [];
  for (let i = 0; i < Math.max(...l.data); i++) for (const d of data) if (i < d.length) out.push(d[i]);
  for (let i = 0; i < l.ec; i++) for (const c of check) out.push(c[i]);
  const f = frame(v); let best = null, low = Infinity;
  MASKS.forEach((mask, k) => {
    const m = f.m.map(r => [...r]);
    f.path.forEach(([x, y], i) => { m[y][x] = ((out[i >> 3] ?? 0) >> (7 - i % 8) & 1) === 1 !== (mask(x, y) === 0); });
    const bits2 = formatBits(level, k); for (const list of formatSpots(f.n)) list.forEach(([x, y], i) => { m[y][x] = (bits2 >> i & 1) === 1; });
    const p = penalty(m); if (p < low) { low = p; best = m; }
  });
  return best;
}
export function svg(text, label = 'QR-Code') {
  const m = encode(text), n = m.length;
  let d = '';
  m.forEach((r, y) => { for (let x = 0; x < n; x++) if (r[x]) { let w = 1; while (r[x + w]) w++; d += `M${x + 4} ${y + 4}h${w}v1h-${w}z`; x += w; } });
  return `<svg class="qr" viewBox="0 0 ${n + 8} ${n + 8}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#0e2629"/></svg>`;
}

// Persönlicher Code: Punkte im farbigen Feld mit Rahmen, in der Mitte das Foto. Die drei Ecken
// bleiben eckig und die Punkte berühren sich (getestet mit OpenCV), damit jede Handykamera ihn erkennt. Stufe Q gleicht die vom Foto verdeckten Punkte aus.
let count = 0;
export function badge(text, { color = '#ffb454', photo = '', letter = '?', tint = '#17383b', label = 'Mein Freundes-Code' } = {}) {
  const m = encode(text, 'Q'), n = m.length, o = 7, w = n + 2 * o, c = w / 2, r = n * .16, ink = '#0b0b0b', id = `foto${++count}`;
  let d = '';
  const corner = (x, y) => (x < 7 && y < 7) || (x > n - 8 && y < 7) || (x < 7 && y > n - 8);
  m.forEach((row, y) => row.forEach((on, x) => {
    if (!on || corner(x, y) || Math.hypot(x + o + .5 - c, y + o + .5 - c) < r + 1.1) return;
    d += `M${x + o} ${y + o + .5}a.5.5 0 1 0 1 0a.5.5 0 1 0-1 0`;
  }));
  const eye = (x, y) => `<rect x="${x + o + .5}" y="${y + o + .5}" width="6" height="6" fill="none" stroke="${ink}"/><rect x="${x + o + 2}" y="${y + o + 2}" width="3" height="3" fill="${ink}"/>`;
  const face = photo ? `<clipPath id="${id}"><circle cx="${c}" cy="${c}" r="${r}"/></clipPath><image href="${photo}" x="${c - r}" y="${c - r}" width="${2 * r}" height="${2 * r}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/>`
    : `<circle cx="${c}" cy="${c}" r="${r}" fill="${tint}"/><text x="${c}" y="${c}" dy=".36em" text-anchor="middle" font-size="${r * 1.15}" font-weight="800" fill="#fff">${letter}</text>`;
  return `<svg class="badge" viewBox="0 0 ${w} ${w}" role="img" aria-label="${label}"><rect width="${w}" height="${w}" rx="11" fill="#f4f1ea"/><rect x="1.2" y="1.2" width="${w - 2.4}" height="${w - 2.4}" rx="10" fill="${ink}"/><rect x="2.8" y="2.8" width="${w - 5.6}" height="${w - 5.6}" rx="8.6" fill="${color}"/><path d="${d}" fill="${ink}"/>${eye(0, 0)}${eye(n - 7, 0)}${eye(0, n - 7)}${face}<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${ink}" stroke-width=".7"/></svg>`;
}

// ---------- Lesen ----------
function repair(w, ec) { // Reed-Solomon; verbessert w oder gibt false zurück
  const evalAt = (p, x) => p.reduceRight((a, c) => mul(a, x) ^ c, 0), syn = [];
  for (let i = 0; i < ec; i++) syn.push(w.reduce((a, c) => mul(a, EXP[i]) ^ c, 0));
  if (syn.every(s => !s)) return true;
  let loc = [1], old = [1], L = 0, gap = 1, b = 1;
  for (let i = 0; i < ec; i++) {
    let d = syn[i]; for (let k = 1; k <= L; k++) d ^= mul(loc[k] || 0, syn[i - k]);
    if (!d) { gap++; continue; }
    const f = div(d, b), next = [...loc]; old.forEach((c, k) => { next[k + gap] = (next[k + gap] || 0) ^ mul(f, c); }); for (let k = 0; k < next.length; k++) next[k] ||= 0;
    if (2 * L <= i) { old = loc; b = d; L = i + 1 - L; gap = 1; } else gap++;
    loc = next;
  }
  if (L > ec / 2) return false;
  const omega = Array.from({ length: ec }, (_, i) => { let s = 0; for (let k = 0; k <= i; k++) s ^= mul(loc[k] || 0, syn[i - k]); return s; }), slope = loc.map((c, i) => (i % 2 ? c : 0)).slice(1);
  let found = 0;
  for (let i = 0; i < w.length; i++) { const X = i % 255, inv = EXP[255 - X]; if (evalAt(loc, inv)) continue; const e = evalAt(slope, inv); if (!e) return false; w[w.length - 1 - i] ^= mul(EXP[X], div(evalAt(omega, inv), e)); found++; }
  return found === L;
}
function parse(words, v) {
  let at = 0; const end = words.length * 8, read = k => { let r = 0; while (k--) { r = r << 1 | (words[at >> 3] >> (7 - at % 8) & 1); at++; } return r; }, bytes = [], AN = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:', say = s => bytes.push(...new TextEncoder().encode(s));
  while (end - at >= 4) {
    const mode = read(4); if (!mode) break;
    if (mode === 7) { const a = read(8); if (a > 127) read(a > 191 ? 16 : 8); continue; }
    let k = read(mode === 4 ? (v > 9 ? 16 : 8) : mode === 1 ? (v > 9 ? 12 : 10) : mode === 2 ? (v > 9 ? 11 : 9) : 0);
    if (mode === 4) { if (at + k * 8 > end) return null; while (k--) bytes.push(read(8)); } else if (mode === 1) for (; k > 0; k -= 3) say(String(read([0, 4, 7, 10][Math.min(3, k)])).padStart(Math.min(3, k), '0')); else if (mode === 2) for (; k > 0; k -= 2) { if (k === 1) say(AN[read(6)] || ''); else { const a = read(11); say((AN[Math.floor(a / 45)] || '') + AN[a % 45]); } } else return null;
    if (at > end) return null;
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}
export function read(m) { // Text aus einem Feld
  const n = m.length, v = (n - 17) / 4; if (v < 1 || v > MAX || v % 1) return null;
  let fmt = null, low = 4;
  for (const list of formatSpots(n)) { let bits = 0; list.forEach(([x, y], i) => { if (m[y][x]) bits |= 1 << i; }); for (const f of FORMATS) { let d = f.bits ^ bits, c = 0; while (d) { c += d & 1; d >>= 1; } if (c < low) { low = c; fmt = f; } } }
  if (!fmt) return null;
  const l = layout(v, fmt.level), raw = new Uint8Array(l.total), mask = MASKS[fmt.mask];
  frame(v).path.forEach(([x, y], i) => { if (i >> 3 < l.total && m[y][x] !== (mask(x, y) === 0)) raw[i >> 3] |= 128 >> i % 8; });
  const blocks = l.data.map(() => []); let at = 0;
  for (let i = 0; i < Math.max(...l.data); i++) l.data.forEach((k, b) => { if (i < k) blocks[b].push(raw[at++]); });
  for (let i = 0; i < l.ec; i++) for (const b of blocks) b.push(raw[at++]);
  if (!blocks.every(b => repair(b, l.ec))) return null;
  return parse(blocks.flatMap((b, i) => b.slice(0, l.data[i])), v);
}

function binary({ data, width: w, height: h }) { // dunkel = 1, Schwelle je Umgebung
  const g = new Uint8Array(w * h), sum = new Float64Array((w + 1) * (h + 1)), out = new Uint8Array(w * h), r = Math.max(8, Math.min(w, h) >> 4);
  for (let y = 0, i = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++, i++) { row += g[i] = (data[i * 4] * 77 + data[i * 4 + 1] * 150 + data[i * 4 + 2] * 29) >> 8; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row; } }
  for (let y = 0, i = 0; y < h; y++) { const a = Math.max(0, y - r), b = Math.min(h, y + r + 1); for (let x = 0; x < w; x++, i++) { const c = Math.max(0, x - r), d = Math.min(w, x + r + 1), mean = (sum[b * (w + 1) + d] - sum[a * (w + 1) + d] - sum[b * (w + 1) + c] + sum[a * (w + 1) + c]) / (b - a) / (d - c); out[i] = g[i] < Math.min(mean - 4, 200) ? 1 : 0; } }
  return { w, h, at: (x, y) => { x = Math.floor(x); y = Math.floor(y); return x >= 0 && y >= 0 && x < w && y < h && out[y * w + x] === 1; } };
}
const fits = r => { const s = (r[0] + r[1] + r[2] + r[3] + r[4]) / 7; return s >= .9 && Math.abs(r[0] - s) < s * .7 && Math.abs(r[1] - s) < s * .7 && Math.abs(r[2] - 3 * s) < s * 1.8 && Math.abs(r[3] - s) < s * .7 && Math.abs(r[4] - s) < s * .7 ? s : 0; };
function finders(b) {
  const list = [];
  // Läufe durch (x,y) in Richtung (dx,dy); gibt Mitte und Feldgröße zurück
  const cross = (x, y, dx, dy, max) => {
    const r = [0, 0, 0, 0, 0]; let i = 0, a, c;
    while (b.at(x + i * dx, y + i * dy) && i < max) { r[2]++; i++; } a = i; while (!b.at(x + i * dx, y + i * dy) && r[3] < max && i < max * 3) { r[3]++; i++; } while (b.at(x + i * dx, y + i * dy) && r[4] < max) { r[4]++; i++; }
    i = -1; while (b.at(x + i * dx, y + i * dy) && -i < max) { r[2]++; i--; } c = i; while (!b.at(x + i * dx, y + i * dy) && r[1] < max && -i < max * 3) { r[1]++; i--; } while (b.at(x + i * dx, y + i * dy) && r[0] < max) { r[0]++; i--; }
    const s = fits(r); return s && { s, mid: (a + c + 1) / 2 };
  };
  for (let y = 0; y < b.h; y += 1) {
    let r = [0, 0, 0, 0, 0], k = 0; // k: aktueller Lauf, gerade = dunkel
    for (let x = 0; x <= b.w; x++) {
      const d = x < b.w && b.at(x, y);
      if (d === (k % 2 === 0)) { r[k]++; continue; }
      if (k < 4) { if (k === 0 && !r[0]) continue; k++; r[k]++; continue; }
      if (fits(r)) {
        const s0 = (r[0] + r[1] + r[2] + r[3] + r[4]) / 7, cx = x - r[4] - r[3] - r[2] / 2, max = Math.ceil(s0 * 6);
        const up = cross(cx, y, 0, 1, max), cy = up && y + up.mid, side = up && cross(cx, cy, 1, 0, max);
        if (side) { const px = Math.floor(cx) + side.mid, py = cy, s = (up.s + side.s) / 2, hit = list.find(f => Math.hypot(f.x - px, f.y - py) < f.s * 2.5); if (hit) { const c = hit.c; hit.x = (hit.x * c + px) / (c + 1); hit.y = (hit.y * c + py) / (c + 1); hit.s = (hit.s * c + s) / (c + 1); hit.c++; } else list.push({ x: px, y: py, s, c: 1 }); }
      }
      r = [r[2], r[3], r[4], 1, 0]; k = 3;
    }
  }
  return list.filter(f => f.c > 1).sort((p, q) => q.c - p.c).slice(0, 9);
}
function homography(from, to) { // 4 Punkte → 4 Punkte
  const A = []; from.forEach(([x, y], i) => { const [u, v] = to[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
  for (let i = 0; i < 8; i++) { let p = i; for (let k = i + 1; k < 8; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k; [A[i], A[p]] = [A[p], A[i]]; if (Math.abs(A[i][i]) < 1e-12) return null; for (let k = 0; k < 8; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = i; j < 9; j++) A[k][j] -= f * A[i][j]; } }
  const h = A.map((r, i) => r[8] / r[i]); return (x, y) => { const z = h[6] * x + h[7] * y + 1; return [(h[0] * x + h[1] * y + h[2]) / z, (h[3] * x + h[4] * y + h[5]) / z]; };
}
// image: { data (RGBA), width, height } → Text oder null
export function decode(image) {
  const b = binary(image), f = finders(b), sets = [], len = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  for (let i = 0; i < f.length; i++) for (let j = 0; j < f.length; j++) for (let k = j + 1; k < f.length; k++) {
    if (i === j || i === k) continue; const o = f[i], p = f[j], q = f[k], a = len(o, p), c = len(o, q), hyp = len(p, q), s = [o.s, p.s, q.s];
    const bad = Math.abs(a - c) / Math.max(a, c) + Math.abs(hyp - Math.hypot(a, c)) / hyp + (Math.max(...s) - Math.min(...s)) / Math.max(...s);
    if (bad < .9 && Math.min(a, c) > 10 * o.s) sets.push({ bad, o, p, q });
  }
  for (const { o, p, q } of sets.sort((x, y) => x.bad - y.bad).slice(0, 6)) {
    const right = (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x) > 0, tr = right ? p : q, bl = right ? q : p;
    // Schräge Codes: Die gemessene Feldgröße entlang der Achsen ist um den Drehwinkel größer.
    const turn = Math.atan2(tr.y - o.y, tr.x - o.x), wide = 1 / Math.max(Math.abs(Math.cos(turn)), Math.abs(Math.sin(turn))), s = (o.s + tr.s + bl.s) / 3 / wide, guess = ((len(o, tr) + len(o, bl)) / 2 / s + 7 - 17) / 4;
    const sizes = Array.from({ length: MAX }, (_, i) => i + 1).sort((x, y) => Math.abs(x - guess) - Math.abs(y - guess)).slice(0, 5);
    for (const v of sizes) {
      const n = 17 + 4 * v, e = n - 7, ux = [(tr.x - o.x) / e, (tr.y - o.y) / e], uy = [(bl.x - o.x) / e, (bl.y - o.y) / e], base = [[3.5, 3.5], [n - 3.5, 3.5], [3.5, n - 3.5]], pts = [[o.x, o.y], [tr.x, tr.y], [bl.x, bl.y]];
      const flat = (x, y) => [o.x + (x - 3.5) * ux[0] + (y - 3.5) * uy[0], o.y + (x - 3.5) * ux[1] + (y - 3.5) * uy[1]], tries = [];
      if (v > 1) { // kleines Muster unten rechts suchen, gleicht schräges Halten aus
        const spots = [], R = 3 + v * .5;
        for (let a = -R; a <= R; a += .25) for (let c = -R; c <= R; c += .25) { let hit = 0; for (let y = -2; y < 3; y++) for (let x = -2; x < 3; x++) if (b.at(...flat(n - 6.5 + a + x, n - 6.5 + c + y)) === (Math.max(Math.abs(x), Math.abs(y)) !== 1)) hit++; if (hit > 19) spots.push([hit, a, c]); }
        const groups = []; spots.sort((x, y) => y[0] - x[0]).forEach(([hit, a, c]) => { const g = groups.find(z => Math.hypot(z.a - a, z.c - c) < 1.2); if (!g) groups.push({ hit, a, c, sa: a, sc: c, k: 1 }); else if (hit >= g.hit - 1) { g.sa += a; g.sc += c; g.k++; } });
        for (const g of groups.sort((x, y) => y.hit + y.k / 20 - x.hit - x.k / 20).slice(0, 5)) tries.push([[n - 6.5, n - 6.5], flat(n - 6.5 + g.sa / g.k, n - 6.5 + g.sc / g.k)]);
      }
      tries.push([[n - 3.5, n - 3.5], flat(n - 3.5, n - 3.5)]);
      for (const [a, c] of tries) {
        const h = homography([...base, a], [...pts, c]); if (!h) continue;
        const text = read(Array.from({ length: n }, (_, y) => Array.from({ length: n }, (_, x) => b.at(...h(x + .5, y + .5)))));
        if (text) return text;
      }
    }
  }
  return null;
}
