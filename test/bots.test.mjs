import test from 'node:test';
import assert from 'node:assert/strict';
import { RULES } from '../js/rules/index.js';
import { rng } from '../js/rules/util.js';
// Bots spielen ganze Partien gegeneinander: Jeder Zug muss gültig sein, jede Partie muss enden,
// und der schwere Bot soll öfter gewinnen als der leichte.
// Aufteilen und parallel starten: TEIL=chess node --test … oder TEIL=rest
globalThis.BOT_ZEIT = 400;
const TEIL = process.env.TEIL, SLOW = ['chess', 'carrom', 'four', 'pool', 'checkers', 'animals', 'soccer'];
const mine = id => !TEIL || TEIL === id || (TEIL === 'rest' && !SLOW.includes(id));
const clean = ({ moves, ...s }) => s; // Zwischenspeicher der Schachregeln nicht vergleichen
const N = { chess: 1, animals: 6, soccer: 10, cornhole: 16, carrom: 4, golf: 12, pool: 10, checkers: 8, minigolf: 12, four: 8 };
for (const [id, g] of Object.entries(RULES)) if (!g.race && mine(id)) test('Bot ' + id, () => {
  const r = rng(5); let hard = 0, easy = 0, draws = 0, moves = 0, slow = 0;
  const total = N[id] || 40;
  for (let k = 0; k < total; k++) {
    let s = g.init(1000 + k), n = 0; const log = [];
    while (!g.result(s)) {
      const lvl = s.turn === k % 2 ? 2 : 0, t = Date.now(), m = g.bot(structuredClone(s), lvl, r);
      slow = Math.max(slow, Date.now() - t);
      const next = g.apply(s, m);
      assert.ok(next, `${id}: ungültiger Zug ${m}`);
      log.push(m); s = next;
      if (++n > 1500) assert.fail('endet nicht');
    }
    moves += n;
    const w = g.result(s).winner;
    if (w < 0) draws++; else if (w === k % 2) hard++; else easy++;
    if (k === 0) assert.deepEqual(clean(log.reduce((a, m) => g.apply(a, m), g.init(1000))), clean(s), 'Nachrechnen muss gleich sein');
  }
  console.log(`${id}: schwer ${hard}, leicht ${easy}, remis ${draws}, Züge ${(moves / total).toFixed(0)}, längster Zug ${slow} ms`);
  assert.ok(hard >= easy, 'schwer sollte stärker sein');
});
if (mine('rest')) test('Wettläufe', () => {
  const r = rng(3);
  for (const id of ['math', 'identico', 'fruit', 'gravity', 'snake', 'flappy']) for (const l of [0, 1, 2]) { const b = RULES[id].bot(l, r); assert.ok(b.score > 0 && b.time > 5); }
  const q = RULES.math.questions(9);
  for (let i = 0; i < 200; i++) { const x = q(); assert.equal(new Set(x.choices).size, 4); assert.ok(x.choices.includes(x.value) && x.value >= 0); assert.equal(eval(x.text.replace('·', '*').replace(':', '/')), x.value); }
  const c = RULES.identico.cards(9);
  for (let i = 0; i < 200; i++) { const x = c(); assert.deepEqual(x.a.filter(p => x.b.some(z => z.k === p.k)).map(p => p.k), [x.both]); }
});
if (mine('rest')) test('Flappy Jump: jeder Ring ist zu schaffen', () => {
  const F = RULES.flappy;
  for (let seed = 1; seed < 26; seed++) {
    const hoop = F.hoops(seed), b = { x: 0, y: 230, v: 0, n: 0 };
    while (b.n < 45) { const at = b.n, plan = F.plan(b, hoop(at)); assert.ok(plan, `Startwert ${seed}, Ring ${at}`); for (let t = 0; b.n === at; t++) { if (plan.includes(t)) b.v = -F.UP; assert.notEqual(F.step(b, hoop(at)), 'fail'); } }
  }
});
