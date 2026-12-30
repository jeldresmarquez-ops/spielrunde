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
async function channel(keys, id) {
  const [x, y] = id.split('.'), jwk = { kty: 'EC', crv: 'P-256' };
  const mine = await crypto.subtle.importKey('jwk', { ...jwk, d: keys.d, x: keys.x, y: keys.y }, CURVE, false, ['deriveBits']);
  const other = await crypto.subtle.importKey('jwk', { ...jwk, x, y }, CURVE, false, []);
  const shared = await crypto.subtle.importKey('raw', await crypto.subtle.deriveBits({ name: 'ECDH', public: other }, mine, 256), 'HKDF', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: enc.encode('spielrunde-freund') }, shared, 384));
  return { topic: 'spielrunde1/f' + Array.from(bits.slice(0, 16), b => b.toString(16).padStart(2, '0')).join(''), key: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}
const stamp = (name, photo) => hash(`${name}|${photo}`);

export class Friends {
  // db: { keys, friends, name, photo }; busy(): spielt gerade online
  constructor(db, { transport = net, save = () => {}, onChange = () => {}, onInvite = () => {}, onAnswer = () => {}, busy = () => false, awake = () => true } = {}) {
    Object.assign(this, { db, net: transport, save, onChange, onInvite, onAnswer, busy, awake, links: new Map() });
  }
  get id() { return idOf(this.db.keys); }
  get list() { return this.db.friends.map(f => ({ ...f, online: this.online(f.id), busy: !!this.links.get(f.id)?.busy })).sort((a, b) => b.online - a.online || b.at - a.at); }
  online(id) { return Date.now() - (this.links.get(id)?.seen || 0) < GONE; }

  start() {
    for (const f of this.db.friends) this.watch(f.id);
    this.beat = setInterval(() => { if (this.awake()) this.all('on'); this.onChange(); }, BEAT);
  }
  // Nach einem gemeinsamen Spiel: merken oder auffrischen
  meet(id, name, photo) {
    if (!goodId(id) || !this.id || id === this.id) return false;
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
    this.db.friends = this.db.friends.filter(f => f.id !== id);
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
  all(k) { for (const id of this.links.keys()) this.send(id, k); }
  async send(id, k, more = {}) {
    const l = this.links.get(id), f = this.db.friends.find(x => x.id === id);
    if (!l?.key || !f) return;
    this.clock = Math.max(Date.now(), (this.clock || 0) + 1);
    const iv = crypto.getRandomValues(new Uint8Array(12)), msg = { k, t: this.clock, b: this.busy(), h: stamp(f.name, f.photo), ...more };
    const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, l.key, enc.encode(JSON.stringify(msg))));
    const out = new Uint8Array(12 + body.length); out.set(iv); out.set(body, 12);
    this.net.publish(l.to, out);
  }
  async receive(id, l, p) {
    if (!p.length || p.length > 60000) return;
    const m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.slice(0, 12) }, l.key, p.slice(12))));
    const f = this.db.friends.find(x => x.id === id);
    if (this.links.get(id) !== l || !f || !Number.isFinite(m.t) || m.t <= l.last) return; // doppelt oder alt
    l.last = m.t; l.busy = !!m.b; l.seen = m.k === 'bye' ? 0 : Date.now();
    if (m.k === 'hi' && this.awake()) this.send(id, 'on');
    if (m.k === 'me' && typeof m.name === 'string' && m.name.trim() && m.name.length <= 40 && (m.photo === '' || goodFace(m.photo))) { Object.assign(f, { name: m.name, photo: m.photo }); this.save(); }
    // Der Freund hat noch meinen alten Namen oder mein altes Foto.
    const now = stamp(this.db.name, this.db.photo);
    if (m.k !== 'bye' && m.k !== 'me' && m.h !== now && l.told !== now) { l.told = now; this.send(id, 'me', { name: this.db.name, photo: this.db.photo }); }
    if (m.k === 'invite' && cleanCode(m.code) === m.code && m.code.length === CODE_LENGTH && typeof m.game === 'string') this.onInvite(f, m);
    if (m.k === 'cancel' || m.k === 'no' || m.k === 'busy') this.onAnswer(f, m);
    this.onChange();
  }
}
