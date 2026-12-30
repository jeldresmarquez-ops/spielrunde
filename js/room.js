// Ein Spielraum zwischen zwei Handys.
// Jeder Spieler veröffentlicht nur seinen eigenen Stand ("rec"); beide Stände zusammen ergeben das Spiel.
// Die Zugliste wächst nur – der längere gültige Stand gewinnt. Dadurch schaden verlorene,
// doppelte oder verspätete Nachrichten nicht.
import { net } from './net.js';
import { GAMES } from './games/index.js';

const PROTO = 1;
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // ohne 0/O, 1/I/L
export const CODE_LENGTH = 6;
const BEAT = 8000, GONE = 21000;
const EMPTY = new Uint8Array(0);

export function newCode() {
  let s = '';
  while (s.length < CODE_LENGTH) {
    const b = crypto.getRandomValues(new Uint8Array(1))[0];
    if (b < ALPHABET.length * 8) s += ALPHABET[b % ALPHABET.length];
  }
  return s;
}
export const cleanCode = s => [...String(s).toUpperCase()].filter(c => ALPHABET.includes(c)).join('').slice(0, CODE_LENGTH);
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

async function secrets(code) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('spielrunde-1'), iterations: 150000 }, base, 384));
  return {
    topic: 'spielrunde1/' + Array.from(bits.slice(0, 16), b => b.toString(16).padStart(2, '0')).join(''),
    key: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']),
  };
}

export class Room {
  // data: { code, role: 0 Gastgeber | 1 Gast, mine, theirs }
  constructor(data, { onChange = () => {}, transport = net } = {}) {
    Object.assign(this, data);
    this.onChange = onChange;
    this.net = transport;
    this.seen = 0;
    this.error = null;
    this.ready = this.connect();
  }

  static host(game, name, opts) {
    return new Room({ code: newCode(), role: 0, theirs: null,
      mine: { v: PROTO, pid: newId(), name, game, seq: Date.now(), round: 1, moves: [], score: [0, 0], guest: null } }, opts);
  }
  static join(code, name, opts) {
    return new Room({ code, role: 1, theirs: null,
      mine: { v: PROTO, pid: newId(), name, game: null, seq: Date.now(), round: 1, moves: [], score: [0, 0] } }, opts);
  }
  toJSON() { return { code: this.code, role: this.role, mine: this.mine, theirs: this.theirs }; }

  async connect() {
    const { topic, key } = await secrets(this.code);
    if (this.closed) return;
    this.topic = topic; this.key = key;
    const mineAt = this.role ? `${topic}/g/${this.mine.pid}` : `${topic}/h/s`;
    this.at = { state: mineAt, live: `${topic}/${this.role ? 'pg' : 'ph'}/${this.mine.pid}` };
    this.subsList = this.role ? [`${topic}/h/+`, `${topic}/ph/+`] : [`${topic}/g/+`, `${topic}/pg/+`];
    // Der Reihe nach verarbeiten, sonst überholen sich entschlüsselte Nachrichten.
    let line = Promise.resolve();
    for (const s of this.subsList) this.net.subscribe(s, (t, p) => { line = line.then(() => this.receive(t, p)).catch(() => {}); });
    // Gäste melden sich erst, wenn sie den Gastgeber gefunden haben.
    if (!this.role || this.theirs) await this.push();
    this.beat = setInterval(() => this.pulse(), BEAT);
    this.pulse();
  }

  async seal(obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, new TextEncoder().encode(JSON.stringify(obj))));
    const out = new Uint8Array(12 + body.length);
    out.set(iv); out.set(body, 12);
    return out;
  }
  async unseal(p) {
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: p.slice(0, 12) }, this.key, p.slice(12))));
  }

  // Verschlüsselt immer den neuesten Stand; ältere, langsamere Aufrufe werden verworfen.
  async push() {
    if (this.closed || !this.key || this.error) return;
    const seq = this.mine.seq;
    const sealed = await this.seal(this.mine);
    if (!this.closed && seq === this.mine.seq) this.net.publish(this.at.state, sealed, true);
  }
  async pulse(bye = false) {
    if (!this.key || this.error || (this.role && !this.theirs)) return;
    const p = await this.seal({ pid: this.mine.pid, bye, t: Date.now() });
    if (!this.closed) this.net.publish(this.at.live, p);
    this.onChange(this);
  }

  async receive(topic, payload) {
    if (this.closed || !payload.length) return;
    let r;
    try { r = await this.unseal(payload); } catch { return; }
    if (this.closed || !r || typeof r.pid !== 'string') return;
    const live = topic.split('/')[2][0] === 'p';
    if (live) {
      if (r.pid !== this.theirs?.pid) return;
      const was = this.opponentHere;
      this.seen = r.bye ? 0 : Date.now();
      if (!was && this.opponentHere) { this.push(); this.pulse(); }
      return this.onChange(this);
    }
    if (!this.valid(r)) return;
    if (this.role) {
      if (r.guest && r.guest !== this.mine.pid) { this.error = 'full'; this.net.forget(this.at.state); return this.onChange(this); }
    } else {
      if (this.mine.guest && this.mine.guest !== r.pid) return this.push();
      if (!this.mine.guest) { this.mine.guest = r.pid; this.bump(); }
    }
    if (this.theirs && r.seq <= this.theirs.seq) return;
    const first = !this.theirs;
    this.theirs = r;
    if (first && this.role) { this.mine.game = r.game; this.bump(); }
    const changed = this.merge();
    if (first || changed) { this.push(); if (first) this.pulse(); }
    this.onChange(this);
  }

  valid(r) {
    if (r.v !== PROTO) { this.error = 'version'; this.onChange(this); return false; }
    return !!GAMES[r.game] && Array.isArray(r.moves) && Number.isInteger(r.round) && r.round > 0 && Number.isFinite(r.seq)
      && (!this.mine.game || r.game === this.mine.game)
      && Array.isArray(r.score) && r.score.length === 2 && r.score.every(Number.isFinite)
      && typeof r.name === 'string' && r.name.length <= 40 && this.replay(r.game, r.moves) !== null;
  }

  replay(game, moves) {
    const g = GAMES[game];
    let s = g.init();
    for (const m of moves) {
      if (g.result(s)) return null;
      s = g.apply(s, m);
      if (!s) return null;
    }
    return s;
  }

  bump() { this.mine.seq = Math.max(Date.now(), this.mine.seq + 1); }

  // Übernimmt vom Gegner, was neuer ist. Gibt true zurück, wenn sich der eigene Stand geändert hat.
  merge() {
    const a = this.mine, b = this.theirs;
    if (!b) return false;
    let changed = false;
    if (b.round > a.round) {
      Object.assign(a, { round: b.round, moves: [...b.moves], score: [...b.score], resign: 0, draw: null, next: 0 });
      changed = true;
    } else if (b.round === a.round) {
      if (b.moves.length > a.moves.length && a.moves.every((m, i) => m === b.moves[i])) { a.moves = [...b.moves]; changed = true; }
      if (a.next === a.round + 1 && b.next === a.round + 1 && this.view().result) { this.advance(); changed = true; }
    }
    if (changed) this.bump();
    return changed;
  }

  advance() {
    const { result } = this.view();
    const score = [...this.mine.score];
    if (result.winner >= 0) score[result.winner]++;
    Object.assign(this.mine, { round: this.mine.round + 1, moves: [], score, resign: 0, draw: null, next: 0 });
  }

  get opponentHere() { return Date.now() - this.seen < GONE; }
  get game() { return this.mine.game; }

  // Alles, was die Anzeige braucht. winner/turn: 0 Gastgeber, 1 Gast; side: 0 zieht zuerst.
  view() {
    const a = this.mine, b = this.theirs;
    if (!a.game) return { waiting: true, result: null };
    const g = GAMES[a.game], state = this.replay(a.game, a.moves);
    const sideOf = p => (p + a.round + 1) % 2, playerOf = s => (s + a.round + 1) % 2;
    const same = b && b.round === a.round;
    let result = g.result(state);
    if (result) result = { winner: result.winner < 0 ? -1 : playerOf(result.winner), why: result.why };
    else if (a.resign === a.round || (same && b.resign === a.round)) result = { winner: a.resign === a.round ? 1 - this.role : this.role, why: 'resign' };
    else if (same && a.draw === a.moves.length && b.draw === a.moves.length) result = { winner: -1, why: 'agreed' };
    const score = [...a.score];
    if (result && result.winner >= 0) score[result.winner]++;
    return {
      waiting: !b, state, result, score, round: a.round, moves: a.moves,
      side: sideOf(this.role), turn: playerOf(a.moves.length % 2),
      myTurn: !!b && !result && playerOf(a.moves.length % 2) === this.role,
      drawOffered: !!same && !result && b.draw === a.moves.length && a.draw !== a.moves.length,
      drawAsked: !result && a.draw === a.moves.length,
      nextAsked: a.next === a.round + 1, nextOffered: !!same && b.next === a.round + 1,
    };
  }

  commit() { this.bump(); this.merge(); this.push(); this.onChange(this); }
  play(move) {
    const v = this.view();
    if (!v.myTurn || !GAMES[this.game].apply(v.state, move)) return false;
    this.mine.moves = [...this.mine.moves, move];
    this.commit();
    return true;
  }
  resign() { if (!this.view().result) { this.mine.resign = this.mine.round; this.commit(); } }
  offerDraw() { if (!this.view().result) { this.mine.draw = this.mine.moves.length; this.commit(); } }
  nextRound() { if (this.view().result) { this.mine.next = this.mine.round + 1; this.commit(); } }

  async close({ erase = false } = {}) {
    if (this.key && !this.closed && !this.error) {
      await this.pulse(true);
      if (erase) this.net.publish(this.at.state, EMPTY, true);
    }
    this.closed = true;
    clearInterval(this.beat);
    if (this.at) this.net.forget(this.at.state);
    for (const s of this.subsList || []) this.net.unsubscribe(s);
  }
}
