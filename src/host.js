// ---------- the host's phone runs the game ----------
// It keeps the score, picks the questions and says what's on everybody's screen. After every change it sends the lot to every phone, its own screen included.
let HOST = null;
class Host {
  constructor({ solo = false, plays = true, saved = null } = {}) {
    Object.assign(this, { solo, plays, since: Date.now(), boot: Math.random().toString(36).slice(2), code: '', m: 1, P: [], out: [], L: [], acts: {}, g: { v: 'wait' }, set: { lvl: 3, full: '', mix: 'mix', rat: 1, slow: '', kids: 1, ...keep.get('opts') }, plan: [], i: 0, games: 0, bells: [] });
    if (saved) Object.assign(this, { code: saved.code, m: saved.m + 1, P: saved.P, out: saved.out, set: saved.set, plan: saved.plan, i: saved.i, victim: null, games: saved.games, plays: saved.plays, near: saved.near, resume: saved.on });
    if (!saved && plays) this.add(ME.id, ME);
    if (solo) { for (const b of BOTS) this.P.push({ ...this.blank(), ...b, bot: 1, on: 1 }); this.set.rat = ''; }
    this.tick = setInterval(() => this.look(), 1000);
  }
  blank() { return { score: 0, on: 1, w: 0, b: 0, a: 0, seen: Date.now(), st: {} }; }

  // ----- finding a code nobody's using, and listening -----
  async open() {
    for (let k = 0; k < 6; k++) {
      this.code ||= pick(WORDS); let taken = false; const mine = this.code;
      const room = new Room(mine, 'host', (o, from) => { if (from === 'player') { if (!this.live && /^new/.test(o.id) && o.id !== 'new' + this.boot) taken = true; return this.hear(o); } if (o.id !== ME.id) taken = true; else if (o.boot && o.since > this.since && this.live) this.gone('You’ve got this game open somewhere else, so it’s carrying on there.'); }, up => { offlineSay(!up && this.live); });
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
    if (!o.me) return; const echo = o.c && [+o.c, Date.now()];
    if (!p) { if (this.P.length >= 12) return; p = this.add(o.id, o.me); if (!p) return; S.join(); this.push(); }
    const was = p.on; p.seen = Date.now(); p.on = 1; p.got = o.got; if (echo) p.echo = echo; if (!was) this.push();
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
  state() { return { id: ME.id, boot: this.boot, since: this.since, code: this.code, m: this.m, i: this.i, of: this.plan.length, set: this.set, solo: +this.solo, pre: this.pre, out: this.out, in: Object.keys(this.acts), P: this.P.map(({ id, name, face, score, on, w, b, a, z, bot, echo }) => ({ id, name, face, score, on, w, b, a, z, bot, c: echo })), now: Date.now(), ...this.g, L: this.L.map(l => ({ p: l.p, s: l.s, o: +!!l.open, k: +(l.ok === true), n: l.no, z: l.pass, h: l.half })) }; }   // o: typing it in. k: got it. n: the last number they got it wrong on. z: the last one they passed on. h: got half of it
  push() { see(this.state()); if (this.live && !this.due) { const wait = Math.max(0, 110 - (Date.now() - (this.sent || 0))); this.due = setTimeout(() => this.sendNow(), wait); } }
  sendNow() { clearTimeout(this.due); this.due = 0; this.sent = Date.now(); this.room?.send(this.state()); }
  show(v, data = {}) { this.m++; this.acts = {}; for (const p of this.P) p.z = 0; this.went = false; this.g = { v, ...data }; this.push(); this.save(); }
  save() { if (this.live) keep.set('host', { t: Date.now(), code: this.code, m: this.m, P: this.P, out: this.out, set: this.set, plan: this.plan, i: this.i + (/reveal|vote|ratted|table/.test(this.g.v) ? 1 : 0), games: this.games, plays: this.plays, near: this.near, on: this.playing }); }

  // ----- waiting for people -----
  ring() { for (const b of this.bells.splice(0)) b(); }
  async until(done, ms = Infinity, clock = false, each) {   // time stands still if this phone goes to sleep
    let left = ms / FAST, last = performance.now();
    while (!this.dead && !done()) { if (left <= 0) return false; await Promise.race([new Promise(r => this.bells.push(r)), sleep(clamp(left, 5, each ? 80 : 200))]); const now = performance.now(); if (!this.live || this.room.up) left -= Math.min(now - last, 500) * (this.hurry?.() ? 3 : 1); last = now; if (clock) this.g.left = Math.max(0, left); left = each?.(left) ?? left; }
    return !this.dead;
  }
  go() { this.went = true; this.ring(); }   // the host tapped Next
  everyone() { return this.here().every(p => p.bot || this.acts[p.id]); }
  take(p, a) {   // somebody did something
    if (a.k === 'boing') { p.b++; return; } if (a.m !== this.m) return;
    if (a.k === 'allez') { p.z = clamp(a.n | 0, 1, 99); if (this.g.v !== 'play') S.poke(); return; }   // shouting at whoever's holding everyone up
    if (/^(lock|buzz|say|pass)$/.test(a.k) && this.g.v === 'play') this.lock(p, a); else if (this.hands) this.hands(p, a); else if (!this.acts[p.id]) this.acts[p.id] = a;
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
      this.games++; this.victim = this.near = null; this.rats = []; const now = YOUNG();
      for (const p of this.P) { p.st = { first: 0, hit: 0 }; p.score = this.set.kids && !this.solo && p.era >= now ? (this.set.full ? 400 : 250) : 0; }
      this.P = this.P.filter(p => p.on || Date.now() - p.seen < 6e5); this.plan = (this.set.full ? PLAN.full : PLAN.quick).map(type => ({ type: type === 'mini' ? this.nextMini() : type === 'chat' ? this.nextChat() : type }));
      if (this.set.rat && this.here().length > 2) for (const k of shuf(this.plan.map((x, i) => i).filter(i => i && ROUND[this.plan[i].type].kind !== 'mini' && this.plan[i].type !== 'mic')).slice(0, this.set.full ? 2 : 1)) this.plan[k].rat = 1;
    }
    this.playing = true; this.next = null; if (!from) await this.ready('rules', { young: this.P.filter(p => p.on && p.score > 0).map(p => p.id) });
    for (this.i = from; this.i < this.plan.length && !this.over && !this.dead; this.i++) { try { await this.question(this.plan[this.i]); } catch (e) { console.error(e); } }
    this.playing = false;
  }
  nextMini() { let l = keep.get('minis') || []; if (!Array.isArray(l) || !l.length || !MINIS.includes(l[0])) l = shuf(MINIS); if (keep.get('newest') !== 'eye18') { keep.set('newest', 'eye18'); l = ['eye', ...l.filter(x => x !== 'eye')]; } keep.set('minis', l.slice(1)); return l[0]; }   // they all get a go before any comes round again, and a new one jumps the queue
  nextChat() { const t = keep.get('chat') === 'penny' ? 'jaw' : 'penny'; keep.set('chat', t); return t; }
  async ready(v, data) {   // everybody says when they've read it, so nobody gets rushed. The host can go without someone who's wandered off
    this.show(v, data); const t = Date.now(); await this.until(() => this.over || this.everyone() || this.went && (Date.now() - t > 6000 / FAST || !this.here().some(p => p.id === ME.id)));
    if (!this.over) await sleep(350 / FAST);
  }
  deal(step) {   // each song's picked for one person. Everybody gets a turn, and whoever's known the fewest so far goes first and gets a few more, so it's fair on one kid with four grandparents
    const l = this.here(), had = l.map(p => p.heard).filter(x => x >= 0), least = had.length ? Math.min(...had) : 0; for (const p of l) p.heard ??= least;
    const q = DEAL[step.type](this.set, () => shuf(l).sort((a, b) => a.heard - b.heard)[0] || BOTS[1], l, (song, home, n = 1) => { for (const p of l) p.heard += n * (rings(p.era, song) / 2 + (p === home)); }); q.lvl = this.set.lvl; if (step.type === 'mic') q.x2 = 1; keepUsed(); return q;
  }
  async fetch(q) {   // get the songs or photos in before the clock starts. If one won't load, swap it
    for (let n = 0; n < 4; n++) {
      const songs = q.songs || (q.song ? [q.song] : []), pics = q.pics || (q.file ? [q] : []), pic = x => photo(x.file, q.wide || 960); let ok = true;
      if (songs.length) { const miss = songs.map(s => s.id).filter(id => !LINK[id]); if (miss.length) await links(miss); const good = await Promise.all(songs.map(s => LINK[s.id] ? cue(LINK[s.id]) : false)); if (/needle|word/.test(q.type) && good.filter(Boolean).length > 1) q.songs = songs.filter((_, i) => good[i]); else ok = good.every(Boolean); }
      if (pics.length) { const good = await Promise.all(pics.map(x => shot(pic(x)))); if (q.pics && good.some(Boolean)) q.pics = pics.filter((_, i) => good[i]); else ok = good.every(Boolean); }
      if (this.want !== q) return true; if (ok) { this.pre = { k: Math.random().toString(36).slice(2, 7), imgs: pics.map(pic), snds: (q.songs || songs).map(s => LINK[s.id]) }; return true; }
      const was = q.type, { x2 } = q, y = this.deal({ type: n > 1 ? 'penny' : was }); Object.keys(q).forEach(k => delete q[k]); Object.assign(q, y, { x2 });
    }
    return true;
  }
  prepare(step) { const q = this.want = this.deal(step); return { q, lvl: this.set.lvl, got: this.fetch(q) }; }
  async question(step) {
    const before = this.plan.slice(0, this.i).map(x => x.type), first = !before.includes(step.type); let n = this.next; this.next = null; this.skip = false; this.L = []; this.rat = null;
    if (!n || n.lvl !== this.set.lvl) n = this.prepare(step);   // the host's turned it up or down since this one was picked
    this.victim = first && HIT[step.type] && this.i ? await this.mess(step.type) : null; if (this.over || this.dead) return;
    await this.ready('intro', { type: step.type, low: this.victim && this.low, who: this.victim, lvl: this.set.lvl, again: +!first, last: +(this.i === this.plan.length - 1) });
    const q = n.q, slow = !await Promise.race([n.got.then(() => true), sleep(400)]); if (slow) { this.show('load', { type: step.type }); await n.got; }
    if (this.over || this.dead) return; const k = this.pre?.k, there = () => this.here().every(p => p.bot || p.id === ME.id || p.got === k);
    if ((q.file || q.song || q.songs || q.pics) && !there()) { this.push(); await this.until(there, q.songs || q.pics ? 7000 : 5000); }   // give everybody's phone a chance to load it too
    q.victim = this.victim; this.q = q; const kind = ROUND[q.type].kind;
    if (step.rat && this.here().length > 2) await this.peek(q);
    const played = !this.over && !this.dead && await (kind === 'mini' ? this.mini(q) : this.play(q, kind)); if (!played) { this.rat = null; return; }
    const after = this.plan[this.i + 1], was = Object.fromEntries(this.P.map(p => [p.id, p.score])); await this.reveal(q, after);
    if (step.rat && this.rat && !this.over) await this.unmask();
    if (after && !this.over && !this.dead) { this.show('table', { was, left: this.plan.length - 1 - this.i }); await this.until(() => this.went || this.over); }   // who's winning
  }
  async play(q, kind) {
    const slow = this.set.slow ? 1.5 : 1, T = secs(q, q.lvl).map(s => s * 1000 * slow), quick = kind === 'quick', bots = this.P.filter(p => p.bot).map(p => ({ p, x: think(p, q, q.lvl) })), out = () => this.skip || this.over; this.L = []; this.shut = false;
    const pub = { type: q.type, lvl: q.lvl, victim: q.victim, low: q.victim && this.low, x2: q.x2, tag: q.tag, clip: q.clip, emo: q.emo, ask: q.ask, u: q.u, gap: q.gap, k: q.k, img: this.pre?.imgs[0], snds: this.pre?.snds, fx: q.fx, fy: q.fy, type_ms: (q.type === 'double' ? 20 : TYPE) * 1000 * slow };
    this.show('play', { q: pub, s: -1, left: 0, T: 0, rat: this.rat && { id: this.rat.id } }); await this.until(out, 2600);
    await (quick ? this.quick(q, T, bots, out) : this.closest(q, T, bots, out, slow));
    this.shut = true; this.hurry = null; await sleep(500 / FAST); return !this.skip && !this.over;
  }
  // Name it before the number drops. You have to come up with it yourself till it's down to the last hundred, so a lucky stab early on is worth nothing
  async quick(q, T, bots, out) {
    const find = p => this.L.find(l => l.p === p.id), idle = (p, s) => { const l = find(p); return l && (l.ok || !l.open && (l.no >= s || l.pass >= s)); }, typing = () => this.here().some(p => find(p)?.open);
    this.hurry = !this.solo ? null : () => this.g.v === 'play' && !!find({ id: ME.id })?.ok;   // on your own, nobody wants to sit and watch computers think
    for (let s = 0; s < 5 && !out() && !this.here().every(p => find(p)?.ok); s++) {
      const t = T[s] / FAST; Object.assign(this.g, { s, T: t, left: t, hold: 0 }); this.help(q, s); if (s === 4) Object.assign(this.g.q, { opts: q.opts, who: q.who }); this.push();
      await this.until(() => out() || this.here().every(p => idle(p, s)), T[s], true, left => { let ch; for (const b of bots) for (const x of b.x) if (!x.done && x.s === s && 1 - left / t >= x.t) { x.done = ch = 1; this.answer(this.entry(b.p), s, x.ok, x.ok ? '' : pick(q.opts.filter(o => o !== q.a))); } if (ch) this.push(); });
      if (typing() && !out()) { this.g.hold = 1; this.g.left = 0; this.push(); await this.until(() => out() || !typing(), (this.g.q.type_ms * 2 + 2500) * FAST); for (const l of this.L) if (l.open) { l.open = 0; l.no = s; } }   // the number waits while somebody's typing, so slow thumbs don't cost you
    }
    this.g.left = 0; if (!out()) await this.until(() => out() || this.here().every(p => p.bot || idle(p, 4)), 1300 * FAST);   // stragglers
  }
  help(q, s) {   // the lower the number, the more you get told
    const g = this.g.q; if (q.clues) { g.clues = q.clues.slice(0, s + 2); g.blank = blanks(q.a, Math.min(s, 3)); } if (q.song && s >= LEVEL[q.lvl].hint) g.by = q.song.a;
    if (q.type === 'double') { const k = s + (q.lvl < 2); if (k > 0) g.blank = blanks(q.a, k > 2 ? 3 : 0); if (k > 1) g.also = q.songs.map((x, i) => q.k[i] === 't' ? `by ${x.a}` : `singing ${x.t}`); if (k > 2) g.link = q.link; }
  }
  // Everyone answers and the best one wins. How long you took makes no difference
  async closest(q, T, bots, out, slow) {
    const all = T.reduce((a, b) => a + b), marks = T.map((_, i) => T.slice(0, i).reduce((a, b) => a + b, 0)), is = p => this.L.some(l => l.p === p.id), done = () => out() || this.here().every(is); let short = false;
    this.hurry = !this.solo ? null : () => this.g.v === 'play' && is({ id: ME.id }); Object.assign(this.g, { s: 0, T: all / FAST, left: all / FAST }); this.push();
    await this.until(done, all, true, left => {
      let ch; const gone = all - left * FAST, s = marks.findLastIndex(m => gone >= m); if (s > this.g.s) { this.g.s = s; ch = 1; }
      for (const b of bots) if (!is(b.p) && gone / all >= b.x.t) { this.lock(b.p, b.x); ch = 1; }
      const l = this.here(), cap = HURRY * 1000 * slow / FAST, cutIt = !short && l.length > 1 && l.filter(is).length >= l.length / 2; if (cutIt) { short = true; if (left > cap) { left = cap; this.g.left = left; this.g.rush = 1; ch = 1; } }
      if (ch) this.push(); return left;
    });
    this.g.left = 0; await this.until(() => out() || this.here().every(p => p.bot || is(p)), 1300 * FAST);
  }
  entry(p) { let l = this.L.find(l => l.p === p.id); if (!l) this.L.push(l = { p: p.id, s: 0, no: -1, pass: -1 }); return l; }
  answer(l, s, ok, said) { l.open = 0; l.s = s; if (ok) { l.ok = true; S.win(); } else { l.no = s; if (said) l.said = said; } }
  lock(p, a) {
    const q = this.q, now = this.g.s; if (this.g.v !== 'play' || this.shut || now < 0) return;
    const s = clamp(a.s | 0, Math.max(0, now - 1), now);   // you get the number that was on your screen when you tapped, even if it dropped on the way here
    if (q.opts) {
      const l = this.entry(p); if (l.ok) return;
      if (a.k === 'buzz') { if (s < 4 && !l.open && l.no < s) { l.open = 1; l.s = s; } }
      else if (a.k === 'say') { if (l.open) { const t = String(a.t || '').slice(0, 90), n = q.type === 'double' ? smashed(t, q) : +(!!t && same(t, q.a)); l.half = +(n === .5); this.answer(l, l.s, n === 1, clean(t)); } }
      else if (a.k === 'pass') { if (!l.open) l.pass = Math.max(l.pass, s); }
      else if (now === 4 && !l.open && l.no < 4 && q.opts[a.pick]) this.answer(l, 4, q.opts[a.pick] === q.a, q.opts[a.pick]);
      return;
    }
    if (this.L.some(l => l.p === p.id)) return; const x = { p: p.id, s };
    if (q.at) { if (!Array.isArray(a.at) || !a.at.every(Number.isFinite)) return; x.at = [clamp(a.at[0], -90, 90), a.at[1]]; x.err = km(x.at, q.at); if (x.err >= 10) x.err = Math.round(x.err); else x.err = +x.err.toFixed(1); }
    else { if (!(a.guess > 0)) return; x.guess = sig(a.guess, 3); x.err = times(x.guess, q.v) - 1; }
    this.L.push(x); S.lock();
  }
  async reveal(q, after) {
    for (const l of this.L) l.open = 0; const kind = ROUND[q.type].kind, L = kind === 'quick' ? this.L.filter(l => l.ok || l.said || l.no >= 0) : this.L, d = judge(q, L), did = {}, place = {}, right = L.filter(l => l.ok === true).length, all = this.P.filter(p => p.on || L.some(l => l.p === p.id)), best = all.find(p => L.some(l => l.p === p.id && l.place === 0)), N = nums(q);
    for (const p of all) {
      const l = L.find(l => l.p === p.id), st = p.st; p.score += d[p.id] || 0; if (l && l.place !== undefined) place[p.id] = l.place; if (d[p.id] >= N[0]) st.first = (st.first || 0) + 1;
      did[p.id] = !l ? (!p.on ? 'Wandered off' : kind === 'quick' ? 'Didn’t have a clue' : kind === 'mini' ? 'Sat it out' : 'Didn’t lock anything in') : kind === 'quick' ? (l.ok ? `Got it at ${money(N[l.s])}` : l.said ? `Said ${l.said}` : 'Ran out of time typing') : kind === 'mini' ? l.say
        : q.at ? `${l.err < 1 ? 'Less than 1' : l.err.toLocaleString('en-GB')} km away` : `${q.victim === p.id ? `${bananas(l.guess, q.u)} bananas` : size(l.guess, q.u, 3)}${times(l.guess, q.v) < 1.02 ? ', bang on' : `, ${times(l.guess, q.v).toLocaleString('en-GB')} times too ${l.guess > q.v ? 'big' : 'small'}`}`;
      if (l && q.at) { const w = q.place.split(',')[0]; if (st.best === undefined || l.err < st.best) { st.best = l.err; st.bestAt = w; } if (st.worst === undefined || l.err > st.worst) { st.worst = l.err; st.worstAt = w; } }
      if (q.type === 'piano' && l?.ok) st.nerve = -l.err;
    }
    const top = best?.name, head = { beat: () => [q.song.t, `${q.song.a}, ${q.deep ? '' : 'top ten in '}${q.song.y}`], pin: () => [q.place, q.fact], penny: () => [q.a, right === all.length ? 'Everyone got it.' : right ? `${right} out of ${all.length} got it.` : 'Nobody got it.'], jaw: () => [size(q.v, q.u, 3), q.fact], double: () => [q.a, `${q.songs.map(x => `${x.t} by ${x.a}`).join(', then ')}.`], mic: () => [q.place, `${q.song.a} ${q.born ? 'was born here' : 'got together here'}. That was ${q.song.t}.`],
      goose: () => [`${top} never got honked`, 'Everyone else needs to work on their throwing.'], piano: () => [`${top} held on longest`, 'Nerves of steel, or just slow.'], needle: () => { const w = Math.max(0, ...L.map(l => l.won)), t = L.filter(l => l.won === w).map(l => all.find(p => p.id === l.p)?.name); return w ? [t.length > 1 ? `${list(t)} got ${w} each` : `${t[0]} got ${w} of them`, `Out of ${q.songs.length} tunes.`] : ['Nobody got a single one', 'That’s genuinely impressive.']; }, word: () => [`${top} knows when to come in`, 'Everyone else needs a conductor.'], crumb: () => L.some(l => l.ok) ? [`${top} saw through the bread`, 'The goose had a lovely time.'] : ['Nobody got any of them', 'The goose had a lovely time.'], rain: () => [`${q.n} ${q.many}`, `${top} was watching properly.`], face: () => [`${top} got there first`, 'Eyes like a hawk.'], eye: () => [`${top} has the sharpest eyes`, 'The rest of you should’ve gone to the opticians.'] }[q.type]();
    if (!after) this.near = Object.fromEntries(L.filter(l => l.err >= 0).map(l => [l.p, +l.err.toFixed(2)]));
    const v = { type: q.type, x2: q.x2, near: after ? null : this.near, head, d, did, place, at: q.at, pins: q.at && L.map(l => ({ p: l.p, at: l.at })), song: (q.type === 'double' ? q.songs : q.song ? [q.song] : []).map(s => s.id), by: q.by, snds: q.song || q.type === 'double' ? this.pre?.snds : null, rat: this.rat ? 1 : 0, last: !after };
    this.show('reveal', v); if (after) this.next = this.later(after); await this.until(() => this.went || this.over);
  }
  later(step) { const n = { lvl: this.set.lvl, q: this.want = this.deal(step) }; n.got = this.fetch(n.q); return n; }   // the next one loads while everyone's arguing about this one

  // ----- the bits in between -----
  async mess(type) {   // whoever's last gets to mess with somebody
    const l = this.here(); this.rat = null; if (l.length < 2) return null;
    const low = pick(l.filter(p => p.score === Math.min(...l.map(p => p.score)))), others = l.filter(p => p !== low); let v = others.length === 1 ? others[0] : null;
    if (!v && low.bot) { v = Math.random() < .5 ? others.sort((a, b) => b.score - a.score)[0] : pick(others); }
    if (!v) { this.show('last', { low: low.id, type, left: 20000, T: 20000 }); await this.until(() => this.acts[low.id] || !low.on || this.over, 20000, true); v = others.find(p => p.id === this.acts[low.id]?.who) || pick(others); }
    v.st.hit = (v.st.hit || 0) + 1; this.low = low.id; return v.id;
  }
  async peek(q) {   // one person finds out the answer. Everybody has to look, so nobody can tell who
    const l = this.here(), rest = l.filter(p => !(this.rats || []).includes(p.id)); this.rat = pick(rest.length ? rest : l); (this.rats ||= []).push(this.rat.id);
    this.show('rat', { rat: { id: this.rat.id, tip: q.type === 'jaw' ? size(q.v, q.u, 3) : q.type === 'double' ? q.a : q.song ? `${q.a}, by ${q.song.a}` : q.a || q.place }, need: need(l.length - 1), left: 30000, T: 30000 });
    await this.until(() => this.everyone() || this.over, 30000, true); await sleep(900 / FAST);
  }
  async unmask() {
    const rat = this.rat; this.show('vote', { rat: { id: rat.id }, left: 25000, T: 25000 }); await this.until(() => this.everyone() || this.over, 25000, true);
    const votes = Object.entries(this.acts).filter(([id]) => id !== rat.id), spot = votes.filter(([, a]) => a.who === rat.id).map(([id]) => id), n = need(this.here().filter(p => p !== rat).length), caught = spot.length >= n, won = Math.max(0, judge(this.q, this.L)[rat.id] || 0), d = caught && won ? { [rat.id]: -won } : {};   // get caught and you don't get to keep what you won
    for (const id of spot) d[id] = 200; for (const p of this.P) p.score += d[p.id] || 0; rat.st.rat = caught ? 'caught' : 'got away';
    this.rat = null; this.show('ratted', { who: rat.id, spot, voters: votes.length, caught, won, d, last: this.i === this.plan.length - 1 }); await this.until(() => this.went || this.over);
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
  let p = top(p => s(p).worst); if (s(p).worst > 3000) give(p, 'Hopeless with a map', `${num(s(p).worst)} km off ${s(p).worstAt}`);
  p = top(p => s(p).nerve); if (s(p).nerve > 14) give(p, 'Nerves of steel', `${secsOf(s(p).nerve)} seconds under a piano`);
  p = r.find(p => s(p).honk); give(p, 'Goose magnet', 'First to get honked');
  p = top(p => s(p).first); if (s(p).first > 1) give(p, 'Show-off', `Got top points ${s(p).first} times`);
  p = r.find(p => s(p).rat === 'got away'); give(p, 'Slippery', 'Was the Rat and got away with it');
  p = top(p => s(p).best === undefined ? undefined : -s(p).best); if (s(p).best < 200) give(p, 'Human sat nav', `${s(p).best < 1 ? 'Under 1' : num(s(p).best)} km off ${s(p).bestAt}`);
  p = top(p => s(p).hit); if (s(p).hit > 1) give(p, 'Punchbag', `Got messed with ${s(p).hit} times`);
  return A;
}
