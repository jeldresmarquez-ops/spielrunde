import test from 'node:test';
import assert from 'node:assert/strict';
import { Room, cleanCode } from '../js/room.js';
// Nachgebauter Vermittler, der Nachrichten verdoppelt, verzögert und ausfallen kann.
class Fake {
  constructor() { this.subs = []; this.kept = new Map(); this.down = new Set(); }
  client(id) {
    const hub = this;
    return {
      subscribe(p, fn) { hub.subs.push({ id, p, fn }); for (const [t, m] of hub.kept) if (hub.fits(p, t)) fn(t, m); },
      unsubscribe(p) { hub.subs = hub.subs.filter(s => s.id !== id || s.p !== p); },
      forget() {},
      publish(t, m, retain) {
        if (hub.down.has(id)) return;
        if (retain) m.length ? hub.kept.set(t, m) : hub.kept.delete(t);
        for (const s of hub.subs) if (hub.fits(s.p, t) && !hub.down.has(s.id)) for (const d of [0, 8]) setTimeout(() => s.fn(t, m), d);
      },
    };
  }
  fits(p, t) { return p.slice(0, -1) === t.slice(0, t.lastIndexOf('/') + 1); }
}
const wait = (ms = 60) => new Promise(r => setTimeout(r, ms));
async function pair(game) {
  const hub = new Fake(), a = Room.host(game, 'A', { transport: hub.client('a') });
  await a.ready;
  const b = Room.join(a.code, 'B', { transport: hub.client('b') });
  await b.ready; await wait();
  return { hub, a, b };
}
test('Partie, Revanche und Punktestand', async () => {
  const { a, b, hub } = await pair('four');
  assert.equal(b.game, 'four'); assert.equal(a.theirs.name, 'B'); assert.ok(a.opponentHere && b.opponentHere);
  assert.ok(a.view().myTurn); assert.ok(!b.play(0));
  for (const [p, m] of [[a, 0], [b, 1], [a, 0], [b, 1], [a, 0], [b, 1], [a, 0]]) { assert.ok(p.play(m)); await wait(); }
  for (const r of [a, b]) assert.deepEqual([r.view().result.winner, r.view().score], [0, [1, 0]]);
  a.nextRound(); await wait(); assert.ok(b.view().nextOffered);
  b.nextRound(); await wait();
  for (const r of [a, b]) { assert.equal(r.view().round, 2); assert.deepEqual(r.view().score, [1, 0]); assert.equal(r.view().result, null); }
  assert.ok(b.view().myTurn);
  b.resign(); await wait();
  assert.deepEqual([a.view().result.winner, a.view().score, b.view().score], [0, [2, 0], [2, 0]]);
  // Dritter Spieler wird abgewiesen
  const c = Room.join(a.code, 'C', { transport: hub.client('c') });
  await c.ready; await wait();
  assert.equal(c.error, 'full'); assert.equal(a.theirs.name, 'B');
  await Promise.all([a, b, c].map(r => r.close()));
});
test('Verbindungsabbruch und Neustart der App', async () => {
  const { a, b, hub } = await pair('chess');
  hub.down.add('a');
  assert.ok(a.play('e2e4')); await wait();
  assert.equal(b.view().moves.length, 0);
  const saved = JSON.parse(JSON.stringify(a));
  await a.close(); hub.down.delete('a');
  const a2 = new Room(saved, { transport: hub.client('a2') });
  await a2.ready; await wait();
  assert.deepEqual(b.view().moves, ['e2e4']); assert.ok(b.view().myTurn);
  b.play('e7e5'); await wait();
  assert.deepEqual(a2.view().moves, ['e2e4', 'e7e5']);
  a2.offerDraw(); await wait(); assert.ok(b.view().drawOffered);
  b.offerDraw(); await wait();
  for (const r of [a2, b]) assert.equal(r.view().result.why, 'agreed');
  await Promise.all([a2, b].map(r => r.close()));
});
test('Gast wartet, wenn es den Code nicht gibt', async () => {
  const b = Room.join('ZZZZZZ', 'B', { transport: new Fake().client('b') });
  await b.ready; await wait();
  assert.equal(b.theirs, null); await b.close();
  assert.equal(cleanCode(' ab-c 234x9 '), 'ABC234');
});
