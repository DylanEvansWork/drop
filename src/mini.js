// ---------- the minigames ----------
// None of these are trivia. Everybody's phone does its own timing, so a slow connection can't cost anybody anything: what your own screen shows you is what counts.
// The host's phone sends out what's going to happen and collects how everyone got on. The results get the same five prizes as everything else.
const HEATS = { piano: 3, egg: 3, rain: 1, face: 1 }, RAINS = 7, COUNT = 12, HUNT = 45, FROZEN = 2;   // goes at each, then seconds: how long it rains, to put your count in, to find all the faces, and stuck for tapping a happy one
const r2 = x => Math.round(x * 100) / 100, secsOf = x => x.toFixed(2);
Object.assign(Host.prototype, {
  async mini(q) {
    const who = this.here().map(p => p.id); this.q = q; this.L = []; this.show('mini', { type: q.type, q, who, r: -1, D: {}, tot: {} });
    await (q.type === 'goose' ? this.honk() : this.heats(q)); this.hands = null; return !this.skip && !this.over && !this.dead;
  },
  async heats(q) {
    const g = this.g, R = HEATS[q.type], stop = () => this.skip || this.over, tot = {}, last = {}, open = /piano|face/.test(q.type), sum = /piano|egg/.test(q.type);   // open: you can see how the others are doing as you go
    for (let r = 0; r < R && !stop() && !this.dead; r++) {
      const D = {}; let ph = q.type === 'piano' ? 'wait' : 'go'; Object.assign(g, { r, ph, done: 0, D: open ? D : {} });
      const did = (p, a) => {
        if (D[p.id]?.end) return; const v = +a.v, end = x => { D[p.id] = { ...x, end: 1 }; if (!open) g.D[p.id] = { end: 1 }; };
        if (q.type === 'piano') { if ('on' in a) { if (ph === 'wait') D[p.id] = { on: +!!a.on }; } else if (ph === 'go' && D[p.id]?.on && v >= 0) end({ on: 1, v: r2(Math.min(v, q.drop[r])), x: +!!a.x }); }
        else if (q.type === 'egg') { if (Number.isFinite(v)) end({ v: r2(clamp(v, -2, 2)) }); }
        else if (q.type === 'rain') { if (v >= 0) end({ v: Math.min(999, Math.round(v)) }); }
        else { const n = clamp(v | 0, 0, 5), t = r2(clamp(+a.t || HUNT, 0, HUNT)); if (n === 5 || a.end) end({ v: n, t }); else D[p.id] = { v: n, t }; }
      };
      this.hands = (p, a) => { if (a.k === 'did' && a.r === r) did(p, a); }; const bots = this.here().filter(p => p.bot); this.push();
      if (ph === 'wait') { for (const p of bots) D[p.id] = { on: 1 }; await this.until(() => stop() || this.here().every(p => D[p.id]?.on), (r ? 12000 : 20000) * FAST); g.ph = ph = 'go'; for (const id of g.who) if (!D[id]?.on) D[id] = { v: 0, end: 1 }; this.push(); }   // everyone gets under before it starts
      const t0 = performance.now(), plan = bots.flatMap(p => fumble(q, p, r).map(([t, a]) => ({ p, t: t * 1000, a }))), most = { piano: q.drop?.[r] + 3, egg: q.eggs?.[r] + 6.5, rain: RAINS + q.fall + COUNT + 4.5, face: HUNT + 4.5 }[q.type];
      await this.until(() => stop() || this.here().every(p => D[p.id]?.end || !g.who.includes(p.id)), most * 1000 * FAST, false, () => { const t = performance.now() - t0; let ch; for (const x of plan) if (!x.done && t >= x.t) { x.done = ch = 1; did(x.p, x.a); } if (ch) this.push(); });
      if (stop() || this.dead) return; this.hands = null;
      for (const [id, x] of Object.entries(D)) { last[id] = x; if (sum) tot[id] ??= 0; } if (sum) for (const id of Object.keys(tot)) tot[id] = r2(tot[id] + (q.type === 'egg' ? Math.abs(D[id]?.v ?? 2) : D[id]?.x ? 0 : D[id]?.v || 0));   // an egg you never went for counts as two seconds out
      Object.assign(g, { D, tot, done: 1 }); this.push(); await this.until(stop, r < R - 1 ? 5400 : sum ? 3800 : 1100);
    }
    this.L = Object.keys(sum ? tot : last).map(p => { const x = last[p], t = tot[p]; return { p, ...q.type === 'piano' ? { err: -t, ok: t > 0, say: t ? `${secsOf(t)} seconds under them` : 'Squashed flat, three times' } : q.type === 'egg' ? { err: t, say: `${secsOf(t)} seconds out in total` } : q.type === 'rain' ? { err: Math.abs(x.v - q.n), say: `Counted ${x.v}` } : { err: (5 - x.v) * 1e3 + x.t, ok: x.v > 0, say: x.v > 4 ? `Found all five in ${secsOf(x.t)} seconds` : `Found ${x.v} out of five` } }; });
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
  let t = 0; return q.boards.map((b, i) => { t += rnd(1, 2.4) + b.n * rnd(.03, .13); return [1.6 + t, { v: i + 1, t }]; });
}
const shower = q => {   // everything that's going to fall. Works out the same on every phone
  let x = q.seed; const R = () => { x = x + 0x6D2B79F5 | 0; let t = Math.imul(x ^ x >>> 15, 1 | x); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const all = [...Array(q.n).fill(0), ...Array.from({ length: Math.round(q.n * q.rest) }, () => 1 + (R() * (q.of.length - 1) | 0))].map(k => [R(), k]).sort((a, b) => a[0] - b[0]); let lane = 0;
  return all.map(([, k], i) => { lane = (lane + 1 + (R() * 4 | 0)) % 6; return { e: q.of[k], at: (i + R() * .7) / all.length * RAINS, x: (lane + .5 + (R() - .5) * .3) / 6, turn: (R() - .5) * 90 }; });
};

// ---------- what they look like ----------
const PIANO = `<svg viewBox="0 0 160 96" aria-hidden="true"><path d="M22 70v22M138 70v22" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><rect x="8" y="6" width="144" height="60" rx="9" fill="#5a3b8c" stroke="${INK}" stroke-width="5"/><path d="M20 20h50M90 20h50" stroke="#8b6cc4" stroke-width="5" stroke-linecap="round"/><rect x="3" y="44" width="154" height="28" rx="6" fill="#fff" stroke="${INK}" stroke-width="5"/><path d="M22 45v26M41 45v26M60 45v26M80 45v26M99 45v26M118 45v26M138 45v26" stroke="${INK}" stroke-width="2.500"/><path d="M22 46v14M41 46v14M80 46v14M99 46v14M118 46v14" stroke="${INK}" stroke-width="9"/></svg>`;
const EGG = `<svg viewBox="0 0 40 50" aria-hidden="true"><path d="M20 3c9 0 16 15 16 26a16 17 0 0 1-32 0C4 18 11 3 20 3z" fill="#fff8ea" stroke="${INK}" stroke-width="3.500"/><path d="M12 24q2-9 6-12" fill="none" stroke="#e8d9b8" stroke-width="3.500" stroke-linecap="round"/></svg>`, FRIED = `<svg viewBox="0 0 80 34" aria-hidden="true"><path d="M8 20q-6-11 9-13 8-7 21-3 13-5 22 3 16 1 13 12-2 11-18 10-14 6-27 1-17 3-20-10z" fill="#fff" stroke="${INK}" stroke-width="3.500"/><ellipse cx="41" cy="17" rx="12" ry="8.500" fill="#ffc22e" stroke="${INK}" stroke-width="3"/></svg>`, PAN = `<svg viewBox="0 0 150 40" aria-hidden="true"><path d="M96 16h48" stroke="${INK}" stroke-width="11" stroke-linecap="round"/><path d="M4 12h96q-2 24-18 24H22Q6 36 4 12z" fill="#5a5063" stroke="${INK}" stroke-width="4.500" stroke-linejoin="round"/></svg>`;
const CLOUD = `<svg viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 60V26q10-20 32-14Q48-6 74 8q22-14 44 0 26-12 42 6 26-6 40 14v32z" fill="#fff"/></svg>`;
const heads = l => `<div class="heads" data-n="${l.length > 8 ? 3 : l.length > 4 ? 2 : 1}">${l.map(p => `<div data-p="${p.id}">${face(p.face)}<b>${p.id === ME.id ? 'You' : p.name}</b></div>`).join('')}</div>`;
const tally = (o, f, up) => `<div class="tally${o.who.length > 6 ? ' two' : ''}">${o.who.map(who).filter(p => p && p.id in o.tot).sort((a, b) => (o.tot[a.id] - o.tot[b.id]) * (up ? -1 : 1)).map(p => `<div class="${p.id === ME.id ? 'me' : ''}">${face(p.face)}<b>${p.name}</b><span>${f(o.D[p.id])}</span><i>${secsOf(o.tot[p.id])}</i></div>`).join('')}</div>`;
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
      if (!on) { $('#ask').textContent = 'How many was that?'; sc.innerHTML = ''; return; } $('#ask').innerHTML = `How many ${q.many}?`; $('#sub').textContent = 'Closest count wins'; sc.outerHTML = `${ticker}<div class="read"><b id="num">?</b></div><div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0].map(x => `<button class="b" data-x="${x}"${x === '⌫' ? ' aria-label="Delete"' : ''}>${x}</button>`).join('')}<button class="b main" id="lock" disabled>Lock in</button></div>`;
      for (const b of $$('.pad .b[data-x]')) b.onpointerdown = e => { e.preventDefault(); if (sent) return; const x = b.dataset.x; n = x === '⌫' ? n.slice(0, -1) : (n + x).replace(/^0+(?=\d)/, '').slice(0, 3); $('#num').textContent = n || '?'; $('#lock').disabled = !n; buzzer(8); };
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
};
