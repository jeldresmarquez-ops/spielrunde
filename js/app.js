import { net } from './net.js';
import { BotRoom, LEVELS, Room, cleanCode, CODE_LENGTH } from './room.js';
import { GAMES, VIEWS } from './games.js';
import { RULES } from './rules/index.js';
import { nextTo, wait } from './views/kit.js';
import { avatar, esc, PLURAL, readPhoto, record, sum, WORDS } from './profile.js';

const VERSION = 'sr-v2.2.0'; // muss zu sw.js passen
const KEY = 'spielrunde.v1';
const $ = (s, el = document) => el.querySelector(s);
const line = d => `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  back: line('M15 5l-7 7 7 7'), gear: line('M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5'),
  trophy: line('M8 4h8v6a4 4 0 0 1-8 0zM8 5.500H4.500C4.500 9 6 11 8.500 11M16 5.500h3.500C19.500 9 18 11 15.500 11M12 14v4M8 20h8'),
  flag: line('M6 21V4M6 5c4-2 7 2 12 0v9c-5 2-8-2-12 0'), half: line('M7 7l5 5-5 5M17 7l-5 5 5 5'), plus: line('M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14'),
  next: line('M9 5l7 7-7 7'), share: line('M12 15V4M8 7.500 12 4l4 3.500M6 12v7h12v-7'),
};

let db = { name: '', photo: '', joined: false, web: false, level: 0, room: null, tally: {}, log: [] };
try { const old = JSON.parse(localStorage.getItem(KEY)) || {}; for (const k in db) if (old[k] !== undefined && old[k] !== null) db[k] = old[k]; } catch { /* erster Start */ }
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
  if (!db.joined) return !db.web && !installed() && phone ? install() : welcome();
  screen = 'home'; open = null; drawn = ''; table?.destroy(); table = null;
  app.innerHTML = `<div class="screen">
    <header class="top"><h1>${[...'Spielrunde'].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</h1><nav><button class="round" data-stats aria-label="Bilanz">${ICON.trophy}</button><button class="round me" data-profile aria-label="Mein Profil">${avatar(db.name, db.photo)}</button></nav></header>
    <button class="btn join" data-join>Code eingeben</button>
    <section class="games">${GAMES.map((g, i) => `<button class="game" data-game="${g.id}" style="--i:${i};--c:${g.color}"><span class="pic">${g.pic}</span><b>${g.name}</b></button>`).join('')}</section></div>`;
  $('h1').setAttribute('aria-label', 'Spielrunde');
  app.querySelectorAll('[data-game]').forEach(b => { b.onclick = () => gameSheet(GAMES.find(g => g.id === b.dataset.game)); });
  $('[data-join]').onclick = joinSheet;
  $('[data-stats]').onclick = stats;
  $('[data-profile]').onclick = settings;
}
function gameSheet(g) {
  const d = sheet(`<div class="ghead" style="--c:${g.color}"><span class="pic">${g.pic}</span><div><h2>${g.name}</h2><p>${g.how}</p></div></div>
    <div class="levels" role="radiogroup" aria-label="Stärke des Bots" style="--l:${db.level}">${LEVELS.map((l, i) => `<button role="radio" aria-checked="${i === db.level}" data-l="${i}">${l}</button>`).join('')}</div>
    <button class="btn" data-bot>Alleine gegen den Bot</button><button class="btn blue" data-online>Online gegen einen Freund</button><button class="btn quiet" data-close>Zurück</button>`);
  d.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => { db.level = Number(b.dataset.l); save(); $('.levels', d).style.setProperty('--l', db.level); d.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-checked', x === b)); }; });
  $('[data-bot]', d).onclick = () => { d.close(); show(BotRoom.start(g.id, db.name, db.level, opts())); };
  $('[data-online]', d).onclick = () => { if (!navigator.onLine) return toast('Dafür brauchst du Internet. Gegen den Bot geht es auch ohne.'); d.close(); show(Room.host(g.id, db.name, opts())); };
}

const opts = () => ({ onChange: changed, photo: db.photo });

// ---------- Installieren ----------
const installed = () => navigator.standalone === true || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode:${m})`).matches);
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), phone = apple || /Android/.test(navigator.userAgent);
let prompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; if (screen === 'install') install(); });
addEventListener('appinstalled', () => { prompt = null; if (screen === 'install') install(true); else toast('Spielrunde ist installiert'); });
async function installNow() { const p = prompt; prompt = null; if (!p) return; await p.prompt(); if ((await p.userChoice).outcome !== 'accepted' && screen === 'install') install(); }
const STEPS = apple ? [['share', 'Tippe auf das Teilen-Zeichen. Es kann auch hinter den drei Punkten stecken.'], ['plus', 'Tippe auf „Zum Home-Bildschirm“.'], ['next', 'Tippe auf „Hinzufügen“ und öffne Spielrunde dort.']]
  : [['gear', 'Tippe oben rechts auf die drei Punkte.'], ['plus', 'Tippe auf „App installieren“ oder „Zum Startbildschirm“.'], ['next', 'Öffne Spielrunde von deinem Startbildschirm.']];
const steps = () => `<ol class="steps">${STEPS.map(([i, t]) => `<li><span>${ICON[i]}</span>${t}</li>`).join('')}</ol>`;
function install(done = false) {
  screen = 'install';
  app.innerHTML = `<div class="screen welcome install"><img src="icons/icon-192.png" alt=""><h2>${done ? 'Spielrunde ist installiert' : 'Spielrunde installieren'}</h2>
    <p>${done ? 'Öffne die App jetzt von deinem Startbildschirm.' : 'Dann hast du die App auf deinem Startbildschirm und kannst auch ohne Internet spielen.'}</p>
    ${done ? '' : prompt ? '<button class="btn" data-install>Jetzt installieren</button>' : steps()}<button class="link" data-web>Ohne Installieren weiter</button></div>`;
  $('[data-web]').onclick = () => { db.web = true; save(); home(); };
  if ($('[data-install]')) $('[data-install]').onclick = installNow;
}
function installSheet() { if (prompt) return installNow(); sheet(`<h2>App installieren</h2>${phone ? steps() : '<p>Klicke im Browser rechts in der Adresszeile auf das Installieren-Zeichen. In Chrome und Edge geht das.</p>'}<button class="btn quiet" data-close>Schließen</button>`); }

// ---------- Anmeldung und Profil ----------
const profileForm = (title, text, button) => `<form class="profile"><h2>${title}</h2><p>${text}</p>
  <label class="pick"><span data-face></span><input type="file" accept="image/*" aria-label="Foto aus der Galerie wählen"><em>Foto wählen</em></label><button type="button" class="link" data-nophoto>Foto entfernen</button>
  <input name="n" maxlength="16" autocomplete="nickname" aria-label="Dein Name im Spiel" placeholder="Dein Name im Spiel" value="${esc(db.name)}"><p class="err" role="alert"></p><button class="btn">${button}</button></form>`;
function wireProfile(el, done) {
  let photo = db.photo;
  const name = $('[name=n]', el), err = $('.err', el), file = $('[type=file]', el);
  const paint = () => { $('[data-face]', el).innerHTML = avatar(name.value || '?', photo); $('[data-nophoto]', el).hidden = !photo; $('.pick em', el).textContent = photo ? 'Foto ändern' : 'Foto wählen'; };
  name.oninput = () => { err.textContent = ''; if (!photo) paint(); };
  file.onchange = async () => {
    if (!file.files[0]) return;
    err.textContent = '';
    try { photo = await readPhoto(file.files[0]); paint(); nextTo($('.face', el), 'bump'); } catch { err.textContent = 'Dieses Bild geht leider nicht. Nimm bitte ein anderes.'; }
    file.value = '';
  };
  $('[data-nophoto]', el).onclick = () => { photo = ''; paint(); };
  $('form', el).onsubmit = e => {
    e.preventDefault();
    const n = name.value.trim();
    if (!n) { err.textContent = 'Schreib bitte deinen Namen auf.'; name.focus(); return; }
    Object.assign(db, { name: n, photo, joined: true }); save(); done();
  };
  paint();
}
function welcome() {
  screen = 'welcome';
  app.innerHTML = `<div class="screen welcome"><div class="logos">${['darts', 'ludo', 'pong'].map((id, i) => `<span class="pic" style="--i:${i}">${GAMES.find(g => g.id === id).pic}</span>`).join('')}</div>
    ${profileForm('Willkommen bei Spielrunde', 'Wie willst du im Spiel heißen? Name und Foto sehen nur du und deine Gegner.', 'Los geht’s')}</div>`;
  wireProfile(app, home);
}
function profileSheet() {
  const d = sheet(`${profileForm('Mein Profil', 'Änderungen gelten ab dem nächsten Spiel.', 'Speichern')}<button class="btn quiet" data-close>Abbrechen</button>`);
  wireProfile(d, () => { d.close(); if (screen === 'home') home(); else if (screen === 'stats') paintStats(); });
}

// ---------- Bilanz ----------
function stats() { history.pushState({ stats: 1 }, ''); paintStats(); scrollTo(0, 0); }
const day = at => { const d = new Date(at), t = new Date(), y = new Date(t - 864e5); return d.toDateString() === t.toDateString() ? 'Heute' : d.toDateString() === y.toDateString() ? 'Gestern' : d.toLocaleDateString('de-DE', { day: 'numeric', month: 'short' }); };
const bars = t => { const n = t.w + t.l + t.d; return `<span class="bars" aria-hidden="true">${['w', 'd', 'l'].map(k => (t[k] ? `<i class="${k}" style="width:${t[k] / n * 100}%"></i>` : '')).join('')}</span>`; };
const count = (n, k) => `${n} ${n === 1 ? WORDS[k] : PLURAL[k]}`;
function paintStats() {
  screen = 'stats';
  const all = sum(db.tally), n = all.w + all.l + all.d, of = id => GAMES.find(g => g.id === id);
  const list = Object.entries(db.tally).filter(([id]) => of(id)).sort(([, a], [, b]) => b.w + b.l + b.d - a.w - a.l - a.d);
  app.innerHTML = `<div class="screen"><header class="top"><button class="round" data-back aria-label="Zurück">${ICON.back}</button><h1>Bilanz</h1><span class="round ghost"></span></header>
    <section class="sumup">${avatar(db.name, db.photo, 'var(--accent)')}<h2>${esc(db.name)}</h2><p>${n ? `${n} ${n === 1 ? 'Spiel' : 'Spiele'} gespielt` : 'Noch kein Spiel gespielt'}</p>
      <div class="three">${['w', 'd', 'l'].map((k, i) => `<div class="${k}" style="--i:${i}"><strong data-n="${all[k]}">${all[k]}</strong><span>${all[k] === 1 ? WORDS[k] : PLURAL[k]}</span></div>`).join('')}</div>${n ? bars(all) : ''}</section>
    ${n ? `<h2>Deine Spiele im Vergleich</h2><ul class="rows2">${list.map(([id, t], i) => `<li style="--i:${i}"><span class="tile" style="--c:${of(id).color}"><span class="pic">${of(id).pic}</span></span><div><b>${of(id).name}</b><em>${t.w + t.l + t.d}×</em>${bars(t)}<small>${['w', 'd', 'l'].filter(k => t[k]).map(k => count(t[k], k)).join(', ')}</small></div></li>`).join('')}</ul>
      <h2>Zuletzt gespielt</h2><ul class="rows2 last">${db.log.filter(x => of(x.game)).slice(0, 20).map((x, i) => `<li style="--i:${i}"><span class="tile" style="--c:${of(x.game).color}"><span class="pic">${of(x.game).pic}</span></span><div><b>${of(x.game).name}</b><small>gegen ${esc(x.foe)}, ${day(x.at)}</small></div><span class="tag ${x.end}">${WORDS[x.end]}</span></li>`).join('')}</ul>`
      : '<p class="empty">Spiel deine erste Runde. Danach siehst du hier, in welchen Spielen du stark bist.</p><button class="btn" data-back2>Spiel aussuchen</button>'}</div>`;
  app.querySelectorAll('[data-back],[data-back2]').forEach(b => { b.onclick = () => history.back(); });
  app.querySelectorAll('[data-n]').forEach(async el => { const to = Number(el.dataset.n), t0 = performance.now(); if (!to) return; for (let k = 0; k < 1;) { k = Math.min(1, (performance.now() - t0) / 800); el.textContent = Math.round(to * (1 - (1 - k) ** 3)); await wait(30); } });
}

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
    trying = Room.join(code, db.name, { ...opts(), onChange: r => {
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
  pairs: '* mehr Paare', stones: '* mehr Steine im Speicher', home: 'Alle Figuren im Ziel', zero: 'Genau auf null', cups: 'Alle Becher getroffen', nail: 'Der Nagel ist versenkt', points: '* mehr Punkte', pins: '* mehr Punkte', coins: 'Alle eigenen Steine versenkt', strokes: '* weniger Schläge gebraucht', fell: 'Der Turm ist umgekippt', tower: 'Der Turm hält', race: '* das bessere Ergebnis', crash: '*' };
function resultText(r, v) {
  const won = v.result.winner === r.role, draw = v.result.winner < 0;
  const why = v.result.why === 'resign' ? (won ? `${r.theirs.name} hat aufgegeben` : 'Du hast aufgegeben') : draw && !['stalemate', 'material', 'repeat', 'fifty', 'agreed', 'full', 'tower'].includes(v.result.why) ? 'Gleichstand' : v.result.why === 'crash' ? (won ? `${r.bot ? 'Der Bot' : r.theirs.name} ist zuerst gescheitert` : 'Du bist zuerst gescheitert') : WHY[v.result.why].replace('*', won ? 'Du hast' : r.bot ? 'Der Bot hat' : `${r.theirs.name} hat`);
  return [draw ? 'Gleichstand' : won ? 'Triumph!' : 'Rückschlag', why === 'Gleichstand' ? 'Beide gleich gut' : why];
}

function show(room) {
  if (screen !== 'room') history.pushState({ room: 1 }, '');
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
  if (screen === 'stats') return home();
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
  return `${avatar(me ? r.mine.name : r.theirs.name, me ? db.photo : r.face, g.chips[side], !me && r.bot)}<span class="tx"><b>${esc(me ? r.mine.name : r.bot ? `Bot (${LEVELS[r.level]})` : r.theirs.name)}</b><small>${note}</small>${away}</span>`;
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
  if (done && !table.party) {
    table.party = true;
    const end = v.result.winner < 0 ? 'd' : won ? 'w' : 'l';
    if (record(db, { id: `${r.code}:${r.mine.round}`, game: r.game, end, foe: r.bot ? `Bot (${LEVELS[r.level]})` : r.theirs.name })) save();
    $('.table').classList.add(won ? 'winner' : v.result.winner < 0 ? 'even' : 'loser'); }
  const acts = r.gone ? '<button class="btn" data-a="home">Zur Startseite</button>'
    : done ? (v.nextAsked ? `<p class="pulse">Warte auf ${name}</p>` : `<button class="btn" data-a="next">${r.bot ? 'Nochmal' : v.nextOffered ? 'Revanche annehmen' : 'Revanche'}</button>`)
      : v.race ? (v.run ? '' : '<button class="btn" data-a="ready">Bereit</button>')
        : v.drawOffered ? '<button class="btn" data-a="draw">Annehmen</button>' : '';
  const tools = done || r.gone || v.race ? '' : (r.game === 'chess' && !r.bot && !v.drawAsked && !v.drawOffered ? `<button class="round" data-a="ask" aria-label="Unentschieden anbieten">${ICON.half}</button>` : '') + `<button class="round" data-a="resign" aria-label="Aufgeben">${ICON.flag}</button>`;
  put($('#actions'), acts); put($('#tools'), tools); $('.table').classList.toggle('big', !!acts || /<small>/.test(text));
  if (v.race && v.result) table.view.end?.();
  $('.table').onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'next') r.nextRound(); if (a === 'draw') r.offerDraw(); if (a === 'ready') r.ready4run(); if (a === 'home') leave();
    if (a === 'ask') confirmSheet('Unentschieden anbieten?', `${name} kann annehmen oder weiterspielen.`, 'Anbieten', () => r.offerDraw());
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
    app.innerHTML = `<div class="play"><section class="table" data-g="${r.game}" style="--c:${g.color}"><button class="round" data-back aria-label="Zurück">${ICON.back}</button><div class="who" id="them"><div class="pl"></div><strong aria-label="Siege"></strong></div><div id="board"></div><div class="info"><p id="status" role="status"></p><div id="actions"></div></div><div class="who" id="me"><div class="pl"></div><strong aria-label="Siege"></strong></div><div id="tools"></div></section>
      <div class="versus" aria-hidden="true"><em>${g.name}</em><b>${avatar(r.mine.name, db.photo, 'var(--red)')}${esc(r.mine.name)}</b><i>gegen</i><b data-foe>${avatar(r.theirs.name, r.face, 'var(--yellow)', r.bot)}${esc(r.bot ? 'Bot' : r.theirs.name)}</b></div></div>`;
    $('[data-back]').onclick = askLeave; const vs = $('.versus'); setTimeout(() => vs.remove(), 1500);
    drawn = key; table = new Table(r, $('#board'));
    if (v.race) $('#board').innerHTML = `<div class="poster" style="--c:${g.color}"><span class="pic">${g.pic}</span></div>`;
  }
  const foe = $('[data-foe]'); // Foto kann einen Moment nach dem Beitritt ankommen
  if (foe && r.face && !$('img', foe)) $('.face', foe).outerHTML = avatar(r.theirs.name, r.face, 'var(--yellow)');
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
  const d = sheet(`<h2>Profil und Einstellungen</h2>
    <button class="row" data-name>${avatar(db.name, db.photo)}<span>${esc(db.name)}<small>Name und Foto ändern</small></span>${ICON.next}</button>
    <button class="row" data-update><span>Nach Updates suchen<small>Version ${VERSION.slice(4)}</small></span>${ICON.next}</button>
    ${installed() ? '' : `<button class="row" data-inst><span>App installieren<small>Auch ohne Internet spielen</small></span>${ICON.next}</button>`}${document.fullscreenEnabled && !matchMedia('(display-mode:fullscreen)').matches ? `<button class="row" data-full><span>${document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild'}<small>Nutzt den ganzen Bildschirm</small></span>${ICON.next}</button>` : ''}
    <p class="hint">Gegen den Bot spielst du auch ohne Internet. Bei Online-Spielen gehen Züge, Name und Foto verschlüsselt über einen öffentlichen Vermittlungsdienst. Wer den Code kennt, kann sie sehen. Gib ihn nur deinem Mitspieler. Deine Bilanz bleibt auf diesem Handy.</p>
    <button class="btn quiet" data-close>Schließen</button>`);
  $('[data-name]', d).onclick = profileSheet;
  $('[data-update]', d).onclick = update;
  if ($('[data-inst]', d)) $('[data-inst]', d).onclick = () => { d.close(); installSheet(); };
  if ($('[data-full]', d)) $('[data-full]', d).onclick = () => { d.close(); (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => toast('Vollbild geht hier nicht')); };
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
if (kept && db.joined) { try { show(new Room(kept, opts())); } catch { home(); } }
if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) navigator.serviceWorker.register('sw.js').catch(() => {});
