// ---------- the host's phone runs the game ----------
// It keeps the score, picks the questions and says what's on everybody's screen. After every change it sends the lot to every phone, its own screen included.
let HOST = null;
class Host {
  constructor({ solo = false, plays = true, saved = null } = {}) {
    Object.assign(this, { solo, plays, since: Date.now(), boot: Math.random().toString(36).slice(2), code: '', m: 1, P: [], out: [], L: [], acts: {}, g: { v: 'wait' }, set: { lvl: 3, full: '', mix: 'mix', rat: 1, slow: '', kids: 1, ...keep.get('opts') }, plan: [], i: 0, games: 0, bells: [], eras: [] });
    if (saved) Object.assign(this, { code: saved.code, m: saved.m + 1, P: saved.P, out: saved.out, set: saved.set, plan: saved.plan, i: saved.i, victim: null, games: saved.games, plays: saved.plays, near: saved.near, resume: saved.on });
    if (!saved && plays) this.add(ME.id, ME);
    if (solo) { for (const b of BOTS) this.P.push({ ...this.blank(), ...b, bot: 1, on: 1 }); this.set.rat = ''; }
    this.tick = setInterval(() => this.look(), 1000);
  }
  blank() { return { score: 0, on: 1, w: 0, b: 0, a: 0, homes: 0, seen: Date.now(), st: {} }; }

  // ----- finding a code nobody's using, and listening -----
  async open() {
    for (let k = 0; k < 6; k++) {
      this.code ||= pick(WORDS); let taken = false; const mine = this.code;
      const room = new Room(mine, 'host', (o, from) => { if (from === 'player') return this.hear(o); if (o.id !== ME.id) taken = true; else if (o.boot && o.since > this.since && this.live) this.gone('You’ve got this game open somewhere else, so it’s carrying on there.'); }, up => { offlineSay(!up && this.live); });
      this.room = room; await room.ready; const t = Date.now(); while (!room.up && Date.now() - t < 9000) await sleep(80);
      if (!room.up) { room.close(); return false; }
      for (let i = 0; i < 4 && !taken; i++) { room.send({ id: 'new' + this.boot, hi: 1 }, 'player'); await sleep(350); }   // is anyone already hosting with this word?
      if (!taken) { this.live = true; this.beat = setInterval(() => this.sendNow(), 1500); return true; }
      room.close(); this.code = '';
    }
    return false;
  }
  hear(o) {
    if (o.id === 'new' + this.boot) return; if (o.hi && !o.me) { this.push(); return; }   // someone's looking for us
    if (this.out.includes(o.id)) return this.push();
    let p = this.P.find(p => p.id === o.id);
    if (o.bye) { if (p) { if (this.g.v === 'lobby') this.P = this.P.filter(x => x !== p); else p.on = p.seen = 0; this.push(); this.ring(); } return; }
    if (!o.me) return;
    if (!p) { if (this.P.length >= 12) return; p = this.add(o.id, o.me); if (!p) return; S.join(); this.push(); }
    const was = p.on; p.seen = Date.now(); p.on = 1; p.got = o.got; if (!was) this.push();
    if (this.g.v === 'lobby') this.card(p, o.me);
    if (o.act && o.act.a > p.a) { p.a = o.act.a; this.take(p, o.act); this.push(); }
  }
  add(id, me) {
    const name = tidyName(me.name) || 'Someone', back = this.P.find(p => !p.on && !p.bot && p.name.toLowerCase() === name.toLowerCase());
    if (back) { for (const l of this.L) if (l.p === back.id) l.p = id; back.id = id; back.on = 1; back.seen = Date.now(); return back; }   // same person on a different phone, so they keep their score
    let n = name, k = 2; while (this.P.some(p => p.name.toLowerCase() === n.toLowerCase())) n = tidyName(name.slice(0, 10) + ' ' + k++);
    const free = Object.keys(FACES).filter(f => !this.P.some(p => p.face === f)), p = { ...this.blank(), id, name: n, face: free.includes(me.face) ? me.face : pick(free) || 'phones', era: clamp(Math.round(+me.era) || 1995, 1939, 2036) };
    const low = this.P.filter(p => p.on).map(p => p.score); if (this.g.v !== 'lobby' && low.length) p.score = Math.min(...low);   // turning up late starts you level with last place
    this.P.push(p); return p;
  }
  card(p, me) {   // your name and face, which you can change in the lobby
    const k = me.name + '|' + me.face + '|' + me.era; if (p.card === k) return; p.card = k; const name = tidyName(me.name), other = f => this.P.some(x => x !== p && f(x));
    if (name && !other(x => x.name.toLowerCase() === name.toLowerCase())) p.name = name; if (FACES[me.face] && !other(x => x.face === me.face)) p.face = me.face; p.era = clamp(Math.round(+me.era) || p.era, 1939, 2036); this.push();
  }
  look() {   // who's still here? A phone that's gone to sleep stops talking, so nobody waits for it
    if (this.live && !this.room.up) { for (const p of this.P) if (p.on) p.seen = Date.now(); return; }   // it's this phone that's lost signal, not all of them
    let ch = false; for (const p of this.P) { const on = +(p.bot || p.id === ME.id || Date.now() - p.seen < 9000); if (on !== p.on) { p.on = on; ch = true; } } if (ch) { this.push(); this.ring(); }
  }
  here() { return this.P.filter(p => p.on); }

  // ----- telling everyone -----
  state() { return { id: ME.id, boot: this.boot, since: this.since, code: this.code, m: this.m, i: this.i, of: this.plan.length, set: this.set, solo: +this.solo, pre: this.pre, out: this.out, in: Object.keys(this.acts), P: this.P.map(({ id, name, face, score, on, w, b, a, z, bot }) => ({ id, name, face, score, on, w, b, a, z, bot })), ...this.g, L: this.L.map(l => ({ p: l.p, s: l.s, o: l.open ? 1 : 0 })) }; }
  push() { see(this.state()); if (this.live && !this.due) { const wait = Math.max(0, 110 - (Date.now() - (this.sent || 0))); this.due = setTimeout(() => this.sendNow(), wait); } }
  sendNow() { clearTimeout(this.due); this.due = 0; this.sent = Date.now(); this.room?.send(this.state()); }
  show(v, data = {}) { this.m++; this.acts = {}; for (const p of this.P) p.z = 0; this.went = false; this.g = { v, ...data }; this.push(); this.save(); }
  save() { if (this.live) keep.set('host', { t: Date.now(), code: this.code, m: this.m, P: this.P, out: this.out, set: this.set, plan: this.plan, i: this.i + (/reveal|vote|ratted/.test(this.g.v) ? 1 : 0), games: this.games, plays: this.plays, near: this.near, on: this.playing }); }

  // ----- waiting for people -----
  ring() { for (const b of this.bells.splice(0)) b(); }
  async until(done, ms = Infinity, clock = false, each) {   // time stands still if this phone goes to sleep
    let left = ms / FAST, last = performance.now();
    while (!this.dead && !done()) { if (left <= 0) return false; await Promise.race([new Promise(r => this.bells.push(r)), sleep(clamp(left, 5, each ? 80 : 200))]); const now = performance.now(); if (!this.live || this.room.up) left -= Math.min(now - last, 500) * (this.hurry?.() ? 3 : 1); last = now; if (clock) this.g.left = Math.max(0, left); each?.(left); }
    return !this.dead;
  }
  go() { this.went = true; this.ring(); }   // the host tapped Next
  everyone() { return this.here().every(p => p.bot || this.acts[p.id]); }
  take(p, a) {   // somebody did something
    if (a.k === 'boing') { p.b++; return; } if (a.m !== this.m) return;
    if (a.k === 'allez') { p.z = clamp(a.n | 0, 1, 99); if (this.g.v !== 'play') S.poke(); return; }   // shouting at whoever's holding everyone up
    if (a.k === 'lock') this.lock(p, a); else if (!this.acts[p.id]) this.acts[p.id] = a;
    this.ring();
  }
  mine(k, x) { const p = this.P.find(p => p.id === ME.id); if (p) { this.take(p, { m: this.m, k, ...x }); this.push(); } }   // the host's own taps

  // ----- the whole evening -----
  async run() {
    if (this.resume) { this.playing = true; this.show('load', { back: 1 }); await sleep(3200); await this.game(this.i); await this.finish(); }
    while (!this.dead) { if (!this.again) await this.lobby(); this.again = false; if (this.dead) return; await this.game(0); await this.finish(); }
  }
  async lobby() { this.playing = false; this.plan = []; this.i = 0; this.pre = null; this.show('lobby'); await this.until(() => this.started); this.started = false; }
  async game(from) {
    if (!from) {
      this.games++; this.victim = this.near = null; this.rats = []; this.eras = []; const now = YOUNG();
      for (const p of this.P) { p.st = { in: 0, first: 0, chick: 0, hit: 0 }; p.score = this.set.kids && !this.solo && p.era >= now ? (this.set.full ? 400 : 250) : 0; }
      this.P = this.P.filter(p => p.on || Date.now() - p.seen < 6e5); this.plan = (this.set.full ? PLAN.full : PLAN.quick).map(type => ({ type }));
      if (this.set.rat && this.here().length > 2) for (const k of shuf(this.plan.map((x, i) => i).filter(i => i && this.plan[i].type !== 'mic')).slice(0, this.set.full ? 2 : 1)) this.plan[k].rat = 1;
    }
    this.playing = true; this.next = null;
    for (this.i = from; this.i < this.plan.length && !this.over && !this.dead; this.i++) { try { await this.question(this.plan[this.i]); } catch (e) { console.error(e); } }
    this.playing = false;
  }
  deal(step) {   // songs come from when somebody here was 14. Everybody gets a turn, and the next one's as far from the last as it can be, so it's never all Nan's or all the kids'
    let home; if (step.type === 'beat') { const far = p => Math.min(99, ...this.eras.map(e => Math.abs(e - p.era))), l = shuf(this.here()).sort((a, b) => a.homes - b.homes || far(b) - far(a)); home = l[0] || BOTS[1]; home.homes++; this.eras.push(home.era); }
    const q = DEAL[step.type](this.set, home); q.lvl = this.set.lvl; keepUsed(); return q;
  }
  async fetch(q) {   // get the song or photo in before the clock starts. If one won't load, swap it
    for (let n = 0; n < 4; n++) {
      let ok = true;
      if (q.song) { if (!LINK[q.song.id]) await links([q.song.id]); ok = LINK[q.song.id] && await cue(LINK[q.song.id]); } else if (q.file) ok = await shot(photo(q.file, q.wide));
      if (this.want !== q) return true; if (ok) { this.pre = { k: Math.random().toString(36).slice(2, 7), img: q.file ? photo(q.file, q.wide) : '', snd: q.song ? LINK[q.song.id] : '' }; return true; }
      const was = q.type; Object.keys(q).forEach(k => delete q[k]); Object.assign(q, n > 1 ? DEAL.penny(this.set) : DEAL[was](this.set, pick(this.here()) || BOTS[1]), { lvl: this.set.lvl });
    }
    return true;
  }
  ready(step) { const q = this.want = this.deal(step); return { q, lvl: this.set.lvl, got: this.fetch(q) }; }
  async question(step) {
    const first = !this.i || this.plan[this.i - 1].type !== step.type; let n = this.next; this.next = null; this.skip = false;
    if (!n || n.lvl !== this.set.lvl) n = this.ready(step);   // the host's turned it up or down since this one was picked
    if (first && this.i) this.victim = await this.mess(step.type); if (this.over || this.dead) return;
    if (first) { this.show('intro', { type: step.type, low: this.victim && this.low, who: this.victim, lvl: this.set.lvl }); await this.until(() => this.went || this.over); }
    const q = n.q, slow = !await Promise.race([n.got.then(() => true), sleep(400)]); if (slow) { this.show('load', { type: step.type }); await n.got; }
    if (this.over || this.dead) return; const k = this.pre?.k, there = () => this.here().every(p => p.bot || p.id === ME.id || p.got === k);
    if ((q.file || q.song) && !there()) { this.push(); await this.until(there, 5000); }   // give everybody's phone a chance to load it too
    q.victim = this.victim; this.q = q;
    if (q.type === 'mic') await this.bets(q);
    if (step.rat && this.here().length > 2) await this.peek(q);
    const played = !this.over && !this.dead && await this.play(q); if (!played) { this.rat = null; return; }
    const after = this.plan[this.i + 1]; await this.reveal(q, after);
    if (step.rat && this.rat && !this.over) await this.unmask();
  }
  async play(q) {
    const l = LEVEL[q.lvl], T = secs(q, q.lvl).map(s => s * 1000 * (this.set.slow ? 1.5 : 1)), n = nums(q), song = !!q.song, bots = this.P.filter(p => p.bot).map(p => ({ p, x: think(p, q, q.lvl, q.bets?.[p.id]) }));
    this.L = []; this.shut = false; const is = p => this.L.some(l => l.p === p.id && !l.open), all = () => this.skip || this.over || this.here().every(p => p.bot ? !bots.find(b => b.p === p)?.x || is(p) : is(p));
    const pub = { type: q.type, lvl: q.lvl, victim: q.victim, low: q.victim && this.low, deep: q.deep, tag: q.tag, opts: q.opts, who: q.who, clip: q.clip, emo: q.emo, ask: q.ask, u: q.u, walls: q.walls, img: this.pre?.img, snd: this.pre?.snd, fx: q.fx, fy: q.fy, bets: q.bets };
    this.show('play', { q: pub, s: -1, left: 0, T: 0, rat: this.rat && { id: this.rat.id } }); await this.until(() => this.skip, song ? 2400 : 1500);
    this.hurry = !this.solo ? null : (() => this.g.v === 'play' && this.L.some(l => l.p === ME.id && !l.open));   // on your own, nobody wants to sit and watch computers think
    for (let s = 0; s < 5 && !all(); s++) {
      const t = T[s] / FAST; Object.assign(this.g, { s, T: t, left: t }); if (q.clues) this.g.q.clues = q.clues.slice(0, s + 1); this.push();
      await this.until(all, T[s], true, left => { let ch; for (const b of bots) if (b.x && !is(b.p) && b.x.s <= s && (b.x.s < s || 1 - left / t >= b.x.t)) { this.lock(b.p, b.x); ch = true; } if (ch) this.push(); });
    }
    this.g.left = 0; await this.until(all, 1300 * FAST); await this.until(() => all() || !this.L.some(l => l.open), 9500 * FAST);   // stragglers, and anyone who's buzzed but hasn't picked yet
    this.shut = true; this.hurry = null; await sleep(500 / FAST); return !this.skip && !this.over;
  }
  lock(p, a) {
    const q = this.q, now = this.g.s; if (this.g.v !== 'play' || this.shut || now < 0) return; let l = this.L.find(l => l.p === p.id); if (l && !l.open) return;
    const s = l ? l.s : clamp(a.s | 0, Math.max(0, now - 1), now), hidden = q.opts && LEVEL[q.lvl].buzz > s;   // you get the number that was on your screen when you tapped, even if it dropped on the way here
    const x = { p: p.id, s, stake: q.bets ? q.bets[p.id] || 200 : nums(q)[s] }; if (q.bets) x.risk = risk(x.stake, p.score);
    if (a.buzz) { if (!hidden || l) return; this.L.push({ ...x, open: 1 }); }
    else {
      if (q.opts) x.pick = typeof a.pick === 'string' ? a.pick : q.opts[a.pick] ?? null; else if (q.at) { if (!Array.isArray(a.at) || !a.at.every(Number.isFinite)) return; x.at = [clamp(a.at[0], -90, 90), a.at[1]]; x.err = km(x.at, q.at); } else { if (!(a.guess > 0)) return; x.guess = a.guess; x.err = Math.abs(Math.log10(a.guess / q.v)); }
      if (l) Object.assign(l, x, { open: 0 }); else this.L.push(x);
    }
    if (!l) S.lock();
  }
  async reveal(q, after) {
    for (const l of this.L) if (l.open) { l.open = 0; l.pick = null; }
    const L = this.L, d = judge(q, L, q.lvl), did = {}, right = L.filter(l => l.pick === q.a).length, all = this.P.filter(p => p.on || L.some(l => l.p === p.id));
    for (const p of all) {
      const l = L.find(l => l.p === p.id), st = p.st, at = l && !q.bets ? money(nums(q)[l.s]) : ''; p.score += d[p.id] || 0;
      did[p.id] = !l ? (p.on ? 'Chickened out' : 'Wandered off') : q.opts ? (l.pick === q.a ? `Got it at ${at}` : l.pick ? `Said ${l.pick} at ${at}` : 'Buzzed, then froze')
        : (l.bang ? 'Bang on, ' : '') + (q.at ? `${l.err < 1 ? 'less than 1' : num(l.err)} km off` : q.victim === p.id ? `${bananas(l.guess, q.u)} bananas (${size(l.guess, q.u)})` : size(l.guess, q.u)) + (at && `, in at ${at}`) + (d[p.id] ? '' : ', tied');
      did[p.id] = did[p.id][0].toUpperCase() + did[p.id].slice(1);
      if (!l) { if (p.on) st.chick++; } else { st.in++; if (!l.s && q.type !== 'mic') st.first++; if (q.at) { const w = q.place.split(',')[0]; if (st.best === undefined || l.err < st.best) { st.best = l.err; st.bestAt = w; } if (st.worst === undefined || l.err > st.worst) { st.worst = l.err; st.worstAt = w; } } if (q.bets && d[p.id] < 0) st.blew = -d[p.id]; }
    }
    const head = { beat: () => [q.song.t, `${q.song.a}, ${q.deep ? '' : 'top ten in '}${q.song.y}`], pin: () => [q.place, q.fact], penny: () => [q.a, right === all.length ? 'Everyone got it.' : right ? `${right} out of ${all.length} got it.` : 'Nobody got it.'], jaw: () => [size(q.v, q.u, 3), q.fact], mic: () => [q.place, `${q.song.a} ${q.born ? 'was born here' : 'got together here'}. That was ${q.song.t}.`] }[q.type]();
    if (!after) this.near = Object.fromEntries(L.filter(l => l.err >= 0).map(l => [l.p, +l.err.toFixed(2)]));
    const v = { type: q.type, near: after ? null : this.near, head, d, did, at: q.at, pins: q.at && L.map(l => ({ p: l.p, at: l.at })), song: q.song?.id, by: q.by, snd: q.song && this.pre?.snd, rat: this.rat ? 1 : 0, last: !after };
    this.show('reveal', v); if (after) this.next = this.later(after); await this.until(() => this.went || this.over);
  }
  later(step) { const n = { lvl: this.set.lvl, q: this.want = this.deal(step) }; n.got = this.fetch(n.q); return n; }   // the next one loads while everyone's arguing about this one

  // ----- the bits in between -----
  async bets(q) {
    const all = this.here().map(p => p.score); this.show('bet', { left: 25000, T: 25000, all }); q.bets = {};
    await this.until(() => this.everyone() || this.over, 25000, true);
    for (const p of this.P) { const o = stakes(p.score, all), top = p.score >= Math.max(...all); q.bets[p.id] = p.bot ? pick(top ? [o[0], o.at(-2)] : [o.at(-2), o.at(-1)]) : o.includes(this.acts[p.id]?.n) ? this.acts[p.id].n : o[0]; }
  }
  async mess(type) {   // whoever's last gets to mess with somebody
    const l = this.here(); this.rat = null; if (l.length < 2) return null;
    const low = pick(l.filter(p => p.score === Math.min(...l.map(p => p.score)))), others = l.filter(p => p !== low); let v = others.length === 1 ? others[0] : null;
    if (!v && low.bot) { v = Math.random() < .5 ? others.sort((a, b) => b.score - a.score)[0] : pick(others); }
    if (!v) { this.show('last', { low: low.id, type, left: 20000, T: 20000 }); await this.until(() => this.acts[low.id] || !low.on || this.over, 20000, true); v = others.find(p => p.id === this.acts[low.id]?.who) || pick(others); }
    v.st.hit = (v.st.hit || 0) + 1; this.low = low.id; return v.id;
  }
  async peek(q) {   // one person finds out the answer. Everybody has to look, so nobody can tell who
    const l = this.here(), rest = l.filter(p => !(this.rats || []).includes(p.id)); this.rat = pick(rest.length ? rest : l); (this.rats ||= []).push(this.rat.id);
    this.show('rat', { rat: { id: this.rat.id, tip: q.type === 'jaw' ? size(q.v, q.u, 3) : q.a || q.place }, need: need(l.length - 1), left: 30000, T: 30000 });
    await this.until(() => this.everyone() || this.over, 30000, true); await sleep(900 / FAST);
  }
  async unmask() {
    const rat = this.rat; this.show('vote', { rat: { id: rat.id }, left: 25000, T: 25000 }); await this.until(() => this.everyone() || this.over, 25000, true);
    const votes = Object.entries(this.acts).filter(([id]) => id !== rat.id), spot = votes.filter(([, a]) => a.who === rat.id).map(([id]) => id), n = need(this.here().filter(p => p !== rat).length), caught = spot.length >= n, d = caught ? { [rat.id]: -500 } : {};
    for (const id of spot) d[id] = 200; for (const p of this.P) p.score += d[p.id] || 0; rat.st.rat = caught ? 'caught' : 'got away';
    this.rat = null; this.show('ratted', { who: rat.id, spot, voters: votes.length, caught, d, last: this.i === this.plan.length - 1 }); await this.until(() => this.went || this.over);
  }
  async finish() {
    if (this.dead) return; this.next = null; if (this.over) { this.over = false; return; } const r = ranked(this.here(), this.near); if (!r.length) return; for (const p of champs(r, this.near)) p.w++;
    this.show('end', { awards: awards(r), near: this.near }); await this.until(() => this.went || this.again || this.over); this.over = false;
  }
  kick(id) { this.P = this.P.filter(p => p.id !== id); this.out.push(id); this.push(); this.ring(); }
  change(k, v) { this.set[k] = v; this.remember(); this.push(); }
  remember() { const o = { ...this.set }; if (this.solo) delete o.rat; keep.set('opts', { ...keep.get('opts'), ...o }); }   // practising on your own switches the Rat off, but only for that
  quit() { this.over = true; this.ring(); }   // back to the lobby
  gone(why) { this.close(); home(why); }
  close() { this.dead = true; this.live = false; clearInterval(this.tick); clearInterval(this.beat); clearTimeout(this.due); this.room?.close(); this.ring(); if (HOST === this) HOST = null; stop(); }
  async shutUp() { this.g = { v: 'gone' }; this.m++; this.sendNow(); await sleep(400); keep.set('host', null); this.close(); }   // tell everyone it's over, then go
}
// something for everybody, not just the winner. One each, best first
function awards(r) {
  const A = [], got = new Set(), give = (p, t, x) => { if (p && !got.has(p.id) && A.length < 3) { got.add(p.id); A.push({ p: p.id, t, x }); } }, top = f => [...r].sort((a, b) => (f(b) ?? -1e9) - (f(a) ?? -1e9))[0], s = p => p.st || {};
  let p = top(p => s(p).blew); if (s(p).blew >= 500) give(p, 'Went big, went home', `Blew ${money(s(p).blew)} on the last one`);
  p = top(p => s(p).worst); if (s(p).worst > 3000) give(p, 'Hopeless with a map', `${num(s(p).worst)} km off ${s(p).worstAt}`);
  p = top(p => s(p).first); if (s(p).first > 1) give(p, 'No fear', `Went in at the top number ${s(p).first} times`);
  p = top(p => s(p).chick); if (s(p).chick > 1) give(p, 'Biggest chicken', `Bottled it ${s(p).chick} times`);
  p = top(p => s(p).best === undefined ? undefined : -s(p).best); if (s(p).best < 200) give(p, 'Human sat nav', `${s(p).best < 1 ? 'Under 1' : num(s(p).best)} km off ${s(p).bestAt}`);
  p = r.find(p => s(p).rat === 'got away'); give(p, 'Slippery', 'Was the Rat and got away with it');
  p = top(p => s(p).hit); if (s(p).hit > 1) give(p, 'Punchbag', `Got messed with ${s(p).hit} times`);
  return A;
}
