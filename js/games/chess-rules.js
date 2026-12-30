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
export function result(s) {
  if (!legal(s).length) return inCheck(s) ? { winner: 1 - s.turn, why: 'mate' } : { winner: -1, why: 'stalemate' };
  if (bare(s.board)) return { winner: -1, why: 'material' };
  if (s.times >= 3) return { winner: -1, why: 'repeat' };
  if (s.half >= 100) return { winner: -1, why: 'fifty' };
  return null;
}
