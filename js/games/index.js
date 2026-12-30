// Neues Spiel hinzufügen: Datei mit { id, name, init, apply, result, draw } anlegen und hier eintragen.
import { chess } from './chess.js';
import { four } from './four.js';
export const GAMES = { [chess.id]: chess, [four.id]: four };
