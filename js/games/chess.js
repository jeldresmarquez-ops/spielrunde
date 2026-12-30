import * as rules from './chess-rules.js';
import { drawChess } from './chess-view.js';
export const chess = { id: 'chess', name: 'Schach', sides: ['Weiß', 'Schwarz'], init: () => rules.init(), apply: rules.apply, result: rules.result, draw: drawChess };
