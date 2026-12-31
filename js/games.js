// Alle Spiele der Startseite. Neues Spiel: Regeln in js/rules/, Anzeige in js/views/, hier und in sw.js eintragen.
import { chess, piece } from './views/chess.js';
import { four } from './views/four.js';
import { ludo, mancala, memory, ttt } from './views/board.js';
import { bowling, cups, darts, hammer } from './views/skill.js';
import { carrom, golf, minigolf } from './views/field.js';
import { fruit, gravity, identico, math } from './views/race.js';
import { cards, checkers, ships } from './views/tabletop.js';
import { hockey, snake } from './views/arcade.js';
import { pool } from './views/pool.js';
import { animals, boxes, cornhole, DUO, flappy, pong, soccer } from './views/flat.js';
import { TILE } from './views/art.js';
export const VIEWS = { chess, four, ludo, mancala, memory, ttt, bowling, cups, darts, hammer, pong, animals, carrom, golf, minigolf, fruit, gravity, identico, math, ships, checkers, cards, pool, hockey, snake, soccer, boxes, cornhole, flappy };
const grid = `<svg viewBox="0 0 100 100"><rect x="8" y="14" width="84" height="72" rx="10" fill="#2467b0"/>${[0, 1, 2].flatMap(r => [0, 1, 2, 3].map(c => `<circle cx="${20 + c * 20}" cy="${28 + r * 22}" r="8" fill="${{ '2,0': '#ea4f3b', '2,1': '#ea4f3b', '2,2': '#ffd042', '1,0': '#ffd042', '1,1': '#ea4f3b', '2,3': '#ffd042', '0,2': '#ea4f3b', '1,2': '#ffd042' }[`${r},${c}`] || '#0e2629'}"/>`)).join('')}</svg>`;
const knights = `<span class="duo">${piece('n', 1)}${piece('q', 0)}</span>`;
const RG = ['#ea4f3b', '#ffd042'], g = (id, name, color, how, more = {}) => ({ id, name, color, how, pic: TILE[id] || (id === 'four' ? grid : knights), sides: ['Rot', 'Gelb'], chips: RG, ...more });
export const GAMES = [
  g('soccer', 'Fußball-Billard', '#3f8f2c', 'Schnipp deine Scheiben gegen den Ball. Drei Tore gewinnen.', { short: 'Fußball', sides: ['Rot', 'Blau'], chips: DUO }),
  g('boxes', 'Käsekästchen', '#6a55b8', 'Zieh Striche. Wer ein Kästchen schließt, bekommt es und darf nochmal.', { short: 'Kästchen', sides: ['Rot', 'Blau'], chips: DUO }),
  g('flappy', 'Flappy Jump', '#c98a12', 'Flieg von oben durch jeden Ring. Wer zuerst einen verpasst, verliert.', { sides: ['Rot', 'Blau'], chips: DUO }),
  g('cornhole', 'Cornhole', '#b07a3f', 'Wirf Säckchen aufs Brett. Im Loch gibt es drei Punkte, auf dem Brett einen.', { sides: ['Rot', 'Blau'], chips: DUO }),
  g('hockey', 'Air Hockey', '#1f6f9c', 'Schieß den Puck ins Tor. Sieben Tore gewinnen.'),
  g('pool', 'Billard', '#1c7a5a', 'Ziel mit dem Queue, zieh die Kraftleiste herunter und lass los.', { sides: ['Spieler 1', 'Spieler 2'] }),
  g('ships', 'Schiffe versenken', '#1f5f94', 'Versteck deine Flotte und finde die Schiffe deines Gegners.', { short: 'Schiffe' }),
  g('cards', 'Letzte Karte', '#6a35a0', 'Farbe auf Farbe, Zahl auf Zahl. Wer keine Karten mehr hat, gewinnt.'),
  g('snake', 'Snake-Duell', '#237a4b', 'Jeder Apfel macht die Schlange des Gegners länger. Wer zuerst anstößt, verliert.'),
  g('checkers', 'Dame', '#8a3346', 'Schlag alle Steine. Wer schlagen kann, muss schlagen.'),
  g('chess', 'Schach', '#4d7f74', 'Setze den König deines Gegners matt.', { sides: ['Weiß', 'Schwarz'], chips: ['#fffaf0', '#241f1c'] }),
  g('four', 'Vier gewinnt', '#1d4f86', 'Vier Steine in einer Reihe gewinnen.'),
  g('ttt', 'Tic Tac Toe', '#5b3f8c', 'Drei Zeichen in einer Reihe gewinnen.', { sides: ['Kreuz', 'Kreis'] }),
  g('ludo', 'Ludo', '#b8812b', 'Würfle und bring alle vier Figuren ins Ziel.'),
  g('pong', 'Tischtennis', '#2f7f8f', 'Beweg den Schläger und triff den Ball nach dem Aufspringen. Sieben Punkte gewinnen.', { sides: ['Rot', 'Blau'], chips: DUO }),
  g('darts', 'Darts', '#7d3040', 'Wirf dich von 301 genau auf null herunter.'),
  g('bowling', 'Bowling', '#3a3f7a', 'Fünf Runden, je zwei Würfe. Räum alle Kegel ab.'),
  g('cups', 'Cup Pong', '#2c7a56', 'Triff alle sechs Becher deines Gegners.'),
  g('minigolf', 'Minigolf', '#357a4a', 'Drei Bahnen. Wer weniger Schläge braucht, gewinnt.'),
  g('golf', 'Golf', '#3d84a8', 'Drei Löcher. Achte auf Wind und Wasser.'),
  g('carrom', 'Carrom', '#8a5a2c', 'Schieb deine sechs Steine in die Ecklöcher.', { sides: ['Schwarz', 'Weiß'], chips: ['#332a26', '#f7ecd4'] }),
  g('animals', 'Tiere stapeln', '#a5567c', 'Stapelt abwechselnd. Wer den Turm umkippt, verliert.', { sides: ['Rot', 'Blau'], chips: DUO }),
  g('fruit', 'Fruchtduell', '#7b4a24', '40 Sekunden: Schneide Früchte, meide die Bomben.'),
  g('gravity', 'Gravity Run', '#24476f', 'Tippe, um die Schwerkraft umzudrehen. Wer kommt weiter?'),
  g('memory', 'Memory', '#2a6f8f', 'Finde mehr Paare als dein Gegner.'),
  g('identico', 'Identico', '#4b3a86', 'Ein Bild ist auf beiden Karten. Finde es zuerst!'),
  g('math', 'Mathequiz', '#99483a', '45 Sekunden: Löse mehr Aufgaben als dein Gegner.'),
  g('mancala', 'Mancala', '#7a5232', 'Verteile die Steine und fülle deinen Speicher.'),
  g('hammer', 'Hammerschlag', '#56656d', 'Schlag deinen Nagel zuerst ganz ins Holz.'),
];
