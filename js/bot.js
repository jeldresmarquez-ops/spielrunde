// Der Bot denkt in einem eigenen Thread, damit die Animationen flüssig bleiben.
import { RULES } from './rules/index.js';
onmessage = ({ data: { id, game, state, level } }) => {
  try { postMessage({ id, move: RULES[game].bot(state, level, Math.random) }); } catch (e) { postMessage({ id, error: String(e) }); }
};
