import { net } from './net.js';
import { points, SIZES } from './cup.js';
import { BotRoom, CHAT_MAX, LEVELS, Room, cleanCode, CODE_LENGTH, PROTO } from './room.js';
import { GAMES, VIEWS } from './games.js';
import { RULES } from './rules/index.js';
import { nextTo, wait } from './views/kit.js';
import { Friends, newKeys, newSecret, isCard, readCard } from './friends.js';
import { badge, decode, svg } from './qr.js';
import { ACCENTS, accentOf, GROUNDS, groundOf, paintTheme } from './theme.js';
import { avatar, esc, goodFace, PLURAL, readPhoto, record, sum, WORDS } from './profile.js';

const VERSION = 'sr-v3.2.1'; // muss zu sw.js passen
const KEY = 'spielrunde.v1';
const $ = (s, el = document) => el.querySelector(s);
const line = d => `<svg viewBox="0 0 24 24" class="ic" aria-hidden="true"><path d="${d}"/></svg>`;
const ICON = {
  back: line('M15 5l-7 7 7 7'), gear: line('M4 7h10M18 7h2M4 17h2M10 17h10M16 4.500v5M8 14.500v5'),
  trophy: line('M8 4h8v6a4 4 0 0 1-8 0zM8 5.500H4.500C4.500 9 6 11 8.500 11M16 5.500h3.500C19.500 9 18 11 15.500 11M12 14v4M8 20h8'),
  flag: line('M6 21V4M6 5c4-2 7 2 12 0v9c-5 2-8-2-12 0'), half: line('M7 7l5 5-5 5M17 7l-5 5 5 5'), plus: line('M12 4v11M7.500 10.500 12 15l4.500-4.500M5 20h14'),
  next: line('M9 5l7 7-7 7'), share: line('M12 15V4M8 7.500 12 4l4 3.500M6 12v7h12v-7'),
  chat: line('M5 5h14a1.500 1.500 0 0 1 1.500 1.500v8a1.500 1.500 0 0 1-1.500 1.500h-7l-4.500 4v-4H5a1.500 1.500 0 0 1-1.500-1.500v-8A1.500 1.500 0 0 1 5 5zM8 10.500h.01M12 10.500h.01M16 10.500h.01'),
  bin: line('M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7M10.500 11v5M13.500 11v5'), scan: line('M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M8 12h8'),
};

let db = { name: '', photo: '', joined: false, web: false, level: 0, room: null, tally: {}, log: [], keys: null, friends: [], gone: [], inbox: '', wanted: null, seen: [], theme: { ground: 'nacht', accent: 'mint' }, look: 0 };
try { const old = JSON.parse(localStorage.getItem(KEY)) || {}; for (const k in db) if (old[k] !== undefined && old[k] !== null) db[k] = old[k]; } catch { /* erster Start */ }
if (db.look < 3) { db.look = 3; db.theme = { ground: 'nacht', accent: 'mint' }; } // neues Aussehen passend zum Icon
paintTheme(db.theme);
const app = $('#app');
let open = null, screen = 'home', table = null, drawn = '';

// Nur die laufende Online-Partie wird gemerkt, falls das Handy die App im Hintergrund beendet.
function save() {
  db.room = open && !open.bot && !open.error && !open.gone ? open.toJSON() : null;
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { toast('Speicher ist voll'); }
}
function changed(room) {
  if (open !== room) return;
  save(); befriend(room); tellBusy(); paintRoom();
}

// Steuerkreuz wie im App-Icon, in der gewählten Farbe. Die Pfeile leuchten als LEDs reihum.
let pads = 0;
const dpad = (cls = '') => { const id = `kreuz${++pads}`, d = 'M39.8 14.3H60.2a2.5 2.5 0 0 1 2.5 2.5V33.4H79.3a2.5 2.5 0 0 1 2.5 2.5V56.3a2.5 2.5 0 0 1-2.5 2.5H62.7V75.4a2.5 2.5 0 0 1-2.5 2.5H39.8a2.5 2.5 0 0 1-2.5-2.5V58.8H20.7a2.5 2.5 0 0 1-2.5-2.5V35.9a2.5 2.5 0 0 1 2.5-2.5H37.3V16.8a2.5 2.5 0 0 1 2.5-2.5z';
  return `<span class="dpad ${cls}" aria-hidden="true"><svg viewBox="14 10 72 80"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop class="g1"/><stop class="g2" offset="1"/></linearGradient></defs><path class="base" d="${d}" transform="translate(0 8.6)"/><g class="top"><path d="${d}" fill="url(#${id})"/>${['50,21.1 55.1,28.1 44.9,28.1', '75,46.1 68,41 68,51.2', '50,71.1 55.1,64.1 44.9,64.1', '25,46.1 32,41 32,51.2'].map((p, i) => `<polygon points="${p}" style="--i:${i}"/>`).join('')}</g></svg></span>`; };

// ---------- Kleine Helfer ----------
const put = (el, html) => { if (el && el.dataset.h !== html) { el.dataset.h = html; el.innerHTML = html; return true; } return false; };
function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg; t.setAttribute('role', 'status');
  document.body.append(t);
  setTimeout(() => t.remove(), 2800);
}
// Alles, was ein Knopf öffnet, wächst aus der Stelle heraus, die man angetippt hat.
let tapped = null;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
addEventListener('click', e => {
  const b = e.target.closest?.('button'); if (!b || b.disabled) return;
  const r = b.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
  tapped = { r, t: performance.now() }; const s = document.documentElement.style; s.setProperty('--tx', `${x}px`); s.setProperty('--ty', `${y}px`);
  if (calm.matches) return;
  const i = document.createElement('i'); i.className = 'ring'; i.style.cssText = `left:${x}px;top:${y}px`; (b.closest('dialog') || document.body).append(i); setTimeout(() => i.remove(), 520);
}, true);
function grow(el) {
  if (!tapped || performance.now() - tapped.t > 700 || calm.matches) return;
  const a = tapped.r, b = el.getBoundingClientRect(), dx = a.left + a.width / 2 - b.left - b.width / 2, dy = a.top + a.height / 2 - b.top - b.height / 2;
  el.style.animation = 'none';
  el.animate([{ transform: `translate(${dx}px,${dy}px) scale(${a.width / b.width},${a.height / b.height})`, opacity: .2, borderRadius: '40px' }, { transform: 'translateY(-10px) scale(1.02)', opacity: 1, offset: .72 }, { transform: 'none' }], { duration: 400, easing: 'cubic-bezier(.2,.8,.3,1)' });
}
function sheet(html) {
  $('dialog')?.remove();
  const d = document.createElement('dialog');
  d.innerHTML = `<div class="sheet">${html}</div>`;
  document.body.append(d);
  d.onclose = () => d.remove();
  d.onclick = e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); };
  d.showModal(); d.scrollTop = 0; // sonst rutscht der Fokus lange Blätter nach unten
  grow(d.firstChild);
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
    <header class="top"><h1>${dpad()}${[...'Game Time'].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</h1><nav><button class="round" data-stats aria-label="Bilanz">${ICON.trophy}</button><button class="round me" data-profile aria-label="Mein Profil">${avatar(db.name, db.photo)}</button></nav></header>
    <section id="friends" aria-label="Freunde"></section>
    <button class="btn join" data-join>Code eingeben</button>
    <section class="games">${GAMES.map((g, i) => `<button class="game" data-game="${g.id}" style="--i:${i};--c:${g.color}"><span class="pic">${g.pic}</span><b>${g.short || g.name}</b></button>`).join('')}</section></div>`;
  $('h1').setAttribute('aria-label', 'Game Time');
  startFriends(); paintFriends(); askWanted();
  app.querySelectorAll('[data-game]').forEach(b => { b.onclick = () => gameSheet(GAMES.find(g => g.id === b.dataset.game)); });
  $('[data-join]').onclick = joinSheet;
  $('[data-stats]').onclick = stats;
  $('[data-profile]').onclick = profile;
}
function gameSheet(g) {
  const d = sheet(`<div class="ghead" style="--c:${g.color}"><span class="pic">${g.pic}</span><div><h2>${g.name}</h2><p>${g.how}</p></div></div>
    <div class="levels" role="radiogroup" aria-label="Stärke des Bots" style="--l:${db.level}">${LEVELS.map((l, i) => `<button role="radio" aria-checked="${i === db.level}" data-l="${i}">${l}</button>`).join('')}</div>
    <button class="btn" data-bot>Alleine gegen den Bot</button><button class="btn blue" data-online>Online gegen einen Freund</button><button class="btn quiet" data-close>Zurück</button>`);
  d.querySelectorAll('[data-l]').forEach(b => { b.onclick = () => { db.level = Number(b.dataset.l); save(); $('.levels', d).style.setProperty('--l', db.level); d.querySelectorAll('[data-l]').forEach(x => x.setAttribute('aria-checked', x === b)); }; });
  $('[data-bot]', d).onclick = () => { d.close(); show(BotRoom.start(g.id, db.name, db.level, opts())); };
  $('[data-online]', d).onclick = () => { if (!navigator.onLine) return toast('Dafür brauchst du Internet. Gegen den Bot geht es auch ohne.'); d.close(); modeSheet(g, size => show(Room.host(g.id, db.name, opts(), size))); };
}

// Vor jedem Online-Spiel: normales Spiel oder Turnier?
const CUP = '<svg viewBox="0 0 100 100"><path d="M28 14h44v26c0 14-9 24-22 24S28 54 28 40z" fill="#ffd042"/><path d="M28 21H13c0 17 6 25 18 27M72 21h15c0 17-6 25-18 27" fill="none" stroke="#d39d12" stroke-width="7" stroke-linecap="round"/><path d="M44 62h12v13H44z" fill="#d39d12"/><rect x="29" y="74" width="42" height="12" rx="5" fill="#ffd042"/><path d="M38 21v18c0 7 3 11 7 14" fill="none" stroke="#fff8" stroke-width="5" stroke-linecap="round"/></svg>';
let size = 5;
function modeSheet(g, go, f) {
  const d = sheet(`<h2>${f ? `Was willst du mit ${esc(f.name)} spielen?` : 'Wie wollt ihr spielen?'}</h2>
    <button class="mode" data-one style="--c:${g?.color || '#2f7f8f'}"><span class="pic">${g?.pic || GAMES.find(x => x.id === 'pong').pic}</span><span><b>Normales Spiel</b><small>${g ? g.name : 'Du suchst ein Spiel aus.'}</small></span>${ICON.next}</button>
    <button class="mode" data-cup style="--c:#b8812b"><span class="pic">${CUP}</span><span><b>Turnier</b><small>${g ? `Ihr startet mit ${g.name}, dann kommen zufällige Spiele.` : 'Zufällige Spiele hintereinander. Wer mehr gewinnt, holt den Pokal.'}</small></span>${ICON.next}</button>
    <p class="how">So viele Spiele hat ein Turnier:</p><div class="levels" role="radiogroup" aria-label="Anzahl der Spiele im Turnier" style="--l:${SIZES.indexOf(size)}">${SIZES.map(n => `<button role="radio" aria-checked="${n === size}" data-n="${n}">${n} Spiele</button>`).join('')}</div>
    <button class="btn quiet" data-close>Abbrechen</button>`);
  d.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => { size = Number(b.dataset.n); $('.levels', d).style.setProperty('--l', SIZES.indexOf(size)); d.querySelectorAll('[data-n]').forEach(x => x.setAttribute('aria-checked', x === b)); }; });
  $('[data-one]', d).onclick = () => { d.close(); go(0); }; $('[data-cup]', d).onclick = () => { d.close(); go(size); };
}
const cupName = n => `Turnier mit ${n} Spielen`;
const opts = () => ({ onChange: changed, photo: db.photo, card: friends?.id || '' });

// ---------- Installieren ----------
const installed = () => navigator.standalone === true || ['standalone', 'fullscreen'].some(m => matchMedia(`(display-mode:${m})`).matches);
const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), phone = apple || /Android/.test(navigator.userAgent);
let prompt = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; if (screen === 'install') install(); });
addEventListener('appinstalled', () => { prompt = null; if (screen === 'install') install(true); else toast('Game Time ist installiert'); });
async function installNow() { const p = prompt; prompt = null; if (!p) return; await p.prompt(); if ((await p.userChoice).outcome !== 'accepted' && screen === 'install') install(); }
const ua = navigator.userAgent, inApp = apple && !/Safari\//.test(ua);
const STEPS = apple ? [['share', inApp ? 'Öffne diese Seite zuerst in Safari. Tippe dort auf das Teilen-Zeichen.' : /CriOS/.test(ua) ? 'Tippe ganz oben neben der Adresse auf das Teilen-Zeichen.' : 'Tippe auf das Teilen-Zeichen. Siehst du es nicht, tippe zuerst auf die drei Punkte.'], ['plus', 'Wische nach unten und tippe auf „Zum Home-Bildschirm“.'], ['next', 'Tippe auf „Hinzufügen“ und öffne Game Time dort.']]
  : [['gear', 'Tippe oben rechts auf die drei Punkte.'], ['plus', 'Tippe auf „App installieren“ oder „Zum Startbildschirm“.'], ['next', 'Öffne Game Time von deinem Startbildschirm.']];
const steps = () => `<ol class="steps">${STEPS.map(([i, t]) => `<li><span>${ICON[i]}</span>${t}</li>`).join('')}</ol>`;
function install(done = false) {
  screen = 'install';
  app.innerHTML = `<div class="screen welcome install">${dpad('big')}${db.wanted ? `<p class="from"><b>${esc(db.wanted.name)}</b> möchte mit dir spielen</p>` : ''}<h2>${done ? 'Game Time ist installiert' : 'Game Time installieren'}</h2>
    <p>${done ? 'Öffne die App jetzt von deinem Startbildschirm.' : 'Dann hast du die App auf deinem Startbildschirm und kannst auch ohne Internet spielen.'}</p>
    ${done ? '' : prompt ? '<button class="btn" data-install>Jetzt installieren</button>' : steps()}${db.wanted ? `<p class="hint">Hast du Game Time schon? Dann öffne die App, tippe auf „Freund scannen“ und scanne den Code dort.</p>` : ''}<button class="link" data-web>Ohne Installieren weiter</button></div>`;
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
    Object.assign(db, { name: n, photo, joined: true }); save(); friends?.all('hi'); done();
  };
  paint();
}
function welcome() {
  screen = 'welcome';
  app.innerHTML = `<div class="screen welcome">${dpad('big')}
    ${profileForm('Willkommen bei Game Time', 'Wie willst du im Spiel heißen? Name und Foto sehen nur du und deine Gegner.', 'Los geht’s')}</div>`;
  wireProfile(app, home);
}
function profileSheet() {
  const d = sheet(`${profileForm('Mein Profil', 'Änderungen gelten ab dem nächsten Spiel.', 'Speichern')}<button class="btn quiet" data-close>Abbrechen</button>`);
  wireProfile(d, () => { d.close(); if (screen === 'home') home(); else if (screen === 'stats') paintStats(); else if (screen === 'profile') paintProfile(); });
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
  let halt = null;
  const stop = msg => { halt?.(); halt = null; btn.disabled = false; btn.textContent = 'Mitspielen'; if (msg) err.textContent = msg; };
  input.oninput = () => { err.textContent = ''; input.value = cleanCode(input.value); };
  input.focus();
  d.addEventListener('close', () => stop());
  $('form', d).onsubmit = e => {
    e.preventDefault();
    if (halt) return;
    const code = cleanCode(input.value);
    if (code.length < CODE_LENGTH) { err.textContent = `Der Code hat ${CODE_LENGTH} Zeichen.`; return; }
    btn.disabled = true; btn.textContent = 'Suche Spiel'; err.textContent = '';
    halt = joinRoom(code, r => { halt = null; d.close(); show(r); }, bad => stop(bad || (net.online ? 'Kein Spiel mit diesem Code gefunden. Vergleiche ihn noch einmal.' : 'Keine Internetverbindung.')));
  };
}
// Sucht das Spiel zu einem Code. Gibt eine Funktion zum Abbrechen zurück.
function joinRoom(code, ok, fail) {
  let trying = null, timer = 0;
  const stop = () => { clearTimeout(timer); trying?.close(); trying = null; };
  trying = Room.join(code, db.name, { ...opts(), onChange: r => {
    if (trying !== r) return changed(r);
    if (r.error) { stop(); return fail(errorText(r)); }
    if (!r.theirs) return;
    trying = null; clearTimeout(timer); ok(r); befriend(r);
  } });
  timer = setTimeout(() => { stop(); fail(''); }, 12000);
  return stop;
}

// ---------- Freunde ----------
let friends = null, asked = null, banner = null, refused = '', joining = '';
let wasBusy = false;
function tellBusy() { const b = !!running(); if (b !== wasBusy) { wasBusy = b; friends?.all('on'); } }
const awake = () => document.visibilityState === 'visible';
let started = null;
const startFriends = () => started ||= (async () => {
  if (!crypto.subtle) return;
  if (!db.keys) { try { db.keys = await newKeys(); } catch { return; } }
  db.inbox ||= newSecret(); save();
  friends = new Friends(db, { save, awake, onChange: paintFriends, onInvite, onAnswer, onMeet: f => toast(`${f.name} ist jetzt in deiner Freundesliste`), busy: () => !!running() });
  friends.start(); paintFriends();
})();
// ---------- Freundes-Code (QR) ----------
// In der Vorschau am PC (localhost) führen Codes und Links trotzdem zur echten Seite. Ein Handy kommt dort sonst nicht hin.
const site = () => (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? 'https://jeldresmarquez-ops.github.io/spielrunde/' : location.origin + location.pathname);
const appLink = () => site() + '?neu', friendLink = () => (friends?.card ? site() + friends.card : '');
// Link aus einem gescannten Code merken, bis man angemeldet ist.
function readLink() {
  const card = readCard(location.hash); if (!card) return;
  // Auf dem iPhone bleibt der Code im Link. So kennt ihn die App auch nach dem Installieren.
  const keep = apple && !installed() && !db.joined;
  if (keep) $('link[rel=manifest]')?.remove(); else history.replaceState(history.state, '', location.pathname + location.search);
  if (apple && installed() && db.seen.includes(card.id)) return;
  db.wanted = card; save();
}
async function askWanted() {
  const w = db.wanted; if (!w) return;
  await startFriends(); if (!friends || db.wanted !== w) return;
  db.wanted = null; db.seen = [w.id, ...db.seen.filter(x => x !== w.id)].slice(0, 40); save();
  if (w.id === friends.id || friends.list.some(f => f.id === w.id)) return addFriend(w);
  const d = sheet(`<div class="fcard">${avatar(w.name, '')}<h2>${esc(w.name)} als Freund hinzufügen?</h2><p>Dann seht ihr, wenn der andere online ist, und könnt euch einladen.</p></div><button class="btn" data-add>Hinzufügen</button><button class="btn quiet" data-close>Nicht jetzt</button>`);
  $('[data-add]', d).onclick = () => { d.close(); addFriend(w); };
}
function addFriend(card) {
  if (!friends) return toast('Freunde gehen in diesem Browser nicht');
  if (card.id === friends.id) return toast('Das ist dein eigener Code');
  toast(friends.add(card) ? `${card.name} ist jetzt in deiner Freundesliste` : `${card.name} ist schon in deiner Freundesliste`);
}
// Kamera in der App. Nötig, weil die iPhone-Kamera Links immer im Browser öffnet und nicht in der App.
async function scanSheet() {
  const d = sheet(`<h2>Freund scannen</h2><p>Dein Freund tippt oben rechts auf sein Bild. Halte die Kamera auf seinen persönlichen Code.</p><div class="cam"><video playsinline muted autoplay></video></div><p class="err" role="alert"></p>
    <label class="btn quiet photo">Bild aus der Galerie<input type="file" accept="image/*"></label><button class="btn quiet" data-close>Abbrechen</button>`);
  const video = $('video', d), err = $('.err', d), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true });
  const look = (src, w, h, sx = 0, sy = 0, sw = w, sh = h) => { c.width = w; c.height = h; x.drawImage(src, sx, sy, sw, sh, 0, 0, w, h); return decode(x.getImageData(0, 0, w, h)); };
  const found = text => { const card = readCard(text); if (card) { d.close(); addFriend(card); return true; } err.textContent = text.startsWith(site()) ? 'Das ist der Code zum Herunterladen. Scanne den persönlichen Code mit dem Foto.' : 'Das ist kein Code von Game Time.'; return false; };
  await startFriends();
  $('[type=file]', d).onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    err.textContent = '';
    const url = URL.createObjectURL(f), img = new Image();
    try {
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
      let text = null;
      for (const max of [1000, 600, 1600]) { const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)); text = look(img, Math.round(img.naturalWidth * k), Math.round(img.naturalHeight * k), 0, 0, img.naturalWidth, img.naturalHeight); if (text) break; }
      if (text) found(text); else err.textContent = 'Auf dem Bild ist kein QR-Code zu erkennen.';
    } catch { err.textContent = 'Dieses Bild geht leider nicht.'; } finally { URL.revokeObjectURL(url); }
  };
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }); } catch { $('.cam', d).remove(); err.textContent = 'Die Kamera ist nicht erlaubt oder nicht da. Du kannst ein Bild vom Code auswählen.'; return; }
  try {
    if (!d.open) return;
    video.srcObject = stream; await video.play().catch(() => {});
    while (d.open && d.isConnected) {
      const w = video.videoWidth, h = video.videoHeight, s = Math.min(w, h), n = Math.min(640, s);
      if (s) { const text = look(video, n, n, (w - s) / 2, (h - s) / 2, s, s); if (text && found(text)) return; }
      await wait(120);
    }
  } finally { stream.getTracks().forEach(t => t.stop()); }
}

// Nach dem ersten gemeinsamen Online-Spiel steht der andere automatisch in der Liste.
function befriend(r) { if (!r.bot && r.theirs && r.friendId && friends?.meet(r.friendId, r.theirs.name, r.face)) toast(`${r.theirs.name} ist jetzt in deiner Freundesliste`); }
const lampText = f => (f.online ? (f.busy ? 'Spielt gerade' : 'Online') : f.knock ? 'Angefragt' : 'Offline');
let allFriends = false;
function paintFriends() {
  const el = $('#friends'); if (!el) return;
  const list = friends?.list || [], lobby = screen === 'room', max = allFriends ? 99 : 4;
  put(el, !list.length ? (lobby ? '' : '<h2>Freunde</h2><p class="hint">Scanne den persönlichen Code von jemandem oder spiel einmal online mit ihm. Danach steht er hier, und du lädst ihn mit einem Knopf ein.</p>')
    : `<h2>Freunde</h2><ul class="friends">${list.slice(0, max).map(f => { const out = asked?.id === f.id; return `<li class="${f.online ? 'on' : 'off'}" data-f="${f.id}"><button class="fwho" data-look>${avatar(f.name, f.photo)}<span><b>${esc(f.name)}</b><small><i class="lamp"></i>${lampText(f)}</small></span></button><button class="bin" data-bin aria-label="${esc(f.name)} löschen">${ICON.bin}</button><button class="btn mini" data-ask ${f.online && !out ? '' : 'disabled'}>${out ? 'Eingeladen' : 'Einladen'}</button></li>`; }).join('')}</ul>${list.length > max ? `<button class="link" data-more>Alle ${list.length} Freunde anzeigen</button>` : ''}`) && !lobby && el.insertAdjacentHTML('beforeend', `<button class="btn quiet scan" data-scan>${ICON.scan}Freund scannen</button>`);
  el.onclick = e => {
    if (e.target.closest('[data-scan]')) return scanSheet();
    if (e.target.closest('[data-more]')) { allFriends = true; return paintFriends(); }
    const f = friends?.list.find(x => x.id === e.target.closest('[data-f]')?.dataset.f); if (!f) return;
    if (e.target.closest('[data-bin]')) return dropFriend(f);
    if (e.target.closest('[data-look]')) return friendSheet(f);
    if (e.target.closest('[data-ask]')) { if (open && screen === 'room') invite(f, open); else pickSheet(f); }
  };
}
function friendSheet(f) {
  const d = sheet(`<div class="fcard ${f.online ? 'on' : 'off'}">${avatar(f.name, f.photo)}<h2>${esc(f.name)}</h2><p><i class="lamp"></i>${lampText(f)}</p></div>
    ${f.online ? '<button class="btn" data-go>Zum Spiel einladen</button>' : ''}<button class="btn quiet" data-del>${ICON.bin}Freund löschen</button><button class="btn quiet" data-close>Zurück</button>`);
  if ($('[data-go]', d)) $('[data-go]', d).onclick = () => { d.close(); if (open && screen === 'room') invite(f, open); else pickSheet(f); };
  $('[data-del]', d).onclick = () => dropFriend(f);
}
const dropFriend = f => confirmSheet(`${esc(f.name)} löschen?`, `${esc(f.name)} verschwindet aus deiner Freundesliste. Zurück geht es nur, wenn einer von euch den persönlichen Code des anderen scannt.`, 'Löschen', () => { if (asked?.id === f.id) stopInvite(); friends.remove(f.id); toast(`${f.name} ist gelöscht`); });
function pickSheet(f) { modeSheet(null, n => { if (n) { const r = Room.host('', db.name, opts(), n); show(r); invite(f, r); } else gamePick(f); }, f); }
function gamePick(f) {
  const d = sheet(`<h2>Was wollt ihr spielen?</h2><div class="picks">${GAMES.map(g => `<button data-g="${g.id}" style="--c:${g.color}"><span class="pic">${g.pic}</span><b>${g.short || g.name}</b></button>`).join('')}</div><button class="btn quiet" data-close>Abbrechen</button>`);
  d.querySelectorAll('[data-g]').forEach(b => { b.onclick = () => { d.close(); const r = Room.host(b.dataset.g, db.name, opts()); show(r); invite(f, r); }; });
}
// Die Einladung wird wiederholt, bis der Freund da ist, falls eine Nachricht verloren geht.
function invite(f, room) {
  stopInvite();
  const send = () => { if (open !== room || room.theirs || room.gone) return stopInvite(); friends.send(f.id, 'invite', { code: room.code, game: room.game, cup: room.mine.cup?.n }); };
  asked = { id: f.id, name: f.name, room, timer: setInterval(send, 4000) };
  send(); drawn = ''; paintRoom();
}
function stopInvite() {
  if (!asked) return;
  const a = asked; asked = null; clearInterval(a.timer);
  if (!a.room.theirs) friends.send(a.id, 'cancel');
}
function onAnswer(f, m) {
  if (m.k === 'cancel') { if (banner?.id === f.id) hideBanner(); return; }
  if (asked?.id !== f.id || asked.room.theirs) return;
  clearInterval(asked.timer); asked = null;
  toast(m.k === 'busy' ? `${f.name} spielt gerade` : `${f.name} hat gerade keine Zeit`);
  if (open) { drawn = ''; paintRoom(); }
}
function hideBanner() { clearTimeout(banner?.timer); banner?.el.remove(); banner = null; }
function onInvite(f, m) {
  const g = GAMES.find(x => x.id === m.game);
  if (!g || m.code === refused || m.code === joining || open?.code === m.code) return;
  if (running()) return friends.send(f.id, 'busy');
  if (banner && banner.code !== m.code && banner.id !== f.id) return;
  const same = banner?.code === m.code && banner.el.isConnected;
  if (!same) {
    hideBanner();
    const el = document.createElement('div'); el.className = 'invite'; el.setAttribute('role', 'alertdialog'); el.setAttribute('aria-label', 'Einladung');
    el.innerHTML = `<div>${avatar(f.name, f.photo)}<p><b>${esc(f.name)}</b>lädt dich ein: ${SIZES.includes(m.cup) ? cupName(m.cup) : g.name}</p><span class="pic">${SIZES.includes(m.cup) ? CUP : g.pic}</span></div><div><button class="btn quiet" data-no>Ablehnen</button><button class="btn" data-yes>Mitspielen</button></div>`;
    ($('dialog') || document.body).append(el); if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(120);
    banner = { id: f.id, code: m.code, el };
    $('[data-no]', el).onclick = e => { e.stopPropagation(); refused = m.code; hideBanner(); friends.send(f.id, 'no'); };
    $('[data-yes]', el).onclick = e => { e.stopPropagation(); hideBanner(); accept(f, m.code); };
  }
  clearTimeout(banner.timer); banner.timer = setTimeout(hideBanner, 14000);
}
function accept(f, code) {
  if (!db.joined) return;
  joining = code;
  let halt = null;
  const d = sheet(`<h2>Ich verbinde dich mit ${esc(f.name)}</h2><p class="pulse">Einen Moment bitte</p><button class="btn quiet" data-close>Abbrechen</button>`);
  d.addEventListener('close', () => { joining = ''; halt?.(); });
  halt = joinRoom(code, r => {
    halt = null; d.close();
    if (open) { const o = open; stopInvite(); open = null; o.close({ erase: true }); }
    show(r);
  }, bad => { halt = null; d.close(); toast(bad || 'Das Spiel gibt es nicht mehr'); });
}
document.addEventListener('visibilitychange', () => friends?.all(awake() ? 'hi' : 'bye'));
addEventListener('pagehide', () => friends?.all('bye'));

// ---------- Spiel ----------
const errorText = r => (r.error === 'full' ? 'Bei diesem Spiel sind schon zwei Spieler dabei.' : 'Ihr habt verschiedene App-Versionen. Sucht beide in den Einstellungen nach Updates.');
const WHY = { mate: 'Schachmatt', four: 'Vier in einer Reihe', three: 'Drei in einer Reihe', full: 'Das Brett ist voll', stalemate: 'Patt', material: 'Zu wenig Figuren zum Mattsetzen', repeat: 'Dreimal dieselbe Stellung', fifty: '50 Züge ohne Schlagen', agreed: 'Ihr habt euch geeinigt',
  pairs: '* mehr Paare', stones: '* mehr Steine im Speicher', home: 'Alle Figuren im Ziel', zero: 'Genau auf null', cups: 'Alle Becher getroffen', nail: 'Der Nagel ist versenkt', points: '* mehr Punkte', pins: '* mehr Punkte', coins: 'Alle eigenen Steine versenkt', strokes: '* weniger Schläge gebraucht', fell: 'Der Turm ist umgekippt', tower: 'Der Turm hält', race: '* das bessere Ergebnis', fleet: 'Alle Schiffe versenkt', taken: 'Alle Steine geschlagen', blocked: 'Kein Zug mehr möglich', quiet: 'Zu lange ohne Schlagen', cards: '* keine Karten mehr', eight: '* die Acht versenkt', early: 'Die Acht war zu früh im Loch', balls: '* weniger Kugeln übrig', crash: '*', goals: '* mehr Tore', boxes: '* mehr Kästchen' };
function resultText(r, v) {
  const won = v.result.winner === r.role, draw = v.result.winner < 0;
  const why = v.result.why === 'resign' ? (won ? `${r.theirs.name} hat aufgegeben` : 'Du hast aufgegeben') : draw && !['stalemate', 'material', 'repeat', 'fifty', 'agreed', 'full', 'tower', 'quiet'].includes(v.result.why) ? 'Gleichstand' : v.result.why === 'crash' ? (won ? `${r.bot ? 'Der Bot' : r.theirs.name} ist zuerst gescheitert` : 'Du bist zuerst gescheitert') : WHY[v.result.why].replace('*', won ? 'Du hast' : r.bot ? 'Der Bot hat' : `${r.theirs.name} hat`);
  return [draw ? 'Gleichstand' : won ? 'Triumph!' : 'Rückschlag', why === 'Gleichstand' ? 'Beide gleich gut' : why];
}

function show(room) {
  if (screen !== 'room') history.pushState({ room: 1 }, '');
  screen = 'room'; open = room; drawn = ''; unread = 0;
  room.onChat = t => { if (open !== room) return; if ($('dialog[open] .talk')) paintTalk(); else { unread++; bubbleText('#them', t); paintChat(); if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(60); } };
  save(); paintRoom(); scrollTo(0, 0);
}
const running = () => open && !open.bot && !open.gone && open.theirs && (v => !v.result || (v.cup && !v.cup.end))(open.view());
// ---------- Chat ----------
let unread = 0;
const QUICK = ['Viel Glück!', 'Guter Zug!', 'Das war knapp!', 'Haha!', 'Beeil dich!', 'Warte kurz', 'Gut gespielt!', 'Nochmal?'];
// Neue Nachricht als Sprechblase beim Spieler
function bubbleText(who, t) {
  const at = $(who), tb = $('.table'); if (!at || !tb) return;
  $(`.say[data-w="${who}"]`)?.remove();
  const r = at.getBoundingClientRect(), b = document.createElement('p'); b.className = 'say'; b.dataset.w = who; b.setAttribute('role', 'status'); b.textContent = t;
  b.style.left = `${r.left + 14}px`; b.style.setProperty('--w', `${Math.min(300, innerWidth - r.left - 28)}px`); if (who === '#them') b.style.top = `${r.bottom + 8}px`; else b.style.bottom = `${innerHeight - r.top + 8}px`;
  tb.append(b); setTimeout(() => b.remove(), 4500);
}
function paintChat() { const b = $('[data-chat]'); if (b) { b.classList.toggle('new', unread > 0); b.setAttribute('aria-label', unread ? `Chat, ${unread} neu` : 'Chat'); } }
function paintTalk() {
  const el = $('.talk'), r = open; if (!el || !r) return;
  unread = 0; paintChat();
  el.innerHTML = r.talk.length ? r.talk.map(m => `<p class="${m.me ? 'mine' : ''}">${esc(m.t)}</p>`).join('') : `<p class="none">Schreib ${esc(r.theirs?.name || 'deinem Freund')} etwas.</p>`;
  el.scrollTop = el.scrollHeight;
}
function chatSheet() {
  const r = open; if (!r || r.bot || !r.theirs) return;
  const d = sheet(`<div class="chat"><h2>Chat mit ${esc(r.theirs.name)}</h2><div class="talk" role="log" aria-label="Nachrichten"></div><div class="quick">${QUICK.map(q => `<button type="button" data-q>${q}</button>`).join('')}</div>
    <form><input name="t" maxlength="${CHAT_MAX / 2}" autocomplete="off" enterkeyhint="send" placeholder="Nachricht" aria-label="Nachricht"><button class="btn mini">Senden</button></form><button class="btn quiet" data-close>Zurück zum Spiel</button></div>`);
  const send = t => { if (r.gone) return toast(`${r.theirs.name} ist nicht mehr da`); return r.say(t); };
  d.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => { if (send(b.textContent)) { d.close(); bubbleText('#me', b.textContent); } }; });
  $('form', d).onsubmit = e => { e.preventDefault(); const i = e.target.t; if (send(i.value)) { i.value = ''; paintTalk(); } i.focus(); };
  // Auf dem Handy über der Tastatur bleiben
  const vv = window.visualViewport, lift = () => { d.style.paddingBottom = `${Math.max(0, innerHeight - vv.height - vv.offsetTop)}px`; $('.talk', d).scrollTop = 1e6; };
  vv?.addEventListener('resize', lift); d.addEventListener('close', () => vv?.removeEventListener('resize', lift));
  document.activeElement?.blur(); paintTalk();
}

// ---------- Turnier ----------
const cupTitle = c => (c.at > c.n ? 'Entscheidungsspiel' : `Turnier: Spiel ${c.at} von ${c.n}`);
function cupStrip(r, c) {
  const n = Math.max(c.n, c.log.length, c.end ? 0 : c.at);
  return `<span>${c.end ? 'Turnier beendet' : cupTitle(c)}</span>${Array.from({ length: n }, (_, i) => `<i class="${i < c.log.length ? (c.log[i] < 0 ? 'd' : c.log[i] === r.role ? 'w' : 'l') : i === c.at - 1 ? 'now' : ''}"></i>`).join('')}`;
}
function cupSheet(r, c) {
  const won = c.end.winner === r.role, even = c.end.winner < 0, pts = points(c.log), foe = esc(r.theirs.name);
  const d = sheet(`<div class="podium ${won ? 'won' : ''}"><span class="pic">${CUP}</span><h2>${even ? 'Das Turnier endet gleich' : won ? 'Du gewinnst das Turnier!' : `${foe} gewinnt das Turnier`}</h2><p class="big">${pts[r.role]} : ${pts[1 - r.role]}</p></div>
    <ul class="cuplist">${c.log.map((w, i) => { const g = GAMES.find(x => x.id === c.games[i]); return `<li style="--c:${g.color};--i:${i}"><span class="pic">${g.pic}</span><b>${g.name}</b><small class="${w < 0 ? 'd' : w === r.role ? 'w' : 'l'}">${w < 0 ? 'Gleichstand' : w === r.role ? 'Du' : foe}</small></li>`; }).join('')}</ul>
    <button class="btn" data-again>Neues Turnier</button><button class="btn quiet" data-home>Zur Startseite</button><button class="btn quiet" data-close>Schließen</button>`);
  $('[data-again]', d).onclick = () => { d.close(); if (open === r) r.nextRound(); }; $('[data-home]', d).onclick = () => { d.close(); if (open === r) leave(); };
}

function leave() {
  stopInvite();
  const r = open; open = null; save();
  r?.close({ erase: true }); tellBusy();
  if (history.state?.room) { quiet = true; history.back(); }
  home();
}
const askLeave = () => (running() ? confirmSheet('Spiel verlassen?', 'Die Partie ist dann für euch beide beendet.', 'Verlassen', leave) : leave());
let quiet = false;
addEventListener('popstate', () => {
  if (quiet) { quiet = false; return; }
  if (isCard(location.hash)) return; // Freundes-Link, siehe hashchange
  $('dialog')?.close();
  if (screen === 'stats' || screen === 'profile') return home();
  if (!open) return;
  if (running()) { history.pushState({ room: 1 }, ''); askLeave(); } else leave();
});

// Spielt neue Züge nacheinander als Animation ab und gibt danach die Eingabe frei.
class Table {
  constructor(room, el) {
    const v = room.view();
    Object.assign(this, { room, el, round: v.round, side: v.side, race: v.race, shown: v.moves.length, hold: !v.race && !v.moves.length && !v.result, said: -1, busy: false, live: true, key: '' });
    room.onTell = null; // Livebilder ohne Speicherung, z. B. der Schläger des Gegners
    this.link = { bot: !!room.bot, tell: x => room.tell(x), hear: f => { room.onTell = f; } };
    this.view = VIEWS[room.game](el, { side: v.side, play: m => room.play(m), link: this.link });
    if (!v.race) this.view.show(v.state);
    if (this.hold) this.intro();
  }
  // Vor jeder Runde: 3, 2, 1
  async intro() {
    await wait(this.round === 1 || this.room.mine.cup ? 1350 : 350);
    if (this.live) await countIn(this.el, 480, () => this.live);
    this.hold = false; if (this.live) paintRoom();
  }
  get state() { return this.room.states[Math.min(this.shown, this.room.states.length - 1)]; }
  get settled() { return !this.busy && this.shown >= this.room.mine.moves.length; }
  async sync() {
    if (this.busy || !this.live || this.race || this.hold) return;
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
    if (room.bot) room.think({ pong: 0, hockey: 0, ludo: 220, cards: 800 }[room.game] ?? 550);
  }
  // Wettlauf: Countdown, wenn beide bereit sind
  async race2() {
    const { room } = this, v = room.view();
    if (this.begun || !v.run?.ready || v.run.done || !v.theirRun?.ready) return;
    this.begun = true;
    this.el.innerHTML = '';
    await countIn(this.el, 750, () => this.live);
    if (!this.live || room.view().result) return;
    room.report(0); room.beginRun?.();
    this.view.run(room.seed(), n => room.report(n), n => room.report(n, true), { bot: !!room.bot, goal: room.goal?.score, fell: m => room.botOut(m), foe: () => room.view().theirRun?.score || 0, botScore: n => { room.botScore = n; }, ...this.link });
  }
  destroy() { this.live = false; (this.view.destroy || this.view.stop)?.(); }
}

async function countIn(el, ms, live) {
  const c = document.createElement('div'); c.className = 'cover'; c.innerHTML = '<b></b>'; el.append(c);
  for (const n of ['3', '2', '1']) { if (!live()) break; c.firstChild.textContent = n; nextTo(c.firstChild, 'in'); await wait(ms); }
  c.remove();
}
// Halbkreis am Rand: unten bin ich dran, oben der andere
function bubble(mine, name) {
  $('.bubble')?.remove();
  const b = document.createElement('div'); b.className = 'bubble ' + (mine ? 'mine' : 'foe'); b.setAttribute('aria-hidden', 'true'); b.innerHTML = `<span>${mine ? 'Du bist dran' : `${name} ist dran`}</span>`;
  $('.table').append(b); setTimeout(() => b.remove(), 1150);
}
function finale(el, text, kind) {
  const c = document.createElement('div'); c.className = 'cover end ' + kind; c.innerHTML = `<b class="in">${text}</b>`; el.append(c); setTimeout(() => c.remove(), 1900);
}

function player(r, v, g, p) {
  const side = p === r.role ? v.side : 1 - v.side, me = p === r.role, rules = RULES[r.game];
  const run = me ? v.run : v.theirRun;
  const note = v.race ? (run ? `${run.score} ${run.score === 1 ? rules.one : rules.unit}${run.done ? ', fertig' : ''}` : '') : rules.tally ? rules.tally(table.state, side) : g.sides[side];
  const away = !me && !r.bot && !r.opponentHere ? '<em>nicht da</em>' : '';
  return `${avatar(me ? r.mine.name : r.theirs.name, me ? db.photo : r.face, g.chips[side], !me && r.bot)}<span class="tx"><b>${esc(me ? r.mine.name : r.bot ? `Bot (${LEVELS[r.level]})` : r.theirs.name)}</b><small>${note}</small>${away}</span>`;
}
function paintHud() {
  const r = open; if (!r || !table || !$('#them')) return;
  const v = r.view(), g = GAMES.find(x => x.id === r.game), done = v.result && (table.settled || v.result.why === 'resign');
  const turn = v.race || done ? -1 : table.state.turn === v.side ? r.role : 1 - r.role;
  for (const [id, p] of [['#them', 1 - r.role], ['#me', r.role]]) {
    const el = $(id); put($('.pl', el), player(r, v, g, p)); el.classList.toggle('turn', turn === p);
    const wins = done ? v.score[p] : r.mine.score[p]; if (put($('strong', el), String(wins)) && wins) nextTo($('strong', el), 'bump');
  }
  const name = esc(r.bot ? 'Der Bot' : r.theirs.name), rally = (r.game === 'pong' && table.state.ball) || (r.game === 'hockey' && table.state.puck);
  $('.table').classList.toggle('t-me', turn === r.role && !table.hold); $('.table').classList.toggle('t-foe', turn === 1 - r.role && !table.hold);
  if (turn >= 0 && !table.hold && !rally && turn !== table.said) { table.said = turn; bubble(turn === r.role, name); }
  let text = '';
  if (r.error) text = errorText(r);
  else if (done) text = resultText(r, v).map(esc).join('<small>') + '</small>';
  else if (r.gone) text = `${name} hat das Spiel verlassen`;
  else if (!r.bot && !net.online) text = 'Keine Verbindung<small>Einen Moment bitte.</small>';
  else if (v.race) text = !v.run ? g.how : v.run.done ? `Fertig!<small>${name} spielt noch</small>` : !v.theirRun ? `Warte auf ${name}` : '';
  else if (table.hold) text = '';
  else if (v.drawOffered) text = `${name} bietet Unentschieden an`;
  else if ((table.busy && turn === r.role) || rally) text = ''; // beim Ballwechsel kein Text
  else text = turn === r.role ? 'Du bist dran' : r.bot ? '<span class="dots">Der Bot überlegt<i></i><i></i><i></i></span>' : `${name} ist dran${v.drawAsked ? '<small>Unentschieden angeboten</small>' : ''}`;
  const status = $('#status');
  if (put(status, text)) nextTo(status, 'in');
  const won = done && v.result.winner === r.role;
  status.classList.toggle('won', !!won);
  if (done && !table.party) {
    table.party = true;
    const end = v.result.winner < 0 ? 'd' : won ? 'w' : 'l';
    if (record(db, { id: `${r.code}:${r.mine.round}`, game: r.game, end, foe: r.bot ? `Bot (${LEVELS[r.level]})` : r.theirs.name })) save();
    if (v.cup?.end) { const t = table; setTimeout(() => { if (table === t && open === r && !$('dialog') && !r.gone) cupSheet(r, v.cup); }, 2300); }
    finale(table.el, v.result.why === 'mate' ? 'Schachmatt!' : v.result.winner < 0 ? 'Gleichstand' : won ? 'Triumph!' : 'Rückschlag', won ? 'won' : '');
    $('.table').classList.add(won ? 'winner' : v.result.winner < 0 ? 'even' : 'loser'); }
  const acts = r.gone ? '<button class="btn" data-a="home">Zur Startseite</button>'
    : done ? (v.nextAsked ? `<p class="pulse">Warte auf ${name}</p>` : `<button class="btn" data-a="next">${r.bot ? 'Nochmal' : v.cup ? (v.cup.end ? 'Neues Turnier' : `Weiter: ${GAMES.find(x => x.id === v.cup.games[v.cup.log.length]).name}`) : v.nextOffered ? 'Revanche annehmen' : 'Revanche'}</button>`)
      : v.race ? (v.run ? '' : '<button class="btn" data-a="ready">Bereit</button>')
        : v.drawOffered ? '<button class="btn" data-a="draw">Annehmen</button>' : '';
  const tools = done || r.gone || v.race ? '' : (r.game === 'chess' && !r.bot && !v.drawAsked && !v.drawOffered ? `<button class="round" data-a="ask" aria-label="Unentschieden anbieten">${ICON.half}</button>` : '') + `<button class="round" data-a="resign" aria-label="Aufgeben">${ICON.flag}</button>`;
  if (v.cup) put($('#cup'), cupStrip(r, v.cup)); paintChat(); if ($('[data-chat]')) $('[data-chat]').hidden = !!r.gone;
  put($('#actions'), acts); put($('#tools'), tools); $('.table').classList.toggle('big', !!acts || /<small>/.test(text));
  if (v.race && v.result) table.view.end?.(v.result.winner === r.role);
  $('.table').onclick = e => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'next') r.nextRound(); if (a === 'draw') r.offerDraw(); if (a === 'ready') r.ready4run(); if (a === 'home') leave();
    if (a === 'ask') confirmSheet('Unentschieden anbieten?', `${name} kann annehmen oder weiterspielen.`, 'Anbieten', () => r.offerDraw());
    if (a === 'resign') confirmSheet('Aufgeben?', `Dann gewinnt ${r.bot ? 'der Bot' : name} diese Runde.`, 'Aufgeben', () => r.resign());
  };
}
function paintRoom() {
  const r = open, v = r.view(), g = GAMES.find(x => x.id === r.game), head = `<header class="top"><button class="round" data-back aria-label="Zurück">${ICON.back}</button><h1>${v.cup ? 'Turnier' : g.name}</h1><span class="round ghost"></span></header>`;
  if (v.waiting) {
    if (drawn !== 'wait') {
      app.innerHTML = `<div class="screen">${head}<section class="lobby"><p>Sag deinem Freund diesen Code:</p><div class="bigcode" aria-label="${r.code.split('').join(' ')}">${r.code.split('').map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</div>
        <button class="btn" data-share>${ICON.share}Code verschicken</button><div class="radar"><span class="pic">${v.cup ? CUP : g.pic}</span></div>${v.cup ? `<p class="how">${cupName(v.cup.n)}. Es geht los mit ${g.name}.</p>` : ''}<p class="pulse">Warte auf deinen Freund</p><p class="hint">Er öffnet Game Time, tippt auf „Code eingeben“ und schreibt den Code ab. Dann geht es sofort los.</p><p class="net" role="status"></p></section><section id="friends" aria-label="Freunde"></section></div>`;
      $('[data-back]').onclick = askLeave; $('[data-share]').onclick = () => share(r); drawn = 'wait';
      if (asked) { $('.lobby .pulse').textContent = `Warte auf ${asked.name}`; $('.lobby .hint').textContent = `Die Einladung ist raus. Sobald ${asked.name} auf „Mitspielen“ tippt, geht es los.`; }
    }
    paintFriends();
    $('.net').textContent = net.online ? '' : 'Verbindung wird aufgebaut';
    return;
  }
  const key = `play:${v.round}`;
  if (drawn !== key) {
    table?.destroy(); table = null;
    app.innerHTML = `<div class="play"><section class="table" data-g="${r.game}" style="--c:${g.color}"><button class="round" data-back aria-label="Zurück">${ICON.back}</button><div class="who" id="them"><div class="pl"></div><strong aria-label="Siege"></strong>${r.bot ? '' : `<button class="round" data-chat aria-label="Chat">${ICON.chat}</button>`}</div><div id="board"></div><div class="info">${v.cup ? '<p id="cup"></p>' : ''}<p id="status" role="status"></p><div id="actions"></div></div><div class="who" id="me"><div class="pl"></div><strong aria-label="Siege"></strong></div><div id="tools"></div></section>
      <div class="versus" aria-hidden="true"><em>${v.cup ? `<small>${cupTitle(v.cup)}</small>` : ''}${g.name}</em><b>${avatar(r.mine.name, db.photo, 'var(--red)')}${esc(r.mine.name)}</b><i>gegen</i><b data-foe>${avatar(r.theirs.name, r.face, 'var(--yellow)', r.bot)}${esc(r.bot ? 'Bot' : r.theirs.name)}</b></div></div>`;
    if ($('[data-chat]')) $('[data-chat]').onclick = chatSheet;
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
  const text = `Spiel mit mir ${r.mine.cup ? `ein ${cupName(r.mine.cup.n)}` : GAMES.find(g => g.id === r.game).name} auf Game Time! Mein Code: ${r.code}`;
  return send(text, site());
}
async function send(text, url) {
  try {
    if (navigator.share) await navigator.share({ text, url });
    else { await navigator.clipboard.writeText(`${text}\n${url}`); toast('Kopiert'); }
  } catch (e) { if (e.name !== 'AbortError') toast('Das hat nicht geklappt. Versuch es noch einmal.'); }
}

// ---------- Profil ----------
function profile() { history.pushState({ profile: 1 }, ''); paintProfile(); scrollTo(0, 0); }
function paintProfile() {
  screen = 'profile';
  app.innerHTML = `<div class="screen"><header class="top"><button class="round" data-back aria-label="Zurück">${ICON.back}</button><h1>Profil</h1><button class="round" data-set aria-label="Einstellungen">${ICON.gear}</button></header>
    <button class="row" data-name>${avatar(db.name, db.photo)}<span>${esc(db.name)}<small>Name und Foto ändern</small></span>${ICON.next}</button>
    <div class="codes"><section class="code1"><h2>Mein persönlicher Code</h2><p>Wer ihn scannt, hat dich als Freund.</p><button data-big="friend" data-mine aria-label="Meinen persönlichen Code groß zeigen"></button><button class="btn quiet" data-send="friend">${ICON.share}Link verschicken</button></section>
    <section><h2>App herunterladen</h2><p>Dein Freund scannt das mit seiner Kamera.</p><button data-big="app" aria-label="Code zum Herunterladen groß zeigen">${svg(appLink(), 'QR-Code: App herunterladen')}</button><button class="btn quiet" data-send="app">${ICON.share}Link verschicken</button></section></div>
    <button class="btn" data-scan2>${ICON.scan}Freund scannen</button><p class="hint">Hat dein Freund die App schon? Dann scannt er deinen persönlichen Code mit „Freund scannen“. Zeig ihn nur Leuten, die du kennst.</p></div>`;
  const back = $('[data-mine]');
  startFriends().then(() => {
    const link = friendLink(); if (!back.isConnected) return;
    if (!link) return $('.code1').remove();
    back.innerHTML = badge(link, { color: accentOf(db.theme.accent), photo: goodFace(db.photo) ? db.photo : '', letter: esc([...db.name.trim()][0]?.toUpperCase() || '?') });
  });
  $('[data-back]').onclick = () => history.back();
  $('[data-set]').onclick = settings; $('[data-name]').onclick = profileSheet; $('[data-scan2]').onclick = scanSheet;
  // Antippen macht den Code groß. So lässt er sich vom Handy leichter scannen.
  app.querySelectorAll('[data-big]').forEach(b => { b.onclick = () => { if (b.firstElementChild) sheet(`<div class="bigcodeqr"><h2>${b.dataset.big === 'friend' ? 'Mein persönlicher Code' : 'App herunterladen'}</h2>${b.innerHTML}</div><button class="btn quiet" data-close>Schließen</button>`); }; });
  app.querySelectorAll('[data-send]').forEach(b => { b.onclick = () => { const mine = b.dataset.send === 'friend', link = mine ? friendLink() : appLink(); if (link) send(mine ? `Werde mein Freund auf Game Time! ${db.name}` : 'Installiere dir Game Time und spiel mit mir!', link); }; });
}

// ---------- Einstellungen ----------
function settings() {
  const dots = (key, list, color) => `<div class="colors" role="radiogroup" aria-label="${key === 'ground' ? 'Farbe vom Hintergrund' : 'Farbe der Knöpfe'}">${Object.keys(list).map(id => `<button role="radio" aria-checked="${db.theme[key] === id}" data-k="${key}" data-c="${id}"><i style="background:${color(id)}"></i>${list[id][0]}</button>`).join('')}</div>`;
  const d = sheet(`<h2>Einstellungen</h2>
    <h3>Hintergrund</h3>${dots('ground', GROUNDS, id => groundOf(id).line)}<h3>Knöpfe und persönlicher Code</h3>${dots('accent', ACCENTS, accentOf)}
    <button class="row" data-update><span>Nach Updates suchen<small>Version ${VERSION.slice(4)}</small></span>${ICON.next}</button>
    ${installed() ? '' : `<button class="row" data-inst><span>App installieren<small>Auch ohne Internet spielen</small></span>${ICON.next}</button>`}${document.fullscreenEnabled && !matchMedia('(display-mode:fullscreen)').matches ? `<button class="row" data-full><span>${document.fullscreenElement ? 'Vollbild beenden' : 'Vollbild'}<small>Nutzt den ganzen Bildschirm</small></span>${ICON.next}</button>` : ''}
    <p class="hint">Gegen den Bot spielst du auch ohne Internet. Bei Online-Spielen gehen Züge, Chat, Name und Foto verschlüsselt über einen öffentlichen Vermittlungsdienst. Wer den Code kennt, kann sie sehen. Gib ihn nur deinem Mitspieler. Freunde sehen, ob du die App gerade offen hast. Deine Bilanz bleibt auf diesem Handy.</p>
    <button class="btn quiet" data-close>Fertig</button>`);
  d.querySelectorAll('[data-c]').forEach(b => { b.onclick = () => { db.theme = { ...db.theme, [b.dataset.k]: b.dataset.c }; save(); paintTheme(db.theme); d.querySelectorAll(`[data-k=${b.dataset.k}]`).forEach(x => x.setAttribute('aria-checked', x === b)); if (screen === 'profile') paintProfile(); }; });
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

net.listeners.add(() => { if (open) paintRoom(); if (net.online && awake()) friends?.all('hi'); });
setInterval(() => { if (open) paintRoom(); }, 5000);
document.body.insertAdjacentHTML('afterbegin', `<div class="sky" aria-hidden="true">${Array.from({ length: 34 }, (_, i) => `<i style="--x:${Math.floor(Math.random() * Math.max(innerWidth, innerHeight) / 24)};--y:${Math.floor(Math.random() * Math.max(innerWidth, innerHeight) / 24)};--i:${i}"></i>`).join('')}</div>`);
// Beim Start geht das Steuerkreuz an
if (!matchMedia('(prefers-reduced-motion:reduce)').matches) { document.body.insertAdjacentHTML('beforeend', `<div class="boot" aria-hidden="true">${dpad('big')}</div>`); setTimeout(() => $('.boot')?.remove(), 1500); }
const kept = db.room;
history.replaceState(null, ''); readLink();
addEventListener('hashchange', () => { readLink(); if (db.wanted && !running()) { if (screen === 'home') askWanted(); else if (!db.joined) home(); } });
home();
if (kept?.mine?.v === PROTO && db.joined) { // nach einem Update passen alte Partien nicht mehr
  try { show(new Room(kept, opts())); } catch { home(); } }
if ('serviceWorker' in navigator && (location.protocol === 'https:' || new URLSearchParams(location.search).has('sw'))) navigator.serviceWorker.register('sw.js').catch(() => {});
