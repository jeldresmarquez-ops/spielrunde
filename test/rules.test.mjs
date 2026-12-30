import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/games/chess-rules.js';
import * as f from '../js/games/four-rules.js';
const perft = (s, d) => d ? c.legal(s).reduce((n, m) => n + (d === 1 ? 1 : perft(c.apply(s, c.text(m)), d - 1)), 0) : 1;
const play = (s, str) => str.split(' ').reduce((a, m) => c.apply(a, m) || assert.fail(m), s);
// Bekannte Vergleichszahlen: Anzahl aller möglichen Zugfolgen
for (const [fen, want] of [
  [undefined, [20, 400, 8902]],
  ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', [48, 2039, 97862]],
  ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', [14, 191, 2812, 43238]],
  ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', [6, 264, 9467]],
  ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', [44, 1486, 62379]],
]) test('Zugzahlen ' + (fen || 'Start'), () => want.forEach((n, i) => assert.equal(perft(c.init(fen), i + 1), n)));
test('Schachmatt', () => assert.deepEqual(c.result(play(c.init(), 'f2f3 e7e5 g2g4 d8h4')), { winner: 1, why: 'mate' }));
test('Patt', () => assert.equal(c.result(c.init('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')).why, 'stalemate'));
test('Dreifache Wiederholung', () => {
  const r = 'g1f3 g8f6 f3g1 f6g8';
  assert.equal(c.result(play(c.init(), r)), null);
  assert.equal(c.result(play(c.init(), r + ' ' + r)).why, 'repeat');
});
test('Zu wenig Figuren und 50 Züge', () => {
  assert.equal(c.result(c.init('8/8/4k3/8/8/3NK3/8/8 w - - 0 1')).why, 'material');
  assert.equal(c.result(play(c.init('8/8/4k3/8/8/3RK3/8/8 w - - 99 1'), 'd3d1')).why, 'fifty');
});
const drop = str => [...str].reduce((s, x) => f.apply(s, Number(x)), f.init());
test('Vier gewinnt', () => {
  assert.equal(f.result(drop('010101')), null);
  assert.equal(f.result(drop('0101010')).winner, 0);
  assert.equal(f.result(drop('0011223')).winner, 0);
  assert.equal(f.result(drop('01122323363')).winner, 0);
  assert.equal(f.result(drop('5506')), null);
  assert.equal(f.apply(drop('000000'), 0), null);
  assert.equal(f.apply(f.init(), 7), null);
});
