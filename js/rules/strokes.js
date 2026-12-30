// Gemeinsamer Ablauf für Golf und Minigolf: 3 Bahnen, abwechselnd schlagen, wenigste Schläge gewinnt.
import { bell, ints } from './util.js';
export const HOLES = 3, MAX = 8;
export function strokes({ courses, shot, far, tries, wobble, aim }) {
  const fresh = c => [0, 1].map(() => ({ x: c.start[0], y: c.start[1], n: 0, done: false }));
  const init = seed => { const c = courses(seed); return { courses: c, hole: 0, balls: fresh(c[0]), card: [[], []], turn: 0 }; };
  function apply(s, m, rec) {
    const v = ints(m, [-100, 100], [-100, 100]);
    if (!v || v[0] * v[0] + v[1] * v[1] > 10200 || v[0] * v[0] + v[1] * v[1] < 4) return null;
    const me = s.turn, b = s.balls[me], e = shot(s.courses[s.hole], b, v, rec);
    const mine = { x: e.x, y: e.y, n: b.n + 1 + (e.wet ? 1 : 0), done: e.in };
    if (!mine.done && mine.n >= MAX - 1) { mine.n = MAX; mine.done = true; }
    const balls = s.balls.map((x, i) => (i === me ? mine : x));
    const n = { ...s, balls, in: e.in, wet: e.wet, next: false, turn: balls[1 - me].done ? me : 1 - me };
    if (balls.every(x => x.done)) {
      n.card = s.card.map((c, i) => [...c, balls[i].n]);
      n.next = true;
      if (s.hole < HOLES - 1) { n.hole = s.hole + 1; n.balls = fresh(s.courses[n.hole]); n.turn = n.hole % 2; }
    }
    return n;
  }
  const total = (s, side) => s.card[side].reduce((a, b) => a + b, 0) + (s.card[side].length === s.hole ? s.balls[side].n : 0);
  const result = s => {
    if (s.card[0].length < HOLES) {
      // Letzte Bahn: Schluss, wenn der andere selbst mit dem nächsten Schlag nicht mehr aufholt
      const i = s.balls.findIndex(b => b.done);
      return s.hole === HOLES - 1 && i >= 0 && total(s, 1 - i) + 1 > total(s, i) ? { winner: i, why: 'strokes' } : null;
    }
     const [a, b] = [total(s, 0), total(s, 1)]; return { winner: a === b ? -1 : a < b ? 0 : 1, why: 'strokes' };
  };
  const tally = (s, side) => `${total(s, side)} ${total(s, side) === 1 ? 'Schlag' : 'Schläge'}`;
  function bot(s, level, r) {
    const c = s.courses[s.hole], b = s.balls[s.turn];
    let best = null, low = 1e9;
    for (let i = 0; i < tries[level]; i++) {
      const v = aim(c, b, r, i).map(Math.round);
      if (v[0] * v[0] + v[1] * v[1] > 10000 || v[0] * v[0] + v[1] * v[1] < 9) continue;
      const e = shot(c, b, v), cost = e.in ? -100 : e.wet ? 5000 : far(c, e);
      if (cost < low) { low = cost; best = v; }
      if (e.in && level > 0) break;
    }
    best ||= [0, -30];
    const l = Math.sqrt(best[0] * best[0] + best[1] * best[1]);
    let w = best.map(a => a + bell(r) * l * wobble[level]);
    const q = Math.min(1, 100 / Math.sqrt(w[0] * w[0] + w[1] * w[1]));
    w = w.map(a => Math.trunc(a * q));
    return (w[0] * w[0] + w[1] * w[1] < 4 ? best : w).join();
  }
  return { init, apply, result, tally, bot, total };
}
