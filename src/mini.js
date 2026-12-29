// ---------- the minigames ----------
// None of these are trivia, or not much. Everybody's phone does its own timing, so a slow connection can't cost anybody anything: what your own screen shows you is what counts.
// The host's phone sends out what's going to happen and collects how everyone got on. The results get the same five prizes as everything else.
const HEATS = { piano: 3, rain: 1, face: 1 }, RAINS = 7, COUNT = 12, HUNT = 45, FROZEN = 2, WILD = 3, TUNE = 27;   // goes at each, then seconds: how long it rains, to put your count in, to find all the faces, stuck for tapping a happy one, the most a tap can be out by, and how much of each tune there is
const goes = q => HEATS[q.type] || q.go || q.T?.length || q.songs?.length || q.pics?.length;
const r2 = x => Math.round(x * 100) / 100, secsOf = x => x.toFixed(2), mean = (t, n) => (t / n).toFixed(1).replace('.0', '');
Object.assign(Host.prototype, {
  async mini(q) {
    const who = this.here().map(p => p.id), { snds, imgs } = this.pre || {}; this.q = q; this.L = [];
    const seen = q.type === 'needle' ? { type: q.type, go: q.songs.length, snds } : q.type === 'word' ? { type: q.type, snds, songs: q.songs.map(({ t, a, from, word, hush }) => ({ ...q.lvl < 4 && { t, a }, from, word, hush })) } : q.type === 'crumb' ? { type: q.type, T: q.T, imgs, pics: q.pics.map(({ opts, fx, fy }) => ({ opts, fx, fy })) } : q;   // nobody gets sent the answers
    this.show('mini', { type: q.type, q: seen, who, r: -1, D: {}, tot: {} });
    await (q.type === 'goose' ? this.honk() : q.type === 'needle' ? this.buzzers(q) : this.heats(q)); this.hands = null; return !this.skip && !this.over && !this.dead;
  },
  async heats(q) {
    const g = this.g, k = q.type, R = goes(q), stop = () => this.skip || this.over, tot = {}, last = {}, open = /piano|face/.test(k), sum = !/rain|face/.test(k), eye = k === 'eye';   // open: you can see how the others are doing as you go
    for (let r = 0; r < R && !stop() && !this.dead; r++) {
      const D = {}, x = q.songs?.[r] || q.pics?.[r]; let ph = k === 'piano' ? 'wait' : 'go'; Object.assign(g, { r, ph, done: 0, D: open ? D : {}, at: Date.now() + 2300, ans: null });
      const did = (p, a) => {
        if (D[p.id]?.end) return; const v = +a.v, end = x => { D[p.id] = { ...x, end: 1 }; if (!open) g.D[p.id] = { end: 1 }; };
        if (k === 'piano') { if ('on' in a) { if (ph === 'wait') D[p.id] = { on: +!!a.on }; } else if (ph === 'go' && D[p.id]?.on && v >= 0) end({ on: 1, v: r2(Math.min(v, q.drop[r])), x: +!!a.x }); }
        else if (eye) { const n = Array.isArray(a.v) ? a.v.slice(0, 2).map(n => +clamp(+n, -50, 150).toFixed(2)) : a.v === null ? null : +clamp(v, -400, 999).toFixed(3), ok = n !== null && [n].flat().every(Number.isFinite); end(ok ? { v: n, s: eyeMark(q.T[r], n), w: clamp(a.w | 0, -1, 1) } : { s: 0 }); }
        else if (k === 'word') { if (Number.isFinite(v)) end({ v: r2(clamp(v / 1000 - (x.word - x.from), -WILD, WILD)) }); }   // v: how long after the song started they tapped, by the host's clock
        else if (k === 'crumb') { const z = clamp(v || 0, 0, 1), ok = a.pick === x.a; if (a.pick in x.opts) end({ v: r2(z), pick: a.pick, ok: +ok, s: ok ? Math.max(5, Math.round(100 * (1 - z))) : 0 }); }
        else if (k === 'rain') { if (v >= 0) end({ v: Math.min(999, Math.round(v)) }); }
        else { const n = clamp(v | 0, 0, 5), t = r2(clamp(+a.t || HUNT, 0, HUNT)); if (n === 5 || a.end) end({ v: n, t }); else D[p.id] = { v: n, t }; }
      };
      this.hands = (p, a) => { if (a.k === 'did' && a.r === r) did(p, a); }; const bots = this.here().filter(p => p.bot); this.push();
      if (ph === 'wait') { for (const p of bots) D[p.id] = { on: 1 }; await this.until(() => stop() || this.here().every(p => D[p.id]?.on), (r ? 12000 : 20000) * FAST); g.ph = ph = 'go'; for (const id of g.who) if (!D[id]?.on) D[id] = { v: 0, end: 1 }; this.push(); }   // everyone gets under before it starts
      const t0 = performance.now(), plan = bots.flatMap(p => fumble(q, p, r).map(([t, a]) => ({ p, t: t * 1000, a }))), most = { piano: q.drop?.[r] + 3, rain: RAINS + q.fall + COUNT + 4.5, face: HUNT + 4.5, eye: eye && EYES[q.T[r].k].secs(q.T[r]) + 7, word: x && 2.3 + x.word - x.from + WILD + 2, crumb: q.T + 7 }[k];
      await this.until(() => stop() || this.here().every(p => D[p.id]?.end || !g.who.includes(p.id)), most * 1000 * FAST, false, () => { const t = performance.now() - t0; let ch; for (const x of plan) if (!x.done && t >= x.t) { x.done = ch = 1; did(x.p, x.a); } if (ch) this.push(); });
      if (stop() || this.dead) return; this.hands = null;
      for (const [id, x] of Object.entries(D)) { last[id] = x; if (sum) tot[id] ??= 0; } if (sum) for (const id of k === 'word' ? new Set([...Object.keys(tot), ...Object.keys(D)]) : Object.keys(tot)) tot[id] = r2((tot[id] || 0) + (eye || k === 'crumb' ? D[id]?.s || 0 : k === 'word' ? Math.abs(D[id]?.v ?? WILD) : D[id]?.x ? 0 : D[id]?.v || 0));   // never tapped? That's as far out as you can be
      const show = k === 'word' ? (x.hush + 5 + 4.6) * 1000 * FAST : k === 'crumb' ? 7600 : eye ? 6800 : r < R - 1 ? 5400 : sum ? 3800 : 1100;
      Object.assign(g, { D, tot, done: 1, at: Date.now() + 900, ans: k === 'crumb' ? { a: x.a, fact: x.fact, by: x.by } : k === 'word' ? { t: x.t, a: x.a } : null }); this.push(); await this.until(stop, show);
    }
    this.L = Object.keys(sum ? tot : last).map(p => { const x = last[p], t = tot[p]; return { p, ...k === 'piano' ? { err: -t, ok: t > 0, say: t ? `${secsOf(t)} seconds under them` : 'Squashed flat, three times' } : k === 'word' ? { err: t, ok: t < WILD * R, say: t < WILD * R ? `${secsOf(t)} seconds out in total` : 'Never came in at all' } : k === 'crumb' ? { err: -t, ok: t > 0, say: t ? `${mean(t, R)}% of the bread left, on average` : 'Didn’t get any' } : eye ? { err: -t, ok: t > 0, say: `${mean(t, R)}% on average` } : k === 'rain' ? { err: Math.abs(x.v - q.n), say: `Counted ${x.v}` } : { err: (5 - x.v) * 1e3 + x.t, ok: x.v > 0, say: x.v > 4 ? `Found all five in ${secsOf(x.t)} seconds` : `Found ${x.v} out of five` } }; });
  },
  // Name that tune. Everybody's buzz comes with the time on it, by the host's clock. So the host waits a moment for any others that are still on their way, and the earliest one wins, whoever's got the best signal
  async buzzers(q) {
    const g = this.g, stop = () => this.skip || this.over || this.dead, won = g.tot = Object.fromEntries(g.who.map(id => [id, 0])), R = q.songs.length, slow = this.set.slow ? 1.5 : 1; let go = 0;
    for (let r = 0; r < R && !stop(); r++) {
      const song = q.songs[r], outs = [], pass = [], bots = this.here().filter(p => p.bot).map(p => { const k = knows(p, { type: 'beat', song }, q.lvl), ok = Math.random() < k; return { p, ok, t: ok ? rnd(1.5, 5) + (1 - k) * 11 : Math.random() < .12 ? rnd(6, 20) : 0 }; }); for (const b of bots) if (!b.t) pass.push(b.p.id);
      Object.assign(g, { r, go: ++go, ph: 'play', buz: '', nope: '', outs, pass, ans: null, done: 0, at: Date.now() + 2400 }); let win = null; const can = p => g.who.includes(p.id) && !outs.includes(p.id);
      while (!stop()) {
        const first = []; this.hands = (p, a) => { if (a.k !== 'did' || a.go !== go || !can(p)) return; if (a.pass) { if (!pass.includes(p.id)) pass.push(p.id); } else if (a.buz && !first.some(f => f.p === p)) first.push({ p, t: +a.t || 0 }); }; this.push();
        await this.until(() => stop() || first.length || this.here().filter(can).every(p => pass.includes(p.id)), (g.at - Date.now() + TUNE * 1000) * FAST, false, () => { const t = (Date.now() - g.at) / 1000; for (const b of bots) if (b.t && t >= b.t && can(b.p)) first.push({ p: b.p, t: b.t * 1000 }); });
        if (stop()) return; if (!first.length) break;
        const gone = clamp((Date.now() - g.at) / 1000, 0, TUNE); g.ph = 'who'; this.push(); await sleep(350); const p = first.sort((a, b) => a.t - b.t)[0].p, bot = bots.find(b => b.p === p); let said = null;
        this.hands = (x, a) => { if (x === p && a.k === 'did' && a.go === go && 'say' in a) { said = String(a.say || '').slice(0, 90); this.ring(); } }; Object.assign(g, { ph: 'type', buz: p.id, ms: TYPE * 1000 * slow }); this.push();
        if (bot) { await this.until(stop, rnd(1400, 2600)); said = bot.ok ? song.t : pick(SONGS).t; } else await this.until(() => stop() || said !== null || !p.on, (TYPE * 2000 * slow + 2000) * FAST);
        this.hands = null; if (stop()) return; if (said && same(said, song.t)) { win = p; break; }
        outs.push(p.id); Object.assign(g, { ph: 'play', buz: '', nope: p.id, said: clean(said || ''), go: ++go, at: Date.now() + 1300 - gone * 1000 });   // the song carries on from where it was
      }
      this.hands = null; if (stop()) return; if (win) { won[win.id]++; win.st.tunes = (win.st.tunes || 0) + 1; }
      Object.assign(g, { ph: 'done', buz: win?.id || '', nope: '', ans: { t: song.t, a: song.a, y: song.y }, done: 1 }); this.push(); await this.until(stop, r < R - 1 ? 5600 : 4600);
    }
    this.L = g.who.map(p => ({ p, won: won[p], err: -won[p], ok: won[p] > 0, say: won[p] ? `Got ${won[p] === R ? 'every single one' : `${won[p]} out of ${R}`}` : 'Didn’t get any' }));
  },
  // The goose has a fuse. Whoever's got it gets told how long's left, and their own phone does the honking. Nobody can say they'd already passed it on
  async honk() {
    const g = this.g, stop = () => this.skip || this.over || this.dead, outs = g.outs = [], left = () => g.who.filter(id => !outs.includes(id)), each = clamp(36 / Math.max(1, g.who.length - 1), 3.6, 8); let n = 0, to = pick(left());
    g.r = 0; this.push(); await this.until(stop, 1900);
    while (left().length > 1 && !stop()) {
      let fuse = each * rnd(.6, 1.4) * 1000, least = 1200, from = null;
      for (;;) {
        const ms = Math.round(Math.max(fuse, least)), p = this.P.find(p => p.id === to), ok = id => id !== to && left().includes(id) && (left().length < 3 || id !== from); let a = null; if (fuse < least) least *= .8;   // you always get a fair chance to pass it on, but a bit less each time
        n++; Object.assign(g, { pass: n, h: to, from, ms, bang: '' }); this.hands = (x, y) => { if (x.id === to && y.n === n && !a && (y.k === 'bang' || y.k === 'pass' && ok(y.to))) { a = y; this.ring(); } }; this.push();
        if (!p?.on) await this.until(stop, 700); else if (p.bot) { const t = rnd(450, 1500); await this.until(stop, Math.min(t, ms) * FAST); if (t < ms) a = { k: 'pass', t, to: pick(left().filter(ok)) }; } else await this.until(() => a || stop() || !p.on, (ms + 2600) * FAST);
        this.hands = null; if (stop()) return; if (a?.k === 'pass') { fuse -= clamp(+a.t || 0, 0, ms); from = to; to = a.to; continue; }
        outs.push(to); Object.assign(g, { bang: to, h: '' }); if (p?.bot || !p?.on) S.honk(); if (p?.st && outs.length === 1) p.st.honk = 1; this.push(); await this.until(stop, 2000); to = pick(left()); break;
      }
    }
    const first = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh']; this.L = [...left(), ...[...outs].reverse()].map((p, i) => ({ p, err: i, say: i ? `${first[outs.indexOf(p)]} to get honked` : 'Never got honked' }));
  },
});
function fumble(q, p, r) {   // how the computer players get on: a list of what they do, and when
  if (q.type === 'piano') { const t = rnd(2.5, 11); return [[Math.min(t, q.drop[r]), t < q.drop[r] ? { v: t } : { v: 0, x: 1 }]]; }
  if (q.type === 'word') { const x = q.songs[r], v = x.word - x.from + clamp(gauss() * .6, -x.hush * .8, 2.5); return [[2.3 + v, { v: v * 1000 }]]; }
  if (q.type === 'crumb') { const x = q.pics[r], z = rnd(.25, .95), ok = Math.random() < .25 + z * .7; return [[1.6 + z * q.T, { v: z, pick: ok ? x.a : (x.a + 1 + (Math.random() * (x.opts.length - 1) | 0)) % x.opts.length }]]; }
  if (q.type === 'rain') return [[1.6 + RAINS + q.fall + rnd(2, 6), { v: Math.max(0, q.n + gauss() * q.n * .12) }]];
  if (q.type === 'eye') { const t = q.T[r], off = gauss() * rnd(.7, 1.2); return [[1.6 + EYES[t.k].secs(t) * rnd(.4, .75), { v: eyeGuess(t, off), w: off < 0 ? -1 : 1 }]]; }
  let t = 0; return q.boards.map((b, i) => { t += rnd(1, 2.4) + b.n * rnd(.03, .13); return [1.6 + t, { v: i + 1, t }]; });
}
const shower = q => {   // everything that's going to fall
  const R = dice(q.seed);
  const all = [...Array(q.n).fill(0), ...Array.from({ length: Math.round(q.n * q.rest) }, () => 1 + (R() * (q.of.length - 1) | 0))].map(k => [R(), k]).sort((a, b) => a[0] - b[0]); let lane = 0;
  return all.map(([, k], i) => { lane = (lane + 1 + (R() * 4 | 0)) % 6; return { e: q.of[k], at: (i + R() * .7) / all.length * RAINS, x: (lane + .5 + (R() - .5) * .3) / 6, turn: (R() - .5) * 90 }; });
};

// ---------- what they look like ----------
const PIANO = `<svg viewBox="0 0 160 96" aria-hidden="true"><path d="M22 70v22M138 70v22" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><rect x="8" y="6" width="144" height="60" rx="9" fill="#5a3b8c" stroke="${INK}" stroke-width="5"/><path d="M20 20h50M90 20h50" stroke="#8b6cc4" stroke-width="5" stroke-linecap="round"/><rect x="3" y="44" width="154" height="28" rx="6" fill="#fff" stroke="${INK}" stroke-width="5"/><path d="M22 45v26M41 45v26M60 45v26M80 45v26M99 45v26M118 45v26M138 45v26" stroke="${INK}" stroke-width="2.500"/><path d="M22 46v14M41 46v14M80 46v14M99 46v14M118 46v14" stroke="${INK}" stroke-width="9"/></svg>`;
const heads = l => `<div class="heads" data-n="${l.length > 8 ? 3 : l.length > 4 ? 2 : 1}">${l.map(p => `<div data-p="${p.id}">${face(p.face)}<b>${p.id === ME.id ? 'You' : p.name}</b></div>`).join('')}</div>`;
const tally = (o, f, up, g = secsOf) => `<div class="tally${o.who.length > 6 ? ' two' : ''}">${o.who.map(who).filter(p => p && p.id in o.tot).sort((a, b) => (o.tot[a.id] - o.tot[b.id]) * (up ? -1 : 1)).map(p => `<div class="${p.id === ME.id ? 'me' : ''}">${face(p.face)}<b>${p.name}</b><span>${f(o.D[p.id])}</span><i>${g(o.tot[p.id])}</i></div>`).join('')}</div>`;
const PAD = () => `<div class="read"><b id="num">?</b></div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0].map(x => `<button class="b" data-x="${x}"${x === '⌫' ? ' aria-label="Delete"' : ''}>${x}</button>`).join('')}<button class="b main" id="lock" disabled>Lock in</button></div>`;
const keying = f => { let n = ''; for (const b of $$('.pad .b[data-x]')) b.onpointerdown = e => { e.preventDefault(); if (b.disabled) return; const x = b.dataset.x; n = x === '⌫' ? n.slice(0, -1) : (n + x).replace(/^0+(?=\d)/, '').slice(0, 3); $('#num').textContent = n || '?'; $('#lock').disabled = !n; buzzer(8); f(n); }; };
const drag = (el, f) => { let on; el.onpointerdown = e => { on = true; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} f(e); }; el.onpointermove = e => on && f(e); el.onpointerup = el.onpointercancel = () => on = false; };
function getSet(big, sub, then) { const c = $('#cover'); c.hidden = false; c.innerHTML = `<h2${big.length > 9 ? ' class="long"' : ''}>${big}</h2><p>${sub}</p>`; later(() => { c.hidden = true; then(); }, 1600); }
const MINI = {
  goose(o) {
    let n = 0, honked = '', t0 = 0, sent = 0, fuse; const list = G.P.filter(p => o.who.includes(p.id)), on = o.who.includes(ME.id);
    stage.innerHTML = `<div class="top"><h2 id="ask">Who’s got the goose?</h2><p class="tag" id="sub">&nbsp;</p></div><div class="flock${list.length > 7 ? ' lots' : ''}">${list.filter(p => p.id !== ME.id).map(p => `<button class="b" data-p="${p.id}" disabled>${face(p.face)}<span>${p.name}</span></button>`).join('')}</div>${on ? `<div class="mygoose" data-p="${ME.id}">${face(you().face)}</div>` : ''}`;
    const heat = x => { stage.classList.toggle('hot', x); colour(x ? 'hot' : 'goose'); }, spot = id => $(`[data-p="${id}"]`, stage), lit = $$('.flock .b'); tidy.push(() => clearTimeout(fuse));
    for (const b of lit) b.onpointerdown = e => { if (b.disabled || sent === n) return; e.preventDefault(); sent = n; clearTimeout(fuse); for (const x of lit) x.disabled = true; heat(false); $('.gs')?.remove(); b.insertAdjacentHTML('beforeend', `<i class="gs">${GOOSE}</i>`); $('#ask').textContent = 'Chucked it!'; buzzer(20); act('pass', { n, to: b.dataset.p, t: Math.round(performance.now() - t0) }); };
    return { start() { getSet('Honk?', 'Last one left wins', () => {}); }, update(o) {
      for (const id of o.outs || []) spot(id)?.classList.add('gone'); const out = o.outs?.includes(ME.id);
      if (o.bang && o.bang !== honked) { honked = o.bang; clearTimeout(fuse); heat(false); $('.gs')?.remove(); for (const b of lit) b.disabled = true; const s = spot(o.bang); if (s) { s.querySelector('.f').outerHTML = face(who(o.bang)?.face, -1, 'pop'); } $('#ask').textContent = o.bang === ME.id ? 'HONK! You’re out' : `HONK! ${named(o.bang)}’s out`; $('#sub').textContent = `${o.who.length - o.outs.length > 1 ? `${o.who.length - o.outs.length} left` : 'And that’s that'}`; stage.animate(WOBBLE, { duration: 110, iterations: 4 }); return; }
      if (!o.h || o.pass === n || o.bang) return; n = o.pass; honked = ''; const me = o.h === ME.id, few = o.who.length - o.outs.length < 3; $('.gs')?.remove(); spot(o.h)?.insertAdjacentHTML('beforeend', `<i class="gs">${GOOSE}</i>`); heat(me);
      $('#ask').textContent = me ? 'You’ve got the goose!' : `${named(o.h)}’s got the goose`; $('#sub').textContent = me ? 'Tap somebody, quick!' : out ? 'You’re out, so just enjoy it' : on ? 'Get ready' : ' ';
      for (const b of lit) b.disabled = !me || o.outs.includes(b.dataset.p) || !few && b.dataset.p === o.from;
      if (me) { t0 = performance.now(); buzzer([40, 30, 40]); clearTimeout(fuse); const k = n; fuse = setTimeout(() => { if (sent === k || n !== k) return; sent = k; for (const b of lit) b.disabled = true; heat(false); S.honk(); buzzer(400); $('#ask').textContent = 'HONK! You’re out'; act('bang', { n: k }); }, o.ms); }
    } };
  },
  piano(o) {
    const on = o.who.includes(ME.id), list = G.P.filter(p => o.who.includes(p.id)); let r = -1, held = false, t0 = 0, gone = true, live, fall;
    stage.innerHTML = `<div class="top"><h2 id="ask">Stand under the piano</h2><p class="tag" id="sub"></p></div><div class="scene stagey"><div class="hang"><i></i>${PIANO}</div><b class="clock" id="clock"></b><div class="under">${heads(list)}</div><p class="edge">Out of the way</p><div class="safe">${heads([])}</div></div>${on ? '<button class="b main hold" id="hold">Hold to get under it</button>' : ''}`;
    const btn = $('#hold'), done = v => { if (gone) return; gone = true; held = false; act('did', { r, ...v }); if (btn) { btn.disabled = true; btn.textContent = v.x ? 'Splat' : `You got out at ${secsOf(v.v)}`; } };
    const down = e => { e?.preventDefault(); if (held || t0 || gone) return; held = true; btn.classList.add('sel'); btn.textContent = 'Keep holding'; act('did', { r, on: 1 }); buzzer(20); }, up = () => { if (!held || gone) return; if (t0) return done({ v: Math.min((performance.now() - t0) / 1000, o.q.drop[r]) }); held = false; btn.classList.remove('sel'); btn.textContent = 'Hold to get under it'; act('did', { r, on: 0 }); };
    if (btn) { btn.onpointerdown = down; btn.oncontextmenu = e => e.preventDefault(); btn.onkeydown = e => { if (/^( |Enter)$/.test(e.key) && !e.repeat) down(e); }; btn.onkeyup = up; for (const t of ['pointerup', 'pointercancel', 'blur']) { addEventListener(t, up); tidy.push(() => removeEventListener(t, up)); } }
    tidy.push(() => { cancelAnimationFrame(live); clearTimeout(fall); });
    return { start(o) {
      r = o.r; t0 = 0; held = false; gone = !on; cancelAnimationFrame(live); $('.tally')?.remove(); $('.hang').className = 'hang'; $('#clock').textContent = ''; $('.under').innerHTML = heads(list); $('.safe').innerHTML = heads([]); $('#sub').textContent = `Piano ${r + 1} of ${HEATS.piano}`; $('#ask').textContent = 'Stand under the piano'; if (btn) { btn.disabled = false; btn.classList.remove('sel'); btn.textContent = 'Hold to get under it'; }
    }, update(o) {
      for (const p of o.done ? [] : list) $(`.under [data-p="${p.id}"]`)?.classList.toggle('off', !o.D[p.id]?.on);
      if (o.ph === 'wait') { const l = o.who.map(who).filter(p => p?.on && !o.D[p.id]?.on); $('#sub').textContent = `Piano ${r + 1} of ${HEATS.piano}. ${l.length ? waitFor(l) : 'Here we go'}`; return; }
      if (!t0) { t0 = performance.now(); if (!held) gone = true; $('#ask').textContent = held ? 'Let go to jump out' : 'Watch your heads'; $('#sub').textContent = `Piano ${r + 1} of ${HEATS.piano}. It could drop any second`; $('.hang').classList.add('creak'); if (btn && !held) { btn.disabled = true; btn.textContent = on ? 'You weren’t under it' : ''; }
        const drop = o.q.drop[r] * 1000, tick = () => { const t = performance.now() - t0; if (!$('#clock')) return; if (t >= drop) { $('#clock').textContent = secsOf(drop / 1000); $('.hang').className = 'hang down'; S.drop(); if (held) { buzzer(300); done({ v: 0, x: 1 }); } for (const e of $$('.under [data-p]')) e.classList.add('flat'); return; } if (!gone || !on) $('#clock').textContent = (t / 1000).toFixed(1); live = requestAnimationFrame(tick); }; tick(); }
      for (const [id, x] of Object.entries(o.D)) { const e = $(`.under [data-p="${id}"]`); if (!e || !x.end) continue; if (x.x) e.classList.add('flat'); else if (x.v) { $('.safe .heads').append(e); e.querySelector('b').textContent = secsOf(x.v); e.classList.add('out'); } }
      if (o.done && !$('.tally')) { cancelAnimationFrame(live); const all = !$('.hang').classList.contains('down'); $('#ask').textContent = all ? 'Everyone got out' : `It dropped at ${secsOf(o.q.drop[r])}`; $('#sub').textContent = all ? `It would’ve gone at ${secsOf(o.q.drop[r])}` : r + 1 < HEATS.piano ? 'Seconds so far' : 'Final seconds'; later(() => { if (G.done) $('.scene')?.insertAdjacentHTML('beforeend', tally(G, x => x?.x ? 'squashed' : x?.v ? '+' + secsOf(x.v) : 'nothing', true)); }, 900); }
    } };
  },
  rain(o) {
    const q = o.q, on = o.who.includes(ME.id); let n = '', sent = false, end;
    stage.innerHTML = `<div class="top"><h2 id="ask">Count the ${q.many}</h2><p class="tag" id="sub">Only the ${q.many} ${q.of[0]}</p></div><div class="scene sky wet"></div>`; const sc = $('.scene');
    const send = () => { if (sent || !on) return; sent = true; clearTimeout(end); act('did', { r: 0, v: +n || 0 }); for (const b of $$('.pad .b')) b.disabled = true; $('#lock').textContent = 'Locked in'; buzzer(30); };
    const ask = () => {
      if (!on) { $('#ask').textContent = 'How many was that?'; sc.innerHTML = ''; return; } $('#ask').innerHTML = `How many ${q.many}?`; $('#sub').textContent = 'Closest count wins'; sc.outerHTML = ticker + PAD(); keying(x => n = x);
      $('#lock').onclick = send; run($('.tick i'), COUNT * 1000, COUNT * 1000); end = setTimeout(send, COUNT * 1000);
    }; tidy.push(() => clearTimeout(end));
    return { start() { getSet(q.of[0], `Count the ${q.many}`, () => { const h = sc.clientHeight, l = shower(q); sc.innerHTML = l.map(d => `<span style="left:${d.x * 100}%">${d.e}</span>`).join(''); [...sc.children].forEach((e, i) => e.animate([{ transform: `translate(-50%, ${-60 * scale}px) rotate(0deg)` }, { transform: `translate(-50%, ${h + 20 * scale}px) rotate(${l[i].turn}deg)` }], { duration: q.fall * 1000, delay: l[i].at * 1000, fill: 'both' })); later(ask, (RAINS + q.fall + .3) * 1000); }); },
      update(o) { if (sent && !o.done) $('#sub').textContent = waitFor(o.who.map(who).filter(p => p?.on && !o.D[p.id]?.end)); } };
  },
  face(o) {
    const q = o.q, on = o.who.includes(ME.id); let n = 0, t0 = 0, stuck = 0, over = !on, end; body.dataset.v = 'play'; body.dataset.kind = 'race'; rail.dataset.n = o.who.length > 9 ? 3 : o.who.length > 5 ? 2 : 1;
    rail.innerHTML = [5, 4, 3, 2, 1].map((x, i) => `<div class="z" style="--z:${i}"><b>${x}<i></i></b><div class="who"></div></div>`).join('');
    stage.innerHTML = '<div class="top"><h2 id="ask">Find the misery</h2><p class="tag" id="sub">Five to find. First one done wins</p></div><div class="mob" id="mob"></div>'; tidy.push(() => clearTimeout(end));
    const board = () => {
      const b = q.boards[n], box = $('#mob'); box.innerHTML = ''; $('#ask').textContent = `Which ${b.who}’s miserable?`; $('#sub').textContent = `${n + 1} of 5`; const w = box.clientWidth, h = box.clientHeight;   // measured once the title's in, because that can take two lines
      let c = 2, best = 0; for (let k = 2; k < 9; k++) { const s = Math.min(w / k, h / Math.ceil(b.n / k)); if (s > best) { best = s; c = k; } }
      box.style.gridTemplateColumns = `repeat(${c}, ${Math.min(best, 92 * scale)}px)`; box.innerHTML = Array.from({ length: b.n }, (_, i) => `<button data-i="${i}" aria-label="${i === b.at ? 'Miserable' : 'Happy'}">${face(b.f, i === b.at ? -1 : 1)}</button>`).join('');
    };
    const hit = e => { const k = e.target.closest?.('#mob button'); if (!k || over || !t0) return; e.preventDefault(); const now = performance.now(); if (now < stuck) return;
      if (+k.dataset.i !== q.boards[n].at) { stuck = now + FROZEN * 1000; $('#mob').classList.add('stuck'); k.classList.add('no'); $('#sub').textContent = 'That one’s fine. Stuck for two seconds'; buzzer([40, 40, 40]); later(() => { $('#mob')?.classList.remove('stuck'); k.classList.remove('no'); if (!over) $('#sub').textContent = `${n + 1} of 5`; }, FROZEN * 1000); return; }
      n++; buzzer(25); act('did', { r: 0, v: n, t: r2((now - t0) / 1000) }); if (n < 5) return board(); over = true; clearTimeout(end); $('#mob').innerHTML = `<div class="mid">${face(you().face, 1)}<p class="how">All five in ${secsOf((now - t0) / 1000)} seconds</p></div>`; $('#mob').style.gridTemplateColumns = '1fr'; $('#ask').textContent = 'Done!'; };
    $('#mob').onpointerdown = hit; $('#mob').onclick = e => { if (!e.detail) hit(e); };
    return { start() { getSet('Go!', 'Find the miserable one', () => { t0 = performance.now(); if (on) board(); end = setTimeout(() => { if (over) return; over = true; act('did', { r: 0, v: n, t: HUNT, end: 1 }); $('#ask').textContent = 'Time’s up'; }, HUNT * 1000); }); },
      update(o) { for (const [id, x] of Object.entries(o.D)) if (x.v > 0) { const z = rail.children[5 - x.v]?.querySelector('.who'); let e = $(`#rail [data-p="${id}"]`); if (z && e?.parentNode !== z) { e?.remove(); e = document.createElement('i'); e.dataset.p = id; e.innerHTML = face(who(id)?.face, 1, 'pop'); z.append(e); if (x.v === 5 && id !== ME.id) say(`${named(id)}’s done!`); } } if (over && !o.done) $('#sub').textContent = waitFor(o.who.map(who).filter(p => p?.on && !o.D[p.id]?.end)); } };
  },
  eye(o) {   // five little tests. Every one works the same: see it, put your answer in, lock it in, then see where everyone went
    const on = o.who.includes(ME.id), R = goes(o.q); let r = -1, t, E, val, sent, end, shown, live, timers = [];
    const wipe = () => { clearTimeout(end); cancelAnimationFrame(live); for (const x of timers.splice(0)) clearTimeout(x); for (const f of offs.splice(0)) f(); }, offs = []; tidy.push(wipe);
    const send = (v, w = 0) => { if (sent || !on) return; sent = true; clearTimeout(end); for (const f of offs.splice(0)) f(); act('did', { r, v: v ?? null, w }); buzzer(30); for (const b of $$('.pad .b, #hold, #turn')) b.disabled = true; const k = $('#lock') || $('#hold'); if (k) { k.disabled = true; k.textContent = v === undefined ? 'Too late' : 'Locked in'; } if (c.sc) c.sc.onpointerdown = c.sc.onpointermove = null; };
    const LOCK = on ? '<button class="b main" id="lock" disabled>Lock it in</button>' : '', sq = () => { let q = $('.sq', c.sc); if (!q) { const s = Math.min(c.sc.clientWidth, c.sc.clientHeight) - 8; c.sc.innerHTML = `<div class="sq" style="width:${s}px;height:${s}px"><svg viewBox="0 0 100 100" aria-hidden="true"></svg></div>`; q = $('.sq', c.sc); } return q; };
    const c = {
      on, mine: on ? face(you().face) : '', sc: null, send, sent: () => sent, later: (f, ms) => timers.push(setTimeout(f, ms)), each: f => { cancelAnimationFrame(live); const go = () => { if (c.sc?.isConnected && f()) live = requestAnimationFrame(go); }; go(); },
      ask(a, b) { put('#ask', a); if (b) put('#sub', b); }, ready(v) { if (sent) return; val = v; const k = $('#lock'); if (k) k.disabled = false; },
      clock(s, hidden) { clearTimeout(end); if (!hidden) run($('.tick i'), s * 1000, s * 1000); if (on) end = setTimeout(() => send(val), s * 1000); },   // hidden: a bar running down would give the game away
      lay(ask, sub, inside, foot = LOCK) { stage.innerHTML = `<div class="top"><h2 id="ask">${ask}</h2><p class="tag" id="sub">${sub}</p>${ticker}</div><div class="scene eye e-${t.k}">${inside}</div>${foot}`; c.sc = $('.scene'); if ($('#lock')) $('#lock').onclick = () => send(val); }, lay0(inside) { c.sc.innerHTML = inside; },
      field(svg, all) { const q = sq(); $('svg', q).innerHTML = svg; if (!all) for (const e of $$('.guess, .cross', q)) e.remove(); }, at(e) { const b = c.sc.getBoundingClientRect(); return [(e.clientX - b.left - c.sc.clientLeft) / c.sc.clientWidth, (e.clientY - b.top - c.sc.clientTop) / c.sc.clientHeight]; }, pt(e) { const b = sq().getBoundingClientRect(); return [(e.clientX - b.left) / b.width * 100, (e.clientY - b.top) / b.height * 100]; },
      drag(f) { if (on) drag(c.sc, f); }, tapSpot() { c.drag(e => { const p = c.pt(e).map(n => clamp(n, 0, 100)); let m = $('.cross'); if (!m) { sq().insertAdjacentHTML('beforeend', '<i class="cross"></i>'); m = $('.cross'); } m.style.left = p[0] + '%'; m.style.top = p[1] + '%'; c.ready(p); }); },
      count(ask, sub) { if (shown) return; if (!on) { c.sc.innerHTML = ''; return c.ask(ask, 'Everyone’s guessing'); } c.ask(ask, sub); c.sc.remove(); c.sc = null; $('#lock')?.remove(); stage.insertAdjacentHTML('beforeend', PAD()); keying(n => { if (n) c.ready(+n); else val = undefined; }); $('#lock').onclick = () => send(val); c.clock(12); },
      press(f) { const b = $('#hold'); if (!b) return; b.disabled = false; const go = e => { e.preventDefault(); f(); }; b.onpointerdown = go; c.sc.onpointerdown = go; b.onkeydown = e => { if (/^( |Enter)$/.test(e.key) && !e.repeat) go(e); }; },
      holding(tick, off) { const b = $('#hold'); if (!b) return; b.disabled = false; let held = false, was; const up = () => { if (!held) return; held = false; b.classList.remove('sel'); cancelAnimationFrame(live); off?.(); }, down = e => { e.preventDefault(); if (held || sent) return; held = true; was = performance.now(); b.classList.add('sel'); c.each(() => { if (!held) return; const n = performance.now(); tick(Math.min(.1, (n - was) / 1000)); was = n; return true; }); };
        b.onpointerdown = down; b.oncontextmenu = e => e.preventDefault(); b.onkeydown = e => { if (/^( |Enter)$/.test(e.key) && !e.repeat) down(e); }; b.onkeyup = up; for (const k of ['pointerup', 'pointercancel', 'blur']) { addEventListener(k, up); offs.push(() => removeEventListener(k, up)); } offs.push(up); },
      slider: () => on ? `<div class="slide"><input type="range" id="turn" min="0" max="1000" value="0" disabled aria-label="Turn it"></div><div class="nudge"><button class="b" aria-label="A bit left">−</button>${LOCK}<button class="b" aria-label="A bit right">+</button></div>` : '',
      sliding(f) { const g = $('#turn'); if (!g) return; g.disabled = false; g.oninput = () => { if (!sent) f(g.value / 1000); }; const [a, , b] = $$('.nudge .b'); holding(a, () => { g.value -= 3; g.oninput(); }); holding(b, () => { g.value = +g.value + 3; g.oninput(); }); },
      others: (o, f) => guesses(o).map(([id, x], i) => `<div class="guess${id === ME.id ? ' me' : ''}" style="${f(x.v, i)}">${face(who(id).face, x.s > 60 ? 1 : x.s > 25 ? 0 : -1)}</div>`).join(''),
      faces(o, f) { sq().insertAdjacentHTML('beforeend', c.others(o, (v, i) => { const [x, y] = f(v, i); return `left:${clamp(x, 0, 100)}%;top:${clamp(y, 0, 100)}%;margin-top:${-17 / 16}rem`; })); },
      spread(o, f, most, ends) { c.sc.insertAdjacentHTML('beforeend', spreadOut(o, f, most, ends)); },
    }, guesses = o => Object.entries(o.D).filter(([id, x]) => x.v !== undefined && who(id)).sort((a, b) => [a[1].v].flat()[0] - [b[1].v].flat()[0]);
    const verdict = x => !x || x.v === undefined ? 'You didn’t get one in, so that’s 0%' : `${E.said(t, x)}. That’s ${x.s}%`;
    return { start(o) {
      wipe(); r = o.r; t = o.q.T[r]; E = EYES[t.k]; val = undefined; sent = !on; shown = false; E.set(c, t); if (o.done || o.D[ME.id]?.end) { sent = true; return; }
      getSet(E.name, `${r + 1} of ${R}. ${E.say}`, () => { if (!shown && !sent || !on && !shown) E.play(c, t); });
    }, update(o) {
      if (sent && on && !o.done) put('#sub', waitFor(o.who.map(who).filter(p => p?.on && !o.D[p.id]?.end)));
      if (!o.done || shown) return; shown = true; sent = true; wipe(); $('#cover').hidden = true; if (!c.sc?.isConnected) { $('.read')?.remove(); $('.pad')?.remove(); stage.insertAdjacentHTML('beforeend', `<div class="scene eye e-${t.k}"></div>`); c.sc = $('.scene'); } for (const e of $$('#lock, #hold, .nudge, .slide, .top .tick, .two', stage)) e.remove(); c.sc.onpointerdown = c.sc.onpointermove = null;
      const what = E.end(c, t, o); put('#ask', what); put('#sub', on ? verdict(o.D[ME.id]) : ' ');
      const go = r; later(() => { if (!G.done || r !== go) return; put('#sub', (o.who.length > 6 ? 'Everyone’s' : 'This go, then your') + (r + 1 < R ? ' average so far' : ' final average')); c.sc.insertAdjacentHTML('beforeend', tally(G, x => `${x?.s || 0}%`, true, n => (r + 1 < R ? Math.round(n / (r + 1)) : mean(n, R)) + '%')); }, t.k === 'beat' ? 1500 : 3000);
    } };
  },
  needle(o) {   // name that tune
    const on = o.who.includes(ME.id), R = o.q.go, list = o.who.map(who).filter(Boolean); let r = -1, go = -1, ph = '', box = null, mine = false;
    stage.innerHTML = `<div class="top"><h2 id="ask">Name that tune</h2><p class="tag" id="sub"></p>${ticker}</div><div class="scene tune"><div class="disc" id="disc"><span>?</span></div><div class="who1" id="who1"></div></div><div class="won5">${heads(list)}</div>${on ? '<div class="two buzzing"><button class="buzz" id="buzz" disabled><b>I know it!</b></button><button class="b pass" id="pass" disabled>No idea</button></div>' : ''}`;
    const shut = () => { box?.close(); box = null; mine = false; }, big = (f, t) => { const e = $('#who1'); e.innerHTML = f ? `${face(who(f)?.face, 1, 'pop')}<b>${t}</b>` : ''; e.classList.toggle('up', !!f); $('.tune').classList.toggle('busy', !!f); }, live = x => { if (on) { $('#buzz').disabled = !x; $('#pass').disabled = !x; if (x) $('#pass').textContent = 'No idea'; } }; tidy.push(shut);
    if (on) {
      const hit = e => { const b = $('#buzz'); if (b.disabled || box) return; if (e?.cancelable) e.preventDefault(); const t = now() - G.at; live(false); buzzer(40); act('did', { go, buz: 1, t }); const k = go; mine = true; box = typebox({ head: '<b>What’s the song?</b> Hang on, were you first?', type: 'beat', ms: 0, send: say => { box = null; mine = false; act('did', { go: k, say }); put('#sub', 'Let’s see'); } }); };
      $('#buzz').ontouchend = e => { if (e.cancelable) e.preventDefault(); if (box) $('#said')?.focus(); }; $('#buzz').onpointerdown = e => { if (e.pointerType === 'mouse') { if (!e.button) { e.preventDefault(); hit(e); } } }; $('#buzz').ontouchstart = hit; $('#buzz').onclick = e => { if (!box) hit(e); }; $('#pass').onclick = () => { act('did', { go, pass: 1 }); $('#pass').disabled = true; $('#pass').textContent = 'Fair enough'; };
    }
    const score = o => { for (const p of list) { const e = $(`.won5 [data-p="${p.id}"]`), n = o.tot[p.id] || 0; if (!e) continue; e.classList.toggle('off', o.ph !== 'done' && o.outs?.includes(p.id)); let i = $('i', e); if (n && !i) { e.insertAdjacentHTML('beforeend', '<i class="pop"></i>'); i = $('i', e); } if (i && i.textContent !== '' + n) { i.textContent = n; i.animate([{ transform: 'scale(2)' }, { transform: 'none' }], 300); } } };
    return { start(o) { r = o.r; shut(); big(''); live(false); $('#disc span').textContent = '?'; put('#ask', 'Name that tune'); getSet(`Tune ${r + 1}`, `Out of ${R}. First to the button`, () => later(() => { if (G.r === r && G.ph === 'play' && !G.outs.includes(ME.id)) live(true); }, Math.max(0, G.at - now()))); },
      update(o) {
        const out = o.outs?.includes(ME.id), left = o.who.map(who).filter(p => p?.on && !o.outs.includes(p.id) && !o.pass.includes(p.id) && !p.bot);
        if (o.ph === 'play') { if (go !== o.go) { go = o.go; playAt(o.q.snds[r], o.at, .5, TUNE); run($('.top .tick i'), o.at + TUNE * 1000 - now(), TUNE * 1000); if (o.nope) { shut(); big(''); say(o.nope === ME.id ? `Nope${o.said ? `, not ${o.said}` : ''}` : o.said ? `${named(o.nope)} said ${o.said}` : `${named(o.nope)} had no idea`); if (o.nope === ME.id) buzzer([70, 50, 70]); live(!out); } } put('#sub', !on ? 'Everyone’s listening' : out ? 'You’re out till the next one' : o.pass.includes(ME.id) ? waitFor(left) : `Tune ${r + 1} of ${R}. ${money(ROUND.needle.each)} to whoever’s first`); }
        else if (ph !== o.ph || o.ph === 'done') {
          if (o.ph === 'who') { stop(); $('.top .tick i')?.getAnimations().forEach(a => a.cancel()); S.buzz(); live(false); }
          if (o.ph === 'type') { stop(); live(false); if (o.buz === ME.id) { if (box) box.start(o.ms, '<b>You’re first!</b> What’s the song?'); } else { const had = mine; shut(); big(o.buz, `${named(o.buz)}’s got it`); put('#sub', had ? `${named(o.buz)} beat you to it` : 'Or do they?'); run($('.top .tick i'), o.ms, o.ms); } }
          if (o.ph === 'done' && ph !== 'done') { shut(); live(false); big(o.buz, o.buz === ME.id ? 'You got it!' : `${named(o.buz)} got it`); $('#disc span').textContent = '♪'; put('#ask', o.ans.t); put('#sub', `${o.ans.a}, 19${o.ans.y}`.replace(/19(\d{4})/, '$1') + (o.buz ? '' : '. Nobody got it')); clip(o.q.snds[r], 5, 0, .15); if (o.buz === ME.id) { buzzer(60); confetti(26); } else if (o.buz) S.win(); }
        }
        ph = o.ph; score(o);
      } };
  },
  word(o) {   // when does the singing start?
    const on = o.who.includes(ME.id), R = o.q.songs.length; let r = -1, x, sent, ready = false, shown;
    stage.innerHTML = `<div class="top"><h2 id="ask">Listen</h2><p class="tag" id="sub"></p></div><div class="scene hushy"><div class="disc" id="disc"><span>♪</span></div><p class="how" id="sing"></p></div>${on ? '<button class="b main hold" id="hold" disabled>Wait for it</button>' : ''}`;
    const sc = $('.scene'), btn = $('#hold'), tap = e => { if (sent || !ready) return; e?.preventDefault?.(); sent = true; act('did', { r, v: now() - G.at }); buzzer(30); btn.disabled = true; btn.textContent = 'You’re in'; $('#sing').textContent = 'Keep a straight face'; }; if (on) { btn.onpointerdown = sc.onpointerdown = tap; btn.onkeydown = e => { if (/^( |Enter)$/.test(e.key) && !e.repeat) tap(e); }; }
    return { start(o) {
      const go = r = o.r; x = o.q.songs[r]; sent = !on || !!o.D[ME.id]?.end; ready = shown = false; $('.tally')?.remove(); $('.lane')?.remove(); sc.classList.remove('dark'); $('#disc').hidden = false; $('#sing').textContent = ''; put('#ask', x.t || 'Listen'); put('#sub', x.a ? `${x.a}. Song ${r + 1} of ${R}` : `Song ${r + 1} of ${R}`); if (btn) { btn.disabled = true; btn.textContent = 'Wait for it'; } if (o.done) return;
      const len = x.word - x.from - x.hush, wait = o.at - now(); getSet(['One', 'Two', 'Three'][r], r ? 'Same again. When does the singing start?' : 'When does the singing start?', () => {}); playAt(o.q.snds[r], o.at, x.from, len);
      later(() => { if (shown || r !== go) return; ready = true; sc.classList.add('dark'); $('#disc').hidden = true; $('#sing').textContent = 'Shhh. Keep it going in your head'; put('#ask', 'Where does it start?'); if (on && !sent) { btn.disabled = false; btn.textContent = 'Tap on the first word'; } }, wait + len * 1000);
      later(() => { if (!sent && r === go && !shown) { sent = true; if (btn) { btn.disabled = true; btn.textContent = 'Too late'; } $('#sing').textContent = 'You missed it by miles'; } }, wait + (x.word - x.from + WILD) * 1000);
    }, update(o) {
      if (sent && on && !o.done && ready) put('#sub', waitFor(o.who.map(who).filter(p => p?.on && !o.D[p.id]?.end))); if (!o.done || shown) return; const go = r; shown = true; ready = false; $('#cover').hidden = true; const a = Math.max(0, x.word - x.hush - 2.5), b = x.word + 2.5, T = b - a, me = o.D[ME.id], pos = v => clamp((x.word + v - a) / T, .02, .98) * 100, wait = o.at - now();
      sc.classList.remove('dark'); $('#disc').hidden = true; $('#sing').textContent = ''; put('#ask', o.ans.t); put('#sub', on ? me?.v === undefined ? 'You never tapped, so that’s 3 seconds out' : `${early(me.v)}` : o.ans.a); if (btn) { btn.disabled = true; btn.textContent = 'Listen again'; }
      const l = Object.entries(o.D).filter(([id, x]) => x.v !== undefined && who(id)).sort((a, b) => a[1].v - b[1].v); sc.insertAdjacentHTML('beforeend', `<div class="lane"><i class="gone0" style="left:${(x.word - x.hush - a) / T * 100}%;width:${x.hush / T * 100}%"></i><i class="mic0" style="left:${pos(0)}%">🎤</i><i class="head0"></i>${l.map(([id, x], i) => `<div class="guess${id === ME.id ? ' me' : ''}" style="left:${pos(x.v)}%;top:${(i % 2 ? 1 : -1) * (106 + (i >> 1) % 3 * 62)}%">${face(who(id).face, Math.abs(x.v) < .4 ? 1 : Math.abs(x.v) < 1 ? 0 : -1)}</div>`).join('')}</div>`);
      playAt(o.q.snds[r], o.at, a, T); later(() => $('.head0')?.animate([{ left: '0%' }, { left: '100%' }], { duration: T * 1000, fill: 'forwards' }), wait); later(() => { if (r === go) $('.mic0')?.classList.add('on'); }, wait + (x.word - a) * 1000);
      later(() => { if (G.done && r === go) { put('#sub', r + 1 < R ? 'Seconds out so far. Low’s good' : 'Total seconds out. Lowest wins'); sc.insertAdjacentHTML('beforeend', tally(G, x => x?.v === undefined ? 'no tap' : Math.abs(x.v) < .005 ? 'dead on' : `${secsOf(Math.abs(x.v))} ${x.v < 0 ? 'early' : 'late'}`)); } }, wait + T * 1000 + 300);
    } };
  },
  crumb(o) {   // a goose eats the bread off a picture
    const on = o.who.includes(ME.id), q = o.q, R = q.pics.length, ROWS = 6; let r = -1, x, t0 = 0, sent, shown, live; tidy.push(() => cancelAnimationFrame(live));
    const bread = (cv, w, h) => { const c = cv.getContext('2d'); cv.width = w; cv.height = h; c.fillStyle = '#efc98b'; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { c.fillStyle = pick(['#e2b26a', '#f7dcae', '#d9a55c', '#fbe8c8']); c.beginPath(); c.ellipse(rnd(0, w), rnd(0, h), rnd(2, w / 38), rnd(2, w / 55), rnd(0, 3), 0, 7); c.fill(); } c.strokeStyle = '#b87f3a'; c.lineWidth = w / 90; for (let i = 0; i <= ROWS; i++) { c.beginPath(); c.moveTo(0, h * i / ROWS); c.lineTo(w, h * i / ROWS); c.stroke(); } c.globalCompositeOperation = 'destination-out'; return c; };
    return { start(o) {
      cancelAnimationFrame(live); const go = r = o.r; x = q.pics[r]; t0 = 0; shown = false; sent = !on || !!o.D[ME.id]?.end;
      stage.innerHTML = `<div class="top"><h2 id="ask">What’s under the bread?</h2><p class="tag" id="sub">Picture ${r + 1} of ${R}</p></div><div class="scene crumbs"><img alt="" src="${q.imgs[r]}" style="object-position:${+x.fx}% ${+x.fy}%"><canvas></canvas><div class="walker" hidden>${GOOSE}</div><b class="left0" id="left0">100%</b></div><div class="opts g2 six">${x.opts.map((t, i) => `<button class="b" data-i="${i}" disabled><span class="tt">${t}</span></button>`).join('')}</div>`; snug();
      const sc = $('.scene'), cv = $('canvas'), W = sc.clientWidth, H = sc.clientHeight, ctx = bread(cv, W, H), goose = $('.walker'), rh = H / ROWS, order = Array.from({ length: ROWS }, (_, i) => i).sort((a, b) => Math.abs(b + .5 - x.fy / 100 * ROWS) - Math.abs(a + .5 - x.fy / 100 * ROWS)); if (o.done) return;   // the best bit goes last
      for (const b of $$('.opts .b')) b.onclick = () => { if (sent || !t0) return; sent = true; const v = clamp((performance.now() - t0) / 1000 / q.T, 0, 1); act('did', { r, v, pick: +b.dataset.i }); b.classList.add('sel'); for (const e of $$('.opts .b')) e.disabled = true; stage.classList.add('locked'); buzzer(30); put('#ask', 'You’re in'); put('#sub', `With ${Math.round((1 - v) * 100)}% of the bread left`); };
      stage.classList.remove('locked'); getSet(['One', 'Two', 'Three'][r], r ? 'What’s under this one?' : 'You only get one guess', () => {
        if (shown || r !== go) return; t0 = performance.now(); goose.hidden = false; goose.style.width = rh * 1.7 + 'px'; let was = -1; const eat = (row, a, b, y = rh * (row + .5)) => { for (let p = a; p <= b; p += rh * .16) { ctx.beginPath(); ctx.arc(p, y, rh * (.5 + .13 * Math.sin(p * 1.7 + row)), 0, 7); ctx.fill(); } };
        const walk = () => { const z = clamp((performance.now() - t0) / 1000 / q.T, 0, 1), k = Math.min(ROWS - 1, z * ROWS | 0), f = z * ROWS - k, row = order[k], right = k % 2 === 0, at = W * (-.12 + 1.24 * f); if (k !== was) { if (was >= 0) ctx.clearRect(0, rh * order[was] - 1, W, rh + 2); was = k; if (k === 1 && !sent) { for (const e of $$('.opts .b')) e.disabled = false; put('#sub', 'Tap it when you know. One guess'); } }
          right ? eat(row, 0, at) : eat(row, W - at, W); goose.style.transform = `translate(${(right ? at : W - at) - rh * .85}px, ${rh * (row + .5) - rh * 1.02}px) scaleX(${right ? -1 : 1}) rotate(${Math.sin(performance.now() / 70) * 7}deg)`; put('#left0', Math.round((1 - z) * 100) + '%'); if (z < 1) live = requestAnimationFrame(walk); else { ctx.clearRect(0, 0, W, H); goose.hidden = true; } }; walk();
        later(() => { if (!sent && !shown && r === go) put('#ask', 'Last chance'); }, q.T * 1000); later(() => { if (!sent && !shown && r === go) { sent = true; for (const e of $$('.opts .b')) e.disabled = true; put('#sub', 'Too late'); act('did', { r, v: 1, pick: -1 }); } }, (q.T + 4) * 1000);
      });
    }, update(o) {
      if (!o.done || shown) { if (sent && on && !shown && t0) put('#sub', waitFor(o.who.map(who).filter(p => p?.on && !o.D[p.id]?.end))); return; } shown = true; const go = r; cancelAnimationFrame(live); $('#cover').hidden = true; const cv = $('canvas'); cv.getContext('2d').clearRect(0, 0, cv.width, cv.height); $('.walker').hidden = true; $('.left0').remove(); const me = o.D[ME.id], a = o.ans;
      for (const b of $$('.opts .b')) { b.disabled = true; b.classList.toggle('yep', +b.dataset.i === a.a); b.classList.toggle('sel', !!me && me.pick === +b.dataset.i && !me.ok); } stage.classList.add('locked'); put('#ask', x.opts[a.a]); put('#sub', a.fact); $('.crumbs').insertAdjacentHTML('beforeend', `<p class="snap">${a.by}</p>${me ? `<b class="stamp ${me.ok ? 'up' : 'dn'}">${me.ok ? me.s + '%' : me.v === undefined ? 'Too late' : 'Nope'}</b>` : ''}`); if (me?.ok) buzzer(50);
      later(() => { if (G.done && r === go) { put('#sub', 'Bread left when you got it, ' + (r + 1 < R ? 'on average so far' : 'on average')); $('.crumbs').insertAdjacentHTML('beforeend', tally(G, x => x?.ok ? x.s + '%' : 'nope', true, n => mean(n, r + 1) + '%')); } }, 4300);
    } };
  },
};
// everybody's face on a line, with the right answer in the middle. f says how far out somebody was, and most is the edge
const spreadOut = (o, f, most, [a, b]) => `<div class="spread"><small>${a}</small><small>${b}</small><i></i>${Object.entries(o.D).filter(([id, x]) => x.v !== undefined && who(id)).sort((a, b) => f(a[1]) - f(b[1])).map(([id, x], i) => `<div class="guess${id === ME.id ? ' me' : ''}" style="left:${50 + clamp(f(x) / most, -1, 1) * 46}%;top:${-8 + i % 3 * 26}%">${face(who(id).face, x.s > 60 ? 1 : x.s > 25 ? 0 : -1)}</div>`).join('')}</div>`;
