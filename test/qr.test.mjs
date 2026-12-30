import test from 'node:test';
import assert from 'node:assert/strict';
import { decode, encode, read } from '../js/qr.js';
import { rng } from '../js/rules/util.js';
// Kamerabild nachbauen: gedreht, schräg gehalten, unscharf, verrauscht, ungleich beleuchtet
function photo(m, { size = 480, scale = .6, turn = 0, tilt = 0, noise = 0, blur = 1, seed = 1, shade = 0 }) {
  const n = m.length + 8, data = new Uint8ClampedArray(size * size * 4), r = rng(seed), c = Math.cos(turn), s = Math.sin(turn);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0;
    for (let k = 0; k < 4; k++) {
      const px = (x + (k % 2 - .5) * blur) / size - .5, py = (y + ((k >> 1) - .5) * blur) / size - .5, z = 1 - tilt * (px * .7 + py), a = px / z, b = py / z;
      const u = ((a * c + b * s) / scale + .5) * n, w = ((-a * s + b * c) / scale + .5) * n, inside = u >= 0 && w >= 0 && u < n && w < n;
      v += !inside ? 110 : m[Math.floor(w) - 4]?.[Math.floor(u) - 4] ? 35 : 225;
    }
    v = v / 4 * (1 - shade * x / size) + (r() - .5) * noise; const i = (y * size + x) * 4; data[i] = data[i + 1] = data[i + 2] = v; data[i + 3] = 255;
  }
  return { data, width: size, height: size };
}
const LINK = 'https://jeldresmarquez-ops.github.io/spielrunde/#f=' + 'aB3-_xYz9Q'.repeat(9).slice(0, 87) + '.' + 'q7Rt'.repeat(6).slice(0, 22) + '.J%C3%BCrgen';
test('QR: jede Größe und Stufe lesbar, auch mit Fehlern', () => {
  for (const level of ['L', 'M', 'Q', 'H']) for (const len of [1, 20, 60, 120, 200, 280]) { const t = 'ä' + 'x7'.repeat(len / 2); assert.equal(read(encode(t, level)), t); }
  const m = encode(LINK); for (let i = 0; i < 12; i++) m[20 + i][30] = !m[20 + i][30]; assert.equal(read(m), LINK);
  assert.throws(() => encode('x'.repeat(2000)));
});
test('QR: Kamerabilder', () => {
  const bad = [], m = encode(LINK), k = encode('https://jeldresmarquez-ops.github.io/spielrunde/?neu');
  const views = [{}, { turn: .3 }, { turn: 1.57 }, { turn: 2.6 }, { turn: -.8, scale: .62 }, { tilt: .25 }, { tilt: -.3, turn: .2 }, { tilt: .35, turn: 1 }, { noise: 60 }, { shade: .5 }, { shade: .6, noise: 40, turn: .15, tilt: .15 }, { scale: .85 }];
  for (const [name, q] of [['Freund', m], ['App', k]]) views.forEach((o, i) => { const t = decode(photo(q, { size: 640, ...o, seed: i + 1 })); if (t !== (name === 'App' ? 'https://jeldresmarquez-ops.github.io/spielrunde/?neu' : LINK)) bad.push(`${name} ${JSON.stringify(o)}`); });
  assert.deepEqual(bad, []);
  assert.equal(decode({ data: new Uint8ClampedArray(200 * 200 * 4).fill(128), width: 200, height: 200 }), null);
});
