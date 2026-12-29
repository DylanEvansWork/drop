// ---------- the minigames ----------
// None of these are trivia. Everybody's phone does its own timing, so a slow connection can't cost anybody anything: what your own screen shows you is what counts.
// The host's phone sends out what's going to happen and collects how everyone got on. The results get the same five prizes as everything else.
const HEATS = { piano: 3, egg: 3, rain: 1, face: 1, eye: 5 }, RAINS = 7, COUNT = 12, HUNT = 45, FROZEN = 2;   // goes at each, then seconds: how long it rains, to put your count in, to find all the faces, and stuck for tapping a happy one
const r2 = x => Math.round(x * 100) / 100, secsOf = x => x.toFixed(2), mean = (t, n) => (t / n).toFixed(1).replace('.0', '');
Object.assign(Host.prototype, {
  async mini(q) {
    const who = this.here().map(p => p.id); this.q = q; this.L = []; this.show('mini', { type: q.type, q, who, r: -1, D: {}, tot: {} });
    await (q.type === 'goose' ? this.honk() : this.heats(q)); this.hands = null; return !this.skip && !this.over && !this.dead;
  },
  async heats(q) {
    const g = this.g, R = HEATS[q.type], stop = () => this.skip || this.over, tot = {}, last = {}, open = /piano|face/.test(q.type), sum = /piano|egg|eye/.test(q.type), eye = q.type === 'eye';   // open: you can see how the others are doing as you go
    for (let r = 0; r < R && !stop() && !this.dead; r++) {
      const D = {}; let ph = q.type === 'piano' ? 'wait' : 'go'; Object.assign(g, { r, ph, done: 0, D: open ? D : {} });
      const did = (p, a) => {
        if (D[p.id]?.end) return; const v = +a.v, end = x => { D[p.id] = { ...x, end: 1 }; if (!open) g.D[p.id] = { end: 1 }; };
        if (q.type === 'piano') { if ('on' in a) { if (ph === 'wait') D[p.id] = { on: +!!a.on }; } else if (ph === 'go' && D[p.id]?.on && v >= 0) end({ on: 1, v: r2(Math.min(v, q.drop[r])), x: +!!a.x }); }
        else if (eye) { const x = a.v === null ? NaN : clamp(v, -1, 999); end(Number.isFinite(x) ? { v: +x.toFixed(3), s: eyeMark(q.T[r], x), w: clamp(a.w | 0, -1, 1) } : { s: 0 }); }
        else if (q.type === 'egg') { if (Number.isFinite(v)) end({ v: r2(clamp(v, -2, 2)) }); }
        else if (q.type === 'rain') { if (v >= 0) end({ v: Math.min(999, Math.round(v)) }); }
        else { const n = clamp(v | 0, 0, 5), t = r2(clamp(+a.t || HUNT, 0, HUNT)); if (n === 5 || a.end) end({ v: n, t }); else D[p.id] = { v: n, t }; }
      };
      this.hands = (p, a) => { if (a.k === 'did' && a.r === r) did(p, a); }; const bots = this.here().filter(p => p.bot); this.push();
      if (ph === 'wait') { for (const p of bots) D[p.id] = { on: 1 }; await this.until(() => stop() || this.here().every(p => D[p.id]?.on), (r ? 12000 : 20000) * FAST); g.ph = ph = 'go'; for (const id of g.who) if (!D[id]?.on) D[id] = { v: 0, end: 1 }; this.push(); }   // everyone gets under before it starts
      const t0 = performance.now(), plan = bots.flatMap(p => fumble(q, p, r).map(([t, a]) => ({ p, t: t * 1000, a }))), most = { piano: q.drop?.[r] + 3, egg: q.eggs?.[r] + 6.5, rain: RAINS + q.fall + COUNT + 4.5, face: HUNT + 4.5, eye: eye && eyeSecs(q.T[r]) + 4.5 }[q.type];
      await this.until(() => stop() || this.here().every(p => D[p.id]?.end || !g.who.includes(p.id)), most * 1000 * FAST, false, () => { const t = performance.now() - t0; let ch; for (const x of plan) if (!x.done && t >= x.t) { x.done = ch = 1; did(x.p, x.a); } if (ch) this.push(); });
      if (stop() || this.dead) return; this.hands = null;
      for (const [id, x] of Object.entries(D)) { last[id] = x; if (sum) tot[id] ??= 0; } if (sum) for (const id of Object.keys(tot)) tot[id] = r2(tot[id] + (eye ? D[id]?.s || 0 : q.type === 'egg' ? Math.abs(D[id]?.v ?? 2) : D[id]?.x ? 0 : D[id]?.v || 0));   // an egg you never went for counts as two seconds out
      Object.assign(g, { D, tot, done: 1 }); this.push(); await this.until(stop, eye ? 6800 : r < R - 1 ? 5400 : sum ? 3800 : 1100);
    }
    this.L = Object.keys(sum ? tot : last).map(p => { const x = last[p], t = tot[p]; return { p, ...q.type === 'piano' ? { err: -t, ok: t > 0, say: t ? `${secsOf(t)} seconds under them` : 'Squashed flat, three times' } : q.type === 'egg' ? { err: t, say: `${secsOf(t)} seconds out in total` } : eye ? { err: -t, ok: t > 0, say: `${mean(t, R)}% on average` } : q.type === 'rain' ? { err: Math.abs(x.v - q.n), say: `Counted ${x.v}` } : { err: (5 - x.v) * 1e3 + x.t, ok: x.v > 0, say: x.v > 4 ? `Found all five in ${secsOf(x.t)} seconds` : `Found ${x.v} out of five` } }; });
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
  if (q.type === 'egg') { const v = gauss() * .32; return [[1.6 + q.eggs[r] + v, { v }]]; }
  if (q.type === 'rain') return [[1.6 + RAINS + q.fall + rnd(2, 6), { v: Math.max(0, q.n + gauss() * q.n * .12) }]];
  if (q.type === 'eye') { const t = q.T[r], e = EYE[t.k], off = gauss() * e.tol * rnd(.7, 1.2), at = 1.6 + eyeSecs(t) * rnd(.4, .75); return [[at, { v: t.k === 'dots' ? Math.max(1, Math.round(t.n * (1 + off))) : t.k === 'goose' ? t.land + off : t.k === 'pizza' ? (t.deg + off + 360) % 360 : t.k === 'beat' ? Math.abs(off) : t.at + off, w: off < 0 ? -1 : 1 }]]; }
  let t = 0; return q.boards.map((b, i) => { t += rnd(1, 2.4) + b.n * rnd(.03, .13); return [1.6 + t, { v: i + 1, t }]; });
}
const dice = x => () => { x = x + 0x6D2B79F5 | 0; let t = Math.imul(x ^ x >>> 15, 1 | x); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };   // rolls the same on every phone
const shower = q => {   // everything that's going to fall
  const R = dice(q.seed);
  const all = [...Array(q.n).fill(0), ...Array.from({ length: Math.round(q.n * q.rest) }, () => 1 + (R() * (q.of.length - 1) | 0))].map(k => [R(), k]).sort((a, b) => a[0] - b[0]); let lane = 0;
  return all.map(([, k], i) => { lane = (lane + 1 + (R() * 4 | 0)) % 6; return { e: q.of[k], at: (i + R() * .7) / all.length * RAINS, x: (lane + .5 + (R() - .5) * .3) / 6, turn: (R() - .5) * 90 }; });
};

// ---------- what they look like ----------
const PIANO = `<svg viewBox="0 0 160 96" aria-hidden="true"><path d="M22 70v22M138 70v22" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><rect x="8" y="6" width="144" height="60" rx="9" fill="#5a3b8c" stroke="${INK}" stroke-width="5"/><path d="M20 20h50M90 20h50" stroke="#8b6cc4" stroke-width="5" stroke-linecap="round"/><rect x="3" y="44" width="154" height="28" rx="6" fill="#fff" stroke="${INK}" stroke-width="5"/><path d="M22 45v26M41 45v26M60 45v26M80 45v26M99 45v26M118 45v26M138 45v26" stroke="${INK}" stroke-width="2.500"/><path d="M22 46v14M41 46v14M80 46v14M99 46v14M118 46v14" stroke="${INK}" stroke-width="9"/></svg>`;
const EGG = `<svg viewBox="0 0 40 50" aria-hidden="true"><path d="M20 3c9 0 16 15 16 26a16 17 0 0 1-32 0C4 18 11 3 20 3z" fill="#fff8ea" stroke="${INK}" stroke-width="3.500"/><path d="M12 24q2-9 6-12" fill="none" stroke="#e8d9b8" stroke-width="3.500" stroke-linecap="round"/></svg>`, FRIED = `<svg viewBox="0 0 80 34" aria-hidden="true"><path d="M8 20q-6-11 9-13 8-7 21-3 13-5 22 3 16 1 13 12-2 11-18 10-14 6-27 1-17 3-20-10z" fill="#fff" stroke="${INK}" stroke-width="3.500"/><ellipse cx="41" cy="17" rx="12" ry="8.500" fill="#ffc22e" stroke="${INK}" stroke-width="3"/></svg>`, PAN = `<svg viewBox="0 0 150 40" aria-hidden="true"><path d="M96 16h48" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="M4 12h96q-2 24-18 24H22Q6 36 4 12z" fill="#5a5063" stroke="${INK}" stroke-width="4.500" stroke-linejoin="round"/></svg>`;
const CLOUD = `<svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60V26q10-20 32-14Q48-6 74 8q22-14 44 0 26-12 42 6 26-6 40 14v32z" fill="#fff"/></svg>`;
const heads = l => `<div class="heads" data-n="${l.length > 8 ? 3 : l.length > 4 ? 2 : 1}">${l.map(p => `<div data-p="${p.id}">${face(p.face)}<b>${p.id === ME.id ? 'You' : p.name}</b></div>`).join('')}</div>`;
const tally = (o, f, up, g = secsOf) => `<div class="tally${o.who.length > 6 ? ' two' : ''}">${o.who.map(who).filter(p => p && p.id in o.tot).sort((a, b) => (o.tot[a.id] - o.tot[b.id]) * (up ? -1 : 1)).map(p => `<div class="${p.id === ME.id ? 'me' : ''}">${face(p.face)}<b>${p.name}</b><span>${f(o.D[p.id])}</span><i>${g(o.tot[p.id])}</i></div>`).join('')}</div>`;
const PAD = () => `<div class="read"><b id="num">?</b></div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0].map(x => `<button class="b" data-x="${x}"${x === '⌫' ? ' aria-label="Delete"' : ''}>${x}</button>`).join('')}<button class="b main" id="lock" disabled>Lock in</button></div>`;
const keying = f => { let n = ''; for (const b of $$('.pad .b[data-x]')) b.onpointerdown = e => { e.preventDefault(); if (b.disabled) return; const x = b.dataset.x; n = x === '⌫' ? n.slice(0, -1) : (n + x).replace(/^0+(?=\d)/, '').slice(0, 3); $('#num').textContent = n || '?'; $('#lock').disabled = !n; buzzer(8); f(n); }; };
const drag = (el, f) => { let on; el.onpointerdown = e => { on = true; e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch {} f(e); }; el.onpointermove = e => on && f(e); el.onpointerup = el.onpointercancel = () => on = false; };
function getSet(big, sub, then) { const c = $('#cover'); c.hidden = false; c.innerHTML = `<h2>${big}</h2><p>${sub}</p>`; later(() => { c.hidden = true; then(); }, 1600); }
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
  egg(o) {
    const on = o.who.includes(ME.id), see = o.q.see; let r = -1, t0 = 0, T = 0, tapped = true, miss, run1;
    stage.innerHTML = `<div class="top"><h2 id="ask">Wait for it</h2><p class="tag" id="sub"></p></div><div class="scene sky"><div class="yolk">${EGG}</div><div class="cloud">${CLOUD}</div><div class="pan">${PAN}</div><b class="clock" id="clock"></b></div>${on ? '<button class="b main hold" id="hold" disabled>Tap when it lands</button>' : ''}`;
    const sc = $('.scene'), egg = $('.yolk'), btn = $('#hold'); $('.cloud').style.top = see * 100 + '%';
    const land = () => { egg.getAnimations().forEach(a => a.cancel()); egg.classList.add('fried'); egg.innerHTML = FRIED; };
    const tap = e => { if (!t0 || tapped) return; e?.preventDefault(); tapped = true; clearTimeout(miss); const v = r2(clamp((performance.now() - t0) / 1000 - T, -2, 2)); act('did', { r, v }); buzzer(20); if (btn) { btn.disabled = true; btn.textContent = 'Tapped'; }
      const say = () => { land(); $('.cloud').classList.add('thin'); $('#ask').textContent = Math.abs(v) < .005 ? 'Dead on!' : `${secsOf(Math.abs(v))} seconds ${v < 0 ? 'early' : 'late'}`; }; v < 0 ? later(say, -v * 1000) : say(); };
    if (on) { btn.onpointerdown = sc.onpointerdown = tap; btn.onkeydown = e => { if (/^( |Enter)$/.test(e.key) && !e.repeat) tap(e); }; } tidy.push(() => clearTimeout(miss));
    return { start(o) {
      r = o.r; T = o.q.eggs[r]; t0 = 0; tapped = !on; clearTimeout(miss); $('.tally')?.remove(); $('.cloud').classList.remove('thin'); egg.className = 'yolk'; egg.innerHTML = EGG; $('#ask').textContent = 'Tap when it lands'; $('#sub').textContent = `Egg ${r + 1} of ${HEATS.egg}`; if (btn) { btn.disabled = true; btn.textContent = 'Tap when it lands'; }
      getSet(['One', 'Two', 'Three'][r], r ? 'This one’s a different speed' : 'Tap when you think it hits the pan', () => { if (btn) btn.disabled = false; const h = sc.clientHeight - 58 * scale; egg.animate([{ transform: `translate(-50%, ${-50 * scale}px)` }, { transform: `translate(-50%, ${h - 40 * scale}px)` }], { duration: T * 1000, fill: 'forwards' }); t0 = performance.now(); if (!on) later(land, T * 1000); miss = setTimeout(() => { if (!tapped) { $('#ask').textContent = 'Too late'; tap(); } }, (T + 2) * 1000); });
    }, update(o) { if (!o.done && tapped && on && t0) $('#sub').textContent = waitFor(o.who.map(who).filter(p => p?.on && !o.D[p.id]?.end)); if (o.done && !$('.tally')) { $('#sub').textContent = r + 1 < HEATS.egg ? 'Seconds out so far. Low’s good' : 'Total seconds out. Lowest wins'; later(() => { if (G.done) sc.insertAdjacentHTML('beforeend', tally(G, x => x ? Math.abs(x.v) < .005 ? 'dead on' : `${secsOf(Math.abs(x.v))} ${x.v < 0 ? 'early' : 'late'}` : 'no tap')); }, 700); } } };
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
    const on = o.who.includes(ME.id), title = { dots: ['Dots', 'You get two seconds to look'], goose: ['Goose', 'It’ll vanish. Where’s it landing?'], pizza: ['Pizza', 'Cut a slice. A whole one’s 360°'], beat: ['Drum', 'Hear the beat, then keep it going'], chop: ['Sausage', 'Chop off the right amount'] };
    let r = -1, t, val, sent, end, shown, live, sc; tidy.push(() => { clearTimeout(end); cancelAnimationFrame(live); });
    const send = x => { if (sent || !on) return; sent = true; clearTimeout(end); val = x; act('did', { r, v: x?.v ?? null, w: x?.w || 0 }); buzzer(30); for (const b of $$('.pad .b')) b.disabled = true; const k = $('#lock'); if (k) { k.disabled = true; k.textContent = x ? 'Locked in' : 'Too late'; } if (sc) sc.onpointerdown = sc.onpointermove = null; };
    const clock = s => { run($('.tick i'), s * 1000, s * 1000); if (on) end = setTimeout(() => send(val), s * 1000); }, ready = x => { val = x; const k = $('#lock'); if (k) k.disabled = false; };
    const lay = (ask, sub, inside, foot = on ? '<button class="b main" id="lock" disabled>Lock it in</button>' : '') => { stage.innerHTML = `<div class="top"><h2 id="ask">${ask}</h2><p class="tag" id="sub">${sub}</p>${ticker}</div><div class="scene eye e-${t.k}">${inside}</div>${foot}`; sc = $('.scene'); if ($('#lock')) $('#lock').onclick = () => send(val); };
    const at = e => { const b = sc.getBoundingClientRect(); return [(e.clientX - b.left - sc.clientLeft) / sc.clientWidth, (e.clientY - b.top - sc.clientTop) / sc.clientHeight]; }, mine = () => face(you().face);
    const others = (o, f) => Object.entries(o.D).filter(([id, x]) => x.v !== undefined && who(id)).sort((a, b) => a[1].v - b[1].v).map(([id, x], i) => `<div class="guess${id === ME.id ? ' me' : ''}" style="${f(x.v, i)}">${face(who(id).face, x.s > 60 ? 1 : x.s > 25 ? 0 : -1)}</div>`).join('');
    // the dots. Laid out the same on every phone
    const dots = () => { const R = dice(t.seed), W = sc.clientWidth, H = sc.clientHeight, cols = Math.round(Math.sqrt(t.n * 1.7 * .85)), rows = Math.ceil(t.n * 1.7 / cols), cells = Array.from({ length: cols * rows }, (_, i) => [R(), i]).sort((a, b) => a[0] - b[0]).slice(0, t.n), d = Math.min(W / cols, H / rows) * .42;
      return cells.map(([, i]) => `<i class="dot" style="left:${(i % cols + .5 + (R() - .5) * .56) / cols * 100}%;top:${((i / cols | 0) + .5 + (R() - .5) * .56) / rows * 100}%;width:${d}px;height:${d}px;margin:${-d / 2}px"></i>`).join(''); };
    // where the goose is, from 0 (let go) to 1 (landed). Across from 0 to 1, and up from 0 to 1
    const fly = z => { const k = Math.sqrt(t.up - t.y0) + Math.sqrt(t.up), x = .05 + (t.end - .05) * z, q = x > 1 ? 2 - x : x; return [t.flip ? 1 - q : q, Math.max(0, t.y0 + 2 * k * Math.sqrt(t.up - t.y0) * z - k * k * z * z)]; }, GROUND = .15, SKY = 1 - GROUND - .1;
    const put = (g, z) => { const [x, y] = fly(z); g.style.left = x * 100 + '%'; g.style.bottom = (GROUND + y * SKY) * 100 + '%'; g.style.transform = `translate(-50%, 50%) rotate(${(t.flip ? -1 : 1) * z * 400}deg)`; };
    const flight = (g, from, to, then) => { const t0 = performance.now(), dot = $$('.trail', sc).length; let n = dot; const go = () => { if (!g.isConnected) return; const z = Math.min(to, from + (performance.now() - t0) / 1000 / t.T); put(g, z); while (t.trail && n / 26 <= z) { const [x, y] = fly(n++ / 26); g.insertAdjacentHTML('beforebegin', `<i class="trail" style="left:${x * 100}%;bottom:${(GROUND + y * SKY) * 100}%"></i>`); } if (z >= to) return then(); live = requestAnimationFrame(go); }; go(); };
    // the pizza. a: degrees clockwise from the dotted line
    const arc = a => { const p = d => { const x = (d + t.from) * Math.PI / 180; return `${100 + 86 * Math.sin(x)} ${100 - 86 * Math.cos(x)}`; }; return `M100 100L${p(0)}A86 86 0 ${a > 180 ? 1 : 0} 1 ${p(Math.min(a, 359.9))}Z`; };
    const TOP = [[60, 58], [128, 52], [150, 100], [118, 132], [72, 142], [50, 98], [98, 84], [96, 164], [146, 144], [88, 32]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="#d8402f" stroke="#a82a1e" stroke-width="2"/>`).join(''), PIE = `<circle cx="100" cy="100" r="90" fill="#d9963f" stroke="${INK}" stroke-width="4"/><circle cx="100" cy="100" r="78" fill="#ffd45e"/>${TOP}`;
    const za = () => { const s = Math.min(sc.clientWidth, sc.clientHeight) - 26 * scale; return `<div class="za" style="width:${s}px;height:${s}px"><svg viewBox="0 0 200 200" aria-hidden="true"><g opacity=".28">${PIE}</g><clipPath id="wedge"><path id="arc" d=""/></clipPath><g clip-path="url(#wedge)">${PIE}</g><path id="rim" d="" fill="none" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/><path d="M100 100V8" transform="rotate(${t.from} 100 100)" stroke="${INK}" stroke-width="4" stroke-dasharray="7 6"/><g id="hand" transform="rotate(${t.from} 100 100)"><path d="M100 100V14" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><circle cx="100" cy="14" r="13" fill="#fff" stroke="${INK}" stroke-width="4.500"/></g></svg></div>`; }, slice = a => { $('#arc').setAttribute('d', arc(a)); $('#rim').setAttribute('d', arc(a)); $('#hand').setAttribute('transform', `rotate(${a + t.from} 100 100)`); };
    const DRUM = '<button class="drum" id="drum" aria-label="Drum"><span></span></button><div class="pips"></div>', sausage = () => `<div class="bar" style="width:${t.long * 100}%;transform:translate(-50%,-50%) rotate(${t.tilt}deg)"><b></b></div>`;
    const PLAY = {
      dots() { sc.innerHTML = dots(); if (t.move) { const R = dice(t.seed + 1); for (const e of sc.children) e.animate([{ transform: 'none' }, { transform: `translate(${(R() - .5) * 110}px, ${(R() - .5) * 110}px)` }], { duration: 2000, fill: 'both' }); }
        later(() => { if (shown) return; if (!on) { sc.innerHTML = ''; $('#ask').textContent = 'How many was that?'; return; } $('#ask').textContent = 'How many dots?'; $('#sub').textContent = 'Best guess. Nobody counts that fast'; sc.remove(); sc = null; $('#lock')?.remove(); stage.insertAdjacentHTML('beforeend', PAD()); keying(n => ready(n ? { v: +n } : undefined)); $('#lock').onclick = () => send(val); clock(12); }, 2000); },
      goose() { const g = $('.flung'); g.hidden = false; flight(g, 0, t.see, () => { g.hidden = true; $('#ask').textContent = 'Where’ll it land?'; $('#sub').textContent = on ? `Tap the spot.${t.wall ? ' It bounces off the walls' : ''}` : 'Everyone’s guessing'; clock(10); if (on) drag(sc, e => { const x = clamp(at(e)[0], 0, 1); let m = $('.mark'); if (!m) { sc.insertAdjacentHTML('beforeend', `<div class="mark">${mine()}</div>`); m = $('.mark'); } m.style.left = x * 100 + '%'; ready({ v: x }); }); }); },
      pizza() { clock(12); if (on) drag(sc, e => { const b = $('.za').getBoundingClientRect(), a = (Math.atan2(e.clientX - b.left - b.width / 2, b.top + b.height / 2 - e.clientY) * 180 / Math.PI - t.from + 720) % 360; slice(a); ready({ v: a }); }); },
      beat() {
        const d = $('#drum'), pips = $('.pips'), gap = t.gap * 1000, taps = []; let t0 = performance.now(), going = false; S.drum(4, t.gap); pips.innerHTML = '<i></i>'.repeat(4);
        for (let i = 0; i < 4; i++) { d.animate([{ transform: 'scale(1.13)', background: '#fff' }, { transform: 'scale(1)' }], { duration: Math.min(gap * .7, 420), delay: i * gap, easing: 'ease-out' }); later(() => pips.children[i].className = 'on', i * gap); }
        later(() => { going = true; pips.innerHTML = '<i></i>'.repeat(8); $('#ask').textContent = 'Now keep it going'; $('#sub').textContent = on ? 'Eight taps at the same speed' : 'Everyone’s drumming'; clock(t.gap * 12.5 + 3); }, gap * 3.5);
        const hit = e => { e.preventDefault?.(); if (sent || !on) return; d.animate([{ transform: 'scale(.93)' }, { transform: 'scale(1)' }], 130); buzzer(12); if (!going) return; taps.push((performance.now() - t0) / 1000); pips.children[taps.length - 1].className = 'on'; if (taps.length === 8) { const v = offBeat(taps, t.gap), pace = (taps[7] - taps[0]) / 7 - t.gap; send({ v, w: Math.abs(pace) < .008 ? 0 : pace < 0 ? -1 : 1 }); $('#ask').textContent = 'Lovely'; d.classList.add('off'); } };
        d.onpointerdown = hit; d.onkeydown = e => { if (/^( |Enter)$/.test(e.key) && !e.repeat) hit(e); };
      },
      chop() { clock(10); if (on) drag(sc, e => { const b = $('.bar'), s = sc.getBoundingClientRect(), a = t.tilt * Math.PI / 180, x = e.clientX - s.left - s.width / 2, y = e.clientY - s.top - s.height / 2, v = clamp((x * Math.cos(a) + y * Math.sin(a)) / b.offsetWidth + .5, 0, 1); let k = $('.knife'); if (!k) { b.insertAdjacentHTML('beforeend', '<i class="knife"></i>'); k = $('.knife'); } k.style.left = v * 100 + '%'; ready({ v }); }); },
    };
    const SET = {
      dots: () => lay('Count the dots', 'Two seconds. Don’t blink', '', on ? '<button class="b main" id="lock" disabled>Get ready</button>' : ''), goose: () => { lay('There it goes', 'It’s about to vanish. Keep watching', '<div class="grass"></div><div class="flung" hidden></div>'); $('.flung').innerHTML = GOOSE; },
      pizza: () => { lay(`Cut ${/^(8|18$)/.test(t.deg) ? 'an' : 'a'} ${t.deg}° slice`, 'Drag the handle round clockwise', ''); sc.innerHTML = za(); }, beat: () => lay('Listen to the beat', 'Tap along if you like', DRUM, ''), chop: () => lay(`Chop off ${t.say}`, `Going from the ${t.right ? 'right' : 'left'} end`, sausage()),
    };
    const verdict = x => !x || x.v === undefined ? 'You didn’t get one in, so that’s 0%' : `${{ dots: () => x.v === t.n ? 'You said exactly that' : `You said ${x.v}`, goose: () => 'You weren’t ' + (x.s > 85 ? 'far off at all' : x.s > 50 ? 'miles off' : 'all that close'), pizza: () => `You cut ${Math.round(x.v)}°`, beat: () => `${secsOf(x.v)} seconds out${x.w ? `, a bit ${x.w < 0 ? 'fast' : 'slow'}` : ''}`, chop: () => `You went for ${Math.round((t.right ? 1 - x.v : x.v) * 100)}%` }[t.k]()}. That’s ${x.s}%`;
    const END = {
      dots: () => { sc.innerHTML = dots(); return `There were ${t.n}`; },
      goose: o => { const g = $('.flung'); $('.mark')?.remove(); g.hidden = false; flight(g, t.see, 1, () => { g.style.transform = 'translate(-50%, 0)'; g.style.bottom = GROUND * 100 + '%'; S.drop(); }); sc.insertAdjacentHTML('beforeend', `<div class="landing" style="left:${t.land * 100}%"></div>` + others(o, (v, i) => `left:${clamp(v, 0, 1) * 100}%;bottom:${1 + i % 3 * 4}%`)); return 'It landed there'; },
      pizza: o => { slice(t.deg); $('#hand').remove(); $('.za').insertAdjacentHTML('beforeend', others(o, (v, i) => { const a = (v + t.from) * Math.PI / 180, R = 43 - i % 3 * 9; return `left:${50 + R * Math.sin(a)}%;top:${50 - R * Math.cos(a)}%`; })); return `That’s ${t.deg}°`; },
      beat: () => { $('.pips').innerHTML = ''; $('#drum').classList.add('off'); return `That was ${Math.round(60 / t.gap)} bpm`; },
      chop: o => { $('.knife')?.remove(); $('.bar').insertAdjacentHTML('beforeend', `<i class="knife right" style="left:${t.at * 100}%"></i>` + others(o, (v, i) => `left:${v * 100}%;top:${i % 2 ? 150 + (i >> 1) % 2 * 45 : -50 - (i >> 1) % 2 * 45}%`)); return `That’s ${t.say}`; },
    };
    return { start(o) {
      r = o.r; t = o.q.T[r]; val = undefined; sent = !on; shown = false; clearTimeout(end); cancelAnimationFrame(live); SET[t.k](); if (o.done || o.D[ME.id]?.end) { sent = true; return; }
      getSet(title[t.k][0], `${r + 1} of ${HEATS.eye}. ${title[t.k][1]}`, () => PLAY[t.k]());
    }, update(o) {
      if (sent && on && !o.done) $('#sub').textContent = waitFor(o.who.map(who).filter(p => p?.on && !o.D[p.id]?.end));
      if (!o.done || shown) return; shown = true; sent = true; clearTimeout(end); cancelAnimationFrame(live); $('#cover').hidden = true; if (!sc?.isConnected) { $('.read')?.remove(); $('.pad')?.remove(); stage.insertAdjacentHTML('beforeend', `<div class="scene eye e-${t.k}"></div>`); sc = $('.scene'); } $('#lock')?.remove(); $('.top .tick')?.remove(); sc.onpointerdown = sc.onpointermove = null;
      $('#ask').textContent = END[t.k](o); $('#sub').textContent = on ? verdict(o.D[ME.id]) : ' ';
      later(() => { if (!G.done || G.r !== r) return; $('#sub').textContent = (o.who.length > 6 ? 'Everyone’s' : 'This go, then your') + (r + 1 < HEATS.eye ? ' average so far' : ' final average'); sc.insertAdjacentHTML('beforeend', tally(G, x => `${x?.s || 0}%`, true, n => (r + 1 < HEATS.eye ? Math.round(n / (r + 1)) : mean(n, HEATS.eye)) + '%')); }, t.k === 'beat' ? 1500 : 2500);
    } };
  },
};
