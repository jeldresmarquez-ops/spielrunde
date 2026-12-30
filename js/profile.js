// Profil (Name, Foto) und Bilanz. Alles liegt nur auf diesem Handy.
export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const FACE_MAX = 24000;
// Nur kleine JPEG-Bilder annehmen – kommt auch vom Gegner über das Netz.
export const goodFace = f => typeof f === 'string' && f.length <= FACE_MAX && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(f);
const BOT = '<svg viewBox="0 0 60 60"><rect width="60" height="60" fill="#2a7bb3"/><path d="M30 8v9" stroke="#f0e4ca" stroke-width="4" stroke-linecap="round"/><circle cx="30" cy="8" r="4" fill="#ffd042"/><rect x="11" y="17" width="38" height="30" rx="10" fill="#f0e4ca"/><circle cx="22" cy="30" r="5" fill="#17383b"/><circle cx="38" cy="30" r="5" fill="#17383b"/><path d="M22 40h16" stroke="#17383b" stroke-width="3.500" stroke-linecap="round"/></svg>';
export function avatar(name, face, ring = 'transparent', bot = false) {
  const hue = [...String(name)].reduce((a, c) => a + c.codePointAt(0) * 37, 0) % 360;
  const inner = bot ? BOT : goodFace(face) ? `<img src="${face}" alt="">` : `<b style="background:hsl(${hue} 45% 42%)">${esc([...String(name).trim()][0]?.toUpperCase() || '?')}</b>`;
  return `<span class="face" style="--r:${ring}">${inner}</span>`;
}
// Galerie-Foto quadratisch zuschneiden und stark verkleinern
export async function readPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
    const w = img.naturalWidth, h = img.naturalHeight, s = Math.min(w, h), c = document.createElement('canvas');
    for (const [size, q] of [[192, .8], [160, .7], [128, .6]]) {
      c.width = c.height = size;
      const x = c.getContext('2d');
      x.fillStyle = '#17383b'; x.fillRect(0, 0, size, size); x.imageSmoothingQuality = 'high';
      x.drawImage(img, (w - s) / 2, (h - s) * .35, s, s, 0, 0, size, size); // Gesichter sind meist etwas über der Mitte
      const out = c.toDataURL('image/jpeg', q);
      if (goodFace(out)) return out;
    }
    throw new Error('zu groß');
  } finally { URL.revokeObjectURL(url); }
}
export const WORDS = { w: 'Triumph', l: 'Rückschlag', d: 'Gleichstand' }, PLURAL = { w: 'Triumphe', l: 'Rückschläge', d: 'Gleichstände' };
// Jede Runde zählt genau einmal, auch wenn die App danach neu geladen wird.
export function record(db, { id, game, end, foe, at = Date.now() }) {
  if (db.log.some(x => x.id === id)) return false;
  db.log = [{ id, game, end, foe, at }, ...db.log].slice(0, 40);
  const t = db.tally[game] ||= { w: 0, l: 0, d: 0 };
  t[end]++;
  return true;
}
export const sum = tally => Object.values(tally).reduce((a, t) => ({ w: a.w + t.w, l: a.l + t.l, d: a.d + t.d }), { w: 0, l: 0, d: 0 });
