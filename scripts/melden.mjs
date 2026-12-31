// Nach dem Hochladen: allen Handys mit eingeschalteten Mitteilungen Bescheid geben, dass es ein Update gibt.
//   node scripts/melden.mjs            wartet, bis die neue Version online ist, und meldet sie einmal
//   node scripts/melden.mjs sammeln    holt nur neue Handys ab
//   node scripts/melden.mjs probe      Probe-Mitteilung nur an das zuletzt angemeldete Handy
// Schlüssel und Adressen liegen in ~/.game-time/mitteilungen.json (siehe schluessel.mjs), nie im Repo.
import { readFileSync, writeFileSync } from 'node:fs'; import { homedir } from 'node:os'; import { join } from 'node:path';
import { net } from '../js/net.js'; import { BOX, unlock } from '../js/push.js';
const APP = 'https://jeldresmarquez-ops.github.io/spielrunde/', FILE = join(homedir(), '.game-time', 'mitteilungen.json');
const d = JSON.parse(readFileSync(FILE, 'utf8')), wait = ms => new Promise(r => setTimeout(r, ms)), save = () => writeFileSync(FILE, JSON.stringify(d, null, 1));
const b64 = x => Buffer.from(x).toString('base64url');
// Nur echte Mitteilungsdienste von Google, Apple, Mozilla und Microsoft
const good = e => { try { const u = new URL(e); return u.protocol === 'https:' && !u.port && e.length < 1500 && (u.hostname === 'fcm.googleapis.com' || u.hostname === 'updates.push.services.mozilla.com' || /\.push\.(apple\.com|services\.mozilla\.com)$|\.notify\.windows\.com$/.test(u.hostname)); } catch { return false; } };

async function collect() {
  const jobs = [];
  net.subscribe(BOX + '+', (t, p) => { if (p.length < 120 || p.length > 3000 || jobs.length > 2000) return; jobs.push(unlock(p, d.sammeln.geheim).then(({ e }) => { if (good(e) && !d.handys.includes(e) && d.handys.length < 500) d.handys.push(e); }).catch(() => {})); });
  await wait(7000); if (!net.online) console.log('Achtung: Vermittler nicht erreichbar, nehme nur die schon bekannten Handys'); await Promise.all(jobs); save(); console.log('Bekannte Handys:', d.handys.length);
}
async function push(e) {
  const key = await crypto.subtle.importKey('jwk', d.senden.geheim, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const text = b64(JSON.stringify({ typ: 'JWT', alg: 'ES256' })) + '.' + b64(JSON.stringify({ aud: new URL(e).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: APP }));
  const t = text + '.' + b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, Buffer.from(text)));
  const r = await fetch(e, { method: 'POST', headers: { TTL: '604800', Urgency: 'high', Topic: 'update', Authorization: `vapid t=${t}, k=${d.senden.offen}` }, redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (r.status === 404 || r.status === 410) { d.handys = d.handys.filter(x => x !== e); return 'abgemeldet'; }
  return r.ok ? 'gesendet' : `Fehler ${r.status} ${(await r.text()).slice(0, 120)}`;
}
await collect();
if (process.argv[2] === 'probe') console.log('Probe an das neueste Handy:', d.handys.length ? await push(d.handys.at(-1)) : 'keins da');
else if (process.argv[2] !== 'sammeln') {
  const version = readFileSync(new URL('../sw.js', import.meta.url), 'utf8').match(/VERSION = '([^']+)'/)[1];
  if (d.zuletzt === version) console.log(version, 'wurde schon gemeldet');
  else {
    let live = false; for (let i = 0; i < 30 && !live; i++) { live = (await fetch(`${APP}sw.js?check=${Date.now()}`).then(r => r.text()).catch(() => '')).includes(`'${version}'`); if (!live) await wait(5000); }
    if (!live) { console.log(version, 'ist noch nicht online, nichts gemeldet'); process.exit(1); }
    const out = await Promise.all(d.handys.map(e => push(e).catch(x => 'Fehler ' + x.message))); for (const [i, o] of out.entries()) console.log(`Handy ${i + 1}:`, o);
    if (!out.length || out.some(o => o === 'gesendet')) d.zuletzt = version; save(); console.log(version, 'gemeldet');
  }
}
process.exit(0);
