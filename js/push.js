// Mitteilung aufs Handy, wenn es ein Update gibt (Web Push).
// Die Adresse des Handys geht verschlüsselt über den Vermittler. Nur der PC, der Updates hochlädt, kann sie lesen (scripts/melden.mjs).
const SEND_KEY = 'BJqPUVR6DS4IrrN-PpRYZSZk9ZM95nBbQObVrfMdDS4g_LD-vK9rtAMdIKWFIbdo0v5Om0azmsdbtb-0bEofK-I';
const READ_KEY = 'BE0dqcALAC3d16v_WV-BryPJJVBBUcI_J7tnLLofk3k-fSrAI71MWtDMMNeaScQ0Oj93SjjHoF8vVP6uAF3Iu9Q';
export const BOX = 'spielrunde1/up/';
const raw = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const CURVE = { name: 'ECDH', namedCurve: 'P-256' };

async function aes(secret, open, use) {
  const bits = await crypto.subtle.deriveBits({ name: 'ECDH', public: open }, secret, 256), k = await crypto.subtle.importKey('raw', bits, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: new TextEncoder().encode('spielrunde-update') }, k, { name: 'AES-GCM', length: 256 }, false, [use]);
}
const openKey = b => crypto.subtle.importKey('raw', b, CURVE, false, []);
// Aufbau: 65 Byte Einmal-Schlüssel, 12 Byte Zufall, Rest verschlüsselt
export async function lock(obj, to = READ_KEY) {
  const mine = await crypto.subtle.generateKey(CURVE, true, ['deriveBits']), iv = crypto.getRandomValues(new Uint8Array(12));
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(mine.privateKey, await openKey(raw(to)), 'encrypt'), new TextEncoder().encode(JSON.stringify(obj))));
  return new Uint8Array([...new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey)), ...iv, ...body]);
}
export async function unlock(bytes, jwk) {
  const secret = await crypto.subtle.importKey('jwk', jwk, CURVE, false, ['deriveBits']), key = await aes(secret, await openKey(bytes.slice(0, 65)), 'decrypt');
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(65, 77) }, key, bytes.slice(77))));
}

const worker = async () => ('serviceWorker' in navigator && await navigator.serviceWorker.getRegistration() ? navigator.serviceWorker.ready : null);
export const canPush = () => 'PushManager' in window && 'Notification' in window && 'serviceWorker' in navigator;
export const denied = () => canPush() && Notification.permission === 'denied';
export const pushReady = async () => canPush() && !!await worker();
// Muss direkt nach einem Tippen aufgerufen werden, sonst fragt das iPhone nicht.
export async function pushOn(net, id) {
  if (await Notification.requestPermission() !== 'granted') return false;
  return renew(net, id);
}
// Bei jedem Start: Adresse erneut hinterlegen, falls sie sich geändert hat oder der Vermittler sie vergessen hat
export async function renew(net, id) {
  if (!canPush() || Notification.permission !== 'granted') return false;
  const w = await worker(); if (!w) return false;
  const get = () => w.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw(SEND_KEY) });
  // Der erste Versuch scheitert manchmal, weil sich das Gerät beim Mitteilungsdienst erst anmelden muss
  const sub = await w.pushManager.getSubscription() || await get().catch(() => new Promise(r => setTimeout(r, 2500)).then(get));
  net.publish(BOX + id, await lock({ e: sub.endpoint }), true);
  return true;
}
export async function pushOff(net, id) {
  net.publish(BOX + id, new Uint8Array(0), true);
  await (await (await worker())?.pushManager.getSubscription())?.unsubscribe();
}
