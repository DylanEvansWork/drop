// ---------- this phone ----------
// Every phone, the host's included, draws its screen from the same thing: G, the last state the host sent. A new G.m means a new screen, and the same G.m
// means something on it changed. Any screen can be drawn from scratch at any point, so reloading or turning up late just works.
const ME = { id: '', name: '', face: pick(Object.keys(FACES)), born: '', era: 1995, far: 0, ...keep.get('me') };
if (!ME.id) { ME.id = [...crypto.getRandomValues(new Uint8Array(10))].map(b => (b % 36).toString(36)).join(''); keep.set('me', ME); }
let editing = false, G = null, drawn = '', update = null, heard = 0, ROOM = null, wanting = false, tidy = [];
const body = document.body, stage = $('#stage'), rail = $('#rail'), lv = $('#lv'), SITE = (location.host + location.pathname).replace(/(index\.html)?$/, '').replace(/\/$/, '');
const who = id => G.P.find(p => p.id === id), you = () => G && who(ME.id), named = id => id === ME.id ? 'you' : who(id)?.name || 'someone', boss = () => who(G.id)?.name || 'the host';
const later = (f, ms) => { const t = setTimeout(f, ms); tidy.push(() => clearTimeout(t)); return t; };   // gets called off if the screen changes first
const buzzer = p => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(p); } catch {} };

// ----- telling the host what you did. Each thing gets sent again and again until the host says it's got it -----
let acts = [], count = 0, got = '', beat = 0, preK = '';
function act(k, x = {}) {
  if (HOST) return HOST.mine(k, x); const same = /boing|allez/.test(k) && acts.find(x => x.k === k); if (same) return Object.assign(same, x);   // a kid hammering the screen can't hold up their own answer
  count = Math.max(count, you()?.a || 0) + 1; acts.push({ a: count, m: G.m, k, ...x }); post();
}
const post = () => ROOM?.send({ id: ME.id, ...(wanting ? { me: { name: ME.name, face: ME.face, era: ME.era }, got, act: acts[0] } : { hi: 1 }) });
setInterval(() => { if (ROOM && (acts.length || !wanting || !(beat++ % 5))) post(); if (ROOM && you()) offlineSay(!ROOM.up ? 1 : Date.now() - heard > 8500 ? 2 : 0); }, 500);
function ahead(p) {   // the host says what's coming up, so it's loaded before the clock starts
  if (HOST || !p || p.k === preK) return; preK = p.k; const done = () => { if (preK === p.k) { got = p.k; post(); } };
  if (/^https:\/\/commons\.wikimedia\.org\//.test(p.img)) shot(p.img).then(done); else if (p.snd && loud) cue(p.snd).then(done); else done();
}
function offlineSay(how) { const el = $('#off'); el.hidden = !how; if (how) el.textContent = how === 2 ? `Can’t hear ${boss()}’s phone. Is it awake?` : 'No signal. Trying to get back on.'; }

// ----- something to do while you're waiting: shout at whoever's holding everyone up. The more you tap, the longer it gets -----
let zs = 0; const WOBBLE = [{ transform: 'rotate(-2deg)' }, { transform: 'rotate(2deg)' }, { transform: 'none' }], ALLEZ = '<button class="b allez" type="button">Allez!</button>';
const shout = n => n ? `A${'L'.repeat(Math.min(4, 1 + Math.ceil(n / 2)))}E${'Z'.repeat(Math.min(6, n))}!` : 'Allez!';
document.addEventListener('click', e => { const b = e.target.closest?.('.allez'); if (!b || b.disabled || performance.now() < (b.from || 0)) return; b.textContent = shout(++zs); buzzer(15); b.animate(WOBBLE, { duration: 120 }); act('allez', { n: zs }); });

// ----- a new state's come in -----
function see(raw) {
  const was = G, o = G = clean(raw); heard = Date.now();
  if (!HOST) {
    if (o.v === 'gone') return leave(`${boss()} closed the game.`); if (o.out.includes(ME.id)) return leave('You’ve been booted out. Harsh.');
    if (!you()) return knock(was); if (!wanting) { wanting = true; loud = !!ME.far; hush(); awake(); post(); }   // back after a refresh, and the host still knows them
    const a = you().a, n = acts.length; acts = acts.filter(x => x.a > a); if (n && acts.length && acts.length < n) post();
    ahead(o.pre);
  }
  if (editing && o.v === 'lobby') return update(o); editing = false;   // don't wipe the form while somebody's typing their name
  const key = o.boot + o.m, fresh = key !== drawn;
  if (fresh) { drawn = key; zs = 0; for (const f of tidy.splice(0)) f(); map?.remove(); map = null; stop(); $('#cover').hidden = true; if ($('#sheet').open && !/lobby/.test(o.v)) $('#sheet').close(); update = (VIEW[o.v] || VIEW.wait)(o, was?.boot === o.boot && was.m === o.m - 1 ? was : null) || (() => {}); }
  update(o, fresh ? null : was); if (body.dataset.v === 'card') tide(); $('#mine').textContent = you() && !/lobby|wait|load/.test(o.v) && o.of ? money(you().score) : '';
  if (!fresh && was) for (const p of o.P) if (p.id !== ME.id && p.z > (was.P.find(x => x.id === p.id)?.z || 0)) { say(`${p.name}: ${shout(p.z)}`); buzzer(40); $('#next')?.animate(WOBBLE, { duration: 130, iterations: 3 }); }
}

// ----- bits every screen uses -----
lv.innerHTML = `<svg viewBox="0 0 3960 16" aria-hidden="true"><path d="M0 8${'q15-14 30 0t30 0'.repeat(66)}V17H0z"/></svg>`;
const level = k => root.style.setProperty('--k', k), colour = r => body.dataset.r = r;
let low = 4.2; const tide = () => { const f = $('.foot', stage), t = $('#tank').getBoundingClientRect(); level(low < 3 || !f ? low : clamp((f.getBoundingClientRect().top - 2 - t.top) / t.height * 5, 2.5, 4.7)); };   // the wave sits just behind the buttons
const card = (html, k = 4.2) => { body.dataset.v = 'card'; low = k; stage.className = ''; stage.innerHTML = html; stage.scrollTop = 0; tide(); $('#next')?.addEventListener('click', e => { e.currentTarget.disabled = true; e.currentTarget.textContent = 'Hang on'; HOST.go(); }); };
let hushSay; const say = t => { $('#say').textContent = t; $('#say').style.opacity = 1; clearTimeout(hushSay); hushSay = setTimeout(() => $('#say').style.opacity = 0, 1700); };
const bar = (a, b = '') => { $('#where').innerHTML = a + (b && `<small>${b}</small>`); };
const plainly = code => `<span class="plain">${code}</span>`;   // in the chunky writing, a B looks like an 8
const at = o => o.of ? `${o.i + 1} of ${o.of}` : '';
const nag = t => `<div class="foot wait"><span>${t}</span>${you() ? ALLEZ : ''}</div>`, foot = label => HOST ? `<div class="foot"><button class="b main" id="next">${label}</button></div>` : nag(`${boss()} taps “${label}”`);
const holdup = l => { if (!$('.foot.wait')) stage.insertAdjacentHTML('beforeend', nag('')); $('.foot.wait span').textContent = waitFor(l); const b = $('.foot.wait .allez'); if (b) b.hidden = !l.length; };
const waitFor = l => !l.length ? 'That’s everyone' : l.length > 3 ? `Waiting for ${l.length} more` : `Waiting for ${list(l.map(p => p.id === ME.id ? 'you' : p.name))}`;
const pickers = l => `<div class="pickers${l.length > 6 ? ' lots' : ''}">${l.map(p => `<button class="b" data-p="${p.id}">${face(p.face)}<span>${p.name}</span></button>`).join('')}</div>`;
const picking = f => { for (const b of $$('.pickers .b')) b.onclick = () => { for (const x of $$('.pickers .b')) x.disabled = true; b.classList.add('sel'); f(b.dataset.p); }; };
const ticker = '<div class="tick"><i></i></div>';
function run(el, left, T) {   // a bar that shrinks. It only gets nudged if it's drifted from what the host says
  if (!el || !(T > 0)) return; const end = performance.now() + left; if (Math.abs((el.end || 0) - end) < 250) return; el.end = end; el.getAnimations().forEach(a => a.cancel());
  el.animate([{ transform: `scaleX(${clamp(left / T, 0, 1)})` }, { transform: 'scaleX(0)' }], { duration: Math.max(1, left), fill: 'forwards' });
}
const confetti = (n = 70) => { const b = document.createElement('div'); b.className = 'bits'; b.innerHTML = Array.from({ length: n }, () => `<i style="left:${rnd(0, 100)}%;background:${pick(['#ff7aa8', '#4fc98a', '#ffb84a', '#66b8ff', '#ff7358', '#fff'])};animation-delay:${rnd(0, n / 50)}s;animation-duration:${rnd(1.8, 3.4)}s;--r:${rnd(-900, 900) | 0}deg${Math.random() < .5 ? ';border-radius:50%' : ''}"></i>`).join(''); body.append(b); tidy.push(() => b.remove()); };
const PIC = {
  beat: '<div class="disc on"><span>?</span></div>',
  pin: '<svg viewBox="0 0 100 100"><path d="M50 96C20 62 15 49 15 37a35 35 0 0 1 70 0c0 12-5 25-35 59z" fill="#ff5252" stroke="#1d1626" stroke-width="5"/><circle cx="50" cy="37" r="13" fill="#fff" stroke="#1d1626" stroke-width="5"/></svg>',
  penny: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="#d5803f" stroke="#1d1626" stroke-width="5"/><circle cx="50" cy="50" r="35" fill="none" stroke="#1d1626" stroke-width="3" stroke-dasharray="2 5"/><text x="50" y="66" text-anchor="middle" font-size="46" style="font-family:var(--show)" fill="#1d1626">1p</text></svg>',
  jaw: '<svg viewBox="0 0 100 100"><path d="M8 44a42 40 0 0 1 84 0v14a42 40 0 0 1-84 0z" fill="#ffe25e" stroke="#1d1626" stroke-width="5"/><circle cx="33" cy="33" r="5.500" fill="#1d1626"/><circle cx="67" cy="33" r="5.500" fill="#1d1626"/><path d="M27 50h46v18a23 24 0 0 1-46 0z" fill="#1d1626"/><path d="M34 77q16-13 32 0a23 24 0 0 1-32 0z" fill="#ff7aa8"/><path d="M33 50h34v7H33z" fill="#fff"/></svg>',
  mic: '<svg viewBox="0 0 100 100"><g transform="rotate(28 50 50)" stroke="#1d1626" stroke-width="5" stroke-linejoin="round"><path d="M40 44h20l-4 48H44z" fill="#3a3146"/><circle cx="50" cy="26" r="22" fill="#e9e4ee"/><path d="M29 27h42M50 5v42M34 11q16 15 32 0M34 41q16-15 32 0" fill="none" stroke-width="2.500"/></g></svg>',
  rat: '<svg viewBox="0 0 100 100"><path d="M76 74q20 4 18-14t-14-10" fill="none" stroke="#1d1626" stroke-width="5" stroke-linecap="round"/><circle cx="24" cy="28" r="16" fill="#ffb3c8" stroke="#1d1626" stroke-width="5"/><circle cx="66" cy="28" r="16" fill="#ffb3c8" stroke="#1d1626" stroke-width="5"/><path d="M12 52a33 30 0 0 1 66 0c0 18-14 36-33 36S12 70 12 52z" fill="#a9a2b6" stroke="#1d1626" stroke-width="5"/><circle cx="32" cy="50" r="5" fill="#1d1626"/><circle cx="58" cy="50" r="5" fill="#1d1626"/><path d="M39 64h12l-6 8z" fill="#ff7aa8" stroke="#1d1626" stroke-width="3" stroke-linejoin="round"/><path d="M28 68 4 64M28 74 6 80M62 68l22-5M62 74l20 5" stroke="#1d1626" stroke-width="2.500" stroke-linecap="round"/></svg>',
};
const HIT = {   // what whoever's in last place can do to somebody
  pin: ['Whose photo are you sticking your thumb over?', (a, b) => `${a.own} thumb is over ${b.own} photo this round.`],
  penny: ['Whose clues are you nicking all the vowels from?', (a, b) => `${a.is} nicked all the vowels out of ${b.own} clues.`],
  jaw: ['Who’s got to guess everything in bananas?', (a, b) => `${b.is === 'you' ? 'You’ve' : `${b.is}’s`} got to guess in bananas. Blame ${a.is === 'You' ? 'yourself' : a.is}.`],
  mic: ['Whose map are you letting a goose loose on?', (a, b) => `${a.is} let a goose loose on ${b.own} map.`],
};
const called = (id, big) => id === ME.id ? { is: big ? 'You' : 'you', own: big ? 'Your' : 'your' } : { is: named(id), own: named(id) + '’s' };
const THUMB = '<svg class="thumb" viewBox="0 0 200 160" preserveAspectRatio="none" aria-hidden="true"><path d="M200 160V34C176 8 126-4 84 14 40 34 22 74 38 112c12 28 40 44 74 48z" fill="#eb9d86"/><path d="M74 34c-26 14-36 40-26 62 20 4 44-10 54-30 6-14-6-38-28-32z" fill="#f9c9b8"/></svg>';
const GOOSE = '<svg viewBox="0 0 90 90" aria-hidden="true"><path d="M34 92V42a19 19 0 0 1 38 0c0 10-5 14-5 24v26z" fill="#fff" stroke="#1d1626" stroke-width="3.500"/><path d="M36 34 6 40l12 5-10 6 28 1z" fill="#ff9a1f" stroke="#1d1626" stroke-width="3" stroke-linejoin="round"/><circle cx="48" cy="36" r="3.500" fill="#1d1626"/></svg>';

// ---------- the map ----------
// it's a globe you can spin, from OpenFreeMap: free, no key. How much is written on it depends on how hard the game's set
const lib = (src, sri) => new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/' + src; s.integrity = sri; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = no; document.head.append(s); });
let mapLib, qrLib, map;
const getMap = () => mapLib ||= lib('maplibre-gl/5.24.2/maplibre-gl.js', 'sha512-zucQQL96CjQYBCHpw5Yn/PH5rf1vWD7W8+oZibYGmUDPbbsDnBRTsSXM3yueylbOBfaUEaq7ktLmqPbnSCd6Nw==').catch(() => { mapLib = null; throw 0; });
const getQR = () => qrLib ||= lib('qrcode-generator/2.0.4/qrcode.min.js', 'sha512-q0o0xtpcQrO+CQv4DfxkvcyizEAkgQl/qnVKRvFTUzDIPdcNYvlSDtU54+6VgAwVm61PGQkn4P+5rQFfyHbsmw==').catch(() => { qrLib = null; throw 0; });
const NAME = ['coalesce', ['get', 'name:en'], ['get', 'name:latin'], ['get', 'name']];
const words = (kind, from, to, px, ink = '#1d1626') => ({ id: kind, type: 'symbol', source: 'o', 'source-layer': 'place', minzoom: from, maxzoom: to, filter: ['==', ['get', 'class'], kind], layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-size': px, 'text-max-width': 7, 'text-padding': 4, 'symbol-sort-key': ['get', 'rank'] }, paint: { 'text-color': ink, 'text-halo-color': '#fff6e3', 'text-halo-width': 1.6 } });
const atlas = (flat, names) => ({ version: 8, projection: { type: flat ? 'mercator' : 'globe' }, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { o: { type: 'vector', url: 'https://tiles.openfreemap.org/planet' } }, layers: [
  { id: 'land', type: 'background', paint: { 'background-color': '#fff1d2' } },
  { id: 'sea', type: 'fill', source: 'o', 'source-layer': 'water', paint: { 'fill-color': '#8accf0' } },
  ...names > 0 ? [{ id: 'edge', type: 'line', source: 'o', 'source-layer': 'boundary', filter: ['all', ['==', ['get', 'admin_level'], 2], ['!=', ['get', 'maritime'], 1]], paint: { 'line-color': '#1d1626', 'line-opacity': .5, 'line-width': ['interpolate', ['linear'], ['zoom'], 0, .6, 5, 1.6] } }] : [],
  ...names > 2 ? [words('town', 7, 24, 13 * scale, '#4a4155'), words('city', 4, 24, 14 * scale, '#4a4155'), words('state', 4, 7, 12 * scale, '#7a6f86')] : [],
  ...names > 1 ? [words('country', 1, names > 2 ? 8 : 24, ['interpolate', ['linear'], ['zoom'], 1, 11 * scale, 5, 17 * scale])] : []] });
async function drawMap(node, flat, names, then) {
  node.innerHTML = '<p class="mapsay">Getting the map</p>';
  try { await getMap(); if (!node.isConnected) return; node.innerHTML = ''; const fit = .5 + Math.log2(.93 * Math.min(node.clientWidth, node.clientHeight) / 213);
    const m = map = new maplibregl.Map({ container: node, style: atlas(flat, names), center: [8, 28], zoom: flat ? 0 : fit, attributionControl: { compact: true, customAttribution: [] }, minZoom: flat ? -1.5 : 0, maxZoom: 12, dragRotate: false, pitchWithRotate: false, touchPitch: false, fadeDuration: 0 });
    m.touchZoomRotate.disableRotation(); const fold = () => node.querySelector('.maplibregl-compact-show')?.classList.remove('maplibregl-compact-show');
    flat ? m.once('load', fold) : setTimeout(fold, 5000); if (!flat) m.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left'); then(m);
  } catch (e) { console.error(e); if (node.isConnected) { node.innerHTML = '<p class="mapsay">The map won’t load on this phone. Share with someone for this one.</p>'; } }
}
function flag(m, f, at, draggable = false) {
  const element = document.createElement('div'); element.className = 'pf'; element.innerHTML = face(f);
  return new maplibregl.Marker({ element, anchor: 'bottom', draggable }).setLngLat(at).addTo(m);
}

// ---------- the five rounds, while you're playing them ----------
// c is the bit they share: c.choose(x) says what you'd lock in, and c.lock() locks it
const optHTML = (q, two) => `<div class="opts${two ? ' g2' : ''}">${q.opts.map((o, i) => `<button class="b" data-i="${i}"><span class="tt">${o}</span><small>${q.who?.[o] || ''}</small></button>`).join('')}</div>`;
const snug = () => {   // if there's a long answer they all shrink till it fits, and on a tiny phone the record makes way for them
  const l = $$('.tt'), out = () => l.some(t => t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1); for (const t of l) t.style.fontSize = ''; for (let s = 16; s > 10 && out(); s--) for (const t of l) t.style.fontSize = s / 16 + 'rem';
  stage.classList.remove('full'); if (stage.scrollHeight > stage.clientHeight + 2) stage.classList.add('full');
};
const lockHTML = (c, hint) => c.plays ? `<button class="b main" id="lock" disabled>${hint}</button>` : '';
const SCREEN = {
  beat(q, c) {
    stage.innerHTML = c.top('Name the song', q.tag) + `<div class="deck big1"><${loud ? 'button' : 'div'} class="disc" id="disc"${loud ? ' aria-label="Hear it again"' : ''}><span id="sec"></span></${loud ? 'button' : 'div'}></div><div id="zone">${optHTML(q)}${lockHTML(c, 'Pick one')}</div>`;
    let now = 1; if (loud) $('#disc').onclick = () => clip(q.snd, now, 0, .05);
    return { step(s, T) { now = q.clip[s]; $('#sec').innerHTML = `${now}<small>sec</small>`; clip(q.snd, now, T > now * 2 + 1.8 ? now + 1 : 0); } };   // short ones play twice if there's time
  },
  penny(q, c) {
    const txt = t => c.hit ? t.replace(/[aeiou]/gi, '').replace(/\s+/g, ' ') : t; let shown = 0;
    stage.innerHTML = c.top('Who or what am I?', c.hit ? `${c.by.is} nicked your vowels` : '') + `<ul class="clues"></ul><div id="zone">${optHTML(q, true)}${lockHTML(c, 'Pick one')}</div>`;
    return { step(s, T, o) { const u = $('.clues'); for (; shown <= s && o.q.clues?.[shown]; shown++) u.insertAdjacentHTML('beforeend', `<li>${txt(o.q.clues[shown])}</li>`); u.scrollTop = 9999; } };
  },
  pin(q, c) {
    stage.innerHTML = c.top('Where is this?', c.plays ? 'Pinch or tap + to zoom in' : '') + `<div class="shot"><div class="lens"><img alt="" src="${q.img}" style="--s:${LEVEL[q.lvl].zoom[0]};transform-origin:${+q.fx}% ${+q.fy}%;object-position:${+q.fx}% ${+q.fy}%">${c.hit ? THUMB : ''}</div>${c.hit ? `<b class="culprit">${c.by.own} thumb</b>` : ''}</div>` + (c.plays ? '<div class="map" id="map"></div>' : '') + lockHTML(c, 'Tap the map to drop your pin');
    pinning(q, c); return { step(s) { $('.shot img').style.setProperty('--s', LEVEL[q.lvl].zoom[s]); } };
  },
  mic(q, c) {
    stage.innerHTML = c.top('<span class="tight">Where are they from?</span>', c.plays ? `Win ${money(c.bet)} or lose ${money(risk(c.bet, you().score))}.${c.hit ? ` Shoo ${c.by.own} goose.` : ''}` : '') + `<div class="deck"><${loud ? 'button' : 'div'} class="disc" id="disc"${loud ? ' aria-label="Play it from the start"' : ''}><span>?</span></${loud ? 'button' : 'div'}></div>` + (c.plays ? '<div class="over"><div class="map" id="map"></div></div>' : '') + lockHTML(c, 'Tap the map to drop your pin');
    pinning(q, c); if (loud) $('#disc').onclick = () => clip(q.snd, 30, 0, .05); let on;
    return { step() { if (!on) { on = true; clip(q.snd, 30); if (c.hit) goose($('.over'), c); } } };
  },
  jaw(q, c) {
    const [a, b] = RANGE[q.u], f = x => (x - a) / (b - a), help = q.lvl < 4 && !c.hit, say = v => c.hit ? bananas(v, q.u) : size(v, q.u); let w = q.walls[0], moved;
    stage.innerHTML = `<div class="emo">${q.emo}</div><div class="top"><p class="ask" id="ask">${q.ask}</p><p class="tag" id="sub">${c.hit ? `In bananas, because of ${c.by.is}. One’s ${q.u === 'kg' ? '120 g' : '18 cm'}.` : c.plays ? 'Closest half win, the rest lose' : ''}</p></div><div class="read"><b>?</b><span></span></div><p class="range" id="range"></p><div class="slide"><i class="wall"></i><i class="wall r"></i>${c.plays ? '<input type="range" id="guess" min="0" max="1000" value="500" aria-label="Your guess">' : ''}</div>` + (c.plays ? `<div class="nudge"><button class="b" aria-label="A bit less">−</button><button class="b main" id="lock" disabled>Slide to guess</button><button class="b" aria-label="A bit more">+</button></div>` : '');
    const g = $('#guess'), val = () => 10 ** (a + g.value / 1000 * (b - a)); c.keep = 1;
    const show = () => { if (!g) return; g.value = clamp(+g.value, Math.ceil(f(w[0]) * 1000), Math.floor(f(w[1]) * 1000)); if (!moved) return; const v = val(); $('.read b').textContent = say(v); $('.read span').textContent = c.hit ? 'bananas' : help ? like(v, q.u) : ''; c.choose({ guess: v }); };
    if (g) { g.classList.add('hey'); g.oninput = () => { moved = true; g.classList.remove('hey'); show(); }; const [less, , more] = $$('.nudge .b'); holding(less, () => { g.value -= 4; g.oninput(); }); holding(more, () => { g.value = +g.value + 4; g.oninput(); }); $('#lock').onclick = () => c.lock(); }
    return { step(s) { w = q.walls[s]; const [l, r] = $$('.wall'); l.style.setProperty('--w', f(w[0])); r.style.setProperty('--w', 1 - f(w[1])); $('#range').innerHTML = `${s ? 'Between' : 'From'} <b>${say(10 ** w[0])}</b> ${s ? 'and' : 'to'} <b>${say(10 ** w[1])}</b>${c.hit ? ' bananas' : ''}`; if (!c.over()) show(); }, done() { for (const e of $$('.nudge .b:not(.main), #guess')) e.disabled = true; } };
  },
};
function holding(b, f) {   // hold it down and it keeps going, faster and faster
  let t; const off = () => clearTimeout(t), go = ms => { if (b.disabled) return; f(); t = setTimeout(go, ms, Math.max(40, ms * .8)); };
  b.onpointerdown = e => { e.preventDefault(); off(); go(380); }; b.onpointerup = b.onpointercancel = b.onpointerleave = off; b.oncontextmenu = e => e.preventDefault(); b.onclick = e => { if (!e.detail) f(); }; tidy.push(off);   // no detail means it was the keyboard
}
function pinning(q, c) {
  if (!c.plays) return; const btn = $('#lock'); btn.onclick = () => c.lock();
  drawMap($('#map'), false, LEVEL[q.lvl].names, m => {
    let pin, at; const put = p => { if (c.over()) return; at = p.wrap(); if (pin) pin.setLngLat(at); else { pin = flag(m, you().face, at, true); pin.on('drag', () => { at = pin.getLngLat().wrap(); c.choose({ at: [at.lat, at.lng] }); }); c.stuck = () => pin.setDraggable(false); if (c.over()) c.stuck(); } c.choose({ at: [at.lat, at.lng] }); };
    // Goes by the finger lifting. iPhones hold a tap back in case there's more coming, then bin it if you touch anything else
    let down, last = -1e4; const tap = e => { if (!e.originalEvent.target.closest?.('.pf') && m.transform.isPointOnMapSurface?.(e.point) !== false) put(e.lngLat); };
    m.on('touchstart', e => { down = e.points.length === 1 && e.point; });
    m.on('touchend', e => { last = performance.now(); if (down && down.dist(e.point) < 14 * scale) tap(e); down = null; });
    m.on('click', e => { if (performance.now() - last > 900) tap(e); });
    m.getCanvas().addEventListener('keydown', e => { if (e.key === 'Enter') put(m.getCenter()); });
  });
}
function goose(box, c) {   // it sits on your map till you shoo it off, and then it comes back
  const g = document.createElement('button'); g.className = 'goose'; g.innerHTML = GOOSE; g.setAttribute('aria-label', 'Shoo the goose'); box.append(g);
  const back = () => { if (!g.isConnected || c.over()) return; g.style.left = rnd(4, 46) + '%'; g.style.top = rnd(4, 40) + '%'; g.classList.add('up'); S.honk(); };
  g.onclick = () => { S.honk(); g.classList.remove('up'); later(back, rnd(1600, 3600)); }; later(back, 700);
}
const drawRail = N => { rail.dataset.n = G.P.length > 9 ? 3 : G.P.length > 5 ? 2 : 1; rail.innerHTML = NUM.map((n, i) => `<div class="z" style="--z:${i}"><b class="${N[0].length > 3 ? 'lg' : ''}">${N[i]}<i></i></b><div class="who"></div></div>`).join(''); };
const zone = s => [...rail.children].forEach((z, i) => z.className = 'z' + (i === s ? ' on' : i < s ? ' off' : ''));
const stick = (f, s) => rail.children[s]?.querySelector('.who').insertAdjacentHTML('beforeend', face(f, 0, 'pop'));

function play(o) {
  const q = o.q, L = LEVEL[q.lvl], N = q.bets ? null : nums(q).map(money), stuck = {}, half = '<small>Closest half win, the rest lose</small>'; let step = -2, choice = null, mine = '', X, late, soon, first = true;
  body.dataset.v = 'play'; stage.className = ''; colour(q.type); bar(ROUND[q.type].name, at(o)); level(0);
  drawRail(N || secs(q, q.lvl).map((_, i, a) => a.slice(i).reduce((x, y) => x + y) * (o.set.slow ? 1.5 : 1) + 's'));   // on the last one there's no number to win, so it's just how long you've got
  const text = (s, t) => { const e = $(s); if (e && e.textContent !== t) e.textContent = t; };
  const label = () => { const b = $('#lock'); if (!b || !choice || mine) return; const n = N?.[Math.max(0, step)], h = (N ? `Lock it in for ${n}` : 'Lock it in') + (q.type === 'jaw' ? '' : step > 3 ? '<small>Locks itself when time’s up</small>' : q.opts ? `<small>Get it wrong and you lose ${n}</small>` : half); if (b.disabled) { b.disabled = false; b.animate([{ transform: 'scale(.92)' }, { transform: 'scale(1.04)' }, { transform: 'none' }], 260); } if (b.was !== h) b.innerHTML = b.was = h; };
  const c = {
    plays: !!you(), hit: q.victim === ME.id, by: q.low && called(q.low, true), bet: q.bets?.[ME.id] || 200, over: () => mine === 'in',
    top: (h, sub) => `<div class="top"><h2 id="ask">${h}</h2><p class="tag" id="sub">${sub || ''}</p></div>`,
    choose(x) { if (mine !== 'in') { choice = x; label(); } },
    lock() { if (!choice || mine === 'in' || step < 0) return; const s = step, x = choice; settle(mine ? stuck[ME.id] ?? s : s); act('lock', { s, ...x }); },
  };
  const settle = s => {   // you're in
    if (mine !== 'in') { mine = 'in'; stage.classList.add('locked'); buzzer(30); X?.done?.(); c.stuck?.(); const b = $('#lock'); if (b) { b.className = 'b allez'; b.from = performance.now() + 500; b.disabled = true; b.textContent = 'Locked in'; } for (const e of $$('.opts .b')) e.disabled = true; }
    if (!c.keep) text('#ask', N ? `You’re in at ${N[s]}` : `You’re in for ${money(c.bet)}`); c.at = s;
  };
  const wireOpts = () => { for (const b of $$('#zone .opts .b')) b.onclick = () => {
    if (mine === 'in') return; const again = b.classList.contains('sel'), k = $('#lock'); if (again && !mine) { if (performance.now() - b.at > 600) { b.classList.remove('sel'); choice = null; k.disabled = true; k.textContent = 'Pick one'; k.was = ''; } return; }   // tap it again to take it back, but not if you've just got jumpy fingers
    for (const x of $$('#zone .sel')) x.classList.remove('sel'); b.classList.add('sel'); b.at = performance.now(); c.choose({ pick: +b.dataset.i }); if (mine) c.lock();   // if you've buzzed, the first thing you tap is your answer
  }; $('#lock').onclick = () => c.lock(); snug(); };
  const full = $('#cover'); full.hidden = o.s >= 0; full.innerHTML = `<h2>${q.song || q.type === 'beat' || q.type === 'mic' ? 'Shhh' : 'Ready?'}</h2><p>${o.i + 1 === o.of ? 'Last question' : `Question ${o.i + 1}`}</p>`;
  X = SCREEN[q.type](q, c); const hidden = () => q.opts && !mine && L.buzz > Math.max(0, step); let zoneHTML = '';
  if (q.opts && L.buzz) {   // on the top two levels you don't get the options until you buzz
    zoneHTML = $('#zone').innerHTML; $('#zone').innerHTML = c.plays ? '<button class="buzz" id="buzz"><b>I know it!</b><small></small></button>' : '<p class="how">Buzz on your phone when you know it.</p>';
    if (c.plays) $('#buzz').onclick = () => { if (step < 0 || mine) return; act('lock', { s: step, buzz: 1 }); open(step); };
    if (q.type === 'penny' && !c.hit) text('#sub', 'Buzz when you know it');
  } else if (c.plays) wireOpts(); else { snug(); for (const b of $$('.opts .b')) b.disabled = true; }
  const showOpts = () => { if (!zoneHTML || !c.plays) return; $('#zone').innerHTML = zoneHTML; zoneHTML = ''; wireOpts(); };
  const open = s => {   // buzzed, so now you've got seven seconds to prove it
    if (mine) return; mine = 'open'; stuck[ME.id] = s; showOpts(); buzzer(30); text('#ask', 'Go on then'); $('#sub').innerHTML = `Pick it for ${N[s]}` + ticker; run($('#sub .tick i'), 7000, 7000);
    later(() => { if (mine === 'open') { const x = choice || { pick: -1 }; settle(s); act('lock', { s, ...x }); } }, 7000);
  };
  tidy.push(() => { clearTimeout(late); clearTimeout(soon); lv.classList.remove('soon'); });
  return o => {
    const my = o.L.find(l => l.p === ME.id);
    for (const l of o.L) if (!l.seen && !(l.p + 'f' in stuck)) { stuck[l.p + 'f'] = 1; stick(who(l.p)?.face, l.s); if (l.p !== ME.id && !first) { say(N ? `${named(l.p)} ${l.o ? 'buzzed' : 'went in'} at ${N[l.s]}` : `${named(l.p)}’s in`); } }
    if (my) { if (my.o) open(my.s); else settle(my.s); }
    if (o.s !== step) {
      const was = step; step = o.s; if (step >= 0) { full.hidden = true; level(step); zone(step); if (zoneHTML && !hidden()) showOpts(); X.step(step, o.T / 1000, o); if (was >= 0) S.drop(); label(); const bz = $('#buzz small'); if (bz) bz.textContent = `for ${N[step]}`; }
    }
    if (step >= 0) { run($('.z.on b i'), o.left, o.T); clearTimeout(late); clearTimeout(soon); lv.classList.remove('soon'); if (step < 4) soon = setTimeout(() => { if (!mine) lv.classList.add('soon'); }, o.left - 1000); else late = setTimeout(() => { if (!mine) c.lock(); }, Math.max(0, o.left - 60)); }   // whatever you'd picked goes in when the time's up
    if ((mine === 'in' || !c.plays) && step >= 0) {
      const l = o.P.filter(p => p.on && !o.L.some(l => l.p === p.id && !l.o)), b = $('#lock'); text('#sub', (c.keep && c.at !== undefined ? `You’re in at ${N[c.at]}. ` : '') + waitFor(l));
      if (b && b.disabled === !!l.length) { b.disabled = !l.length; b.textContent = l.length ? shout(zs) : 'Locked in'; }
    }
    first = false;
  };
}

// ---------- every other screen ----------
const VIEW = {
  play,
  wait() { bar('Drop'); card('<div class="mid"><div class="disc on"><span></span></div><p class="how">Getting things ready</p></div>'); },
  load(o) { if (o.type) colour(o.type); bar(o.type ? ROUND[o.type].name : 'Drop', at(o)); card(`<div class="mid"><div class="disc on"><span></span></div><p class="how">${o.back ? 'Picking up where you left off' : 'Getting the next one'}</p></div>`, 2.6); },
  lobby(o) {
    colour('beat'); bar('Drop'); let sig, n = 0;
    if (HOST) {
      card((o.solo ? '<h2>You against the computers</h2><p class="how">They’re decent, but they’re not family.</p>' : `<div class="code"><div class="qr" id="qr"></div><div><p>Scan that, or type in</p><strong>${o.code}</strong><p class="url">at ${SITE.replace('/', '<wbr>/')}</p></div></div><div class="two"><button class="b" id="share">Send the link</button><button class="b" id="check">Sound check</button></div>`)
        + `<div class="crowd" id="crowd"></div><div class="hard"><div class="head"><h3>How hard?</h3><button id="more">More settings</button></div>${levels()}</div><div class="foot"><p id="need">Get at least one more person in</p><div class="two"><button class="b main" data-full="">Quick game<small>${PLAN.quick.length} questions</small></button><button class="b main" data-full="1">Full game<small>${PLAN.full.length} questions</small></button></div></div>`);
      wireLevels(); $('#more').onclick = settings; if (!o.solo) { drawQR($('#qr'), o.code); $('#share').onclick = share; $('#check').onclick = e => { const was = quiet; quiet = false; hush(); S.honk(); quiet = was; hush(); e.currentTarget.textContent = 'Hear the goose?'; }; }
      for (const b of $$('[data-full]')) b.onclick = () => { wake(); getMap().catch(() => {}); HOST.set.full = b.dataset.full; HOST.remember(); HOST.started = true; HOST.ring(); };
    } else {
      card(`<h2>You’re in</h2><p class="how">${boss()} starts it when everyone’s here. Tap your face to annoy people.</p><div class="crowd" id="crowd"></div><div class="rules"><h3>How it works</h3><p>Every question starts nearly impossible and worth 500. It keeps getting easier, and the number keeps dropping.</p><p><b>Lock in when you dare.</b> Get it right and you win the number. Get it wrong and you lose it. Pick nothing and you lose nothing. When someone goes in, their face pops up next to the number.</p><p id="lvlsay"></p></div><button class="b" id="edit">Change your name or face</button>`);
      $('#edit').onclick = () => form('edit', o.code); getMap().catch(() => {});
    }
    $('#crowd').onclick = () => { act('boing'); };
    return (o, was) => {
      const s = JSON.stringify(o.P.map(p => [p.id, p.name, p.face, p.on, p.w]));
      if (s !== sig) { sig = s; $('#crowd').innerHTML = o.P.map((p, i) => `<div data-p="${p.id}" class="${p.on ? '' : 'off'}${i >= n && was ? ' new' : ''}">${face(p.face, p.on ? 1 : 0)}<b>${p.name}</b>${p.w ? `<small>${p.w} win${p.w > 1 ? 's' : ''}</small>` : p.id === ME.id ? '<small>you</small>' : ''}</div>`).join(''); n = o.P.length; }
      if (was) for (const p of o.P) if (p.b > (was.P.find(x => x.id === p.id)?.b ?? p.b)) $(`#crowd [data-p="${p.id}"] svg`)?.animate([{ transform: 'none' }, { transform: 'translateY(-60%) rotate(-14deg) scale(1.15)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.3,1.6,.5,1)' });
      if (HOST) { const ok = o.P.filter(p => p.on).length > (o.solo || !HOST.plays ? 0 : 1); $('#need').hidden = ok; for (const b of $$('[data-full]')) b.disabled = !ok; }
      else $('#lvlsay').innerHTML = `<b>${LEVEL[o.set.lvl].name} mode.</b> ${LEVEL[o.set.lvl].say}`;
    };
  },
  intro(o) {
    const r = ROUND[o.type], h = o.who && HIT[o.type], young = o.i ? [] : o.P.filter(p => p.on && p.score > 0).map(p => p.id === ME.id ? 'You' : p.name); colour(o.type); bar('Drop', at(o));
    card(`<h2 class="big">${r.name.replace(' ', ' <br>')}</h2><div class="pic">${PIC[o.type]}</div>${h ? `<div class="hit${o.who === ME.id ? ' me' : ''}">${face(who(o.who)?.face, -1)}<p>${h[1](called(o.low, true), called(o.who))}${o.who === ME.id ? ' Unlucky.' : ''}</p></div>` : ''}<p class="how">${r.how(LEVEL[o.lvl])}</p>${o.i ? '' : `<div class="rules"><p><b>Right wins you the number. Wrong loses it.</b> Sit it out and nothing happens.</p>${young.length ? `<p>${list(young)} start${young.length > 1 || young[0] === 'You' ? '' : 's'} on ${money(Math.max(...o.P.map(p => p.score)))}, for being under 14.</p>` : ''}</div>`}${foot('Go')}`, 2.6); if (o.who === ME.id) buzzer([80, 60, 80]);
  },
  last(o) {
    const [ask] = HIT[o.type], me = o.low === ME.id, rest = o.P.filter(p => p.on && p.id !== o.low); colour(o.type); bar('Drop', at(o));
    card(me ? `<h2>You’re last</h2><p class="how">So you get to mess with somebody. ${ask}</p>${ticker}${pickers(rest)}` : `<h2>${named(o.low)}’s last</h2><p class="how">So ${named(o.low)} gets to mess with somebody. Look innocent.</p>${ticker}<div class="one">${face(who(o.low)?.face, 1)}</div>${nag(`Waiting for ${named(o.low)}`)}`);
    if (me) { buzzer(60); picking(id => act('who', { who: id })); } return o => run($('.tick i'), o.left, o.T);
  },
  bet(o) {
    const me = you(); colour('mic'); bar('Mic Drop', at(o)); if (!me) { card('<h2>Place your bets</h2><p class="how" id="sub"></p>'); return o => { $('#sub').textContent = waitFor(o.P.filter(p => p.on && !o.in.includes(p.id))); }; }
    const n = stakes(me.score, o.all), most = n.at(-1), top = Math.max(...o.all), ahead = o.P.find(p => p.score === top && p.on), big = most === Math.round(me.score / 50) * 50 ? 'All of it' : me.score < top && most > 400 ? `Enough to catch ${ahead?.name || 'first place'}` : 'More than you’ve got'; let bet = 0;
    card(`<h2>How much are you putting on it?</h2><p class="how">You’ve got ${money(me.score)}. The closest half win and the rest lose.</p>${ticker}<div class="opts">${n.map((x, i) => `<button class="b" data-n="${x}"><span class="odds"><b>Win ${money(x)}</b><i>Lose ${money(risk(x, me.score))}</i></span><small>${!i ? 'Play it safe' : x === most ? big : 'Feeling it'}</small></button>`).join('')}</div>`);
    for (const b of $$('[data-n]')) b.onclick = () => { if (bet) return; bet = +b.dataset.n; b.classList.add('sel'); stage.classList.add('locked'); act('bet', { n: bet }); };
    return o => { run($('.tick i'), o.left, o.T); if (bet || o.in.includes(ME.id)) holdup(o.P.filter(p => p.on && !p.bot && !o.in.includes(p.id))); };
  },
  rat(o) {
    const me = you(), rat = o.rat.id === ME.id; bar('The Rat', at(o)); let seen = o.in.includes(ME.id);
    card(`<h2 class="big">There’s <br>a Rat</h2><div class="peek" id="peek"><div class="pic">${PIC.rat}</div><p class="how">One of you’s about to see the answer. ${me ? 'Hold the button to find out if it’s you, and keep a straight face.' : 'Everyone check your phones, and keep a straight face.'}</p></div>${ticker}<p class="tag" id="sub">You all vote afterwards. Spot the Rat for 200. If ${o.need} of you do, the Rat loses 500.</p>${me ? '<div class="foot"><button class="b main hold" id="hold">Hold to look</button></div>' : ''}`);
    if (me) {
      const b = $('#hold'), box = $('#peek'), cover = box.innerHTML, on = e => { e.preventDefault(); box.innerHTML = rat ? `<div class="secret rat"><p>It’s you. The answer’s</p><b>${o.rat.tip}</b><p>Win big, but don’t get caught.</p></div>` : '<div class="secret"><b>Not you</b><p>Somebody else knows the answer. Watch them.</p></div>'; b.textContent = 'Let go to hide it'; if (!seen) { seen = true; later(() => act('seen'), 700); } }, up = () => { box.innerHTML = cover; if (seen) b.textContent = 'Look again'; };
      b.addEventListener('pointerdown', on); for (const t of ['pointerup', 'pointercancel', 'pointerleave', 'blur']) b.addEventListener(t, up); b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') on(e); }); b.addEventListener('keyup', up); b.oncontextmenu = e => e.preventDefault();
    }
    return o => { run($('.tick i'), o.left, o.T); if (seen || !me) $('#sub').textContent = waitFor(o.P.filter(p => p.on && p.id !== ME.id && !o.in.includes(p.id))); };
  },
  vote(o) {
    const me = you(), rat = o.rat.id === ME.id; bar('The Rat', at(o));
    card(`<h2>Who was the Rat?</h2><p class="how">${rat ? 'You were. Point at somebody else, quick.' : me ? 'One of them knew the answer all along.' : 'Vote on your phones.'}</p>${ticker}${me ? pickers(o.P.filter(p => p.on && p.id !== ME.id)) : ''}`);
    let done; picking(id => { done = 1; act('who', { who: id }); }); return o => { run($('.tick i'), o.left, o.T); if (done || !me || o.in.includes(ME.id)) holdup(o.P.filter(p => p.on && !o.in.includes(p.id))); };
  },
  ratted(o) {
    const me = o.who === ME.id, spot = o.spot.includes(ME.id), n = o.spot.length; bar('The Rat', at(o)); o.caught ? S.win() : S.lose();
    card(`<h2 class="big">${me ? 'It was you' : `It was ${named(o.who)}`}</h2><div class="one">${face(who(o.who)?.face, o.caught ? -1 : 1)}</div><p class="how"><b>${o.caught ? `Caught. ${me ? 'You lose' : `${named(o.who)} loses`} 500.` : `Got away with it. ${me ? 'You keep' : `${named(o.who)} keeps`} the lot.`}</b> ${n ? `${list([...spot ? ['You'] : [], ...o.spot.filter(id => id !== ME.id).map(named)])} spotted it and get${n > 1 || spot ? '' : 's'} 200${n > 1 ? ' each' : ''}.` : 'Nobody spotted it.'}</p>${foot('Next')}`); if (spot || me && !o.caught) confetti(40);
  },
  reveal(o, was) {
    const n = o.d[ME.id] || 0, me = you(), order = ranked(o.P.filter(p => p.id in o.did), o.near), old = p => p.score - (o.d[p.id] || 0), before = [...order].sort((a, b) => old(b) - old(a)), live = was?.v === 'play' && !matchMedia('(prefers-reduced-motion:reduce)').matches;
    colour(o.type); bar(ROUND[o.type].name, at(o)); Object.values(o.d).some(x => x > 0) ? S.win() : S.lose();
    card(`<div class="top res"><div><h2 class="ans${o.head[0].length > 16 ? ' long' : ''}">${o.head[0]}</h2><p>${o.head[1]}</p></div>${me ? `<b class="stamp ${n > 0 ? 'up' : n < 0 ? 'dn' : ''}">${n ? plus(n) : 0}</b>` : ''}</div>${o.at ? '<div class="map" id="map"></div>' : ''}
      <div class="rows">${order.map(p => { const x = o.d[p.id]; return `<div class="row${p.id === ME.id ? ' me' : ''}">${face(p.face, Math.sign(x || 0))}<b>${p.name}</b><i class="${x > 0 ? 'up' : x < 0 ? 'dn' : ''}">${x ? plus(x) : ''}</i><u>${money(live ? old(p) : p.score)}</u><small>${o.did[p.id]}</small></div>`; }).join('')}</div>
      ${o.song ? `<p class="src"><a href="https://music.apple.com/gb/song/${+o.song}" target="_blank" rel="noopener">Hear all of it on Apple Music</a></p>` : o.by ? `<p class="src">Photo: ${o.by}, Wikimedia Commons</p>` : ''}${foot(o.rat ? 'Who was the Rat?' : o.last ? 'Who won?' : 'Next')}`, 4.35);
    if (n) buzzer(n > 0 ? 40 : [70, 50, 70]); if (n >= 500) confetti(30);
    if (live) { const els = $$('.row'); els.forEach((e, i) => e.style.transform = `translateY(calc(${before.indexOf(order[i]) - i} * (100% + .3125rem)))`); later(() => els.forEach((e, i) => { e.style.transition = 'transform .7s cubic-bezier(.3,1.2,.5,1)'; e.style.transform = ''; const p = order[i], u = $('u', e), from = old(p), t0 = performance.now(), go = () => { const k = Math.min(1, (performance.now() - t0) / 600); u.textContent = money(Math.round((from + (p.score - from) * k) / 10) * 10); if (k < 1 && e.isConnected) requestAnimationFrame(go); else u.textContent = money(p.score); }; go(); }), 1300); }
    if (o.at) drawMap($('#map'), true, 3, m => {   // everyone's pins, and how far off they were
      const end = [o.at[1], o.at[0]], box = new maplibregl.LngLatBounds(end, end), lines = [];
      for (const l of o.pins) { const p = [l.at[1] + 360 * Math.round((end[0] - l.at[1]) / 360), l.at[0]]; box.extend(p); lines.push([p, end]); if (l.p === ME.id) flag(m, who(l.p)?.face, p).getElement().style.zIndex = 2; else flag(m, who(l.p)?.face, p); }
      const spot = document.createElement('div'); spot.className = 'spot'; new maplibregl.Marker({ element: spot }).setLngLat(end).addTo(m); m.fitBounds(box, { padding: { top: 56, bottom: 26, left: 32, right: 32 }, maxZoom: 6, duration: 0 });
      m.on('load', () => m.addLayer({ id: 'far', type: 'line', source: { type: 'geojson', data: { type: 'MultiLineString', coordinates: lines } }, paint: { 'line-color': '#1d1626', 'line-width': 2.5, 'line-dasharray': [2, 1.6] } }));
    });
    if (o.snd) later(() => clip(o.snd, 28), 200);
  },
  end(o) {
    const r = ranked(o.P.filter(p => p.on), o.near), ch = champs(r, o.near), draw = ch.length > 1, level = !draw && r[1]?.score === r[0].score, pos = r.findIndex(p => p.id === ME.id), mine = ch.some(p => p.id === ME.id), top = r.slice(0, 3), hi = Math.max(1, r[0].score), lo = Math.min(0, ...top.map(p => p.score)), wins = r[0].w > 1 && !draw ? ` That’s ${r[0].w} wins ${pos ? `for ${r[0].name} ` : ''}tonight.` : '';
    colour('penny'); bar('Drop'); S.win(); const line = mine && draw ? '' : level && !pos ? `Level with ${r[1].name}, but your last pin was closer.` : level && pos > 0 && r[pos].score === r[0].score ? `You were level, but ${r[0].name}’s last pin was closer. Gutting.` : pos < 0 ? '' : !pos ? 'Screenshot it before they ask for a rematch.' : pos === r.length - 1 ? 'You came last. Somebody had to.' : pos === 1 ? 'You came second. First of the losers.' : `You came ${pos + 1}${['', '', 'rd'][pos] || 'th'}.`, why = draw ? `${list([...mine ? ['You'] : [], ...ch.filter(p => p.id !== ME.id).map(p => p.name)])} are dead level. Rematch, obviously. ` : level && (pos < 0 || r[pos].score < r[0].score) ? `${r[0].name} and ${r[1].name} were level, so the closer last pin took it. ` : '';
    card(`<div class="won"><h2 class="big">${draw ? 'It’s a draw' : !pos ? 'You win' : `${r[0].name} wins`}</h2><p class="how">${why}${line}${wins}</p></div><div class="podium n${top.length}">${top.map((p, i) => `<div class="p${i + 1}">${face(p.face, +ch.includes(p))}<span>${p.name}</span><i style="--c:${tint(p.face)};--h:${.3 + .7 * (p.score - lo) / (hi - lo || 1)}">${money(p.score)}</i></div>`).join('')}</div>
      ${r.length > 3 ? `<div class="rows">${r.slice(3).map((p, i) => `<div class="row lone${p.id === ME.id ? ' me' : ''}">${face(p.face, -1)}<b>${i + 4}. ${p.name}</b><i></i><u>${money(p.score)}</u></div>`).join('')}</div>` : ''}
      ${o.awards.length ? `<div class="awards">${o.awards.map(a => `<div>${face(who(a.p)?.face, 1)}<p><b>${a.t}: ${named(a.p) === 'you' ? 'you' : named(a.p)}</b>${a.x}</p></div>`).join('')}</div>` : ''}
      ${HOST ? '<div class="foot pair"><button class="b" id="lob">Settings</button><button class="b main" id="again">Play again</button></div>' : foot('Play again')}`);
    if (HOST) { $('#again').onclick = () => { HOST.again = true; HOST.ring(); }; $('#lob').onclick = () => HOST.go(); } later(() => confetti(), 1900);
  },
};

// ---------- settings, the menu, and getting people in ----------
const levels = () => `<div class="seg five" id="lvl">${LEVEL.slice(1).map((l, i) => `<button data-l="${i + 1}">${l.name}</button>`).join('')}</div><p id="lvlsay"></p>`;
function wireLevels(el = document) { const show = () => { for (const b of $$('[data-l]', el)) b.setAttribute('aria-pressed', +b.dataset.l === +HOST.set.lvl); $('#lvlsay', el).textContent = LEVEL[HOST.set.lvl].say; }; for (const b of $$('[data-l]', el)) b.onclick = () => { HOST.change('lvl', +b.dataset.l); show(); }; show(); }
function sheet(html) { const s = $('#sheet'); s.innerHTML = `<div>${html}<button class="b main" id="shut">Done</button></div>`; $('#shut').onclick = () => s.close(); if (!s.open) s.showModal(); s.scrollTop = 0; return s; }
$('#sheet').onclick = e => { if (e.target === e.currentTarget) e.currentTarget.close(); };
const twice = (b, f) => { let t; b.onclick = () => { if (t) return f(); const was = b.innerHTML; b.textContent = 'Tap again if you’re sure'; t = setTimeout(() => { t = 0; b.innerHTML = was; }, 3000); }; };
function settings() {
  const row = (k, title, opts, note) => `<fieldset><legend>${title}</legend><div class="seg">${opts.map(([v, t]) => `<button data-k="${k}" data-v="${v}">${t}</button>`).join('')}</div><p>${note}</p></fieldset>`;
  const s = sheet('<h2>Settings</h2>' + row('mix', 'Songs', [['hits', 'Big hits'], ['mix', 'A mix'], ['deep', 'Proper niche']], 'Niche ones are worth double.') + (HOST.solo ? '' : row('rat', 'The Rat', [[1, 'On'], ['', 'Off']], 'One of you secretly sees the answer, and the rest of you have to catch them. Needs three of you.')) + row('slow', 'Clock', [['', 'Normal'], [1, 'Slower']], 'Slower gives everyone half as long again.') + (HOST.solo ? '' : row('kids', 'Head start for under-14s', [[1, 'On'], ['', 'Off']], '400 points in a full game, 250 in a quick one.')));
  const show = () => { for (const b of $$('[data-k]', s)) b.setAttribute('aria-pressed', String(HOST.set[b.dataset.k]) === b.dataset.v); }; for (const b of $$('[data-k]', s)) b.onclick = () => { HOST.change(b.dataset.k, b.dataset.v); show(); }; show();
}
function menu() {
  const inGame = G && (HOST || you()), big = scaleUp(), rest = inGame && HOST && !HOST.solo ? G.P.filter(p => p.id !== ME.id) : [];
  const s = sheet(`${inGame && !G.solo ? `<div class="code small"><div class="qr" id="qr2"></div><div><p>Let someone else in</p><strong>${G.code}</strong></div></div>` : '<h2>Drop</h2>'}
    ${inGame && HOST && G.v !== 'lobby' ? `<fieldset><legend>How hard?</legend>${levels()}<p>Kicks in from the next question.</p></fieldset><div class="two"><button class="b" id="skip">Skip this question</button><button class="b" id="stopit">End this game</button></div>` : ''}
    ${rest.length ? `<fieldset><legend>Boot someone out</legend><div class="boot">${rest.map(p => `<button class="b" data-boot="${p.id}">${face(p.face)}<span>${p.name}</span></button>`).join('')}</div></fieldset>` : ''}
    <fieldset><legend>Writing</legend><div class="seg"><button data-b="" aria-pressed="${!big}">Normal</button><button data-b="1" aria-pressed="${big}">Bigger</button></div></fieldset>
    ${inGame ? `<button class="b" id="bye">${HOST && !HOST.solo ? 'Close the game for everyone' : 'Leave the game'}</button>` : ''}<p class="src">${CREDITS}</p>`);
  if ($('#qr2')) drawQR($('#qr2'), G.code); if ($('#lvl', s)) wireLevels(s); if ($('#skip')) { twice($('#skip'), () => { s.close(); HOST.skip = true; HOST.went = true; HOST.ring(); }); twice($('#stopit'), () => { s.close(); HOST.quit(); }); }
  for (const b of $$('[data-boot]', s)) twice(b, () => { HOST.kick(b.dataset.boot); s.close(); }); for (const b of $$('[data-b]', s)) b.onclick = () => { keep.set('big', +b.dataset.b); fit(); for (const x of $$('[data-b]', s)) x.setAttribute('aria-pressed', x === b); };
  if ($('#bye')) twice($('#bye'), async () => { s.close(); if (HOST) { HOST.solo ? HOST.close() : await HOST.shutUp(); home(); } else { ROOM?.send({ id: ME.id, bye: 1 }); await sleep(250); leave(); } });
}
const CREDITS = 'Song clips are Apple’s own 30 second previews. Chart history is from Wikipedia (CC BY-SA). Photos are from Wikimedia Commons, credited on each answer. The map is OpenFreeMap, © OpenMapTiles, data from OpenStreetMap. Where singers come from is from Wikidata.';
const address = code => location.origin + location.pathname.replace(/index\.html$/, '') + '#' + code;
async function drawQR(el, code) { try { await getQR(); const q = qrcode(0, 'M'); q.addData(address(code)); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 2} ${y + 2}h1v1h-1z`; el.innerHTML = `<svg viewBox="0 0 ${n + 4} ${n + 4}" role="img" aria-label="Scan to join" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n + 4}v${n + 4}H0z"/><path fill="#1d1626" d="${d}"/></svg>`; } catch { el.hidden = true; } }
async function share(e) {
  const b = e.currentTarget, url = address(G.code), text = `Come and play Drop. The code’s ${G.code}`;
  try { if (navigator.share) await navigator.share({ title: 'Drop', text, url }); else { await navigator.clipboard.writeText(`${text} ${url}`); b.textContent = 'Copied. Paste it to them'; } } catch (x) { if (x?.name !== 'AbortError') b.textContent = url; }
}

// ---------- who are you? ----------
function form(kind, code) {
  for (const f of tidy.splice(0)) f();
  const G0 = kind === 'join' || kind === 'edit' ? G : null, taken = new Set(G0?.P.filter(p => p.id !== ME.id && p.on).map(p => p.face)); let f = taken.has(ME.face) ? Object.keys(FACES).find(k => !taken.has(k)) : ME.face;
  editing = kind === 'edit'; bar(code ? plainly(code) : 'Drop'); colour('beat'); $('#cover').hidden = true;
  card(`<form id="form" novalidate><h2>Who are you?</h2><label class="line">Name<input id="name" maxlength="12" autocomplete="given-name" autocapitalize="words" spellcheck="false" enterkeyhint="done"></label><div class="faces" role="group" aria-label="Pick a face">${Object.entries(FACES).map(([k, x]) => `<button type="button" data-f="${k}" aria-label="${x[3]}"${taken.has(k) ? ' disabled' : ''}>${face(k, 1)}</button>`).join('')}</div>
    <label class="line">Year you were born<input id="born" inputmode="numeric" maxlength="4" placeholder="e.g. 1976" autocomplete="bday-year" enterkeyhint="done"></label><p class="tiny">Some of the songs come from when you were 14.</p>
    ${kind === 'join' ? '<label class="tickbox"><input type="checkbox" id="far"><span>I’m not in the same room<small>So the songs play on your phone too</small></span></label>' : kind === 'host' ? '<label class="tickbox"><input type="checkbox" id="watch"><span>I’m only hosting, not playing<small>For a laptop or a telly everyone can see</small></span></label>' : ''}
    <p class="oops" id="oops" role="alert"></p><div class="foot pair">${kind === 'edit' ? '' : '<button class="b" type="button" id="back">Back</button>'}<button class="b main">${{ join: `Join ${code}`, edit: 'Save', host: 'Get a code', solo: 'Play' }[kind]}</button></div></form>`);
  const name = $('#name'), born = $('#born'), far = $('#far'), mark = () => { for (const b of $$('.faces button')) b.setAttribute('aria-pressed', b.dataset.f === f); }; name.value = ME.name; born.value = ME.born; if (far) far.checked = !!ME.far; mark();
  for (const b of $$('.faces button')) b.onclick = () => { f = b.dataset.f; mark(); }; if ($('#back')) $('#back').onclick = () => leave();
  if (G0) update = o => { for (const b of $$('.faces button')) b.disabled = o.P.some(p => p.face === b.dataset.f && p.id !== ME.id && p.on); if ($(`[data-f="${f}"]`)?.disabled) { f = $('.faces button:not(:disabled)')?.dataset.f; mark(); } };
  $('#form').onsubmit = e => {
    e.preventDefault(); const n = tidyName(name.value), y = +born.value, oops = (t, el) => { $('#oops').textContent = t; el.focus(); };
    if (!n) return oops('What do we call you?', name); if (!(y >= 1920 && y <= new Date().getFullYear() - 4)) return oops('Four numbers for the year, like 1976.', born);
    document.activeElement?.blur(); Object.assign(ME, { name: n, face: f, born: y, era: y + 14, far: kind === 'edit' ? ME.far : +!!far?.checked }); keep.set('me', ME); fit();
    if (kind === 'edit') { editing = false; drawn = ''; if (HOST) { HOST.card(you(), ME); see(HOST.state()); } else { post(); see(G); } return; }
    if (kind === 'join') { loud = !!ME.far; wake(); wanting = true; keep.set('at', { code, t: Date.now() }); awake(); card(`<div class="mid"><div class="disc on"><span></span></div><p class="how">Getting you in</p></div>`); drawn = ''; post(); later(() => { if (!you()) { wanting = false; card(`<h2>Couldn’t get in</h2><p class="how">${G?.P.length > 11 ? 'It’s full. Twelve’s the limit.' : `Something’s up with ${boss()}’s phone. Give it another go.`}</p><div class="foot"><button class="b main" id="retry">Try again</button></div>`); $('#retry').onclick = () => join(code); } }, 9000); return; }
    host({ solo: kind === 'solo', plays: !$('#watch')?.checked });
  };
}
async function host(how) {   // needs to be called from a tap, so the sound's allowed
  loud = true; wake(); awake(); card(`<div class="mid"><div class="disc on"><span></span></div><p class="how">${how.solo ? 'Dealing you in' : 'Getting you a code'}</p></div>`); const h = HOST = new Host(how); getMap().catch(() => {});
  if (!how.solo && !await h.open()) { h.close(); return home('Can’t get online. Check your signal and have another go.'); } if (HOST === h) h.run();
}
function knock(was) {   // the host's there, but you're not in the game yet
  if (wanting) return; if (keep.get('at')?.code === G.code && ME.name || G.P.some(p => p.id === ME.id)) { wanting = true; loud = !!ME.far; awake(); return post(); }
  if (!$('#form') || !was) form('join', G.code); else update?.(G);
}
async function join(code) {
  leaveQuietly(); G = null; drawn = ''; bar(plainly(code)); colour('beat'); card(`<div class="mid"><div class="disc on"><span></span></div><p class="how">Looking for ${code}</p></div><div class="foot"><button class="b" id="back">Back</button></div>`); $('#back').onclick = () => leave();
  const room = ROOM = new Room(code, 'player', (o, from) => { if (from === 'host' && ROOM === room && o.P) see(o); }); await room.ready;
  await sleep(8000); if (ROOM === room && !G) $('.how').innerHTML = room.up ? `Can’t find a game called ${code}. Check the code on the host’s screen, and make sure their phone’s awake.` : 'Can’t get online. Check your signal.';
}
function leaveQuietly() { editing = false; ROOM?.close(); ROOM = null; wanting = false; acts = []; got = preK = ''; for (const f of tidy.splice(0)) f(); map?.remove(); map = null; stop(); offlineSay(0); $('#cover').hidden = true; if ($('#sheet').open) $('#sheet').close(); }
function leave(why) { leaveQuietly(); keep.set('at', null); if (location.hash) history.replaceState(null, '', location.pathname + location.search); home(why); }

// ---------- the start screen ----------
function home(why = '') {
  leaveQuietly(); G = null; drawn = ''; update = null; const old = keep.get('host'), on = old && Date.now() - old.t < 3 * 36e5 && old.P?.length;
  body.dataset.v = 'home'; stage.className = ''; bar('Drop'); $('#mine').textContent = '';
  stage.innerHTML = `<h1>Drop</h1><p class="how"><b>Every question starts nearly impossible.</b> It gets easier, and the points drop. Lock in when you dare.</p>${why ? `<p class="oops">${why}</p>` : ''}${on ? `<button class="b main" id="carry">Carry on hosting ${old.code}</button>` : ''}
    <form id="enter" novalidate><label for="code">Got a code?</label><div><input id="code" maxlength="4" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="oops"><button class="b main">Join</button></div><p class="oops" id="oops" role="alert"></p></form>
    <button class="b" id="host">Host a game<small>You get a code to give out</small></button><button class="b" id="solo">Practise on your own<small>Against four computer players</small></button>`;
  const code = $('#code'); code.oninput = () => { code.value = code.value.toUpperCase().replace(/[0185]/g, d => ({ 0: 'O', 1: 'I', 8: 'B', 5: 'S' })[d]).replace(/[^A-Z]/g, ''); $('#oops').textContent = ''; };
  $('#enter').onsubmit = e => { e.preventDefault(); const c = code.value; if (c.length < 4) { $('#oops').textContent = 'It’s four letters. The host’s got it on their screen.'; return code.focus(); } if (!WORDS.includes(c)) { $('#oops').textContent = `${c} isn’t one of ours. Check the host’s screen.`; return code.select(); } code.blur(); join(c); };
  $('#host').onclick = () => form('host'); $('#solo').onclick = () => form('solo'); if (on) $('#carry').onclick = () => host({ saved: old });
  let live = true; tidy.push(() => live = false); (async () => { const demo = [[1, 0], [2, 1], [3, 1], [0, 3]], R = Object.keys(ROUND), f = ['curls', 'cap', 'beard', 'bob']; G = null; for (let n = 0; live; n++) { colour(R[n % 5]); rail.dataset.n = 1; rail.innerHTML = NUM.map((n, i) => `<div class="z" style="--z:${i}"><b>${n}<i></i></b><div class="who"></div></div>`).join(''); for (let k = 0; k < 5 && live; k++) { level(k); zone(k); run($('.z.on b i'), 1400, 1400); await sleep(650); for (const [p, s] of demo) if (s === k && live) stick(f[p], k); await sleep(750); } } })();
}

// ---------- keeping it going ----------
let scale = 1, lock;
const scaleUp = () => !!(keep.get('big') ?? (ME.born && ME.born < 1962));   // bigger writing for anyone who'd have to go and find their glasses
function fit() { const w = innerWidth, h = innerHeight; scale = clamp(Math.min(w / 400, h / 780), 1, 2.2) * (scaleUp() ? 1.13 : 1) * (w < 350 ? .93 : 1); root.style.fontSize = 16 * scale + 'px'; const eh = h / scale; body.dataset.h = eh < 545 ? 'short' : eh < 690 ? 'mid' : 'tall'; $('#side').hidden = !(w > h && w > 500 && Math.min(screen.width, screen.height) < 500); }
async function awake() { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch {} }   // stop the screen going to sleep
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (HOST || wanting) awake(); if (AC) AC.resume(); if (HOST) HOST.push(); else if (ROOM) post(); } });
document.addEventListener('click', () => { if (HOST || wanting) wake(); }, true);
addEventListener('resize', () => { fit(); if (body.dataset.v === 'card') tide(); }); addEventListener('hashchange', () => { const c = location.hash.slice(1).toUpperCase(); if (WORDS.includes(c) && !HOST) join(c); });
$('#snd').onclick = () => { quiet = !quiet; hush(); }; $('#menu').onclick = menu;
fit(); hush(); window.OK = 1;
if (!Q.has('sim')) { const c = location.hash.slice(1).toUpperCase(), was = keep.get('at'); if (WORDS.includes(c)) join(c); else if (was && Date.now() - was.t < 3 * 36e5) join(was.code); else home(); }
