// Nur zum Testen im Browser: await import('/test/hilfe.js') – bedient die App wie ein Finger.
const wait = ms => new Promise(r => setTimeout(r, ms)), $ = s => document.querySelector(s);
const fire = (type, x, y) => { const c = $('#board .cv'), b = c.getBoundingClientRect(); c.dispatchEvent(new PointerEvent(type, { pointerId: 1, pointerType: 'touch', bubbles: true, cancelable: true, clientX: b.left + x * b.width, clientY: b.top + y * b.height })); };
window.T = { wait, fire,
  status: () => ($('#them')?.innerText + ' | ' + $('#me')?.innerText + ' | ' + $('#status')?.innerText + ' | ' + $('#actions')?.innerText).replace(/\n/g, ' '),
  async home() { if ($('[data-back]')) { $('[data-back]').click(); await wait(60); $('dialog [data-yes]')?.click(); } await wait(300); },
  async start(id, level = 1) { await this.home(); $(`[data-game=${id}]`).click(); $(`[data-l="${level}"]`).click(); $('[data-bot]').click(); await wait(1700); },
  // Koordinaten 0–1 auf der Zeichenfläche
  async drag(x, y, a, b, hold = 60, steps = 8) { fire('pointerdown', x, y); for (let i = 1; i <= steps; i++) { fire('pointermove', x + (a - x) * i / steps, y + (b - y) * i / steps); await wait(12); } await wait(hold); fire('pointerup', a, b); },
  mine: () => $('#me')?.classList.contains('turn') && $('#status').innerText.startsWith('Du bist dran'),
  async myTurn(ms = 12000) { const t = Date.now(); while (!this.mine() && Date.now() - t < ms && !$('[data-a=next]')) await wait(60); return this.mine(); } };
