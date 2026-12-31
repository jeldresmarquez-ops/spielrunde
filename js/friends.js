// Freunde: Wer einmal online zusammen gespielt hat, sieht danach, ob der andere da ist, und kann ihn einladen.
// Jeder hat ein Schlüsselpaar. Aus dem eigenen geheimen und dem öffentlichen Schlüssel des Freundes entsteht
// ein gemeinsames Geheimnis (ECDH). Nur diese beiden können den Kanal finden und lesen.
import { net } from './net.js';
import { hash } from './rules/util.js';
import { goodFace } from './profile.js';
import { cleanCode, CODE_LENGTH } from './room.js';

const CURVE = { name: 'ECDH', namedCurve: 'P-256' }, enc = new TextEncoder();
const BEAT = 15000, GONE = 40000, MAX = 40;

export async function newKeys() {
  const k = await crypto.subtle.generateKey(CURVE, true, ['deriveBits']);
  const { d, x, y } = await crypto.subtle.exportKey('jwk', k.privateKey);
  return { d, x, y };
}
export const idOf = k => (k ? `${k.x}.${k.y}` : '');
export const goodId = s => typeof s === 'string' && /^[\w-]{43}\.[\w-]{43}$/.test(s);
// Freundes-Code (QR): öffentlicher Schlüssel, Geheimwort für den Briefkasten und Name.
// Wer ihn scannt, wirft dort eine Karte ein. Danach kennen sich beide.
export const newSecret = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const goodSecret = s => typeof s === 'string' && /^[\w-]{22}$/.test(s);
const goodName = s => typeof s === 'string' && s.trim() !== '' && s.length <= 40;
// Damit der Code wenige, große Punkte hat, steht vom Schlüssel nur x darin und ob y gerade ist. y wird ausgerechnet.
const P = 2n ** 256n - 2n ** 224n + 2n ** 192n + 2n ** 96n - 1n, B = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn;
const toBig = s => BigInt('0x' + hex(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
const fromBig = n => btoa(String.fromCharCode(...n.toString(16).padStart(64, '0').match(/../g).map(b => parseInt(b, 16)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function findY(xs, odd) {
  const x = toBig(xs); if (x >= P) return null;
  const c = (((x * x % P) * x - 3n * x + B) % P + P) % P;
  let y = 1n; for (let b = c, e = (P + 1n) / 4n; e; e >>= 1n) { if (e & 1n) y = y * b % P; b = b * b % P; }
  if (y * y % P !== c) return null; // kein Punkt auf der Kurve
  return fromBig((y & 1n) === (odd ? 1n : 0n) ? y : P - y);
}
export const isCard = s => /#[fgu]=/.test(s);
export const writeCard = (id, secret, name) => { const [x, y] = id.split('.'); return `#${toBig(y) & 1n ? 'u' : 'g'}=${x}${secret}${encodeURIComponent(name)}`; };
export function readCard(text) {
  const s = String(text), old = s.match(/#f=([\w-]{43}\.[\w-]{43})\.([\w-]{22})\.(.+)$/), m = s.match(/#([gu])=([\w-]{43})([\w-]{22})(.+)$/);
  if (!old && !m) return null;
  try {
    const name = decodeURIComponent(old ? old[3] : m[4]).trim(), y = old ? '' : findY(m[2], m[1] === 'u');
    return goodName(name) && y !== null ? { id: old ? old[1] : `${m[2]}.${y}`, secret: old ? old[2] : m[3], name } : null;
  } catch { return null; }
}
const hex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
async function mailbox(secret) {
  const raw = await crypto.subtle.importKey('raw', enc.encode(secret), 'HKDF', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode('spielrunde-briefkasten') }, raw, 384));
  return { topic: 'spielrunde1/p' + hex(bits.slice(0, 16)), key: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
async function seal(key, msg) {
  const iv = crypto.getRandomValues(new Uint8Array(12)), body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(msg))));
  const out = new Uint8Array(12 + body.length); out.set(iv); out.set(body, 12);
  return out;
}
const unseal = async (key, p) => JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.slice(0, 12) }, key, p.slice(12))));
async function channel(keys, id) {
  const [x, y] = id.split('.'), jwk = { kty: 'EC', crv: 'P-256' };
  const mine = await crypto.subtle.importKey('jwk', { ...jwk, d: keys.d, x: keys.x, y: keys.y }, CURVE, false, ['deriveBits']);
  const other = await crypto.subtle.importKey('jwk', { ...jwk, x, y }, CURVE, false, []);
  const shared = await crypto.subtle.importKey('raw', await crypto.subtle.deriveBits({ name: 'ECDH', public: other }, mine, 256), 'HKDF', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode('spielrunde-freund') }, shared, 384));
  return { topic: 'spielrunde1/f' + hex(bits.slice(0, 16)), key: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
const stamp = (name, photo) => hash(`${name}|${photo}`);

export class Friends {
  // db: { keys, inbox, friends, name, photo }; busy(): spielt gerade online
  constructor(db, { transport = net, save = () => {}, onChange = () => {}, onInvite = () => {}, onAnswer = () => {}, onMeet = () => {}, busy = () => false, awake = () => true } = {}) {
    Object.assign(this, { db, net: transport, save, onChange, onInvite, onAnswer, onMeet, busy, awake, links: new Map() });
  }
  get id() { return idOf(this.db.keys); }
  get card() { return this.id && goodSecret(this.db.inbox) ? writeCard(this.id, this.db.inbox, this.db.name) : ''; }
  get list() { return this.db.friends.map(f => ({ ...f, online: this.online(f.id), busy: !!this.links.get(f.id)?.busy })).sort((a, b) => b.online - a.online || b.at - a.at); }
  online(id) { return Date.now() - (this.links.get(id)?.seen || 0) < GONE; }

  start() {
    for (const f of this.db.friends) this.watch(f.id);
    this.openBox();
    this.beat = setInterval(() => { if (this.awake()) this.all('on'); this.onChange(); }, BEAT);
  }
  // Eigener Briefkasten: Hier melden sich alle, die meinen QR-Code gescannt haben.
  async openBox() {
    if (!goodSecret(this.db.inbox)) return;
    const box = await mailbox(this.db.inbox);
    this.net.subscribe(box.topic, (t, p) => { this.visitor(box, p).catch(() => {}); });
  }
  async visitor(box, p) {
    if (!p.length || p.length > 60000) return;
    const m = await unseal(box.key, p);
    if (m.k !== 'add' || !goodId(m.id) || !goodName(m.name) || !(m.photo === '' || goodFace(m.photo))) return;
    if (!(Math.abs(Date.now() - m.t) < 864e5)) return; // uralte Karte
    if (this.db.friends.some(f => f.id === m.id)) return this.send(m.id, 'hi');
    if (this.db.friends.length < MAX && this.meet(m.id, m.name, m.photo, true)) this.onMeet(this.db.friends[0]);
  }
  // Einen gescannten Freundes-Code annehmen. true, wenn der Freund neu ist.
  add({ id, secret, name }) {
    if (!goodId(id) || !goodSecret(secret) || !this.id || id === this.id) return false;
    const fresh = !this.db.friends.some(f => f.id === id) && this.meet(id, name, '', true);
    const f = this.db.friends.find(x => x.id === id); f.knock = secret; this.save(); this.knock(f); this.onChange();
    return fresh;
  }
  // Wird wiederholt, bis der andere geantwortet hat. Er muss dafür die App einmal öffnen.
  async knock(f) {
    const box = await mailbox(f.knock);
    this.net.publish(box.topic, await seal(box.key, { k: 'add', t: Date.now(), id: this.id, name: this.db.name, photo: this.db.photo }));
  }
  // Nach einem gemeinsamen Spiel: merken oder auffrischen
  // Gelöschte Freunde kommen durch ein Spiel nicht zurück, nur durch den persönlichen Code.
  meet(id, name, photo, again = false) {
    if (!goodId(id) || !this.id || id === this.id) return false;
    const gone = this.db.gone || []; if (gone.includes(id)) { if (!again) return false; this.db.gone = gone.filter(x => x !== id); }
    const old = this.db.friends.find(f => f.id === id);
    if (old && old.name === name && (!photo || old.photo === photo)) return false;
    if (old) Object.assign(old, { name, photo: photo || old.photo, at: Date.now() });
    else this.db.friends = [{ id, name, photo: photo || '', at: Date.now() }, ...this.db.friends].slice(0, MAX);
    this.save(); this.watch(id); this.onChange();
    return !old;
  }
  remove(id) {
    this.send(id, 'bye');
    const l = this.links.get(id); this.links.delete(id);
    if (l?.from) this.net.unsubscribe(l.from);
    this.db.friends = this.db.friends.filter(f => f.id !== id); this.db.gone = [id, ...(this.db.gone || []).filter(x => x !== id)].slice(0, 100);
    this.save(); this.onChange();
  }

  async watch(id) {
    if (this.links.has(id) || !this.db.keys) return;
    const l = { seen: 0, last: 0, busy: false, told: null }; this.links.set(id, l);
    try { Object.assign(l, await channel(this.db.keys, id)); } catch { return; }
    if (this.links.get(id) !== l) return;
    const low = this.id < id;
    l.to = `${l.topic}/${low ? 'a' : 'b'}`; l.from = `${l.topic}/${low ? 'b' : 'a'}`;
    let line = Promise.resolve();
    this.net.subscribe(l.from, (t, p) => { line = line.then(() => this.receive(id, l, p)).catch(() => {}); });
    this.send(id, 'hi');
  }
  all(k) { for (const id of this.links.keys()) this.send(id, k); if (k !== 'bye') for (const f of this.db.friends) if (f.knock) this.knock(f); }
  async send(id, k, more = {}) {
    const l = this.links.get(id), f = this.db.friends.find(x => x.id === id);
    if (!l?.key || !f) return;
    this.clock = Math.max(Date.now(), (this.clock || 0) + 1);
    const msg = { k, t: this.clock, b: this.busy(), h: stamp(f.name, f.photo), ...more };
    this.net.publish(l.to, await seal(l.key, msg));
  }
  async receive(id, l, p) {
    if (!p.length || p.length > 60000) return;
    const m = await unseal(l.key, p);
    const f = this.db.friends.find(x => x.id === id);
    if (this.links.get(id) !== l || !f || !Number.isFinite(m.t) || m.t <= l.last) return; // doppelt oder alt
    l.last = m.t; l.busy = !!m.b; l.seen = m.k === 'bye' ? 0 : Date.now();
    if (f.knock) { delete f.knock; this.save(); } // angekommen
    if (m.k === 'hi' && this.awake()) this.send(id, 'on');
    if (m.k === 'me' && goodName(m.name) && (m.photo === '' || goodFace(m.photo))) { Object.assign(f, { name: m.name, photo: m.photo }); this.save(); }
    // Der Freund hat noch meinen alten Namen oder mein altes Foto.
    const now = stamp(this.db.name, this.db.photo);
    if (m.k !== 'bye' && m.k !== 'me' && m.h !== now && l.told !== now) { l.told = now; this.send(id, 'me', { name: this.db.name, photo: this.db.photo }); }
    if (m.k === 'invite' && cleanCode(m.code) === m.code && m.code.length === CODE_LENGTH && typeof m.game === 'string') this.onInvite(f, m);
    if (m.k === 'cancel' || m.k === 'no' || m.k === 'busy') this.onAnswer(f, m);
    this.onChange();
  }
}
