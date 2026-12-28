// ---------- how the phones talk ----------
// There's no server of ours. Every phone connects to a few free public message relays (MQTT over WebSockets) at once,
// and everything gets sent through all of them, so one going down doesn't matter. Messages are scrambled with a key
// made from the game's code, so other people on the relays just see noise.
// Nothing depends on a single message arriving: the host keeps sending the whole state of the game, and each phone keeps
// sending everything the host needs to know about it. If one gets lost, the next one covers it.
const RELAYS = ['wss://iot.coreflux.cloud/mqtt', 'wss://broker.emqx.io:8084/mqtt', 'wss://public:public@public.cloud.shiftr.io', 'wss://broker.hivemq.com:8884/mqtt'];
const utf = new TextEncoder(), text = new TextDecoder();

// one connection to one relay. It keeps itself alive and reconnects when it drops
class Relay {
  constructor(url, topics, got, changed) {
    const u = new URL(url); this.user = u.username; this.pass = u.password; u.username = u.password = '';
    Object.assign(this, { url: u.href, topics, got, changed, up: false, tries: 0, dead: false }); this.open();
  }
  static str(s) { const b = utf.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  static packet(type, ...parts) {
    const body = parts.reduce((n, p) => n + p.length, 0), head = [type]; let n = body;
    do { head.push(n % 128 | (n > 127 ? 128 : 0)); n = Math.floor(n / 128); } while (n);
    const out = new Uint8Array(head.length + body); out.set(head); let at = head.length; for (const p of parts) { out.set(p, at); at += p.length; } return out;
  }
  open() {
    if (this.dead) return; clearTimeout(this.retry); const S = Relay.str;
    let ws; try { ws = this.ws = new WebSocket(this.url, 'mqtt'); } catch { return this.lost(); }
    ws.binaryType = 'arraybuffer'; let buf = new Uint8Array(0); this.heard = Date.now();
    ws.onopen = () => ws.send(Relay.packet(0x10, S('MQTT'), [4, 2 | (this.user ? 0xC0 : 0), 0, 60], S('drop' + Math.random().toString(36).slice(2, 14)), this.user ? [...S(this.user), ...S(this.pass)] : []));
    ws.onmessage = e => {
      this.heard = Date.now(); const add = new Uint8Array(e.data), b = new Uint8Array(buf.length + add.length); b.set(buf); b.set(add, buf.length); buf = b;
      for (;;) {   // a message can hold half a packet, or three
        if (buf.length < 2) break; let len = 0, i = 1, sh = 0, more = true;
        while (more && i < buf.length && i < 5) { len += (buf[i] & 127) * 2 ** sh; sh += 7; more = !!(buf[i++] & 128); }
        if (more || buf.length < i + len) break; const type = buf[0] >> 4, body = buf.slice(i, i + len); buf = buf.slice(i + len);
        if (type === 2) { if (body[1]) { ws.close(); break; } ws.send(Relay.packet(0x82, [0, 1], ...this.topics.map(t => [...S(t), 0]))); }
        else if (type === 9) { this.up = true; this.tries = 0; this.changed(); }
        else if (type === 3) { const n = body[0] << 8 | body[1]; this.got(text.decode(body.subarray(2, 2 + n)), body.slice(2 + n)); }
      }
    };
    ws.onclose = ws.onerror = () => { if (this.ws === ws) this.lost(); };
    clearInterval(this.beat); this.beat = setInterval(() => { const q = Date.now() - this.heard; if (!this.up) return; if (q > 7500) this.kick(); else if (q > 2400 && ws.readyState === 1) ws.send(new Uint8Array([0xC0, 0])); }, 2500);   // gone quiet? Say hello, and if nothing comes back, start again
    this.slow = setTimeout(() => { if (!this.up && this.ws === ws) this.kick(); }, 9000);
  }
  lost() { clearInterval(this.beat); clearTimeout(this.slow); const was = this.up; this.up = false; this.ws = null; if (was) this.changed(); if (!this.dead) { clearTimeout(this.retry); this.retry = setTimeout(() => this.open(), Math.min(2500, 300 * 2 ** this.tries++)); } }
  kick() { const w = this.ws; this.ws = null; if (w) { w.onclose = w.onerror = w.onmessage = null; try { w.close(); } catch {} } this.lost(); }
  check() { if (this.up && this.ws?.readyState === 1) { this.ws.send(new Uint8Array([0xC0, 0])); const t = Date.now(); setTimeout(() => { if (this.up && this.heard < t) { this.tries = 0; this.kick(); } }, 2500); } else { this.tries = 0; this.kick(); } }   // phones quietly drop connections while they're asleep
  send(topic, bytes) { if (this.up && this.ws?.readyState === 1) { this.ws.send(Relay.packet(0x30, Relay.str(topic), bytes)); return true; } return false; }
  close() { this.dead = true; clearTimeout(this.retry); this.kick(); clearTimeout(this.retry); }
}

// a room: everyone who's typed in the same code. role is 'host' or 'player'
class Room {
  constructor(code, role, got, changed = () => {}, relays = RELAYS) { Object.assign(this, { code, role, got, changed, relays, links: [], last: {}, n: 0 }); this.ready = this.start(); }
  async start() {
    const raw = await crypto.subtle.importKey('raw', utf.encode('drop/' + this.code), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: utf.encode('drop family quiz, room v1'), iterations: 60000, hash: 'SHA-256' }, raw, 384));
    this.key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    const room = 'drop1/' + [...bits.slice(32)].map(b => b.toString(16).padStart(2, '0')).join(''); this.to = { host: room + '/h', player: room + '/p' };
    if (this.gone) return; const topics = this.role === 'host' ? [this.to.player, this.to.host] : [this.to.host];
    this.links = this.relays.map(u => new Relay(u, topics, (t, b) => this.open(t, b), () => this.changed(this.up)));
    this.wake = () => { if (document.visibilityState === 'visible') for (const l of this.links) l.check(); }; this.online = () => { for (const l of this.links) l.check(); };
    document.addEventListener('visibilitychange', this.wake); addEventListener('online', this.online);
  }
  get up() { return this.links.filter(l => l.up).length; }
  async send(o, as = this.role) {   // o.id says who it's from. The number only goes up, so old or repeated messages are easy to spot
    if (!this.key) return; this.n = Math.max(this.n + 1, Date.now()); const iv = crypto.getRandomValues(new Uint8Array(12)), body = utf.encode(JSON.stringify({ ...o, n: this.n }));
    const box = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, this.key, body)), out = new Uint8Array(12 + box.length); out.set(iv); out.set(box, 12);
    for (const l of this.links) l.send(this.to[as], out);
  }
  async open(topic, b) {
    if (b.length < 29 || b.length > 60000) return; let o;
    try { o = JSON.parse(text.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, this.key, b.slice(12)))); } catch { return; }   // not one of ours
    if (this.gone || !o || typeof o.id !== 'string' || !(o.n > (this.last[topic + o.id] || 0))) return; this.last[topic + o.id] = o.n;
    this.got(o, topic === this.to.host ? 'host' : 'player');
  }
  close() { this.gone = true; for (const l of this.links) l.close(); if (this.wake) { document.removeEventListener('visibilitychange', this.wake); removeEventListener('online', this.online); } }
}
