// Verbindung zwischen zwei Handys über öffentliche MQTT-Vermittler (ohne Konto).
// Beide Vermittler laufen parallel: Fällt einer aus, übernimmt der andere.
// Nachrichten können doppelt oder verspätet ankommen – room.js kommt damit klar.
const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };

function packet(type, body) {
  const len = [];
  let n = body.length;
  do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; len.push(b); } while (n);
  const out = new Uint8Array(1 + len.length + body.length);
  out[0] = type; out.set(len, 1); out.set(body, 1 + len.length);
  return out;
}

class Link {
  constructor(url, hub) { this.url = url; this.hub = hub; this.ready = false; this.wait = 1000; this.open(); }

  open() {
    clearTimeout(this.retry);
    this.buf = new Uint8Array(0);
    this.last = Date.now();
    let ws;
    try { ws = new WebSocket(this.url, 'mqtt'); } catch { return this.later(); }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      const id = 'sr' + Array.from(crypto.getRandomValues(new Uint8Array(9)), b => b.toString(36)).join('').slice(0, 18);
      ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 60, ...str(id)]));
    };
    ws.onmessage = e => { if (this.ws === ws) this.feed(new Uint8Array(e.data)); };
    ws.onclose = () => { if (this.ws === ws) this.drop(); };
    ws.onerror = () => { try { ws.close(); } catch { /* schon zu */ } };
  }

  drop() {
    const ws = this.ws;
    this.ws = null; this.ready = false;
    try { ws?.close(); } catch { /* egal */ }
    this.hub.status();
    this.later();
  }

  later() {
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.open(), this.wait);
    this.wait = Math.min(this.wait * 2, 15000);
  }

  send(data) { if (this.ws?.readyState === 1) this.ws.send(data); }
  subscribe(topics) {
    if (this.ready && topics.length) this.send(packet(0x82, [0, 1, ...topics.flatMap(t => [...str(t), 0])]));
  }
  publish(topic, payload, retain) {
    if (!this.ready) return;
    const head = str(topic), body = new Uint8Array(head.length + payload.length);
    body.set(head); body.set(payload, head.length);
    this.send(packet(retain ? 0x31 : 0x30, body));
  }

  feed(chunk) {
    this.last = Date.now();
    const buf = new Uint8Array(this.buf.length + chunk.length);
    buf.set(this.buf); buf.set(chunk, this.buf.length);
    let at = 0;
    for (;;) {
      let len = 0, mul = 1, i = at + 1, more = true;
      while (more && i < buf.length && i < at + 5) { len += (buf[i] & 127) * mul; mul *= 128; more = buf[i++] > 127; }
      if (more || i + len > buf.length) break;
      this.handle(buf[at], buf.subarray(i, i + len));
      at = i + len;
    }
    this.buf = buf.slice(at);
  }

  handle(type, body) {
    if (type >> 4 === 2) {
      if (body[1] !== 0) return this.ws?.close();
      this.ready = true; this.wait = 1000;
      this.subscribe([...this.hub.subs.keys()]);
      for (const [t, p] of this.hub.kept) this.publish(t, p, true);
      this.hub.status();
    } else if (type >> 4 === 3) {
      const n = body[0] << 8 | body[1], skip = (type >> 1 & 3) ? 2 : 0;
      this.hub.deliver(dec.decode(body.subarray(2, 2 + n)), body.slice(2 + n + skip));
    }
  }
}

class Hub {
  subs = new Map();
  kept = new Map();
  listeners = new Set();
  start() {
    if (this.links) return;
    this.links = [];
    this.links = BROKERS.map(u => new Link(u, this));
    setInterval(() => this.check(65000), 20000);
    if (typeof document !== 'undefined') {
      const wake = () => { if (document.visibilityState === 'visible') this.wake(); };
      document.addEventListener('visibilitychange', wake);
      addEventListener('online', wake);
      addEventListener('pageshow', wake);
    }
  }
  check(max) {
    for (const l of this.links) {
      if (l.ws && Date.now() - l.last > max) l.drop();
      else l.send(packet(0xc0, []));
    }
  }
  // Handys kappen Verbindungen im Hintergrund oft unbemerkt.
  wake() {
    const asked = Date.now();
    for (const l of this.links) {
      l.wait = 1000;
      if (!l.ws) l.open(); else if (l.ready) l.send(packet(0xc0, []));
    }
    setTimeout(() => { for (const l of this.links) if (l.ready && l.last < asked) { l.drop(); l.open(); } }, 3000);
  }
  get online() { return !!this.links?.some(l => l.ready); }
  status() { for (const f of this.listeners) f(); }
  subscribe(topic, fn) { this.start(); this.subs.set(topic, fn); for (const l of this.links) l.subscribe([topic]); }
  unsubscribe(topic) { this.subs.delete(topic); }
  publish(topic, payload, retain = false) {
    this.start();
    if (retain) { if (payload.length) this.kept.set(topic, payload); else this.kept.delete(topic); }
    for (const l of this.links) l.publish(topic, payload, retain);
  }
  forget(topic) { this.kept.delete(topic); }
  deliver(topic, payload) {
    const fn = this.subs.get(topic) || this.subs.get(topic.slice(0, topic.lastIndexOf('/')) + '/+');
    if (fn) fn(topic, payload);
  }
}

export const net = new Hub();
