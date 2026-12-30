import { bell, pick, shuffle } from './util.js';
// Vollständige Schachregeln. Feld 0 = a8 … 63 = h1; Großbuchstaben = Weiß. Zug = "e2e4", Umwandlung "e7e8q".
const START = 'rnbqkbnrpppppppp' + '.'.repeat(32) + 'PPPPPPPPRNBQKBNR';
const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const ALL = [...DIAG, ...STRAIGHT];
export const name = i => 'abcdefgh'[i % 8] + (8 - (i >> 3));
export const index = n => 'abcdefgh'.indexOf(n[0]) + (8 - Number(n[1])) * 8;
const white = p => p >= 'A' && p <= 'Z';
const own = (p, side) => p !== '.' && white(p) === (side === 0);
const step = (i, dx, dy) => { const x = i % 8 + dx, y = (i >> 3) + dy; return x < 0 || x > 7 || y < 0 || y > 7 ? -1 : x + y * 8; };

export function init(fen) {
  let s = { board: [...START], turn: 0, castle: 'KQkq', ep: -1, half: 0 };
  if (fen) {
    const [b, t, c, e, h] = fen.split(' ');
    s = { board: [...b.replace(/\//g, '').replace(/\d/g, n => '.'.repeat(n))], turn: t === 'w' ? 0 : 1, castle: c === '-' ? '' : c, ep: e === '-' ? -1 : index(e), half: Number(h) || 0 };
  }
  s.last = null;
  s.seen = { [key(s)]: 1 };
  return s;
}

export function attacked(board, sq, by) {
  const is = (i, t) => i >= 0 && own(board[i], by) && t.includes(board[i].toLowerCase());
  const dy = by === 0 ? 1 : -1;
  if (is(step(sq, 1, dy), 'p') || is(step(sq, -1, dy), 'p')) return true;
  if (KNIGHT.some(([x, y]) => is(step(sq, x, y), 'n')) || ALL.some(([x, y]) => is(step(sq, x, y), 'k'))) return true;
  for (const [dirs, t] of [[DIAG, 'bq'], [STRAIGHT, 'rq']]) for (const [x, y] of dirs) {
    let i = step(sq, x, y);
    while (i >= 0 && board[i] === '.') i = step(i, x, y);
    if (is(i, t)) return true;
  }
  return false;
}
const king = (board, side) => board.indexOf(side === 0 ? 'K' : 'k');
export const inCheck = s => attacked(s.board, king(s.board, s.turn), 1 - s.turn);

function pseudo(s) {
  const out = [], { board, turn } = s, dy = turn === 0 ? -1 : 1;
  for (let from = 0; from < 64; from++) {
    const p = board[from];
    if (!own(p, turn)) continue;
    const t = p.toLowerCase();
    const add = to => { if (to < 0 || own(board[to], turn)) return false; out.push([from, to]); return board[to] === '.'; };
    if (t === 'p') {
      const pawn = to => { if (to < 8 || to > 55) for (const q of 'qrbn') out.push([from, to, q]); else out.push([from, to]); };
      const one = step(from, 0, dy);
      if (board[one] === '.') {
        pawn(one);
        const two = step(from, 0, 2 * dy);
        if (from >> 3 === (turn === 0 ? 6 : 1) && board[two] === '.') pawn(two);
      }
      for (const dx of [-1, 1]) { const to = step(from, dx, dy); if (to >= 0 && (own(board[to], 1 - turn) || to === s.ep)) pawn(to); }
    } else if (t === 'n') KNIGHT.forEach(([x, y]) => add(step(from, x, y)));
    else if (t === 'k') {
      ALL.forEach(([x, y]) => add(step(from, x, y)));
      const home = turn === 0 ? 60 : 4, safe = i => !attacked(board, i, 1 - turn);
      if (from === home && safe(home)) {
        if (s.castle.includes(turn === 0 ? 'K' : 'k') && board[home + 1] === '.' && board[home + 2] === '.' && safe(home + 1)) out.push([home, home + 2]);
        if (s.castle.includes(turn === 0 ? 'Q' : 'q') && board[home - 1] === '.' && board[home - 2] === '.' && board[home - 3] === '.' && safe(home - 1)) out.push([home, home - 2]);
      }
    } else for (const [x, y] of t === 'b' ? DIAG : t === 'r' ? STRAIGHT : ALL) {
      let to = step(from, x, y);
      while (add(to)) to = step(to, x, y);
    }
  }
  return out;
}

function move(s, [from, to, promo]) {
  const board = [...s.board], p = board[from], pawn = p.toLowerCase() === 'p';
  const take = board[to] !== '.' || (pawn && to === s.ep);
  if (pawn && to === s.ep) board[to + (s.turn === 0 ? 8 : -8)] = '.';
  board[to] = promo ? (s.turn === 0 ? promo.toUpperCase() : promo) : p;
  board[from] = '.';
  if (p.toLowerCase() === 'k' && Math.abs(from - to) === 2) {
    const right = to > from, rook = right ? from + 3 : from - 4;
    board[right ? to - 1 : to + 1] = board[rook]; board[rook] = '.';
  }
  const lost = { 60: 'KQ', 4: 'kq', 63: 'K', 56: 'Q', 7: 'k', 0: 'q' };
  const castle = [...s.castle].filter(c => !(lost[from] || '').includes(c) && !(lost[to] || '').includes(c)).join('');
  return { board, turn: 1 - s.turn, castle, ep: pawn && Math.abs(from - to) === 16 ? (from + to) / 2 : -1, half: pawn || take ? 0 : s.half + 1, last: [from, to] };
}

export function legal(s) {
  return s.moves ||= pseudo(s).filter(m => { const n = move(s, m); return !attacked(n.board, king(n.board, s.turn), n.turn); });
}
// En passant zählt für die Stellungswiederholung nur, wenn wirklich so geschlagen werden kann.
function key(s) {
  const ep = s.ep >= 0 && legal(s).some(([f, t]) => t === s.ep && s.board[f].toLowerCase() === 'p') ? s.ep : -1;
  return s.board.join('') + s.turn + s.castle + ep;
}
export const text = ([f, t, p]) => name(f) + name(t) + (p || '');

export function apply(s, m) {
  const hit = typeof m === 'string' && legal(s).find(x => text(x) === m);
  if (!hit) return null;
  const n = move(s, hit), k = key(n);
  n.seen = { ...(n.half ? s.seen : {}), [k]: ((n.half && s.seen[k]) || 0) + 1 };
  n.times = n.seen[k];
  return n;
}

function bare(board) {
  const rest = board.map((p, i) => [p.toLowerCase(), (i % 8 + (i >> 3)) % 2]).filter(([p]) => p !== '.' && p !== 'k');
  if (rest.length <= 1) return !rest.length || 'bn'.includes(rest[0][0]);
  return rest.every(([p, colour]) => p === 'b' && colour === rest[0][1]);
}
const count = (s, side) => [...s.board].filter(p => p !== '.' && (p === p.toUpperCase()) === (side === 0)).length;
export const tally = (s, side) => `${side ? 'Schwarz' : 'Weiß'}, ${count(s, side)} Figuren`;
export function result(s) {
  if (!legal(s).length) return inCheck(s) ? { winner: 1 - s.turn, why: 'mate' } : { winner: -1, why: 'stalemate' };
  if (bare(s.board)) return { winner: -1, why: 'material' };
  if (s.times >= 3) return { winner: -1, why: 'repeat' };
  if (s.half >= 100) return { winner: -1, why: 'fifty' };
  return null;
}

// ---------- Bot ----------
const WORTH = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
function value(s) { // aus Sicht des Spielers am Zug
  let v = 0, heavy = 0;
  for (const p of s.board) if ('qrQR'.includes(p)) heavy++;
  for (let i = 0; i < 64; i++) {
    const p = s.board[i];
    if (p === '.') continue;
    const w = white(p), t = p.toLowerCase(), x = i % 8, y = w ? 7 - (i >> 3) : i >> 3; // y: 0 = eigene Grundreihe
    const mid = 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5));
    let n = WORTH[t];
    if (t === 'p') n += y * y * 1.5 + (x > 1 && x < 6 ? y * 4 : 0);
    else if (t === 'n') n += mid * 12;
    else if (t === 'b') n += mid * 6 + (y ? 8 : 0);
    else if (t === 'r') n += y === 6 ? 20 : 0;
    else if (t === 'q') n += mid * 2;
    else n += heavy > 2 ? (y === 0 && (x < 3 || x > 5) ? 35 : -y * 20) : mid * 12;
    v += w ? n : -n;
  }
  return s.turn === 0 ? v : -v;
}
const gain = (s, [f, t, p]) => (s.board[t] === '.' ? 0 : 10 * WORTH[s.board[t].toLowerCase()] - WORTH[s.board[f].toLowerCase()] / 10 + 1) + (p === 'q' ? 9000 : 0);
const ordered = s => legal(s).slice().sort((a, b) => gain(s, b) - gain(s, a));
function dig(s, depth, a, b, until, ply) {
  if (Date.now() > until) throw new Error('zeit');
  const list = ordered(s);
  if (!list.length) return inCheck(s) ? -90000 + ply : 0;
  if (s.half >= 100 || bare(s.board)) return 0;
  if (depth <= 0) {
    const calm = value(s);
    if (calm >= b || depth < -4) return calm;
    a = Math.max(a, calm);
  }
  for (const m of list) {
    if (depth <= 0 && !gain(s, m)) break;
    const v = -dig(move(s, m), depth - 1, -b, -a, until, ply + 1);
    if (v >= b) return v;
    if (v > a) a = v;
  }
  return a;
}
export function bot(s, level, r) {
  let list = shuffle(legal(s), r).sort((a, b) => gain(s, b) - gain(s, a));
  if (level === 0 && r() < .35) return text(pick(list, r));
  const until = Date.now() + (globalThis.BOT_ZEIT || [400, 900, 2000][level]); // BOT_ZEIT nur für Tests
  let best = list[0];
  try {
    for (let d = 1; d <= [1, 2, 5][level]; d++) {
      let top = -1e9;
      const scored = [];
      for (const m of list) {
        const n = move(s, m), wob = bell(r) * [70, 18, 2][level];
        // Stellungswiederholung vermeiden, wenn der Bot besser steht
        const again = s.seen[key(n)] ? 40 : 0;
        const v = -dig(n, d - 1, -1e9, level < 2 ? 1e9 : -top + 10, until, 1) + wob - again;
        scored.push([v, m]);
        if (v > top) top = v;
      }
      scored.sort((a, b) => b[0] - a[0]);
      list = scored.map(x => x[1]);
      best = list[0];
    }
  } catch (e) { if (e.message !== 'zeit') throw e; }
  return text(best);
}
