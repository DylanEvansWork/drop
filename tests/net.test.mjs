// checks the bit that connects the phones, against the real relays. run: node net.test.mjs
import { readFileSync } from 'node:fs';
globalThis.document = new EventTarget(); document.visibilityState = 'visible'; globalThis.addEventListener ??= () => {}; globalThis.removeEventListener ??= () => {};   // just enough of a browser
import { setMaxListeners } from 'node:events'; setMaxListeners(0, document);
const { Relay, Room, RELAYS } = new Function(readFileSync(new URL('../src/net.js', import.meta.url), 'utf8') + ';return {Relay,Room,RELAYS}')();
const wait = ms => new Promise(r => setTimeout(r, ms)), until = async (f, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (f()) return Date.now() - t; await wait(20); } return -1; };
const code = () => 'T' + Math.random().toString(36).slice(2, 9).toUpperCase(); let bad = 0; const ok = (name, yes, more = '') => { console.log(yes ? 'ok  ' : 'FAIL', name, more); if (!yes) bad++; };

async function pieces() {   // packets cut in half, several stuck together, and a long one
  const Real = globalThis.WebSocket, sent = []; let sock; class Fake { constructor() { sock = this; this.readyState = 1; setTimeout(() => this.onopen(), 1); } send(b) { sent.push(b); } close() { this.onclose?.(); } } globalThis.WebSocket = Fake;
  const heard = [], r = new Relay('wss://x/', ['a'], (t, b) => heard.push([t, b.length]), () => {}); await wait(20); globalThis.WebSocket = Real;
  const put = b => sock.onmessage({ data: new Uint8Array(b).buffer }), big = Relay.packet(0x30, Relay.str('a'), new Uint8Array(3000)), small = Relay.packet(0x30, Relay.str('a'), new Uint8Array(5));
  put([0x20, 2, 0, 0]); put([0x90, 3, 0, 1, 0]); ok('connects when told yes', r.up && sent.length === 2);
  put(big.slice(0, 1)); put(big.slice(1, 2)); put(big.slice(2, 900)); put([...big.slice(900), ...small, ...small.slice(0, 3)]); put(small.slice(3)); ok('puts broken-up messages back together', JSON.stringify(heard) === '[["a",3000],["a",5],["a",5]]', JSON.stringify(heard)); r.close();
}
async function each(url) {   // host and three phones, using only this relay
  const c = code(), got = [[], [], []], back = []; const h = new Room(c, 'host', o => { if (o.id !== 'h') back.push(o); }, () => {}, [url]), P = got.map(g => new Room(c, 'player', o => g.push(o), () => {}, [url]));
  await h.ready; const up = await until(() => h.up && P.every(p => p.up), 12000); if (up < 0) { ok(url.replace(/.*@|wss:\/\//g, ''), false, 'did not connect'); return [h, ...P].forEach(r => r.close()); }
  await wait(400); const T = [];
  for (let i = 0; i < 12; i++) { const t = Date.now(), k = got.map(g => g.length); h.send({ id: 'h', i, pad: 'x'.repeat(1800) }); const d = await until(() => got.every((g, j) => g.length > k[j]), 2500); T.push(d < 0 ? Infinity : Date.now() - t); await wait(60); }
  for (const [j, p] of P.entries()) p.send({ id: 'p' + j, hi: 1 }); await until(() => back.length === 3, 2500); T.sort((a, b) => a - b); const lost = T.filter(x => x === Infinity).length;
  ok(url.replace(/.*@|wss:\/\//g, '').padEnd(34), back.length === 3 && lost < 3, `connect ${up} ms, all three phones have it in ${T[5]} ms, slowest ${T[11 - lost]}, lost ${lost}/12`); [h, ...P].forEach(r => r.close());
}
async function together() {   // all relays at once: no repeats, wrong codes hear nothing, and losing relays mid-game doesn't matter
  const c = code(), got = [], nosy = []; const h = new Room(c, 'host', () => {}, () => {}, [...RELAYS, 'wss://not-a-real-relay.invalid/mqtt']), p = new Room(c, 'player', o => got.push(o.i)), x = new Room(code(), 'player', o => nosy.push(o)); await h.ready; await until(() => h.up >= 3 && p.up >= 3, 12000);
  const start = [h.up, p.up]; let i = 0; const say = async n => { for (let k = 0; k < n; k++) { h.send({ id: 'h', i: i++ }); await wait(70); } await wait(500); };
  await say(10); ok('no repeats, nothing lost, dead relay ignored', got.length === 10 && new Set(got).size === 10, `${got.length}/10 with ${start} relays up`); ok('wrong code hears nothing', nosy.length === 0);
  for (const l of p.links.slice(0, 2)) l.ws?.close(); const k = got.length; await say(10); ok('two relays drop on one phone: nobody notices', got.length - k === 10, `${got.length - k}/10 got through`);
  for (const r of [h, p]) for (const l of r.links) l.ws?.close(); const z = got.length, t0 = Date.now(); while (got.length === z && Date.now() - t0 < 9000) { h.send({ id: 'h', i: i++ }); await wait(100); } ok('everything drops at once: back in by itself', got.length > z && Date.now() - t0 < 4000, `${Date.now() - t0} ms`);
  const b = await until(() => h.up >= 3 && p.up >= 3, 9000); ok('they come back by themselves', b >= 0, `${b} ms`); const m = got.length; await say(5); ok('and it all still works', got.length - m === 5); [h, p, x].forEach(r => r.close());
}
await Promise.all([pieces(), wait(60).then(() => Promise.all([...RELAYS.map(each), together()]))]); console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
