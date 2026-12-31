import test from 'node:test';
import assert from 'node:assert/strict';
import { goodFace, record, sum } from '../js/profile.js';
import { BotRoom, Room, cleanCode } from '../js/room.js';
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
async function pair(game, fa = '', fb = '') {
  const hub = new Fake(), a = Room.host(game, 'A', { transport: hub.client('a'), photo: fa });
  await a.ready;
  const b = Room.join(a.code, 'B', { transport: hub.client('b'), photo: fb });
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
test('Wettlauf online', async () => {
  const { a, b } = await pair('math');
  a.ready4run(); b.ready4run(); await wait();
  assert.ok(a.view().theirRun.ready && b.view().theirRun.ready);
  assert.equal(a.seed(), b.seed());
  a.report(3); await wait(); assert.equal(b.view().theirRun.score, 3);
  a.report(7, true); b.report(9, true); await wait();
  for (const r of [a, b]) assert.deepEqual(r.view().result, { winner: 1, why: 'race' });
  a.nextRound(); b.nextRound(); await wait();
  assert.deepEqual([a.view().run, b.view().run, b.view().score], [null, null, [0, 1]]);
  await a.close({ erase: true }); await wait(); assert.ok(b.gone); await b.close();
});
test('Zufallsspiel online: beide sehen dasselbe', async () => {
  const { a, b } = await pair('ludo');
  for (let i = 0; i < 12; i++) { const p = a.view().myTurn ? a : b, s = p.view().state; p.play(s.die ? [0, 1, 2, 3].find(k => { try { return p.constructor && s.men[s.turn][k] >= 0; } catch { return false; } }) : 'w'); await wait(20); }
  await wait(); assert.ok(a.view().moves.length > 3); assert.deepEqual(a.view().state, b.view().state);
  await a.close(); await b.close();
});
test('Gegen den Bot', async () => {
  const r = BotRoom.start('ttt', 'Ich', 2);
  while (!r.view().result) { if (r.view().myTurn) r.play(r.view().state.cells.indexOf(-1)); else await r.think(0); }
  r.nextRound(); assert.equal(r.view().round, 2); assert.equal(r.view().turn, 1);
  await r.close();
});
test('Profilbilder kommen beim anderen an und werden beim Verlassen gelöscht', async () => {
  const A = 'data:image/jpeg;base64,' + 'QUJD'.repeat(2000), B = 'data:image/jpeg;base64,QUJE';
  const { a, b, hub } = await pair('ttt', A, B);
  assert.equal(b.face, A); assert.equal(a.face, B);
  await a.close({ erase: true }); await b.close({ erase: true }); await wait();
  assert.equal(hub.kept.size, 0);
  for (const bad of ['javascript:1', 'data:image/svg+xml;base64,QUJD', 'data:image/jpeg;base64,QUJD" onerror="x', 'https://x.de/a.jpg', 'data:image/jpeg;base64,' + 'A'.repeat(30000), null]) assert.ok(!goodFace(bad));
});
test('Bilanz zählt jede Runde einmal', () => {
  const db = { tally: {}, log: [] };
  assert.ok(record(db, { id: 'x:1', game: 'ttt', end: 'w', foe: 'Bot' })); assert.ok(!record(db, { id: 'x:1', game: 'ttt', end: 'w', foe: 'Bot' }));
  record(db, { id: 'x:2', game: 'ttt', end: 'l', foe: 'Bot' }); record(db, { id: 'y:1', game: 'four', end: 'd', foe: 'Bot' });
  assert.deepEqual(sum(db.tally), { w: 1, l: 1, d: 1 }); assert.deepEqual(db.tally.ttt, { w: 1, l: 1, d: 0 });
});
test('Gravity Run: Wer zuerst scheitert, verliert sofort', async () => {
  const { a, b } = await pair('gravity');
  a.ready4run(); b.ready4run(); await wait();
  a.report(5); b.report(9); await wait();
  assert.equal(a.view().result, null);
  a.report(12, true); await wait();
  for (const r of [a, b]) assert.deepEqual(r.view().result, { winner: 1, why: 'crash' });
  assert.ok(b.mine.run.done && !b.mine.run.out);
  await a.close(); await b.close();
});
test('Gravity Run: Beide gleichzeitig gescheitert, dann zählt die Strecke', async () => {
  const { a, b } = await pair('gravity');
  a.ready4run(); b.ready4run(); await wait();
  a.report(30, true); b.report(20, true); await wait();
  for (const r of [a, b]) assert.deepEqual(r.view().result, { winner: 0, why: 'race' });
  await a.close(); await b.close();
});
test('Gravity Run gegen den Bot endet sofort', async () => {
  const r = BotRoom.start('gravity', 'Ich', 0, {}); r.ready4run(); r.beginRun(); r.report(3, true);
  assert.deepEqual(r.view().result, { winner: 1, why: 'crash' });
  await r.close();
});
// ---------- Freunde ----------
const { Friends, idOf, newKeys } = await import('../js/friends.js');
async function person(hub, id, name, more = {}) {
  const db = { keys: await newKeys(), friends: [], name, photo: '' };
  return Object.assign(new Friends(db, { transport: hub.exact(id), ...more }), { me: idOf(db.keys) });
}
Fake.prototype.exact = function (id) { const c = this.client(id), hub = this; return { ...c, publish: (t, m) => { hub.log.push([t, m]); for (const s of hub.subs) if (s.p === t) for (const d of [0, 8]) setTimeout(() => s.fn(t, m), d); } }; };
test('Freunde: online, offline, neues Foto, Einladung nur für den Freund', async () => {
  const hub = new Fake(); hub.log = [];
  const got = [], a = await person(hub, 'a', 'Ali'), b = await person(hub, 'b', 'Ben', { onInvite: (f, m) => got.push([f.name, m.code, m.game]) }), c = await person(hub, 'c', 'Cem');
  assert.ok(a.meet(b.me, 'Ben', '')); assert.ok(!a.meet(b.me, 'Ben', '')); assert.ok(!a.meet(a.me, 'Ali', '')); assert.ok(!a.meet('quatsch', 'X', ''));
  await wait(); assert.ok(!a.online(b.me));
  b.meet(a.me, 'Alt', ''); c.meet(a.me, 'Ali', ''); await wait(120);
  assert.ok(a.online(b.me) && b.online(a.me)); assert.ok(!c.online(a.me));
  assert.equal(b.db.friends[0].name, 'Ali'); // alter Name wird aufgefrischt
  a.db.photo = 'data:image/jpeg;base64,QUJD'; a.all('hi'); await wait(120); assert.equal(b.db.friends[0].photo, a.db.photo);
  a.send(b.me, 'invite', { code: 'ABC234', game: 'chess' }); await wait(); assert.deepEqual(got, [['Ali', 'ABC234', 'chess']]); // trotz doppelter Zustellung einmal
  a.send(b.me, 'invite', { code: '<b>', game: 'chess' }); await wait(); assert.equal(got.length, 1);
  assert.ok(!hub.log.some(([, m]) => new TextDecoder().decode(m).includes('ABC234')));
  a.all('bye'); await wait(); assert.ok(!b.online(a.me));
  b.remove(a.me); await wait(); assert.equal(b.list.length, 0); assert.ok(!a.online(b.me));
});
test('Raum tauscht Freundes-Karten und Sprünge aus', async () => {
  const hub = new Fake(), a = Room.host('gravity', 'A', { transport: hub.client('a'), card: 'karte-a' }); await a.ready;
  const b = Room.join(a.code, 'B', { transport: hub.client('b'), card: 'karte-b' }); await b.ready; await wait(120);
  assert.deepEqual([a.friendId, b.friendId], ['karte-b', 'karte-a']);
  const heard = []; b.onTell = x => heard.push(x.n); a.tell({ n: 1, up: true }); await wait(); assert.ok(heard.includes(1));
  await a.close(); await b.close();
});
test('Gravity Run: Strecke ist immer zu schaffen', async () => {
  const { gravity } = await import('../js/rules/races.js');
  for (let s = 0; s < 200; s++) gravity.course(s).forEach((o, i, all) => { const n = all[i + 1]; assert.ok(o.w > 0 && (o.hole || o.h > .1)); if (n) assert.ok((n.at - o.at - o.w) / gravity.speed(n.at) > .5); });
});
test('Freundes-Code: scannen, auch wenn der andere erst später da ist', async () => {
  const { newSecret, readCard, writeCard } = await import('../js/friends.js'), hub = new Fake(); hub.log = [];
  const met = [], a = await person(hub, 'a', 'Jürgen & Co. 1', { onMeet: f => met.push(f.name) }), b = await person(hub, 'b', 'Ben'); a.db.inbox = newSecret(); b.db.inbox = newSecret();
  const card = readCard('https://x.de/' + a.card); assert.deepEqual(card, { id: a.me, secret: a.db.inbox, name: 'Jürgen & Co. 1' });
  for (const bad of ['', '#f=abc', a.card.slice(0, 50), a.card.slice(0, 68), a.card.slice(0, 68) + '%E0%A4%A']) assert.equal(readCard(bad), null);
  for (let i = 0; i < 30; i++) { const id = idOf(await newKeys()); assert.equal(readCard(writeCard(id, a.db.inbox, 'X')).id, id); } // y richtig ausgerechnet
  assert.equal(readCard(`#f=${a.me}.${a.db.inbox}.Alt`).id, a.me); // Codes aus 2.4.0
  b.start(); assert.ok(b.add(card)); assert.ok(!b.add(card)); assert.ok(!a.add(card)); await wait(120);
  assert.equal(a.db.friends.length, 0); assert.ok(b.db.friends[0].knock && !b.online(a.me)); // a war noch nicht da
  a.start(); await wait(); b.all('on'); await wait(200);
  assert.deepEqual(met, ['Ben']); assert.ok(a.online(b.me) && b.online(a.me)); assert.ok(!b.db.friends[0].knock);
  assert.ok(!hub.log.some(([, m]) => new TextDecoder().decode(m).includes('Ben')));
  a.remove(b.me); await wait(); b.all('on'); await wait(100); assert.equal(a.list.length, 0); // entfernt bleibt entfernt
  clearInterval(a.beat); clearInterval(b.beat);
});

// ---------- Chat und Turnier ----------
test('Chat: kommt genau einmal an, auch nach einem Ausfall', async () => {
  const { a, b, hub } = await pair('ttt'), got = []; b.onChat = t => got.push(t);
  assert.ok(a.say('  Hallo   du ')); await wait(); hub.down.add('a'); a.say('verloren?'); await wait(); assert.deepEqual(got, ['Hallo du']);
  hub.down.delete('a'); a.play(4); await wait(); b.say('<b>x</b>'); await wait();
  assert.deepEqual(got, ['Hallo du', 'verloren?']); assert.equal(b.view().state.cells[4], 0);
  assert.deepEqual(a.talk.at(-1), { me: false, t: '<b>x</b>' }); assert.ok(!a.say('   ')); assert.ok(a.say('ä'.repeat(900))); assert.ok(a.mine.chat.at(-1).t.length <= 140);
  for (let i = 0; i < 20; i++) a.say('n' + i); await wait(); assert.equal(b.talk.at(-1).t, 'n19'); assert.ok(a.mine.chat.length <= 12);
  const again = new Room(JSON.parse(JSON.stringify(b)), { transport: hub.client('b2') }), twice = []; again.onChat = t => twice.push(t); await b.close(); await again.ready; await wait();
  assert.deepEqual(twice, []); assert.equal(again.talk.at(-1).t, 'n19');
  await a.close(); await again.close();
});
test('Turnier: gleiche Spiele auf beiden Handys, Sieger, Entscheidungsspiel, neues Turnier', async () => {
  const hub = new Fake(), a = Room.host('', 'A', { transport: hub.client('a') }, 3); await a.ready;
  const b = Room.join(a.code, 'B', { transport: hub.client('b') }); await b.ready; await wait();
  const seen = [], next = async () => { a.nextRound(); b.nextRound(); await wait(80); };
  const lose = async p => { seen.push(a.game); assert.equal(a.game, b.game); assert.equal(a.view().round, b.view().round); p.resign(); await wait(80); };
  await lose(a); assert.equal(a.view().cup.end, null); await next();
  await lose(b); await next();
  await lose(b); assert.deepEqual(a.view().cup.end, { winner: 0 }); assert.deepEqual(b.view().cup.log, [1, 0, 0]); assert.deepEqual(b.view().score, [2, 1]);
  assert.equal(new Set(seen).size, 3);
  await next(); for (const r of [a, b]) { assert.equal(r.view().cup.at, 1); assert.deepEqual(r.view().score, [0, 0]); } assert.equal(a.game, b.game);
  const { cupEnd } = await import('../js/cup.js');
  assert.equal(cupEnd({ n: 3 }, [0, 1, -1]), null); assert.deepEqual(cupEnd({ n: 3 }, [0, 1, -1, 1]), { winner: 1 }); assert.deepEqual(cupEnd({ n: 3 }, [-1, -1, -1, -1, -1, -1]), { winner: -1 });
  await a.close(); await b.close();
});
test('Turnier: neuer Start der App mitten im zweiten Spiel', async () => {
  const hub = new Fake(), a = Room.host('four', 'A', { transport: hub.client('a') }, 5); await a.ready; assert.equal(a.game, 'four');
  let b = Room.join(a.code, 'B', { transport: hub.client('b') }); await b.ready; await wait(); assert.equal(b.game, 'four');
  b.resign(); await wait(); a.nextRound(); b.nextRound(); await wait(80); const g = a.game; assert.notEqual(g, 'four');
  const saved = JSON.parse(JSON.stringify(b)); await b.close(); b = new Room(saved, { transport: hub.client('b2') }); await b.ready; await wait();
  assert.equal(b.game, g); assert.equal(b.view().cup.at, 2); assert.equal(b.error, null); b.resign(); await wait(80); assert.deepEqual(a.view().score, [2, 0]);
  await a.close(); await b.close();
});
test('Neue Spiele online: beide sehen dasselbe', async () => {
  const { RULES } = await import('../js/rules/index.js');
  for (const id of ['ships', 'checkers', 'cards', 'pool', 'hockey', 'pong', 'animals', 'soccer', 'boxes', 'cornhole']) {
    const { a, b } = await pair(id);
    for (let i = 0; i < 8 && !a.view().result; i++) { const p = a.view().myTurn ? a : b, m = RULES[id].bot(p.view().state, 1, Math.random); const len = p.view().moves.length + 1; assert.ok(p.play(m), id + m); for (let k = 0; k < 80 && (a.view().moves.length < len || b.view().moves.length < len); k++) await wait(25); }
    assert.ok(a.view().moves.length === 8 || a.view().result, id); assert.deepEqual(a.view().state, b.view().state); await a.close(); await b.close();
  }
});
test('Verlorene Nachricht wird von selbst nachgeholt', async () => {
  const { a, b, hub } = await pair('ttt'); hub.down.add('a'); a.play(4); a.say('hallo'); await wait(); assert.equal(b.view().moves.length, 0);
  hub.down.delete('a'); await a.pulse(); await wait(900); assert.deepEqual(b.view().moves, [4]); assert.equal(b.talk.at(-1).t, 'hallo');
  await a.close(); await b.close();
});
test('Schiffe: nebeneinander erlaubt, versenkt markiert nichts von selbst', async () => {
  const { fleet, apply, init, result } = await import('../js/rules/ships.js'), at = (x, y) => (y * 8 + x) * 2, side = [at(0, 0), at(0, 1), at(0, 2), at(0, 3), at(0, 4)];
  assert.ok(fleet(side)); assert.equal(fleet([at(0, 0), at(3, 0), at(0, 2), at(0, 3), at(0, 4)]), null);
  let s = apply(apply(init(), 'p' + side.join()), 'p' + side.join()); for (const c of [32, 33]) s = apply(s, c);
  assert.equal(s.hit, 2); assert.deepEqual(s.shots[1], [32, 33]); assert.equal(result(s), null);
});
