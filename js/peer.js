// Direkte Verbindung zwischen zwei Handys (WebRTC). Spart den Umweg über den Vermittler und ist deshalb schneller und gleichmäßiger.
// Klappt sie nicht, läuft alles wie bisher über den Vermittler. Die Absprache (signal) geht verschlüsselt über den Raum.
const ICE = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
export const canPeer = typeof RTCPeerConnection !== 'undefined';
const sdpOk = s => typeof s === 'string' && s.length < 9000;

export class Peer {
  // first: Dieses Handy ruft an, das andere nimmt an
  constructor({ first, signal, data }) { Object.assign(this, { first, signal, data, tries: 0, last: 0, heard: 0, rtt: 0 }); }
  get open() { return this.ch?.readyState === 'open' && performance.now() - this.heard < 2600; }

  make() {
    this.drop();
    const pc = this.pc = new RTCPeerConnection({ iceServers: ICE });
    pc.onconnectionstatechange = () => { if (this.pc === pc && ['failed', 'closed'].includes(pc.connectionState)) this.drop(); };
    this.wire(pc, pc.createDataChannel('spiel', { negotiated: true, id: 1, ordered: false }));
    return pc;
  }
  wire(pc, ch) {
    this.ch = ch;
    ch.onopen = () => { if (this.pc !== pc) return; this.tries = 0; this.heard = performance.now(); clearInterval(this.beat); this.beat = setInterval(() => this.ping(), 700); this.ping(); };
    ch.onmessage = e => {
      if (this.pc !== pc || typeof e.data !== 'string' || e.data.length > 60000) return;
      this.heard = performance.now(); let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.p) this.send({ q: m.p }); else if (m.q) { const r = performance.now() - m.q; if (r >= 0 && r < 5000) this.rtt = this.rtt ? this.rtt * .8 + r * .2 : r; } else this.data(m);
    };
    ch.onclose = () => { if (this.pc === pc) this.drop(); };
  }
  ping() { if (performance.now() - this.heard > 9000) return this.drop(); this.send({ p: performance.now() }); }
  // false = nicht gesendet, dann den Vermittler nehmen
  send(m) {
    if (this.ch?.readyState !== 'open' || this.ch.bufferedAmount > 40000) return false;
    try { const t = JSON.stringify(m); if (t.length > 15000) return false; this.ch.send(t); return true; } catch { return false; }
  }
  // Alle Adressen sammeln, höchstens 1,5 Sekunden
  gather(pc) {
    return new Promise(r => { if (pc.iceGatheringState === 'complete') return r(); setTimeout(r, 1500); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') r(); }; });
  }
  // Regelmäßig aufrufen: verbindet, wenn nötig, mit immer längeren Pausen
  async tick() {
    if (!canPeer || !this.first || this.open || Date.now() - this.last < Math.min(60000, 5000 * 2 ** this.tries)) return;
    this.last = Date.now(); this.tries++;
    try {
      const pc = this.make(), i = this.id = Math.random().toString(36).slice(2);
      await pc.setLocalDescription(await pc.createOffer()); await this.gather(pc);
      if (this.pc === pc) this.signal({ o: pc.localDescription.sdp, i });
    } catch { this.drop(); }
  }
  async take(s) {
    if (!canPeer || !s || typeof s.i !== 'string') return;
    try {
      if (this.first) { if (sdpOk(s.a) && s.i === this.id && this.pc?.signalingState === 'have-local-offer') await this.pc.setRemoteDescription({ type: 'answer', sdp: s.a }); return; }
      if (!sdpOk(s.o) || s.i === this.id) return; // Nachrichten kommen doppelt an
      this.id = s.i; const pc = this.make();
      await pc.setRemoteDescription({ type: 'offer', sdp: s.o }); await pc.setLocalDescription(await pc.createAnswer()); await this.gather(pc);
      if (this.pc === pc) this.signal({ a: pc.localDescription.sdp, i: s.i });
    } catch { this.drop(); }
  }
  drop() { clearInterval(this.beat); const { pc } = this; this.pc = this.ch = null; this.rtt = 0; try { pc?.close(); } catch { /* egal */ } }
}
