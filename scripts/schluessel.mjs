// Einmalig: Schlüssel für Update-Mitteilungen erzeugen. Der geheime Teil bleibt im Benutzerordner und darf nie ins Repo.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'; import { homedir } from 'node:os'; import { join } from 'node:path';
const dir = join(homedir(), '.game-time'), file = join(dir, 'mitteilungen.json');
if (existsSync(file)) { console.log('Gibt es schon:', file); process.exit(1); }
const make = async (name, use) => { const k = await crypto.subtle.generateKey({ name, namedCurve: 'P-256' }, true, use); return { geheim: await crypto.subtle.exportKey('jwk', k.privateKey), offen: Buffer.from(await crypto.subtle.exportKey('raw', k.publicKey)).toString('base64url') }; };
const senden = await make('ECDSA', ['sign']), sammeln = await make('ECDH', ['deriveBits']);
mkdirSync(dir, { recursive: true }); writeFileSync(file, JSON.stringify({ senden, sammeln, handys: [], zuletzt: '' }, null, 1));
console.log(JSON.stringify([senden.offen, sammeln.offen]));
