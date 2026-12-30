import * as rules from './four-rules.js';
import { drawFour } from './four-view.js';
export const four = { id: 'four', name: 'Vier gewinnt', sides: ['Rot', 'Gelb'], init: rules.init, apply: rules.apply, result: rules.result, draw: drawFour };
