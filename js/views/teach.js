// Kurze Anleitung beim ersten Mal: Eine Hand zeigt, wie man zieht oder tippt.
// [Text, Art, x1, y1, x2, y2] mit Anteilen der Spielfläche; statt x1 geht auch ein Selektor.
const HOW = {
  soccer: ['Zieh eine deiner Scheiben zurück und lass los.', 'drag', .37, .6, .27, .76], boxes: ['Tippe zwischen zwei Punkte. Vier Striche ergeben ein Kästchen.', 'tap', .5, .47],
  flappy: ['Jedes Tippen ist ein Flügelschlag. Flieg von oben durch die Ringe.', 'tap', .5, .72], cornhole: ['Zieh das Säckchen zurück und lass los. Weiter ziehen heißt weiter werfen.', 'drag', .5, .8, .5, .95],
  hockey: ['Schieb deinen Schläger mit dem Finger gegen den Puck.', 'drag', .5, .84, .58, .68], pool: ['Tippe auf den Tisch, um zu zielen. Dann zieh links die Leiste herunter und lass los.', 'drag', 44, 280, 44, 560, 740, 1190],
  ships: ['Zieh deine Schiffe an ihren Platz. Tippen dreht sie.', 'drag', .3, .35, .6, .35], cards: ['Tippe auf eine Karte, die leuchtet. Passt keine, tippe auf den Stapel.', 'tap', .5, .88],
  snake: ['Wische in die Richtung, in die deine Schlange soll.', 'drag', .3, .7, .7, .7], checkers: ['Tippe auf deinen Stein und dann auf ein markiertes Feld.', 'two', 2.5 / 8, 5.5 / 8, 3.5 / 8, 4.5 / 8],
  chess: ['Tippe auf deine Figur und dann auf ein markiertes Feld.', 'two', 4.5 / 8, 6.5 / 8, 4.5 / 8, 4.5 / 8], four: ['Tippe auf eine Spalte. Dein Stein fällt nach unten.', 'tap', .5, .32],
  ttt: ['Tippe auf ein freies Feld.', '.cell:nth-child(5)'], ludo: ['Tippe auf den Würfel und dann auf deine Figur.', '.die'],
  pong: ['Beweg den Schläger mit dem Finger und schlag damit den Ball.', 'drag', .5, .84, .5, .7], darts: ['Tippe zweimal: erst für die Höhe, dann für die Seite.', 'tap', .5, .6],
  bowling: ['Schieb die Kugel an ihren Platz. Lass los, wenn der Pfeil gut zielt.', 'drag', .4, .88, .62, .88], cups: ['Zieh nach unten und lass los. Weiter ziehen heißt weiter werfen.', 'drag', .5, .62, .5, .82],
  minigolf: ['Zieh zurück und lass los. Der Ball rollt in die andere Richtung.', 'drag', .5, .62, .42, .82], golf: ['Zieh zurück und lass los. Achte auf den Wind.', 'drag', .4, .6, .2, .75],
  carrom: ['Zieh den großen Stein zurück und lass los.', 'drag', .5, .72, .5, .9], animals: ['Tippen dreht das Tier, Ziehen schiebt es. Dann drück auf „Fallen“.', 'drag', .4, .45, .6, .45],
  fruit: ['Wische durch die Früchte, aber nicht durch die Bomben.', 'drag', .2, .6, .8, .5], gravity: ['Tippe, um zwischen Boden und Decke zu wechseln.', 'tap', .5, .72],
  memory: ['Tippe zwei Karten an. Zwei gleiche gehören dir.', '.card:nth-child(7)'], identico: ['Ein Bild ist auf beiden Karten. Tippe es an.', 'tap', .5, .72], math: ['Tippe auf das richtige Ergebnis.', 'tap', .5, .72],
  mancala: ['Tippe auf eine leuchtende Mulde. Die Steine wandern reihum.', '.rows .own:not(:disabled)'], hammer: ['Tippe, wenn der Zeiger in der Mitte steht.', 'tap', .5, .75],
};
const HAND = '<svg viewBox="0 0 48 56"><path d="M17 31V9a5 5 0 0 1 10 0v15l11 2.500a6 6 0 0 1 4.500 6.500l-1.500 12a9 9 0 0 1-9 8H23a10 10 0 0 1-8-4L5 36a4.500 4.500 0 0 1 6.500-6z" fill="#fff" stroke="#0b0b12" stroke-width="3" stroke-linejoin="round"/></svg>';
// Zeigt die Hand, bis man selbst auf die Spielfläche tippt. Gibt eine Funktion zum Wegräumen zurück.
export function teach(board, id, done) {
  const h = HOW[id]; if (!h) return () => {};
  let [text, kind, x, y, u, v, w, t] = h;
  if (!['drag', 'tap', 'two'].includes(kind)) { const e = board.querySelector(kind), a = e?.getBoundingClientRect(), b = board.getBoundingClientRect(); x = a ? (a.left + a.width / 2 - b.left) / b.width : .5; y = a ? (a.top + a.height / 2 - b.top) / b.height : .5; kind = 'tap'; }
  // Punkte auf einer Zeichnung w × t, die mittig eingepasst ist
  if (w) { const b = board.getBoundingClientRect(), k = Math.min(b.width / w, b.height / t), X = q => .5 + (q - w / 2) * k / b.width, Y = q => .5 + (q - t / 2) * k / b.height; x = X(x); u = X(u); y = Y(y); v = Y(v); }
  // Felder auf Schachbrettern: Anteile vom Brett in Anteile der ganzen Fläche umrechnen
  if (kind === 'two') { const a = board.querySelector('.board')?.getBoundingClientRect(), b = board.getBoundingClientRect(); if (a) { const X = q => (a.left - b.left + q * a.width) / b.width, Y = q => (a.top - b.top + q * a.height) / b.height; x = X(x); u = X(u); y = Y(y); v = Y(v); } }
  const el = document.createElement('div'); el.className = `teach ${kind}`; el.style.cssText = `--x:${x * 100}%;--y:${y * 100}%;--u:${(u ?? x) * 100}%;--v:${(v ?? y) * 100}%`;
  el.innerHTML = `<p${Math.min(y, v ?? y) < .3 ? ' class="low"' : ''}>${text}</p><i>${HAND}</i>`; el.setAttribute('role', 'note'); board.append(el);
  let gone = false; const away = () => { if (gone) return; gone = true; board.removeEventListener('pointerdown', touched, true); el.classList.add('out'); setTimeout(() => el.remove(), 250); }, touched = () => { away(); done?.(); };
  board.addEventListener('pointerdown', touched, true); return away;
}
