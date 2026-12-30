import { net } from './net.js';
import { BotRoom, LEVELS, Room, cleanCode, CODE_LENGTH } from './room.js';
import { GAMES, VIEWS } from './games.js';
import { RULES } from './rules/index.js';
import { nextTo, wait } from './views/kit.js';

const VERSION = 'sr-v2.0.0'; // muss zu sw.js passen
const KEY = 'spielrunde.v1';
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const line = d => `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  back: line('M15 5l-7 7 7 7'), gear: line('M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5'),
  next: line('M9 5l7 7-7 7'), share: line('M12 15V4M8 7.500 12 4l4 3.500M6 12v7h12v-7'),
};

let db = { name: '', level: 0, room: null };
try { const old = JSON.parse(localStorage.getItem(KEY)); db = { ...db, name: old?.name || '', level: old?.level || 0, room: old?.room || null }; } catch { /* erster Start */ }
const app = $('#app');
let open = null, screen = 'home', table = null, drawn = '';

// Nur die laufende Online-Partie wird gemerkt, falls das Handy die App im Hintergrund beendet.
function save() {
  db.room = open && !open.bot && !open.error && !open.gone ? open.toJSON() : null;
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Speicher ist voll'); }
}
function changed(room) {
  if (open !== room) return;
  save(); paintRoom();
}

// ---------- Kleine Helfer ----------
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.append(t);
  setTimeout(() => t.remove(), 2800);
}
function sheet(html) {
  $('dialog')?.remove();
  const d = document.createElement('dialog');
  d.innerHTML = `<div class="sheet">${html}</div>`;
  document.body.append(d);
  d.onclose = () => d.remove();
  d.onclick = e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); };
  d.showModal();
  return d;
}
function confirmSheet(title, text, yes, action) {
  const d = sheet(`<h2>${title}</h2><p>${text}</p><button class="btn danger" data-yes>${yes}</button><button class="btn quiet" data-close>Abbrechen</button>`);
  $('[data-yes]', d).onclick = () => { d.close(); action(); };
}

// ---------- Startseite ----------
function home() {
  screen = 'home'; open = null; drawn = ''; table?.destroy(); table = null;
  app.innerHTML = `<div class="screen">
    <header class="top"><h1>${[...'Spielrunde'].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</h1><button class="round" data-settings aria-label="Einstellungen">${ICON.gear}</button></header>
    <button class="btn join" data-join>Code eingeben</button>
    <section class="games">${GAMES.map((g, i) => `<button class="game" data-game="${g.id}" style="--i:${i};--c:${g.color}"><span class="pic">${g.pic}</span><b>${g.name}</b></button>`).join('')}</section></div>`;
  $('h1').setAttribute('aria-label', 'Spielrunde');
  app.querySelectorAll('[data-game]').forEach(b => { b.onclick = () => gameSheet(GAMES.find(g => g.id === b.dataset.game)); });
  $('[data-join]').onclick = () => withName(joinSheet);
  $('[data-settings]').onclick = settings;
}
function gameSheet(g) {
  const d = sheet(`<div class="ghead" style="--c:${g.color}"><span class="pic">${g.pic}</span><div><h2>${g.name}</h2><p>${g.how}</p></div></div>
    <div class="levels" role="radiogroup" aria-label="Stärke des Bots" style="--l:${db.level}">${LEVELS.map((l, i) => `<button role="radio" aria-checked="${i === db.level}" data-l="${i}">${l}</button>`).join('')}</div>
    <button class="btn" data-bot>Alleine gegen den Bot</button><button class="btn blue" data-online>Online gegen einen Freund</button><button class="btn quiet" data-close>Zurück</button>`);
  d.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => { db.level = Number(b.dataset.l); save(); $('.levels', d).style.setProperty('--l', db.level); d.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-checked', x === b)); }; });
  $('[data-bot]', d).onclick = () => { d.close(); show(BotRoom.start(g.id, db.name || 'Du', db.level, { onChange: changed })); };
  $('[data-online]', d).onclick = () => { d.close(); withName(() => show(Room.host(g.id, db.name, { onChange: changed }))); };
}

function nameSheet(done) {
  const d = sheet(`<form method="dialog"><h2>Wie heißt du?</h2><p>Diesen Namen sieht dein Gegner.</p><input name="n" maxlength="16" autocomplete="given-name" aria-label="Dein Name" required value="${esc(db.name)}"><button class="btn">Weiter</button></form>`);
  $('form', d).onsubmit = e => {
    e.preventDefault();
    const n = d.querySelector('input').value.trim();
    if (!n) return;
    db.name = n; save(); d.close(); done?.();
  };
  $('input', d).focus();
}
const withName = done => (db.name ? done() : nameSheet(done));

function joinSheet() {
  const d = sheet(`<form method="dialog"><h2>Code eingeben</h2><p>${CODE_LENGTH} Zeichen, die auf dem Handy deines Freundes stehen.</p>
    <input class="code" name="c" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" aria-label="Code" placeholder="ABC234">
    <p class="err" role="alert"></p><button class="btn">Mitspielen</button><button type="button" class="btn quiet" data-close>Abbrechen</button></form>`);
  const input = $('input', d), err = $('.err', d), btn = $('.btn', d);
  let trying = null, timer = 0;
  const stop = msg => { clearTimeout(timer); trying?.close(); trying = null; btn.disabled = false; btn.textContent = 'Mitspielen'; if (msg) err.textContent = msg; };
  input.oninput = () => { err.textContent = ''; input.value = cleanCode(input.value); };
  input.focus();
  d.addEventListener('close', () => stop());
  $('form', d).onsubmit = e => {
    e.preventDefault();
    if (trying) return;
    const code = cleanCode(input.value);
    if (code.length < CODE_LENGTH) { err.textContent = `Der Code hat ${CODE_LENGTH} Zeichen.`; return; }
    btn.disabled = true; btn.textContent = 'Suche Spiel'; err.textContent = '';
    trying = Room.join(code, db.name, { onChange: r => {
      if (trying !== r) return changed(r);
      if (r.error) return stop(errorText(r));
      if (!r.theirs) return;
      trying = null; clearTimeout(timer);
      d.close(); show(r);
    } });
    timer = setTimeout(() => stop(net.online ? 'Kein Spiel mit diesem Code gefunden. Vergleiche ihn noch einmal.' : 'Keine Internetverbindung.'), 12000);
  };
}

// ---------- Spiel ----------
const errorText = r => (r.error === 'full' ? 'Bei diesem Spiel sind schon zwei Spieler dabei.' : 'Ihr habt verschiedene App-Versionen. Sucht beide in den Einstellungen nach Updates.');
const WHY = { mate: 'Schachmatt', four: 'Vier in einer Reihe', three: 'Drei in einer Reihe', full: 'Das Brett ist voll', stalemate: 'Patt', material: 'Zu wenig Figuren zum Mattsetzen', repeat: 'Dreimal dieselbe Stellung', fifty: '50 Züge ohne Schlagen', agreed: 'Ihr habt euch geeinigt',
  pairs: '* mehr Paare', stones: '* mehr Steine im Speicher', home: 'Alle Figuren im Ziel', zero: 'Genau auf null', cups: 'Alle Becher getroffen', nail: 'Der Nagel ist versenkt', points: '* mehr Punkte', pins: '* mehr Punkte', coins: 'Alle eigenen Steine versenkt', strokes: '* weniger Schläge gebraucht', fell: 'Der Turm ist umgekippt', tower: 'Der Turm hält', race: '* das bessere Ergebnis' };
function resultText(r, v) {
  const won = v.result.winner === r.role, draw = v.result.winner < 0;
  const why = v.result.why === 'resign' ? (won ? `${r.theirs.name} hat aufgegeben` : 'Du hast aufgegeben') : draw && !['stalemate', 'material', 'repeat', 'fifty', 'agreed', 'full', 'tower'].includes(v.result.why) ? 'Gleichstand' : WHY[v.result.why].replace('*', won ? 'Du hast' : r.bot ? 'Der Bot hat' : `${r.theirs.name} hat`);
  return [draw ? 'Unentschieden' : won ? 'Du hast gewonnen!' : 'Du hast verloren', why];
}

function show(room) {
  if (screen === 'home') history.pushState({ room: 1 }, '');
  screen = 'room'; open = room; drawn = '';
  save(); paintRoom(); scrollTo(0, 0);
}
const running = () => open && !open.bot && !open.gone && open.theirs && !open.view().result;
function leave() {
  const r = open; open = null; save();
  r?.close({ erase: true });
  if (history.state?.room) { quiet = true; history.back(); }
  home();
}
const askLeave = () => (running() ? confirmSheet('Spiel verlassen?', 'Die Partie ist dann für euch beide beendet.', 'Verlassen', leave) : leave());
let quiet = false;
addEventListener('popstate', () => {
  if (quiet) { quiet = false; return; }
  $('dialog')?.close();
  if (!open) return;
  if (running()) { history.pushState({ room: 1 }, ''); askLeave(); } else leave();
});

// Spielt neue Züge nacheinander als Animation ab und gibt danach die Eingabe frei.
class Table {
  constructor(room, el) {
    const v = room.view();
    Object.assign(this, { room, el, round: v.round, side: v.side, race: v.race, shown: v.moves.length, busy: false, live: true, key: '' });
    this.view = VIEWS[room.game](el, { side: v.side, play: m => room.play(m) });
    if (!v.race) this.view.show(v.state);
  }
  get state() { return this.room.states[Math.min(this.shown, this.room.states.length - 1)]; }
  get settled() { return !this.busy && this.shown >= this.room.mine.moves.length; }
  async sync() {
    if (this.busy || !this.live || this.race) return;
    const { room, view } = this, rules = RULES[room.game];
    if (this.shown < room.mine.moves.length) {
      this.busy = true; this.key = '';
      while (this.live && room.mine.round === this.round && this.shown < room.mine.moves.length) {
        const all = room.states, left = all.length - 1 - this.shown;
        if (left > 8) { this.shown = all.length - 1; view.show(all[this.shown]); break; }
        const prev = all[this.shown], next = all[this.shown + 1];
        view.turn(prev, false); paintHud();
        await view.move(prev, room.mine.moves[this.shown], next, prev.turn === this.side, rules);
        this.shown++;
      }
      this.busy = false;
      if (!this.live) return;
      return paintRoom();
    }
    const v = room.view(), key = `${v.moves.length}:${v.myTurn}`;
    if (key !== this.key) { this.key = key; view.turn(v.state, v.myTurn); }
    if (room.bot) room.think(room.game === 'pong' ? 0 : room.game === 'ludo' ? 220 : 550);
  }
  // Wettlauf: Countdown, wenn beide bereit sind
  async race2() {
    const { room } = this, v = room.view();
    if (this.begun || !v.run?.ready || v.run.done || !v.theirRun?.ready) return;
    this.begun = true;
    this.el.innerHTML = '<div class="count"></div>';
    for (const n of ['3', '2', '1', 'Los!']) { const c = $('.count', this.el); if (!this.live || !c) return; c.textContent = n; nextTo(c, 'in'); await wait(n === 'Los!' ? 500 : 800); }
    if (!this.live || room.view().result) return;
    room.report(0); room.beginRun?.();
    this.view.run(room.seed(), n => room.report(n), n => room.report(n, true));
  }
  destroy() { this.live = false; (this.view.destroy || this.view.stop)?.(); }
}

function player(r, v, g, p) {
  const side = p === r.role ? v.side : 1 - v.side, me = p === r.role, rules = RULES[r.game];
  const run = me ? v.run : v.theirRun;
  const note = v.race ? (run ? `${run.score} ${run.score === 1 ? rules.one : rules.unit}${run.done ? ', fertig' : ''}` : '') : rules.tally ? rules.tally(table.state, side) : g.sides[side];
  const away = !me && !r.bot && !r.opponentHere ? '<em>nicht da</em>' : '';
  return `<i class="chip" style="background:${g.chips[side]}"></i><b>${esc(me ? r.mine.name : r.bot ? `Bot (${LEVELS[r.level]})` : r.theirs.name)}</b><small>${note}</small>${away}`;
}
const put = (el, html) => { if (el && el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; return true; } return false; };
function paintHud() {
  const r = open; if (!r || !table || !$('#them')) return;
  const v = r.view(), g = GAMES.find(x => x.id === r.game), done = v.result && (table.settled || v.result.why === 'resign');
  const turn = v.race || done ? -1 : table.state.turn === v.side ? r.role : 1 - r.role;
  for (const [id, p] of [['#them', 1 - r.role], ['#me', r.role]]) {
    const el = $(id); put($('.pl', el), player(r, v, g, p)); el.classList.toggle('turn', turn === p);
    const wins = done ? v.score[p] : r.mine.score[p]; if (put($('strong', el), String(wins)) && wins) nextTo($('strong', el), 'bump');
  }
  const name = esc(r.bot ? 'Der Bot' : r.theirs.name);
  let text = '';
  if (r.error) text = errorText(r);
  else if (done) text = resultText(r, v).map(esc).join('<small>') + '</small>';
  else if (r.gone) text = `${name} hat das Spiel verlassen`;
  else if (!r.bot && !net.online) text = 'Keine Verbindung<small>Einen Moment bitte.</small>';
  else if (v.race) text = !v.run ? g.how : v.run.done ? `Fertig!<small>${name} spielt noch</small>` : !v.theirRun ? `Warte auf ${name}` : '';
  else if (v.drawOffered) text = `${name} bietet Unentschieden an`;
  else if ((table.busy && turn === r.role) || (r.game === 'pong' && table.state.ball)) text = ''; // beim Ballwechsel kein Text
  else text = turn === r.role ? 'Du bist dran' : r.bot ? '<span class="dots">Der Bot überlegt<i></i><i></i><i></i></span>' : `${name} ist dran${v.drawAsked ? '<small>Unentschieden angeboten</small>' : ''}`;
  const status = $('#status');
  if (put(status, text)) nextTo(status, 'in');
  const won = done && v.result.winner === r.role;
  status.classList.toggle('won', !!won);
  if (done && !table.party) { table.party = true; $('.table').classList.add(won ? 'winner' : v.result.winner < 0 ? 'even' : 'loser'); }
  const acts = r.gone ? '<button class="btn" data-a="home">Zur Startseite</button>'
    : done ? (v.nextAsked ? `<p class="pulse">Warte auf ${name}</p>` : `<button class="btn" data-a="next">${r.bot ? 'Nochmal' : v.nextOffered ? 'Revanche annehmen' : 'Revanche'}</button>`)
      : v.race ? (v.run ? '' : '<button class="btn" data-a="ready">Bereit</button>')
        : (v.drawOffered ? '<button class="btn" data-a="draw">Annehmen</button>' : r.game === 'chess' && !r.bot && !v.drawAsked ? '<button class="btn quiet" data-a="draw">Unentschieden anbieten</button>' : '') + '<button class="btn quiet" data-a="resign">Aufgeben</button>';
  const box = $('#actions'); put(box, acts);
  box.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'next') r.nextRound(); if (a === 'draw') r.offerDraw(); if (a === 'ready') r.ready4run(); if (a === 'home') leave();
    if (a === 'resign') confirmSheet('Aufgeben?', `Dann gewinnt ${r.bot ? 'der Bot' : name} diese Runde.`, 'Aufgeben', () => r.resign());
  };
}
function paintRoom() {
  const r = open, v = r.view(), g = GAMES.find(x => x.id === r.game), head = `<header class="top"><button class="round" data-back aria-label="Zurück">${ICON.back}</button><h1>${g.name}</h1><span class="round ghost"></span></header>`;
  if (v.waiting) {
    if (drawn !== 'wait') {
      app.innerHTML = `<div class="screen">${head}<section class="lobby"><p>Sag deinem Freund diesen Code:</p><div class="bigcode" aria-label="${r.code.split('').join(' ')}">${r.code.split('').map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</div>
        <button class="btn" data-share>${ICON.share}Code verschicken</button><div class="radar"><span class="pic">${g.pic}</span></div><p class="pulse">Warte auf deinen Freund</p><p class="hint">Er öffnet Spielrunde, tippt auf „Code eingeben“ und schreibt den Code ab. Dann geht es sofort los.</p><p class="net" role="status"></p></section></div>`;
      $('[data-back]').onclick = askLeave; $('[data-share]').onclick = () => share(r); drawn = 'wait';
    }
    $('.net').textContent = net.online ? '' : 'Verbindung wird aufgebaut';
    return;
  }
  const key = `play:${v.round}`;
  if (drawn !== key) {
    table?.destroy(); table = null;
    app.innerHTML = `<div class="screen">${head}<section class="table" data-g="${r.game}"><div class="who" id="them"><div class="pl"></div><strong aria-label="Siege"></strong></div><div id="board"></div><div class="who" id="me"><div class="pl"></div><strong aria-label="Siege"></strong></div><p id="status" role="status"></p><div id="actions"></div></section>
      <div class="versus" aria-hidden="true"><b>${esc(r.mine.name)}</b><i>gegen</i><b>${esc(r.bot ? 'Bot' : r.theirs.name)}</b></div></div>`;
    $('[data-back]').onclick = askLeave; const vs = $('.versus'); setTimeout(() => vs.remove(), 1500);
    drawn = key; table = new Table(r, $('#board'));
    if (v.race) $('#board').innerHTML = `<div class="poster" style="--c:${g.color}"><span class="pic">${g.pic}</span></div>`;
  }
  paintHud();
  if (v.race) table.race2(); else table.sync();
}

async function share(r) {
  const text = `Spiel mit mir ${GAMES.find(g => g.id === r.game).name} auf Spielrunde! Mein Code: ${r.code}`;
  const url = location.origin + location.pathname;
  try {
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Kopiert'); }
  } catch (e) { if (e.name !== 'AbortError') toast('Das hat nicht geklappt. Schreib den Code einfach ab.'); }
}

// ---------- Einstellungen ----------
function settings() {
  const d = sheet(`<h2>Einstellungen</h2>
    <button class="row" data-name><span>Dein Name<small>${esc(db.name) || 'Noch keiner'}</small></span>${ICON.next}</button>
    <button class="row" data-update><span>Nach Updates suchen<small>Version ${VERSION.slice(4)}</small></span>${ICON.next}</button>
    <p class="hint">Eure Züge und Namen gehen verschlüsselt über einen öffentlichen Vermittlungsdienst. Wer den Code kennt, kann sie lesen. Gib ihn nur deinem Mitspieler.</p>
    <button class="btn quiet" data-close>Schließen</button>`);
  $('[data-name]', d).onclick = () => nameSheet(() => toast('Gilt ab dem nächsten Spiel'));
  $('[data-update]', d).onclick = update;
}
async function update() {
  try {
    const txt = await (await fetch('sw.js?check=' + Date.now(), { cache: 'no-store' })).text();
    const latest = txt.match(/VERSION = '([^']+)'/)?.[1];
    if (!latest) throw new Error();
    if (latest === VERSION) return toast('Du hast die neueste Version');
    const d = sheet(`<h2>Update verfügbar</h2><p>Version ${latest.slice(4)} ist da.</p><button class="btn" data-go>Jetzt aktualisieren</button><button class="btn quiet" data-close>Später</button>`);
    $('[data-go]', d).onclick = async () => {
      await Promise.all((await caches.keys()).filter(k => k.startsWith('sr-')).map(k => caches.delete(k)));
      location.reload();
    };
  } catch { toast('Keine Verbindung. Versuch es später noch einmal.'); }
}

net.listeners.add(() => { if (open) paintRoom(); });
setInterval(() => { if (open) paintRoom(); }, 5000);
document.body.insertAdjacentHTML('afterbegin', `<div class="sky" aria-hidden="true">${Array.from({ length: 9 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>`);
const kept = db.room;
history.replaceState(null, '');
home();
if (kept) { try { show(new Room(kept, { onChange: changed })); } catch { home(); } }
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
