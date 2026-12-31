// Runde zu dritt oder viert (Letzte Karte, Ludo, Memory, Kästchen), online oder nur mit Bots.
// Der Gastgeber führt den Spielstand. Die anderen melden ihm ihre Züge und übernehmen seinen Stand.
// Leere Plätze und Spieler, die weg sind, spielt ein Bot auf dem Handy des Gastgebers.
import { ask, LEVELS, newCode, newId, PROTO, Room, secrets } from './room.js';
import { RULES } from './rules/index.js';
import { goodFace } from './profile.js';

export const GROUP = ['cards', 'ludo', 'memory', 'boxes'], MAXSIZE = 4;
const BEAT = 4000, GONE = 21000, TAKE = 40000;
const goodName = n => typeof n === 'string' && n.length > 0 && n.length <= 40;
const goodSeats = (s, n) => Array.isArray(s) && s.length > 0 && s.length <= n && s.every(x => x && typeof x.pid === 'string' && goodName(x.name));

export class GroupRoom extends Room {
  static host(game, name, size, opts) {
    const pid = newId();
    return new GroupRoom({ code: newCode(), role: 0, theirs: null, mine: { v: PROTO, pid, name, game, group: size, seq: Date.now(), round: 1, moves: [], score: Array(size).fill(0), seats: [{ pid, name }], auto: [], on: false } }, opts);
  }
  static join(code, name, opts) {
    return new GroupRoom({ code, role: -1, theirs: null, mine: { v: PROTO, pid: newId(), name, game: null, group: 0, flex: true, seq: Date.now(), round: 1, moves: [], score: [], seats: [], auto: [], on: false } }, opts);
  }
  static solo(game, name, size, level, opts) {
    const r = GroupRoom.host(game, name, size, opts); r.bot = true; r.level = level; r.fill(); return r;
  }
  toJSON() { return { code: this.code, role: this.role, mine: this.mine, theirs: null, talk: this.talk, heardOf: this.heardOf, level: this.level }; }

  async connect() {
    this.seenAt = {}; this.seqs = {}; this.heardOf ||= {}; this.level ??= 1;
    await null; // solo() setzt erst nach dem Konstruktor, dass alles offline ist
    if (this.bot) return;
    const { topic, key } = await secrets(this.code); if (this.closed) return;
    this.key = key; const { pid } = this.mine;
    this.at = { state: this.role === 0 ? `${topic}/h/s` : `${topic}/m/${pid}`, live: `${topic}/p/${pid}`, face: `${topic}/f/${pid}` };
    this.subsList = ['h', 'm', 'p', 'f'].map(k => `${topic}/${k}/+`);
    let line = Promise.resolve();
    for (const s of this.subsList) this.net.subscribe(s, (t, p) => { line = line.then(() => this.receive(t, p)).catch(() => {}); });
    if (this.role === 0 || this.mine.game) await this.push();
    this.sendFace(); this.beat = setInterval(() => this.pulse(), BEAT); this.pulse();
  }
  get host() { return this.role === 0; }
  get left() { return this.mine.group - this.mine.seats.length; }
  here(p) { const s = this.mine.seats[p]; return !!s && (s.bot || p === this.role || this.bot || Date.now() - (this.seenAt[s.pid] || 0) < GONE); }
  isBot(p) { return !!this.mine.seats[p]?.bot || this.mine.auto.includes(p); }
  faceOf(p) { return this.faces[this.mine.seats[p]?.pid] || ''; }
  get rtt() { return 0; }

  async pulse(bye = false, left = false) {
    if (!this.key || this.error || this.closed) return;
    const p = await this.seal({ pid: this.mine.pid, bye, left, r: this.mine.round, m: this.mine.moves.length, on: this.mine.on, sq: this.host ? this.mine.seq : 0 });
    if (!this.closed) this.net.publish(this.at.live, p);
    if (!bye) { this.watch(); this.onChange(this); }
  }
  // Gastgeber: Wer lange weg ist, dessen Zug macht der Bot. Kommt er zurück, spielt er selbst weiter.
  watch() {
    if (!this.host || !this.mine.on) return;
    const auto = this.mine.seats.flatMap((s, p) => (p && !s.bot && Date.now() - (this.seenAt[s.pid] || this.since || (this.since = Date.now())) > TAKE ? [p] : []));
    if (auto.join() !== this.mine.auto.join()) { this.mine.auto = auto; this.bump(); this.push(); }
  }
  take(r, kind) {
    if (r.pid === this.mine.pid) return;
    if (kind === 'f') {
      if (Object.keys(this.faces).length > 8 || Object.keys(this.cards).length > 8) return;
      if (goodFace(r.face)) this.faces[r.pid] = r.face;
      if (typeof r.card === 'string' && r.card.length < 100) this.cards[r.pid] = r.card;
      return this.onChange(this);
    }
    if (kind === 'p') return this.live(r);
    if (r.v !== PROTO) { if (kind === 'h') { this.error = 'version'; this.onChange(this); } return; }
    if (!this.valid(r) || r.seq <= (this.seqs[r.pid] || 0)) return;
    this.seqs[r.pid] = r.seq; this.seenAt[r.pid] ||= Date.now();
    if (kind === 'h' && !this.host) this.follow(r); else if (this.host && kind === 'm') this.accept(r); else if (kind === 'm') this.grow(r);
    this.hear(r); this.onChange(this);
  }
  live(r) {
    const p = this.mine.seats.findIndex(s => s.pid === r.pid); if (p < 0) return;
    const was = this.here(p); this.seenAt[r.pid] = r.bye ? 1 : Date.now();
    if (r.left) {
      if (!this.host) { if (!p) this.gone = true; }
      else if (!this.mine.on) { this.mine.seats = this.mine.seats.filter(s => s.pid !== r.pid); this.bump(); this.push(); }
      else { this.mine.seats = this.mine.seats.map(s => (s.pid === r.pid ? { ...s, bot: true } : s)); this.bump(); this.push(); }
      return this.onChange(this);
    }
    if (this.host) { if (!was) this.sendFace(); if (this.mine.auto.includes(p)) this.watch(); if (r.on !== this.mine.on || r.r !== this.mine.round || r.m < this.mine.moves.length) this.push(); }
    else if (!p && r.r === this.mine.round && r.m < this.mine.moves.length) this.push(); // Mein Zug kam nicht an
    this.onChange(this);
  }
  hear(r) {
    if (!Array.isArray(r.chat)) return;
    for (const m of r.chat) if (m.n > (this.heardOf[r.pid] || 0)) { this.heardOf[r.pid] = m.n; this.talk = [...this.talk, { me: false, t: m.t, who: r.name }].slice(-60); this.onChat?.(m.t, r.name); }
  }
  valid(r) {
    return GROUP.includes(r.game) && [3, 4].includes(r.group) && (!this.mine.game || (r.game === this.mine.game && (r.group === this.mine.group || !this.mine.on))) && Array.isArray(r.moves) && Number.isInteger(r.round) && r.round > 0 && Number.isFinite(r.seq) && goodName(r.name)
      && Array.isArray(r.score) && r.score.length === r.group && r.score.every(Number.isFinite) && goodSeats(r.seats, r.group) && Array.isArray(r.auto) && r.auto.every(Number.isInteger) && typeof r.on === 'boolean'
      && (r.chat === undefined || (Array.isArray(r.chat) && r.chat.length < 20 && r.chat.every(m => m && Number.isInteger(m.n) && typeof m.t === 'string' && m.t.length < 150)));
  }
  // Prüft Züge, ohne den gemerkten Stand zu verlieren
  legal(moves, round) { const { cache } = this, ok = this.replay(this.mine.game, moves, round) !== null; if (!ok) this.cache = cache; return ok; }
  grow(r) {
    const a = this.mine;
    if (r.round !== a.round || r.moves.length <= a.moves.length || !a.moves.every((m, i) => m === r.moves[i]) || !this.legal(r.moves, a.round)) return false;
    a.moves = [...r.moves]; this.bump(); return true;
  }
  accept(r) {
    const a = this.mine, p = a.seats.findIndex(s => s.pid === r.pid);
    if (p < 0) { if (a.on || !this.left) return this.push(); if (r.group && r.group !== a.group) return this.push(); a.seats = [...a.seats, { pid: r.pid, name: r.name, flex: r.flex === true }]; this.seenAt[r.pid] = Date.now(); this.sendFace(); if (!this.left) this.begin(); this.bump(); return this.push(); }
    if (this.grow(r)) this.push(); else if (r.round < a.round || r.moves.length < a.moves.length) return; else if (r.round === a.round && r.moves.some((m, i) => m !== a.moves[i])) this.push();
  }
  follow(r) {
    const a = this.mine, first = !a.game; if (first) a.game = r.game; if (first || !a.on) a.group = r.group;
    const p = r.seats.findIndex(s => s.pid === a.pid);
    if (p < 0 && (r.on || r.seats.length >= r.group)) { this.error = 'full'; return; }
    Object.assign(a, { seats: r.seats, auto: r.auto, on: r.on, score: [...r.score] }); this.role = p;
    const ahead = r.round === a.round && a.moves.length > r.moves.length && r.moves.every((m, i) => m === a.moves[i]);
    if (!ahead && (r.round !== a.round || r.moves.length !== a.moves.length || r.moves.some((m, i) => m !== a.moves[i]))) {
      const old = [a.round, a.moves]; a.round = r.round; a.moves = [...r.moves]; if (!this.legal(a.moves, a.round)) [a.round, a.moves] = old;
    }
    if (first) { this.bump(); this.push(); this.sendFace(); this.pulse(); }
  }
  begin() { this.mine.on = true; this.since = Date.now(); }
  // Runde für vier, aber nur drei sind da: zu dritt starten. Handys mit älterer App (ohne flex) verstehen das nicht.
  get canShrink() { const a = this.mine; return this.host && !a.on && a.group === 4 && a.seats.length === 3 && a.seats.every((s, p) => !p || s.flex); }
  shrink() { if (!this.canShrink) return; Object.assign(this.mine, { group: 3, score: [0, 0, 0] }); this.begin(); this.commit(); }
  // Freie Plätze bekommen Bots, dann geht es los
  fill() {
    const a = this.mine; if (!this.host || a.on) return; let k = 0;
    while (a.seats.length < a.group) a.seats = [...a.seats, { pid: `bot${k}`, name: `Bot ${++k}`, bot: true }];
    this.begin(); this.commit();
  }
  view() {
    const a = this.mine; if (!a.game || !a.on) return { waiting: true, result: null, group: a.group, moves: [], round: a.round };
    const n = a.group, g = RULES[a.game], state = this.replay(a.game, a.moves, a.round), playerOf = s => (s + a.round - 1) % n;
    let result = g.result(state); if (result) result = result.winner < 0 ? { winner: -1, why: result.why, tied: result.tied.map(playerOf) } : { winner: playerOf(result.winner), why: result.why };
    const turn = playerOf(state.turn), score = a.score.map((v, i) => v + (result?.winner === i ? 1 : 0));
    return { group: n, cup: null, waiting: false, race: false, state, result, score, round: a.round, moves: a.moves, run: null, theirRun: null, side: this.sideOf(this.role), turn, myTurn: !result && turn === this.role };
  }
  sideOf(p) { const n = this.mine.group; return ((p - this.mine.round + 1) % n + n) % n; }
  commit() { this.bump(); this.push(); this.onChange(this); }
  async push() { if (!this.bot && (this.host || this.mine.game)) await super.push(); }
  async sendFace() { if (!this.bot) await super.sendFace(); }
  // Bots am Zug: rechnet nur der Gastgeber
  async think(ms = 550) {
    if (!this.host || this.busy) return; const v = this.view(); if (v.waiting || v.result || !this.isBot(v.turn)) return;
    this.busy = true; const { round } = this.mine, n = v.moves.length;
    try {
      const [move] = await Promise.all([ask(this.mine.game, v.state, this.level), new Promise(r => setTimeout(r, ms))]);
      if (this.closed || this.mine.round !== round || this.mine.moves.length !== n || !this.isBot(v.turn)) return;
      this.mine.moves = [...this.mine.moves, move];
    } finally { this.busy = false; }
    this.commit();
  }
  nextRound() {
    const { result, score } = this.view(); if (!result || !this.host) return;
    Object.assign(this.mine, { round: this.mine.round + 1, moves: [], score }); this.commit();
  }
  resign() {}
  offerDraw() {}
  async tell() {}
  async close(o) { if (this.bot) { this.closed = true; return; } await super.close(o); }
}
export { LEVELS };
