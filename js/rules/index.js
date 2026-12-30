// Reine Spielregeln ohne Anzeige – auch vom Bot-Worker genutzt.
import * as chess from './chess.js';
import * as four from './four.js';
import * as ttt from './ttt.js';
import * as memory from './memory.js';
import * as mancala from './mancala.js';
import * as ludo from './ludo.js';
import * as darts from './darts.js';
import * as cups from './cups.js';
import * as hammer from './hammer.js';
import * as pong from './pong.js';
import * as bowling from './bowling.js';
import * as carrom from './carrom.js';
import * as minigolf from './minigolf.js';
import * as golf from './golf.js';
import * as animals from './animals.js';
import { fruit, gravity, identico, math } from './races.js';
export const RULES = { chess: { ...chess, init: () => chess.init() }, four, ttt, memory, mancala, ludo, darts, cups, hammer, pong, bowling, carrom, minigolf, golf, animals, fruit, gravity, identico, math };
