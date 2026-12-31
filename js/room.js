// Ein Spielraum zwischen zwei Handys.
// Jeder Spieler veröffentlicht nur seinen eigenen Stand ("rec"); beide Stände zusammen ergeben das Spiel.
// Die Zugliste wächst nur – der längere gültige Stand gewinnt. Dadurch schaden verlorene,
// doppelte oder verspätete Nachrichten nicht.
import { net } from './net.js';
import { RULES } from './rules/index.js';
import { hash } from './rules/util.js';
import { goodFace } from './profile.js';
import { Peer } from './peer.js';
import { cupEnd, cupGame, cupGames, goodCup, newCup } from './cup.js';

export const PROTO = 5; // Erhöhen, sobald sich Regeln oder Züge ändern. Verschiedene Nummern spielen nicht zusammen.
export const CHAT_MAX = 140;
const KEEP = 12;
const goodChat = c => c === undefined || (Array.isArray(c) && c.length <= KEEP && c.every(m => m && Number.isInteger(m.n) && typeof m.t === 'string' && m.t.length <= CHAT_MAX));
const ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // ohne 0/O, 1/I/L
export const CODE_LENGTH = 6;
const BEAT = 5000, GONE = 21000;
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
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

export async function secrets(code) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode('spielrunde-1'), iterations: 150000 }, base, 384));
  return {
    topic: 'spielrunde1/' + Array.from(bits.slice(0, 16), b => b.toString(16).padStart(2, '0')).join(''),
    key: await crypto.subtle.importKey('raw', bits.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']),
  };
}

const runOk = r => r === undefined || r === null || (typeof r === 'object' && Number.isFinite(r.score) && typeof r.done === 'boolean' && typeof r.ready === 'boolean');

export class Room {
  // data: { code, role: 0 Gastgeber | 1 Gast, mine, theirs }
  constructor(data, { onChange = () => {}, transport = net, photo = '', card = '' } = {}) {
    Object.assign(this, data);
    this.onChange = onChange;
    this.net = transport;
    this.seen = 0;
    this.photo = photo;
    this.faces = {};
    this.card = card; // öffentlicher Schlüssel für die Freundesliste
    this.cards = {};
    this.error = null;
    this.talk ||= []; this.heard ||= 0; // Chat: { me, t }
    // App mitten im Wettlauf neu geladen: Der bisherige Punktestand zählt.
    if (this.mine.run?.started && !this.mine.run.done) { this.mine.run = { ...this.mine.run, done: true, out: true }; this.bump(); }
    this.ready = this.connect();
  }

  // size: Anzahl der Spiele, wenn es ein Turnier ist; game darf dann leer sein
  static host(game, name, opts, size = 0) {
    const code = newCode(), cup = size ? newCup(size, game) : undefined; if (cup) game = cupGame(code, cup, 1);
    return new Room({ code, role: 0, theirs: null,
      mine: { v: PROTO, pid: newId(), name, game, cup, seq: Date.now(), round: 1, moves: [], score: [0, 0], guest: null } }, opts);
  }
  static join(code, name, opts) {
    return new Room({ code, role: 1, theirs: null,
      mine: { v: PROTO, pid: newId(), name, game: null, seq: Date.now(), round: 1, moves: [], score: [0, 0] } }, opts);
  }
  toJSON() { return { code: this.code, role: this.role, mine: this.mine, theirs: this.theirs, talk: this.talk, heard: this.heard }; }

  async connect() {
    const { topic, key } = await secrets(this.code);
    if (this.closed) return;
    this.topic = topic; this.key = key;
    const mineAt = this.role ? `${topic}/g/${this.mine.pid}` : `${topic}/h/s`;
    this.at = { state: mineAt, live: `${topic}/${this.role ? 'pg' : 'ph'}/${this.mine.pid}`, face: `${topic}/${this.role ? 'fg' : 'fh'}/${this.mine.pid}` };
    this.subsList = this.role ? [`${topic}/h/+`, `${topic}/ph/+`, `${topic}/fh/+`] : [`${topic}/g/+`, `${topic}/pg/+`, `${topic}/fg/+`];
    // Der Reihe nach verarbeiten, sonst überholen sich entschlüsselte Nachrichten.
    let line = Promise.resolve();
    for (const s of this.subsList) this.net.subscribe(s, (t, p) => { line = line.then(() => this.receive(t, p)).catch(() => {}); });
    // Gäste melden sich erst, wenn sie den Gastgeber gefunden haben.
    if (!this.role || this.theirs) { await this.push(); this.sendFace(); }
    this.beat = setInterval(() => this.pulse(), BEAT);
    this.peer = new Peer({ first: !this.role, signal: s => this.sendLive({ pid: this.mine.pid, sig: s }), data: m => { if (!this.closed && m.r && typeof m.r.pid === 'string') this.take(m.r, m.k === 'l' ? 'p' : 's'); } });
    this.pulse();
  }
  async sendLive(o) { const p = await this.seal(o); if (!this.closed) this.net.publish(this.at.live, p); }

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
    this.peer?.send({ k: 's', r: this.mine }); // direkt und zusätzlich über den Vermittler
    const sealed = await this.seal(this.mine);
    if (!this.closed && seq === this.mine.seq) this.net.publish(this.at.state, sealed, true);
  }
  // Das Profilbild geht nur einmal raus, nicht mit jedem Zug.
  async sendFace() {
    if ((!this.photo && !this.card) || !this.key || this.error) return;
    const p = await this.seal({ pid: this.mine.pid, face: this.photo, card: this.card });
    if (!this.closed) this.net.publish(this.at.face, p, true);
  }
  get friendId() { return this.cards[this.theirs?.pid] || ''; }
  // Kurze Meldung ohne Speicherung, z. B. ein Sprung im Wettlauf
  async tell(x) {
    if (!this.key || this.closed || this.error) return;
    // n: Reihenfolge, c: Uhr des Senders. Damit fallen verspätete Kopien weg und die Bewegung lässt sich glätten.
    const o = { pid: this.mine.pid, x, n: this.outN = Math.max(Date.now(), (this.outN || 0) + 1), c: Math.round(performance.now() * 10) / 10 };
    if (this.peer?.open && this.peer.send({ k: 'l', r: o })) return;
    await this.sendLive(o);
  }
  // Laufzeit hin und zurück in ms
  get rtt() { return this.peer?.open ? this.peer.rtt : this.far || 120; }
  get direct() { return !!this.peer?.open; }
  // Meinem Handy fehlt der neueste Stand des anderen: noch einmal schicken lassen
  async need() {
    const p = await this.seal({ pid: this.mine.pid, need: true });
    if (!this.closed) this.net.publish(this.at.live, p);
  }
  get face() { return this.faces[this.theirs?.pid] || ''; }
  async pulse(bye = false, left = false) {
    if (!this.key || this.error || (this.role && !this.theirs)) return;
    const p = await this.seal({ pid: this.mine.pid, bye, left, t: Date.now(), s: this.mine.seq, q: Math.round(performance.now()) });
    if (!this.closed) this.net.publish(this.at.live, p);
    if (!bye && this.opponentHere) this.peer?.tick();
    this.onChange(this);
  }

  async receive(topic, payload) {
    if (this.closed || !payload.length || payload.length > 60000) return;
    let r;
    try { r = await this.unseal(payload); } catch { return; }
    if (this.closed || !r || typeof r.pid !== 'string') return;
    this.take(r, topic.split('/')[2][0]);
  }
  take(r, kind) {
    const live = kind === 'p';
    if (kind === 'f') {
      if (Object.keys(this.cards).length > 7 || Object.keys(this.faces).length > 7) return;
      if (goodFace(r.face)) this.faces[r.pid] = r.face;
      if (typeof r.card === 'string' && r.card.length < 100) this.cards[r.pid] = r.card;
      return this.onChange(this);
    }
    if (live) {
      if (r.pid !== this.theirs?.pid) return;
      if (r.sig) return this.peer?.take(r.sig);
      if (r.x) { if (!(r.n > (this.inN || 0))) return; this.inN = r.n; return this.onTell?.(r.x, Number.isFinite(r.c) ? r.c : performance.now()); }
      if (r.a) { const ms = performance.now() - r.a; if (ms >= 0 && ms < 8000) this.far = this.far ? this.far * .6 + ms * .4 : ms; return; }
      if (r.q && !r.bye && r.q !== this.askedQ) { this.askedQ = r.q; this.sendLive({ pid: this.mine.pid, a: r.q }); }
      if (r.need) this.push();
      else if (!r.bye && r.s > this.theirs.seq) setTimeout(() => { if (!this.closed && r.s > this.theirs.seq) this.need(); }, 700);
      const was = this.opponentHere;
      this.seen = r.bye ? 0 : Date.now();
      if (r.left) this.gone = true;
      if (!was && this.opponentHere) { this.push(); this.pulse(); }
      return this.onChange(this);
    }
    if (this.role && r.group && r.v === PROTO) { this.error = 'group'; return this.onChange(this); } // Runde zu dritt oder viert, siehe group.js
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
    if (first) this.seen = Date.now();
    if (first && this.role) { Object.assign(this.mine, { v: r.v, game: r.game, cup: r.cup && { ...r.cup } }); this.bump(); }
    for (const m of r.chat || []) if (m.n > this.heard) { this.heard = m.n; this.talk = [...this.talk, { me: false, t: m.t }].slice(-60); this.onChat?.(m.t); }
    const changed = this.merge();
    if (first || changed) { this.push(); if (first) { this.pulse(); if (this.role) this.sendFace(); } }
    this.onChange(this);
  }

  valid(r) {
    if (r.v !== PROTO) { this.error = 'version'; this.onChange(this); return false; }
    return !!Object.hasOwn(RULES, r.game) && Array.isArray(r.moves) && Number.isInteger(r.round) && r.round > 0 && Number.isFinite(r.seq)
      && (r.cup ? goodCup(r.cup) && r.cup.log.length === r.round - r.cup.start && r.game === cupGame(this.code, r.cup, r.round) && (!this.mine.game || this.mine.cup?.n === r.cup.n) : !this.mine.cup && (!this.mine.game || r.game === this.mine.game)) && goodChat(r.chat)
      && Array.isArray(r.score) && r.score.length === 2 && r.score.every(Number.isFinite)
      && typeof r.name === 'string' && r.name.length <= 40 && runOk(r.run) && this.replay(r.game, r.moves, r.round) !== null;
  }

  seed(round = this.mine.round) { return hash(`${this.code}:${round}`); }
  // Rechnet die Zugliste nach und merkt sich alle Zwischenstände. null = ungültiger Zug.
  replay(game, moves, round) {
    const g = RULES[game];
    if (g.race) return moves.length ? null : {};
    if (this.cache?.round !== round) this.cache = { round, moves: [], states: [this.mine.group ? g.init(this.seed(round), this.mine.group) : g.init(this.seed(round))] };
    const c = this.cache;
    let n = 0;
    while (n < moves.length && n < c.moves.length && moves[n] === c.moves[n]) n++;
    if (n === moves.length) return c.states[n];
    const states = c.states.slice(0, n + 1);
    for (let i = n; i < moves.length; i++) {
      const s = g.result(states[i]) ? null : g.apply(states[i], moves[i]);
      if (!s) return null;
      states.push(s);
    }
    this.cache = { round, moves: [...moves], states };
    return states[moves.length];
  }
  // Stände 0…n der laufenden Runde für die Animation
  get states() { this.replay(this.game, this.mine.moves, this.mine.round); return this.cache.states; }

  bump() { this.mine.seq = Math.max(Date.now(), this.mine.seq + 1); }

  // „Wer zuerst scheitert, verliert“: Ist der Gegner raus und ich noch im Rennen, ist sofort Schluss.
  settle() {
    const a = this.mine, b = this.theirs, r = a.run;
    if (!RULES[a.game]?.sudden || b?.round !== a.round || !b.run?.out || !r?.ready || r.done) return false;
    a.run = { ...r, started: true, done: true, out: false };
    return true;
  }

  // Übernimmt vom Gegner, was neuer ist. Gibt true zurück, wenn sich der eigene Stand geändert hat.
  merge() {
    const a = this.mine, b = this.theirs;
    if (!b) return false;
    let changed = false;
    if (b.round > a.round) {
      Object.assign(a, { game: b.game, cup: b.cup && { ...b.cup }, round: b.round, moves: [...b.moves], score: [...b.score], resign: 0, draw: null, next: 0, run: null });
      changed = true;
    } else if (b.round === a.round) {
      if (b.moves.length > a.moves.length && a.moves.every((m, i) => m === b.moves[i])) { a.moves = [...b.moves]; changed = true; }
      if (a.next === a.round + 1 && b.next === a.round + 1 && this.view().result) { this.advance(); changed = true; }
    }
    if (this.settle()) changed = true;
    if (changed) this.bump();
    return changed;
  }

  advance() {
    const { result } = this.view();
    let score = [...this.mine.score], { cup, game } = this.mine; const round = this.mine.round + 1;
    if (result.winner >= 0) score[result.winner]++;
    if (cup) {
      const log = [...cup.log, result.winner];
      if (cupEnd(cup, log)) { cup = { ...cup, no: cup.no + 1, start: round, first: '', log: [] }; score = [0, 0]; } else cup = { ...cup, log }; // Revanche: neues Turnier
      game = cupGame(this.code, cup, round);
    }
    Object.assign(this.mine, { game, cup, round, moves: [], score, resign: 0, draw: null, next: 0, run: null });
  }

  get opponentHere() { return Date.now() - this.seen < GONE; }
  get game() { return this.mine.game; }

  // Alles, was die Anzeige braucht. winner/turn: 0 Gastgeber, 1 Gast; side: 0 zieht zuerst.
  view() {
    const a = this.mine, b = this.theirs;
    if (!a.game) return { waiting: true, result: null };
    const g = RULES[a.game], state = this.replay(a.game, a.moves, a.round);
    const playerOf = s => (s + a.round + 1) % 2; // gilt in beide Richtungen
    const same = b && b.round === a.round;
    let result = null, turn = -1;
    const run = a.run || null, theirRun = (same && b.run) || null;
    if (g.race) {
      const lost = g.sudden && run?.done && theirRun?.done && run.out !== theirRun.out;
      if (lost) result = { winner: run.out ? 1 - this.role : this.role, why: 'crash' };
      else if (run?.done && theirRun?.done) result = { winner: run.score === theirRun.score ? -1 : (run.score > theirRun.score) === (this.role === 0) ? 0 : 1, why: 'race' };
    } else {
      turn = playerOf(state.turn);
      result = g.result(state);
      if (result) result = { winner: result.winner < 0 ? -1 : playerOf(result.winner), why: result.why };
    }
    if (!result) {
      if (a.resign === a.round || (same && b.resign === a.round)) result = { winner: a.resign === a.round ? 1 - this.role : this.role, why: 'resign' };
      else if (same && a.draw === a.moves.length && b.draw === a.moves.length) result = { winner: -1, why: 'agreed' };
    }
    const score = [...a.score];
    if (result && result.winner >= 0) score[result.winner]++;
    let cup = null;
    if (a.cup) { const log = result ? [...a.cup.log, result.winner] : a.cup.log; cup = { n: a.cup.n, at: a.cup.log.length + 1, log, games: cupGames(this.code, a.cup), end: result ? cupEnd(a.cup, log) : null }; }
    return {
      cup, waiting: !b, race: !!g.race, state, result, score, round: a.round, moves: a.moves, run, theirRun,
      side: playerOf(this.role), turn,
      myTurn: !!b && !result && turn === this.role,
      drawOffered: !!same && !result && b.draw === a.moves.length && a.draw !== a.moves.length,
      drawAsked: !result && a.draw === a.moves.length,
      nextAsked: a.next === a.round + 1, nextOffered: !!same && b.next === a.round + 1,
    };
  }

  commit() { this.bump(); this.merge(); this.push(); this.onChange(this); }
  play(move) {
    const v = this.view();
    if (!v.myTurn || !RULES[this.game].apply(v.state, move)) return false;
    this.mine.moves = [...this.mine.moves, move];
    this.commit();
    return true;
  }
  // Wettlauf-Spiele: bereit melden, Punkte laufend mitteilen, fertig melden
  ready4run() { if (!this.mine.run) { this.mine.run = { ready: true, started: false, score: 0, done: false }; this.commit(); } }
  report(score, done = false) {
    const r = this.mine.run;
    if (!r || r.done) return;
    this.mine.run = { ...r, started: true, score, done, out: done };
    // Zwischenstände höchstens zweimal pro Sekunde senden
    if (done || Date.now() - (this.told || 0) > 500) { this.told = Date.now(); this.commit(); }
  }
  // Der Chat steckt im eigenen Stand, darum geht keine Nachricht verloren.
  say(text) {
    const t = [...String(text).replace(/\s+/g, ' ').trim()].slice(0, CHAT_MAX / 2).join('');
    if (!t || this.closed) return false;
    const old = this.mine.chat || [];
    this.mine.chat = [...old, { n: (old.at(-1)?.n || 0) + 1, t }].slice(-KEEP);
    this.talk = [...this.talk, { me: true, t }].slice(-60);
    this.commit();
    return true;
  }
  resign() { if (!this.view().result) { this.mine.resign = this.mine.round; this.commit(); } }
  offerDraw() { if (!this.view().result) { this.mine.draw = this.mine.moves.length; this.commit(); } }
  nextRound() { if (this.view().result) { this.mine.next = this.mine.round + 1; this.commit(); } }

  // leave = Partie endgültig beendet, der andere erfährt es sofort
  async close({ erase = false } = {}) {
    if (this.key && !this.closed && !this.error) {
      await this.pulse(true, erase);
      if (erase) for (const t of [this.at.state, this.at.face]) this.net.publish(t, EMPTY, true);
    }
    this.closed = true;
    clearInterval(this.beat); this.peer?.drop();
    if (this.at) for (const t of [this.at.state, this.at.face]) this.net.forget(t);
    for (const s of this.subsList || []) this.net.unsubscribe(s);
  }
}

// Gleiche Schnittstelle wie Room, aber der Gegner ist der Bot auf diesem Handy.
export const LEVELS = ['Einfach', 'Mittel', 'Schwer'];
let worker = null, jobs = new Map(), jobId = 0;
export async function ask(game, state, level) {
  const inline = async () => (await import('./rules/index.js')).RULES[game].bot(state, level, Math.random);
  if (typeof Worker === 'undefined') return inline();
  try {
    if (!worker) {
      worker = new Worker(new URL('./bot.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => { const j = jobs.get(data.id); jobs.delete(data.id); if (data.error) j?.reject(new Error(data.error)); else j?.resolve(data.move); };
      worker.onerror = () => { worker = null; for (const j of jobs.values()) j.reject(new Error('worker')); jobs.clear(); };
    }
    return await new Promise((resolve, reject) => { const id = ++jobId; jobs.set(id, { resolve, reject }); worker.postMessage({ id, game, state, level }); });
  } catch { return inline(); }
}

export class BotRoom extends Room {
  static start(game, name, level, opts) {
    const base = { v: PROTO, game, round: 1, moves: [], score: [0, 0], seq: 1 };
    const room = new BotRoom({ code: newCode(), role: 0, mine: { ...base, pid: 'ich', name }, theirs: { ...base, pid: 'bot', name: 'Bot' } }, opts);
    room.level = level;
    return room;
  }
  bot = true;
  async connect() {}
  async push() {}
  async pulse() {}
  get opponentHere() { return true; }
  // Wird aufgerufen, sobald alle Animationen fertig sind.
  async think(wait = 550) {
    const v = this.view(), { round } = this.mine, n = v.moves.length;
    if (this.busy || v.race || v.result || v.turn !== 1) return;
    this.busy = true;
    const [move] = await Promise.all([ask(this.game, v.state, this.level), new Promise(r => setTimeout(r, wait))]);
    this.busy = false;
    if (this.closed || this.view().result || this.mine.round !== round || this.mine.moves.length !== n) return;
    this.mine.moves = [...this.mine.moves, move];
    this.onChange(this);
  }
  commit() {
    // Ich bin gescheitert: Der Bot gewinnt sofort.
    if (RULES[this.game].sudden && this.mine.run?.out && this.theirs.run && !this.theirs.run.done) { clearInterval(this.runner); this.theirs.run = { ...this.theirs.run, done: true, out: false }; }
    this.onChange(this);
  }
  ready4run() { this.botScore = undefined; this.theirs.run = { ready: true, started: true, score: 0, done: false }; super.ready4run(); }
  beginRun() {
    const goal = this.goal = RULES[this.game].bot(this.level, Math.random), from = Date.now(), { round } = this.mine;
    clearInterval(this.runner);
    this.runner = setInterval(() => {
      const k = Math.min(1, (Date.now() - from) / 1000 / (goal.time + (RULES[this.game].sudden ? 9 : 0))); // sudden: die Anzeige meldet den Absturz mit botOut
      if (this.closed || this.mine.round !== round) return clearInterval(this.runner);
      this.theirs.run = { ready: true, started: true, score: RULES[this.game].sudden ? this.botScore ?? (this.mine.run?.score || 0) : Math.round(goal.score * k), done: k === 1, out: k === 1 };
      this.settle();
      if (k === 1) clearInterval(this.runner);
      this.onChange(this);
    }, 400);
  }
  botOut(score) {
    if (this.closed || !this.theirs.run || this.theirs.run.done) return;
    clearInterval(this.runner);
    this.theirs.run = { ...this.theirs.run, score, done: true, out: true };
    this.settle(); this.onChange(this);
  }
  nextRound() {
    if (!this.view().result) return;
    this.advance();
    Object.assign(this.theirs, { round: this.mine.round, run: null });
    this.onChange(this);
  }
  async close() { this.closed = true; clearInterval(this.runner); }
}
