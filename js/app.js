import { net } from './net.js';
import { Room, cleanCode, CODE_LENGTH } from './room.js';
import { GAMES } from './games/index.js';

const VERSION = 'sr-v1.0.0'; // muss zu sw.js passen
const KEY = 'spielrunde.v1';
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const line = d => `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  back: line('M15 5l-7 7 7 7'), gear: line('M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5'),
  next: line('M9 5l7 7-7 7'), share: line('M12 15V4M8 7.500 12 4l4 3.500M6 12v7h12v-7'), trash: line('M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7'),
};

let db = { name: '', rooms: [] };
try { db = { ...db, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* erster Start */ }
const app = $('#app');
let rooms = [], open = null, drawn = '', screen = 'home';

function save() {
  db.rooms = rooms.filter(r => r.game && !r.error).map(r => r.toJSON());
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Speicher ist voll'); }
}
function changed(room) {
  if (rooms.includes(room)) save();
  if (screen === 'home') paintRooms();
  else if (open === room) paintRoom();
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

// ---------- Start ----------
const PREVIEW = {
  chess: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6'],
  four: [3, 3, 2, 4, 4, 2, 3, 1, 5, 3],
};
function home() {
  screen = 'home'; open = null; drawn = '';
  app.innerHTML = `
    <header class="top"><h1>Spielrunde</h1><button class="round" data-settings aria-label="Einstellungen">${ICON.gear}</button></header>
    <section class="join"><button class="btn" data-join>Code eingeben</button><p>Dein Freund hat ein Spiel gestartet? Gib hier seinen Code ein.</p></section>
    <section id="rooms"></section>
    <h2>Neues Spiel starten</h2>
    <section class="games">${Object.values(GAMES).map(g => `<button class="game" data-game="${g.id}"><span class="mini"><span></span></span><b>${g.name}</b></button>`).join('')}</section>`;
  for (const g of Object.values(GAMES)) {
    const s = (PREVIEW[g.id] || []).reduce((a, m) => g.apply(a, m), g.init());
    g.draw($(`[data-game=${g.id}] .mini > span`), s, { active: false, side: 0 });
  }
  // Vorschaubretter sind nur Bilder, keine Knöpfe
  app.querySelectorAll('.mini button').forEach(b => { const s = document.createElement('span'); s.className = b.className; s.innerHTML = b.innerHTML; s.style.cssText = b.style.cssText; b.replaceWith(s); });
  app.querySelectorAll('[data-game]').forEach(b => { b.onclick = () => withName(() => start(b.dataset.game)); });
  $('[data-join]').onclick = () => withName(joinSheet);
  $('[data-settings]').onclick = settings;
  paintRooms();
}

function roomStatus(r) {
  const v = r.view();
  if (r.error) return errorText(r);
  if (v.waiting) return `Wartet auf Mitspieler, Code ${r.code}`;
  if (v.result) return v.nextOffered ? 'Möchte eine Revanche' : resultText(r, v)[0];
  return v.myTurn ? 'Du bist dran' : 'Gegner ist dran';
}
function paintRooms() {
  const box = $('#rooms');
  if (!box) return;
  const html = rooms.filter(r => r.game).map(r => {
    const v = r.view();
    return `<li><button class="open" data-open="${r.code}"><b>${r.theirs ? 'Gegen ' + esc(r.theirs.name) : 'Neues Spiel'}</b><small class="${v.myTurn || v.nextOffered ? 'hot' : ''}">${GAMES[r.game].name} – ${roomStatus(r)}</small></button><button class="round" data-del="${r.code}" aria-label="Spiel entfernen">${ICON.trash}</button></li>`;
  }).join('');
  if (box.dataset.html === html) return;
  box.dataset.html = html;
  box.innerHTML = html && `<h2>Deine Spiele</h2><ul class="list">${html}</ul>`;
  box.querySelectorAll('[data-open]').forEach(b => { b.onclick = () => show(rooms.find(r => r.code === b.dataset.open)); });
  box.querySelectorAll('[data-del]').forEach(b => {
    b.onclick = () => confirmSheet('Spiel entfernen?', 'Danach könnt ihr diese Partie nicht mehr fortsetzen.', 'Entfernen', () => remove(rooms.find(r => r.code === b.dataset.del)));
  });
}
function remove(room) {
  rooms = rooms.filter(r => r !== room);
  room.close({ erase: true });
  save();
  if (screen === 'home') paintRooms();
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

function start(game) {
  const room = Room.host(game, db.name, { onChange: changed });
  rooms.unshift(room); save(); show(room);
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
    const known = rooms.find(r => r.code === code);
    if (known) { d.close(); return show(known); }
    btn.disabled = true; btn.textContent = 'Suche Spiel'; err.textContent = '';
    trying = Room.join(code, db.name, { onChange: r => {
      if (trying !== r) return changed(r);
      if (r.error) return stop(errorText(r));
      if (!r.theirs) return;
      trying = null; clearTimeout(timer);
      rooms.unshift(r); save(); d.close(); show(r);
    } });
    timer = setTimeout(() => stop(net.online ? 'Kein Spiel mit diesem Code gefunden. Vergleiche ihn noch einmal.' : 'Keine Internetverbindung.'), 12000);
  };
}

// ---------- Spiel ----------
const errorText = r => (r.error === 'full' ? 'Bei diesem Spiel sind schon zwei Spieler dabei.' : 'Ihr habt verschiedene App-Versionen. Sucht beide in den Einstellungen nach Updates.');
const WHY = { mate: 'Schachmatt', four: 'Vier in einer Reihe', full: 'Das Brett ist voll', stalemate: 'Patt', material: 'Zu wenig Figuren zum Mattsetzen', repeat: 'Dreimal dieselbe Stellung', fifty: '50 Züge ohne Schlagen', agreed: 'Ihr habt euch geeinigt' };
function resultText(r, v) {
  const won = v.result.winner === r.role;
  const why = v.result.why === 'resign' ? (won ? `${r.theirs.name} hat aufgegeben` : 'Du hast aufgegeben') : WHY[v.result.why];
  return [v.result.winner < 0 ? 'Unentschieden' : won ? 'Du hast gewonnen' : 'Du hast verloren', why];
}

function show(room) {
  if (screen === 'home') history.pushState({ room: 1 }, '');
  screen = 'room'; open = room; drawn = '';
  paintRoom();
  scrollTo(0, 0);
}
function goHome() { if (history.state?.room) history.back(); else home(); }
addEventListener('popstate', () => { $('dialog')?.close(); home(); });

function paintRoom() {
  const r = open, v = r.view(), g = GAMES[r.game];
  const mode = v.waiting ? 'wait' : 'play';
  if (!drawn.startsWith(mode)) {
    app.innerHTML = `<header class="top"><button class="round" data-back aria-label="Zurück">${ICON.back}</button><h1>${g.name}</h1><span class="round ghost"></span></header>` + (v.waiting
      ? `<section class="lobby"><p>Sag deinem Freund diesen Code:</p><div class="bigcode" aria-label="${r.code.split('').join(' ')}">${r.code.split('').map(c => `<i>${c}</i>`).join('')}</div>
         <button class="btn" data-share>${ICON.share}Code verschicken</button>
         <p class="pulse">Warte auf deinen Freund</p><p class="hint">Er öffnet Spielrunde, tippt auf „Code eingeben“ und schreibt den Code ab. Dann geht es sofort los.</p><p class="net" role="status"></p></section>`
      : `<section class="table"><div class="who" id="them"></div><div id="board"></div><div class="who" id="me"></div><p id="status" role="status"></p><div id="actions"></div></section>`);
    $('[data-back]').onclick = goHome;
    if (v.waiting) $('[data-share]').onclick = () => share(r);
    drawn = mode;
  }
  if (v.waiting) { $('.net').textContent = net.online ? '' : 'Verbindung wird aufgebaut'; return; }

  const player = (p, name, here) => {
    const side = p === r.role ? v.side : 1 - v.side;
    return `<i class="chip ${r.game}-${side}"></i><b>${esc(name)}</b><small>${g.sides[side]}${here}</small><strong aria-label="Siege">${v.score[p]}</strong>`;
  };
  const them = $('#them'), me = $('#me');
  them.innerHTML = player(1 - r.role, r.theirs.name, r.opponentHere ? ', online' : ', gerade nicht da');
  me.innerHTML = player(r.role, r.mine.name, '');
  them.classList.toggle('turn', !v.result && !v.myTurn);
  me.classList.toggle('turn', v.myTurn);

  const key = `play:${v.round}:${v.moves.length}:${v.myTurn}`;
  if (key !== drawn) {
    const fresh = drawn.startsWith(`play:${v.round}:${v.moves.length - 1}:`);
    g.draw($('#board'), v.state, { active: v.myTurn, side: v.side, animate: fresh, onMove: m => r.play(m) });
    drawn = key;
  }

  const status = $('#status'), text = r.error ? errorText(r) : v.result ? resultText(r, v).map(esc).join('<small>') + '</small>'
    : !net.online ? 'Keine Verbindung<small>Dein Spiel bleibt gespeichert.</small>'
      : v.drawOffered ? `${esc(r.theirs.name)} bietet Unentschieden an`
        : v.myTurn ? 'Du bist dran' : `${esc(r.theirs.name)} ist dran${v.drawAsked ? '<small>Unentschieden angeboten</small>' : ''}`;
  if (status.dataset.t !== text) { status.innerHTML = text; status.dataset.t = text; }

  const acts = v.result
    ? (v.nextAsked ? `<p class="pulse">Warte auf ${esc(r.theirs.name)}</p>` : `<button class="btn" data-a="next">${v.nextOffered ? 'Revanche annehmen' : 'Revanche'}</button>`)
    : (v.drawOffered ? '<button class="btn" data-a="draw">Annehmen</button>' : r.game === 'chess' && !v.drawAsked ? '<button class="btn quiet" data-a="offer">Unentschieden anbieten</button>' : '') + '<button class="btn quiet" data-a="resign">Aufgeben</button>';
  const box = $('#actions');
  if (box.dataset.h !== acts) { box.innerHTML = acts; box.dataset.h = acts; }
  box.onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'next') r.nextRound();
    if (a === 'draw' || a === 'offer') r.offerDraw();
    if (a === 'resign') confirmSheet('Aufgeben?', `Dann gewinnt ${esc(r.theirs.name)} diese Runde.`, 'Aufgeben', () => r.resign());
  };
}

async function share(r) {
  const text = `Spiel mit mir ${GAMES[r.game].name} auf Spielrunde! Mein Code: ${r.code}`;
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
    const d = sheet(`<h2>Update verfügbar</h2><p>Version ${latest.slice(4)} ist da. Deine Spiele bleiben erhalten.</p><button class="btn" data-go>Jetzt aktualisieren</button><button class="btn quiet" data-close>Später</button>`);
    $('[data-go]', d).onclick = async () => {
      await Promise.all((await caches.keys()).filter(k => k.startsWith('sr-')).map(k => caches.delete(k)));
      location.reload();
    };
  } catch { toast('Keine Verbindung. Versuch es später noch einmal.'); }
}

rooms = db.rooms.map(r => new Room(r, { onChange: changed }));
net.listeners.add(() => { if (open) paintRoom(); });
setInterval(() => { if (open) paintRoom(); }, 5000);
history.replaceState(null, '');
home();
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
