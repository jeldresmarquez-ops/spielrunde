// Vibration. Android kann sie direkt. Auf dem iPhone gibt es nur den kleinen Tick eines unsichtbaren Schalters (ab iOS 18).
let on = true, last = 0, until = 0, tick = null;
export const setBuzz = v => { on = v; if (!v) navigator.vibrate?.(0); };
export const canBuzz = () => typeof navigator !== 'undefined' && (!!navigator.vibrate || /iPhone|iPad|iPod/.test(navigator.userAgent));
export function buzz(ms = 12) {
  if (!on || typeof document === 'undefined') return;
  const now = performance.now(), long = Array.isArray(ms) ? ms.reduce((a, b) => a + b, 0) : ms;
  if (now - last < 60 || (now < until && long < 100)) return; // ein langes Signal nicht abschneiden
  last = now; until = now + long;
  if (navigator.vibrate) { if (navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate(ms); } catch { /* egal */ } return; }
  if (!canBuzz()) return;
  if (!tick) { tick = document.createElement('label'); tick.style.display = 'none'; tick.setAttribute('aria-hidden', 'true'); tick.innerHTML = '<input type="checkbox" switch>'; document.head.append(tick); }
  tick.click();
}
