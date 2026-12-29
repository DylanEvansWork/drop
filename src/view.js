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
const post = () => ROOM?.send({ id: ME.id, c: Date.now(), ...(wanting ? { me: { name: ME.name, face: ME.face, era: ME.era }, got, act: acts[0] } : { hi: 1 }) });
setInterval(() => { if (ROOM && (acts.length || !wanting || !(beat++ % 5))) post(); if (ROOM && you()) offlineSay(!ROOM.up ? 1 : Date.now() - heard > 8500 ? 2 : 0); }, 500);
function ahead(p) {   // the host says what's coming up, so it's loaded before the clock starts
  if (HOST || !p || p.k === preK) return; preK = p.k; const done = () => { if (preK === p.k) { got = p.k; post(); } };
  Promise.all([...(p.imgs || []).filter(u => /^https:\/\/commons\.wikimedia\.org\//.test(u)).map(shot), ...loud ? (p.snds || []).map(cue) : []]).then(done);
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
    const c = you().c; if (c && o.now) tune(+c[0], +c[1], +o.now);
    const a = you().a, n = acts.length; acts = acts.filter(x => x.a > a); if (n && acts.length && acts.length < n) post();
    ahead(o.pre);
  }
  if (editing && o.v === 'lobby') return update(o); editing = false;   // don't wipe the form while somebody's typing their name
  const key = o.boot + o.m, fresh = key !== drawn;
  if (fresh) { drawn = key; zs = 0; for (const f of tidy.splice(0)) f(); map?.remove(); map = null; stop(); $('#cover').hidden = true; if ($('#sheet').open && !/lobby/.test(o.v)) $('#sheet').close(); update = (VIEW[o.v] || VIEW.wait)(o, was?.boot === o.boot && was.m === o.m - 1 ? was : null) || (() => {}); }
  if (fresh) under(o); update(o, fresh ? null : was); if (body.dataset.v === 'card') tide(); top3(o);
  if (!fresh && was) for (const p of o.P) if (p.id !== ME.id && p.z > (was.P.find(x => x.id === p.id)?.z || 0)) { say(`${p.name}: ${shout(p.z)}`); buzzer(40); $('#next')?.animate(WOBBLE, { duration: 130, iterations: 3 }); }
}

// ----- the music underneath. Each round has its own, and it's quieter when you're trying to think. If there's a song to listen to, there's nothing under it -----
const TUNES = { goose: 'goose', piano: 'piano', rain: 'rain', face: 'faces', eye: 'eyes', crumb: 'crumb', pin: 'travel', penny: 'think', jaw: 'think' };
function under(o) {
  const type = o.q?.type || o.type, own = TUNES[type], v = o.v; if (v === 'play') return bed(own || '', .26); if (v === 'mini') return bed(own || '', /goose|piano|crumb/.test(type) ? .5 : .32);
  if (v === 'reveal' && o.snds) { bed(''); later(() => bed('party', .4), 28500); return; }   // it's playing the song
  if (/last|rat|vote|ratted/.test(v)) return bed('sneaky', .45); if (/intro|load|reveal/.test(v)) return SONGY.includes(type) && v === 'load' ? bed('') : bed(own || 'party', .38); bed(v === 'table' ? 'scores' : v === 'end' ? 'win' : 'party', v === 'lobby' ? .42 : .5);
}

// ----- bits every screen uses -----
function top3(o) {   // the top corner: where you are, how many points you've got, and who's winning
  const on = o.P.filter(p => p.on), me = you(), max = Math.max(...on.map(p => p.score)), l = on.filter(p => p.score === max), show = !/lobby|wait|end|rules/.test(o.v) && o.of && max > 0 && l.length, html = !show ? '' : `${me && l.includes(me) ? '<span>👑</span>' : `<span class="ld">${face(l[0].face)}<i>👑</i></span>`}${me ? `<b>${nth(spotOf(on, me))}</b> ${money(me.score)}` : ''}`;
  if ($('#mine').was !== html) $('#mine').innerHTML = $('#mine').was = html;
}
const readyFoot = () => {   // everybody says when they've read it
  const me = you(); return `<div class="foot">${me ? '<button class="b main" id="ok"><span>Got it</span><small id="need">Starts when everyone’s ready</small></button>' : '<p id="need"></p>'}${HOST ? '<button class="b" id="next" hidden>Start without them</button>' : ''}</div>`;
};
const readyUp = () => {
  const b = $('#ok'), ready = () => { b.disabled = true; $('span', b).textContent = 'Ready'; }; if (b) b.onclick = () => { ready(); act('ok'); }; if ($('#next')) { if (!you()) $('#next').hidden = false; later(() => { if ($('#next')) $('#next').hidden = false; }, 9000 / FAST); }
  return o => { const mine = o.in.includes(ME.id); if (b && mine && !b.disabled) ready(); if (mine || !b) $('#need').textContent = waitFor(o.P.filter(p => p.on && !p.bot && !o.in.includes(p.id))); };
};
const prizes = (q2, kind, n) => `<div class="prizes">${NUM.slice(0, kind === 'quick' ? 5 : Math.min(5, Math.max(2, n))).map((x, i) => `<div>${kind === 'quick' ? '' : `<small>${nth(i)}</small>`}<b>${money(q2 ? x * 2 : x)}</b></div>`).join('')}</div>`;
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
const GOOSE_PIC = GOOSE.replace('0 0 90 90', '0 0 82 92');
const PIC = {
  beat: '<div class="disc on"><span>?</span></div>',
  pin: '<svg viewBox="0 0 100 100"><path d="M50 96C20 62 15 49 15 37a35 35 0 0 1 70 0c0 12-5 25-35 59z" fill="#ff5252" stroke="#1d1626" stroke-width="5"/><circle cx="50" cy="37" r="13" fill="#fff" stroke="#1d1626" stroke-width="5"/></svg>',
  penny: '<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" fill="#d5803f" stroke="#1d1626" stroke-width="5"/><circle cx="50" cy="50" r="35" fill="none" stroke="#1d1626" stroke-width="3" stroke-dasharray="2 5"/><text x="50" y="66" text-anchor="middle" font-size="46" style="font-family:var(--show)" fill="#1d1626">1p</text></svg>',
  jaw: '<svg viewBox="0 0 100 100"><path d="M8 44a42 40 0 0 1 84 0v14a42 40 0 0 1-84 0z" fill="#ffe25e" stroke="#1d1626" stroke-width="5"/><circle cx="33" cy="33" r="5.500" fill="#1d1626"/><circle cx="67" cy="33" r="5.500" fill="#1d1626"/><path d="M27 50h46v18a23 24 0 0 1-46 0z" fill="#1d1626"/><path d="M34 77q16-13 32 0a23 24 0 0 1-32 0z" fill="#ff7aa8"/><path d="M33 50h34v7H33z" fill="#fff"/></svg>',
  mic: '<svg viewBox="0 0 100 100"><g transform="rotate(28 50 50)" stroke="#1d1626" stroke-width="5" stroke-linejoin="round"><path d="M40 44h20l-4 48H44z" fill="#3a3146"/><circle cx="50" cy="26" r="22" fill="#e9e4ee"/><path d="M29 27h42M50 5v42M34 11q16 15 32 0M34 41q16-15 32 0" fill="none" stroke-width="2.500"/></g></svg>',
  double: '<svg viewBox="0 0 100 100"><g stroke="#1d1626" stroke-width="4"><circle cx="34" cy="38" r="31" fill="#1d1626"/><circle cx="34" cy="38" r="12" fill="#ff7aa8"/><circle cx="66" cy="62" r="31" fill="#463a56"/><circle cx="66" cy="62" r="12" fill="#ffe25e"/></g><path d="M60 4l6 9 10-3-3 10 9 6-10 4 2 10-9-5-7 8-2-11-10-1 8-7-5-9 10 2z" fill="#fff" stroke="#1d1626" stroke-width="3.500" stroke-linejoin="round"/></svg>',
  needle: '<svg viewBox="0 0 100 100"><circle cx="42" cy="56" r="39" fill="#1d1626"/><circle cx="42" cy="56" r="27" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/><circle cx="42" cy="56" r="14" fill="#ff3d3d" stroke="#fff" stroke-width="4"/><circle cx="86" cy="16" r="9" fill="#fff" stroke="#1d1626" stroke-width="5"/><path d="M86 20v34L64 72" fill="none" stroke="#1d1626" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  word: '<svg viewBox="0 0 100 100"><path d="M10 14h80a6 6 0 0 1 6 6v46a6 6 0 0 1-6 6H48L26 92V72H10a6 6 0 0 1-6-6V20a6 6 0 0 1 6-6z" fill="#fff" stroke="#1d1626" stroke-width="5" stroke-linejoin="round"/><path d="M22 43v0M36 36v14M50 28v30M64 36v14M78 43v0" stroke="#1d1626" stroke-width="7" stroke-linecap="round"/></svg>',
  crumb: '<svg viewBox="0 0 100 100"><path d="M16 40C2 34 6 10 26 10h48c20 0 24 24 10 30v44a7 7 0 0 1-7 7H23a7 7 0 0 1-7-7z" fill="#e2a553" stroke="#1d1626" stroke-width="5" stroke-linejoin="round"/><path d="M25 37c-10-4-8-18 4-18h42c12 0 14 14 4 18v45H25z" fill="#fbe8c8"/><path d="M96 42c-9 1-12 7-10 13-9 0-13 8-9 14-8 3-9 12-3 18h26z" fill="var(--fill)"/><path d="M85 40c0 6-2 11 1 15-9 0-13 8-9 14-8 3-9 12-3 21" fill="none" stroke="#1d1626" stroke-width="5" stroke-linejoin="round"/></svg>',
  goose: GOOSE_PIC, piano: PIANO, rain: '<svg viewBox="0 0 100 100"><path d="M50 4C28 36 16 46 16 64a34 32 0 0 0 68 0C84 46 72 36 50 4z" fill="#8fd0ff" stroke="#1d1626" stroke-width="5"/><circle cx="38" cy="60" r="5" fill="#1d1626"/><circle cx="62" cy="60" r="5" fill="#1d1626"/><path d="M40 74q10 9 20 0" fill="none" stroke="#1d1626" stroke-width="5" stroke-linecap="round"/></svg>', face: face('cap', -1), eye: '<svg viewBox="0 0 100 100"><path d="M4 42Q50-4 96 42 50 88 4 42z" fill="#fff" stroke="#1d1626" stroke-width="5" stroke-linejoin="round"/><circle cx="50" cy="42" r="17" fill="#4fb5e8" stroke="#1d1626" stroke-width="5"/><circle cx="50" cy="42" r="6.500" fill="#1d1626"/><path d="M78 62c-7 10-11 14-11 21a11 11 0 0 0 22 0c0-7-4-11-11-21z" fill="#8fd0ff" stroke="#1d1626" stroke-width="4.500"/></svg>',
  rat: '<svg viewBox="0 0 100 100"><path d="M76 74q20 4 18-14t-14-10" fill="none" stroke="#1d1626" stroke-width="5" stroke-linecap="round"/><circle cx="24" cy="28" r="16" fill="#ffb3c8" stroke="#1d1626" stroke-width="5"/><circle cx="66" cy="28" r="16" fill="#ffb3c8" stroke="#1d1626" stroke-width="5"/><path d="M12 52a33 30 0 0 1 66 0c0 18-14 36-33 36S12 70 12 52z" fill="#a9a2b6" stroke="#1d1626" stroke-width="5"/><circle cx="32" cy="50" r="5" fill="#1d1626"/><circle cx="58" cy="50" r="5" fill="#1d1626"/><path d="M39 64h12l-6 8z" fill="#ff7aa8" stroke="#1d1626" stroke-width="3" stroke-linejoin="round"/><path d="M28 68 4 64M28 74 6 80M62 68l22-5M62 74l20 5" stroke="#1d1626" stroke-width="2.500" stroke-linecap="round"/></svg>',
};
const HIT = {   // what whoever's in last place can do to somebody
  pin: ['Whose photo are you sticking your thumb over?', (a, b) => `${a.own} thumb is over ${b.own} photo this round.`],
  penny: ['Whose clues are you turning upside down?', (a, b) => `${a.is} turned ${b.own} clues upside down.`],
  double: ['Who doesn’t get told if it’s the title or the singer?', (a, b) => `${a.is} hid half of ${b.own} instructions.`],
  jaw: ['Who’s got to guess everything in bananas?', (a, b) => `${b.is === 'you' ? 'You’ve' : `${b.is}’s`} got to guess in bananas. Blame ${a.is === 'You' ? 'yourself' : a.is}.`],
  mic: ['Whose map are you letting a goose loose on?', (a, b) => `${a.is} let a goose loose on ${b.own} map.`],
};
const called = (id, big) => id === ME.id ? { is: big ? 'You' : 'you', own: big ? 'Your' : 'your' } : { is: named(id), own: named(id) + '’s' };
const THUMB = '<svg class="thumb" viewBox="0 0 200 160" preserveAspectRatio="none" aria-hidden="true"><path d="M200 160V34C176 8 126-4 84 14 40 34 22 74 38 112c12 28 40 44 74 48z" fill="#eb9d86"/><path d="M74 34c-26 14-36 40-26 62 20 4 44-10 54-30 6-14-6-38-28-32z" fill="#f9c9b8"/></svg>';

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

// ---------- songs, clues, maps and sizes, while you're playing them ----------
// c is the bit they share: c.choose(x) says what you'd lock in, and c.lock() locks it
const optHTML = (q, two) => `<div class="opts${two ? ' g2' : ''}">${q.opts.map((o, i) => `<button class="b" data-i="${i}"><span class="tt">${o}</span><small>${q.who?.[o] || ''}</small></button>`).join('')}</div>`;
const HALF = { t: 'Song title', a: 'Who sings it' };
const gaps = t => !t ? '' : `<span class="gaps${t.length > 24 ? ' lots' : ''}">${t.split(' ').map(w => `<span>${[...w].map(c => /[\p{L}\p{N}_]/u.test(c) ? `<i>${c === '_' ? '' : c}</i>` : `<u>${c}</u>`).join('')}</span>`).join('')}</span>`;   // how many letters there are
const snug = () => {   // if there's a long answer they all shrink till it fits, and on a tiny phone the record makes way for them
  const l = $$('.tt'), out = () => l.some(t => t.scrollWidth > t.clientWidth + 1 || t.scrollHeight > t.clientHeight + 1); for (const t of l) t.style.fontSize = ''; for (let s = 16; s > 10 && out(); s--) for (const t of l) t.style.fontSize = s / 16 + 'rem';
  stage.classList.remove('full'); if (stage.scrollHeight > stage.clientHeight + 2) stage.classList.add('full');
};
const lockHTML = (c, hint) => c.plays ? `<button class="b main" id="lock" disabled>${hint}</button>` : '';
const SCREEN = {
  beat(q, c) {
    stage.innerHTML = c.top('Name the song', q.tag) + `<div class="deck big1"><${loud ? 'button' : 'div'} class="disc" id="disc"${loud ? ' aria-label="Hear it again"' : ''}><span id="sec"></span></${loud ? 'button' : 'div'}></div><div id="zone"></div>`;
    let now = 1; if (loud) $('#disc').onclick = () => clip(q.snds[0], now, 0, .05);
    return { step(s, T, o) { now = q.clip[s]; $('#sec').innerHTML = `${now}<small>sec</small>`; clip(q.snds[0], now, T > now * 2 + 1.8 ? now + 1 : 0); if (o.q.by) $('#sub').textContent = `It’s by ${o.q.by}`; } };   // short ones play twice if there's time
  },
  penny(q, c) {
    let shown = 0; stage.innerHTML = c.top('Who or what is it?', `${q.tag}${c.hit ? `. ${c.by.is} flipped your clues` : ''}`) + `<p class="blank" id="blank"></p><ul class="clues${c.hit ? ' flip' : ''}"></ul><div id="zone"></div>`;
    return { step(s, T, o) { const u = $('.clues'); for (; o.q.clues?.[shown]; shown++) u.insertAdjacentHTML('beforeend', `<li><span>${o.q.clues[shown]}</span></li>`); u.scrollTop = 9999; $('#blank').innerHTML = gaps(o.q.blank); } };
  },
  double(q, c) {   // two songs, and you've got to work out what they make
    let sec = 1; const tag = loud ? 'button' : 'div'; stage.innerHTML = c.top('Smash them together', c.hit ? `${c.by.is} hid which bits you need` : 'One runs into the other') + `<div class="recs">${[1, 2].map(n => `<div><${tag} class="disc" id="rec${n}"${loud ? ` aria-label="Hear song ${n} again"` : ''}><span>${n}</span></${tag}><b>${c.hit ? 'Title or singer?' : HALF[q.k[n - 1]]}</b><small id="also${n}"></small></div>`).join('<em>+</em>')}</div><p class="blank" id="blank"></p><div id="zone"></div>`;
    if (loud) for (const n of [1, 2]) $('#rec' + n).onclick = () => pair(q.snds, sec, .05, n);
    return { step(s, T, o) { sec = q.clip[s]; pair(q.snds, sec); $('#blank').innerHTML = gaps(o.q.blank); (o.q.also || []).forEach((t, i) => put('#also' + (i + 1), t)); if (o.q.link) put('#sub', `The bit they share is “${o.q.link}”`); } };
  },
  pin(q, c) {
    stage.innerHTML = c.top('Where is this?', c.plays ? 'Closest pin wins. Pinch the map to zoom in' : 'Closest pin wins') + `<div class="shot"><div class="lens"><img alt="" src="${q.img}" style="--s:${LEVEL[q.lvl].zoom[0]};transform-origin:${+q.fx}% ${+q.fy}%;object-position:${+q.fx}% ${+q.fy}%">${c.hit ? THUMB : ''}</div>${c.hit ? `<b class="culprit">${c.by.own} thumb</b>` : ''}</div>` + (c.plays ? '<div class="map" id="map"></div>' : '') + lockHTML(c, 'Tap the map to drop your pin');
    pinning(q, c); return { step(s) { $('.shot img').style.setProperty('--s', LEVEL[q.lvl].zoom[s]); } };
  },
  mic(q, c) {
    stage.innerHTML = c.top('<span class="tight">Where’s the singer from?</span>', `Closest pin wins ${money(NUM[0] * 2)}.${c.hit ? ` Shoo ${c.by.own} goose.` : ''}`) + `<div class="deck"><${loud ? 'button' : 'div'} class="disc" id="disc"${loud ? ' aria-label="Play it from the start"' : ''}><span>?</span></${loud ? 'button' : 'div'}></div>` + (c.plays ? '<div class="over"><div class="map" id="map"></div></div>' : '') + lockHTML(c, 'Tap the map to drop your pin');
    pinning(q, c); if (loud) $('#disc').onclick = () => clip(q.snds[0], 30, 0, .05); let on;
    return { step() { if (!on) { on = true; clip(q.snds[0], 30); if (c.hit) goose($('.over'), c); } } };
  },
  jaw(q, c) {
    const [a, b] = q.gap, help = q.lvl < 4 && !c.hit, say = v => c.hit ? bananas(v, q.u) : size(v, q.u, 3); let moved;
    stage.innerHTML = `<div class="emo">${q.emo}</div><div class="top"><p class="ask" id="ask">${q.ask}</p><p class="tag" id="sub">${c.hit ? `In bananas, because of ${c.by.is}. One’s ${q.u === 'kg' ? '120 g' : '18 cm'}.` : 'Closest guess wins'}</p>${ticker}</div><div class="read"><b>?</b><span></span></div>${c.plays ? `<div class="slide"><input type="range" id="guess" min="0" max="1000" value="500" aria-label="Your guess"></div><p class="range"><span>${say(10 ** a)}</span><span>${say(10 ** b)}</span></p><div class="nudge"><button class="b" aria-label="A bit less">−</button><button class="b main" id="lock" disabled>Slide to guess</button><button class="b" aria-label="A bit more">+</button></div>` : ''}`;
    const g = $('#guess'), show = () => { const v = 10 ** (a + g.value / 1000 * (b - a)); $('.read b').textContent = say(v); $('.read span').textContent = c.hit ? 'bananas' : help ? like(v, q.u) : ''; c.choose({ guess: v }); }; c.keep = 1;
    if (g) { g.classList.add('hey'); g.oninput = () => { moved = true; g.classList.remove('hey'); show(); }; const [less, , more] = $$('.nudge .b'); holding(less, () => { g.value -= 3; g.oninput(); }); holding(more, () => { g.value = +g.value + 3; g.oninput(); }); $('#lock').onclick = () => c.lock(); }
    return { step() {}, done() { for (const e of $$('.nudge .b:not(.main), #guess')) e.disabled = true; } };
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
function goose(box, c) {   // it gets in the way till you've shooed it off three times, and then it's had enough
  const g = document.createElement('button'); let left = 3; g.className = 'goose'; g.innerHTML = GOOSE; g.setAttribute('aria-label', 'Shoo the goose'); box.append(g);
  const back = () => { if (!g.isConnected || c.over()) return; g.style.left = rnd(16, 66) + '%'; g.style.top = rnd(4, 52) + '%'; g.classList.add('up'); if (left === 3) S.honk(); };
  const shoo = e => { e?.preventDefault(); e?.stopPropagation(); if (!g.classList.contains('up')) return; g.classList.remove('up'); buzzer(20); if (--left > 0) later(back, rnd(1800, 3200)); else { S.honk(); say('It’s gone. Finally.'); later(() => g.remove(), 400); } };
  g.onpointerdown = shoo; g.ontouchstart = e => { if (e.cancelable) e.preventDefault(); shoo(e); }; g.onclick = shoo; later(back, 700);   // iPhones lose clicks, so it goes as soon as you touch it
}
// ----- the box you type your answer into. It has to come up while your finger's still on the button, or an iPhone won't show you the keyboard -----
function typebox({ head, type, ms, send, extra = '' }) {
  const free = type === 'double', e = document.createElement('div'); let l = [], shut, live, T = 1, end = 0, till = 0, held = null, t;   // free: you type the whole thing yourself. held: you'd answered before the host said go
  e.className = 'typing'; e.innerHTML = `<div class="in"><p class="typ">${head}</p>${ticker}${extra}<input id="said" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="${free ? 'Type the whole thing' : type === 'penny' ? 'Start typing' : 'Title or singer'}"><div class="hits">${free ? '<button class="b main" id="done" disabled>Done</button><p class="how">Close enough counts. Spelling doesn’t matter.</p>' : `<p class="how">${type === 'penny' ? 'Type a bit of it, then tap the right one.' : 'Type a bit of the title or the singer, then tap the right one.'} Spelling doesn’t matter.</p>`}</div></div>`;
  body.append(e); const inp = $('input', e), hits = $('.hits', e), vv = window.visualViewport, sit = () => { e.style.transform = vv.offsetTop > 1 ? `translateY(${vv.offsetTop}px)` : ''; }, both = f => { for (const k of ['scroll', 'resize']) vv?.[f](k, sit); }, close = () => { shut = true; clearTimeout(t); both('removeEventListener'); e.remove(); }; both('addEventListener'); inp.focus();   // an iPhone slides the page up under its keyboard, so this slides back down
  const give = x => { if (shut) return; if (!live) { held = x; inp.disabled = true; hits.innerHTML = '<p class="how">Got that. Just checking who was first.</p>'; return; } close(); send(x); };
  const clock = left => { left = Math.min(left, end - Date.now()); till = Date.now() + left; clearTimeout(t); t = setTimeout(() => give(free ? inp.value : ''), left); run($('.tick i', e), left, T); };
  const start = (ms, say) => { if (live || shut) return; live = true; T = ms; end = Date.now() + ms * 2; if (say) $('.typ', e).innerHTML = say; if (held !== null) return give(held); clock(ms); };
  inp.oninput = () => { if (live && till - Date.now() < T / 2) clock(T / 2); if (free) { $('#done').disabled = flat(inp.value).length < 2; return; }   // every letter buys slow thumbs a bit longer, up to twice the time
    l = look(type, inp.value, 4); hits.innerHTML = l.length ? l.map((x, i) => `<button class="b" data-i="${i}">${x.t}<small>${x.s}</small></button>`).join('') : `<p class="how">${inp.value.trim().length < 2 ? 'Keep going.' : 'Nothing like that. Try another bit of it.'}</p>`; for (const b of $$('.b', hits)) b.onclick = () => give(l[b.dataset.i].t); };
  inp.onkeydown = x => { if (x.key !== 'Enter') return; x.preventDefault(); if (free) { if (flat(inp.value).length > 1) give(inp.value); } else if (l.length === 1 || l[0] && l[0].k === flat(inp.value)) give(l[0].t); };
  if (free) $('#done').onclick = () => give(inp.value); if (ms) start(ms); return { close, start };
}
const drawRail = N => { rail.dataset.n = G.P.length > 9 ? 3 : G.P.length > 5 ? 2 : 1; rail.innerHTML = NUM.map((n, i) => `<div class="z" style="--z:${i}"><b class="${N[0].length > 3 ? 'lg' : ''}">${N[i]}<i></i></b><div class="who"></div></div>`).join(''); };
const zone = s => [...rail.children].forEach((z, i) => z.className = 'z' + (i === s ? ' on' : i < s ? ' off' : ''));
const stick = (f, s) => rail.children[s]?.querySelector('.who').insertAdjacentHTML('beforeend', face(f, 0, 'pop'));

const cover = (o, big) => { const c = $('#cover'), r = ROUND[o.q.type]; c.hidden = o.s >= 0; c.innerHTML = `<p>${o.i + 1 === o.of ? 'Last round' : `Round ${o.i + 1} of ${o.of}`}</p><h2>${big}</h2><p>${r.best ? `${r.best} wins ${money(nums(o.q)[0])}` : o.q.type === 'double' ? 'Smash them before the number drops' : 'Name it before the number drops'}</p>`; return c; };
const topbit = tick => (h, sub) => `<div class="top"><h2 id="ask">${h}</h2><p class="tag" id="sub">${sub || ''}</p>${tick ? ticker : ''}</div>`;
const put = (s, t) => { const e = $(s); if (e && e.textContent !== t) e.textContent = t; };
const play = o => ROUND[o.q.type].kind === 'quick' ? quick(o) : closest(o);

// ----- name it before the number drops -----
function quick(o) {
  const q = o.q, N = nums(q).map(money), stuck = {}; let step = -2, state = '', X, box, choice = null, soon, late, first = true, done = -1, last = o.L;   // done: the last number you've finished with
  body.dataset.v = 'play'; body.dataset.kind = 'quick'; stage.className = ''; colour(q.type); bar(ROUND[q.type].name, at(o)); level(0); drawRail(N);
  const c = { plays: !!you(), hit: q.victim === ME.id, by: q.low && called(q.low, true), top: topbit() }; X = SCREEN[q.type](q, c); const full = cover(o, q.type === 'penny' ? 'Ready?' : 'Shhh');
  const set = (k, html, f) => { if (state === k) return; state = k; $('#zone').innerHTML = html; f?.(); stage.classList.remove('full'); if (stage.scrollHeight > stage.clientHeight + 2) stage.classList.add('full'); const u = $('.clues'); if (u) u.scrollTop = 9999; };
  const shutBox = () => { box?.close(); box = null; };
  const type = s => {   // typing it in. The number waits for you
    const two = q.type === 'double', o = G, was = stage.querySelector('#blank')?.innerHTML || ''; box = typebox({ type: q.type, ms: q.type_ms, head: `<b>${two ? 'What do they make?' : q.type === 'beat' ? 'What’s the song?' : 'What’s the answer?'}</b> For ${N[s]}`,
      extra: two ? `<p class="how need">${c.hit ? 'Song one, then song two' : [0, 1].map(i => !o.q.also?.[i] ? HALF[q.k[i]] : q.k[i] === 't' ? `Song ${o.q.also[i]}` : `who’s ${o.q.also[i]}`).join(' + ')}</p>${was && `<p class="blank">${was}</p>`}` : was && `<p class="blank">${was}</p>`,
      send: t => { box = null; done = s; act('say', { s, t }); draw(G); } });
  };
  tidy.push(() => { shutBox(); clearTimeout(late); clearTimeout(soon); lv.classList.remove('soon'); });
  const lockIn = () => { if (!choice || done > 3) return; done = 4; $('#lock').disabled = true; $('#lock').textContent = 'Locked in'; for (const e of $$('.opts .b')) e.disabled = true; act('lock', { s: 4, ...choice }); };
  const wait = '<button class="b allez" type="button">Allez!</button>';
  const draw = o => {   // what goes at the bottom
    const my = o.L.find(l => l.p === ME.id), s = Math.max(0, step), next = N[s + 1], typing = o.L.filter(l => l.o && l.p !== ME.id).map(l => named(l.p)); if (step < 0) return set('early', '');
    if (!c.plays) return set('watch', '<p class="how">Answers go in on your phones.</p>'); if (my?.k) return set('got', `<div class="yes"><b>Got it!</b><span>${N[my.s]} points</span></div>${wait}`, () => { buzzer(60); confetti(24); });
    if (box) return set('typing', ''); const wrong = my && my.n >= s, sent = done >= s && !wrong && !(my?.z >= s);
    if (step > 3) return wrong ? set('no4', `<div class="yes no"><b>${my.h ? 'Half right' : 'Nope'}</b><span>Nothing this time</span></div>${wait}`, () => buzzer([70, 50, 70])) : set('opts', `${optHTML(o.q, q.type === 'penny')}${lockHTML(c, 'Last chance. Pick one')}`, () => {
      put('#ask', 'It’s one of these'); snug(); $('#lock').onclick = lockIn; for (const b of $$('#zone .opts .b')) b.onclick = () => { if (done > 3) return; for (const x of $$('#zone .sel')) x.classList.remove('sel'); b.classList.add('sel'); choice = { pick: +b.dataset.i }; const k = $('#lock'); k.disabled = false; k.innerHTML = `Lock it in for ${N[4]}<small>Locks itself when time’s up</small>`; };
    });
    if (wrong) return set('no' + s, `<div class="yes no"><b>${my.h ? 'Half right!' : 'Nope'}</b><span>You get another go at ${next}</span></div>`, () => buzzer([70, 50, 70])); if (sent) return set('sent', '<div class="yes"><b>Hmm</b><span>Checking</span></div>');
    if (my?.z >= s) return set('pass' + s, `<p class="how mid2">Waiting for it to drop to ${next}</p>`); if (o.hold) return set('hold', `<p class="how mid2">Hang on, ${list(typing) || 'somebody'}’s typing</p>`);
    set('go' + s, `<button class="buzz" id="buzz"><b>I know it!</b><small>for ${N[s]}</small></button><button class="b pass" id="pass">No idea, drop it</button>`, () => {
      const b = $('#buzz'), go = () => { if (done >= s || box) return; act('buzz', { s }); type(s); draw(G); }, r = b.getBoundingClientRect(); let mouse; b.onclick = go;
      // you get the number that was up when your finger went down. If it drops before you let go this button's already been swapped for the next one, but it still hears you let go
      b.ontouchend = e => { const t = e.changedTouches[0]; if (b.isConnected) return; e.preventDefault(); if (t.clientX > r.left && t.clientX < r.right && t.clientY > r.top && t.clientY < r.bottom) go(); };
      b.onpointerdown = e => mouse = e.pointerType === 'mouse'; b.onmousedown = e => { if (mouse && !e.button) { e.preventDefault(); go(); } }; $('#pass').onclick = e => { if (done >= s) return; done = s; e.currentTarget.disabled = true; e.currentTarget.textContent = 'Drop it, then'; act('pass', { s }); }; });
  };
  return o => {
    for (const l of o.L) { const old = last.find(x => x.p === l.p), n = named(l.p); if (l.k && !stuck[l.p]) { stuck[l.p] = 1; stick(who(l.p)?.face, l.s); if (l.p !== ME.id && !first) say(`${n} got it for ${N[l.s]}!`); } else if (l.p !== ME.id && !first && l.o && !old?.o) say(`${n}’s typing…`); else if (l.p !== ME.id && !first && l.n > (old?.n ?? -1)) say(`${n} got it ${l.h ? 'half right' : 'wrong'}`); } last = o.L;
    if (o.s !== step) { const was = step; step = o.s; if (step >= 0) { full.hidden = true; level(step); zone(step); X.step(step, o.T / 1000, o); if (was >= 0) S.drop(); } }
    draw(o); if (step < 0) return; run($('.z.on b i'), o.left, o.T); clearTimeout(late); clearTimeout(soon); lv.classList.remove('soon');
    if (step < 4) { if (!o.hold) soon = setTimeout(() => { if (done < step) lv.classList.add('soon'); }, o.left - 1000); } else late = setTimeout(lockIn, Math.max(0, o.left - 60));   // whatever you'd picked goes in when the time's up
    const l = o.P.filter(p => p.on && !p.bot && !o.L.some(l => l.p === p.id && (l.k || l.n > 3))), b = $('#zone .allez'); if (b) { put('#sub', waitFor(l)); b.disabled = !l.length; } first = false;
  };
}

// ----- best answer wins -----
function closest(o) {
  const q = o.q, seen = {}; let step = -2, choice = null, mine = false, X, late, first = true;
  body.dataset.v = 'play'; body.dataset.kind = 'place'; stage.className = ''; colour(q.type); bar(ROUND[q.type].name, at(o)); level(0);
  const c = {
    plays: !!you(), hit: q.victim === ME.id, by: q.low && called(q.low, true), over: () => mine, top: topbit(true),
    choose(x) { if (mine) return; choice = x; const b = $('#lock'); if (!b || !b.disabled) return; b.disabled = false; b.innerHTML = `Lock it in<small>${q.type === 'jaw' ? 'Closest wins' : 'Closest pin wins'} ${money(nums(q)[0])}</small>`; b.animate([{ transform: 'scale(.92)' }, { transform: 'scale(1.04)' }, { transform: 'none' }], 260); },
    lock() { if (!choice || mine || step < 0) return; const x = choice; settle(); act('lock', { s: step, ...x }); },
  };
  const settle = () => { if (mine) return; mine = true; stage.classList.add('locked'); buzzer(30); X?.done?.(); c.stuck?.(); const b = $('#lock'); if (b) { b.className = 'b allez'; b.from = performance.now() + 500; b.disabled = true; b.textContent = 'Locked in'; } if (!c.keep) put('#ask', 'You’re in'); };
  X = SCREEN[q.type](q, c); const full = cover(o, q.song || q.type === 'mic' ? 'Shhh' : 'Ready?'); tidy.push(() => clearTimeout(late));
  return o => {
    for (const l of o.L) if (!seen[l.p]) { seen[l.p] = 1; if (l.p !== ME.id && !first) say(`${named(l.p)}’s locked in`); } if (o.L.some(l => l.p === ME.id)) settle();
    if (o.s !== step) { step = o.s; if (step >= 0) { full.hidden = true; level(step); X.step(step, o.T / 1000, o); } }
    if (step >= 0) { run($('.top .tick i'), o.left, o.T); clearTimeout(late); late = setTimeout(() => c.lock(), Math.max(0, o.left - 60)); }   // wherever your pin is when the time's up is where it stays
    if (o.rush && !mine && c.plays) put('#sub', 'Half of you are in. Ten seconds!');
    if ((mine || !c.plays) && step >= 0) { const l = o.P.filter(p => p.on && !o.L.some(l => l.p === p.id)), b = $('#lock'); put('#sub', waitFor(l)); if (b && b.disabled === !!l.length) { b.disabled = !l.length; b.textContent = l.length ? shout(zs) : 'Locked in'; } }
    first = false;
  };
}

// ---------- every other screen ----------
const VIEW = {
  play,
  mini(o) {
    body.dataset.v = 'mini'; body.dataset.kind = o.type; stage.className = ''; colour(o.type); bar(ROUND[o.type].name, at(o)); level(2.7); const M = MINI[o.type](o); let r = -1;
    return o => { if (o.r !== r && o.r >= 0) { r = o.r; M.start(o); } if (r >= 0) M.update(o); };
  },
  rules(o) {
    const y = o.young.map(id => id === ME.id ? 'You' : named(id)); colour('beat'); bar('Drop');
    card(`<h2>How it works</h2><ol class="steps"><li><span><b>${o.of} rounds</b> of songs, photos, clues and minigames.</span></li><li><span><b>The better you do, the more you get.</b> These are the prizes nearly every time.</span></li></ol>${prizes(0, 'place', 5)}<ol class="steps" style="counter-reset:n 2"><li><span><b>You can’t lose points,</b> and the last round’s worth double.</span></li><li><span><b>Most points at the end wins.</b></span></li></ol>${y.length ? `<p class="tag">${list(y)} start${y.length > 1 || y[0] === 'You' ? '' : 's'} on ${money(who(o.young[0])?.score || 0)}, for being under 14.</p>` : ''}${readyFoot()}`); return readyUp(o);
  },
  table(o) {   // who's winning, by how much, and how far off it you are
    const on = o.P.filter(p => p.on), l = [...on].sort((a, b) => b.score - a.score), before = [...on].sort((a, b) => (o.was[b.id] ?? 0) - (o.was[a.id] ?? 0)), me = you(), top = l.filter(p => p.score === l[0].score), slow = !matchMedia('(prefers-reduced-motion:reduce)').matches, tell = me && o.left === 1 ? needed(on, me) : ''; colour('penny'); bar('Scores', o.left > 1 ? `${o.left} rounds left` : 'One round left');
    card(`<div class="lead">${top.slice(0, 3).map(p => `<div>👑${face(p.face, 1)}</div>`).join('')}<h2>${top.length > 1 ? (top.length === on.length ? 'Dead level' : `${list(top.map(p => p.id === ME.id ? 'You' : p.name))} are joint 1st`) : me && top[0] === me ? 'You’re winning' : `${top[0].name}’s winning`}</h2></div>${me && l.length > 1 ? `<p class="how">${chase(on, me)}</p>` : ''}<div class="rows">${l.map(p => { const x = p.score - (o.was[p.id] ?? p.score); return `<div class="row lone rank${p.id === ME.id ? ' me' : ''}"><em>${nth(spotOf(on, p))}</em>${face(p.face, +top.includes(p))}<b>${p.name}</b><i class="${x > 0 ? 'up' : x < 0 ? 'dn' : ''}">${x ? plus(x) : ''}</i><u>${money(slow ? p.score - x : p.score)}</u></div>`; }).join('')}</div>${tell ? `<p class="tell"><b>Last round, and it’s worth double.</b> ${tell}</p>` : ''}${foot(o.left > 1 ? 'Next round' : 'Last round')}`, 4.3);
    if (!slow) return; const els = $$('.row'); els.forEach((e, i) => e.style.transform = `translateY(calc(${before.indexOf(l[i]) - i} * (100% + .3125rem)))`);
    later(() => els.forEach((e, i) => { e.style.transition = 'transform .7s cubic-bezier(.3,1.2,.5,1)'; e.style.transform = ''; const p = l[i], u = $('u', e), from = o.was[p.id] ?? p.score, t0 = performance.now(), go = () => { const k = Math.min(1, (performance.now() - t0) / 600); u.textContent = money(Math.round((from + (p.score - from) * k) / 10) * 10); if (k < 1 && e.isConnected) requestAnimationFrame(go); else u.textContent = money(p.score); }; go(); }), 900);
  },
  wait() { bar('Drop'); card('<div class="mid"><div class="disc on"><span></span></div><p class="how">Getting things ready</p></div>'); },
  load(o) { if (o.type) colour(o.type); bar(o.type ? ROUND[o.type].name : 'Drop', at(o)); card(`<div class="mid"><div class="disc on"><span></span></div><p class="how">${o.back ? 'Picking up where you left off' : 'Getting the next one'}</p></div>`, 2.6); },
  lobby(o) {
    colour('beat'); bar('Drop'); let sig, n = 0;
    if (HOST) {
      card((o.solo ? '<h2>You against the computers</h2><p class="how">They’re decent, but they’re not family.</p>' : `<div class="code"><div class="qr" id="qr"></div><div><p>Scan that, or type in</p><strong>${o.code}</strong><p class="url">at ${SITE.replace('/', '<wbr>/')}</p></div></div><div class="two"><button class="b" id="share">Send the link</button><button class="b" id="check">Sound check</button></div>`)
        + `<div class="crowd" id="crowd"></div><div class="hard"><div class="head"><h3>How hard?</h3><button id="more">More settings</button></div>${levels()}</div><div class="foot"><p id="need">Get at least one more person in</p><div class="two"><button class="b main" data-full="">Quick game<small>${PLAN.quick.length} rounds</small></button><button class="b main" data-full="1">Full game<small>${PLAN.full.length} rounds</small></button></div></div>`);
      wireLevels(); $('#more').onclick = settings; if (!o.solo) { drawQR($('#qr'), o.code); $('#share').onclick = share; $('#check').onclick = e => { const was = quiet; quiet = false; hush(); S.honk(); quiet = was; hush(); e.currentTarget.textContent = 'Hear the goose?'; }; }
      for (const b of $$('[data-full]')) b.onclick = () => { wake(); getMap().catch(() => {}); HOST.set.full = b.dataset.full; HOST.remember(); HOST.started = true; HOST.ring(); };
    } else {
      card(`<h2>You’re in</h2><p class="how">${boss()} starts it when everyone’s here. Tap your face to annoy people.</p><div class="crowd" id="crowd"></div><div class="rules"><h3>How it works</h3><p>Songs, photos, clues, stupid facts and minigames, all on your phone.</p><p><b>The better you do, the more you get.</b> 500 for the best, down to 100. You can’t lose points, and the last round’s worth double.</p><p id="lvlsay"></p></div><button class="b" id="edit">Change your name or face</button>`);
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
    const r = ROUND[o.type], h = o.who && HIT[o.type], on = o.P.filter(p => p.on), me = you(), n = on.length; colour(o.type); bar(o.last ? 'Last round' : `Round ${o.i + 1}`, o.last ? '' : `of ${o.of}`);
    card(`<div class="titl"><h2 class="big">${r.name}</h2>${h ? '' : `<div class="pic">${PIC[o.type]}</div>`}</div>${h ? `<div class="hit${o.who === ME.id ? ' me' : ''}">${face(who(o.who)?.face, -1)}<p>${h[1](called(o.low, true), called(o.who))}${o.who === ME.id ? ' Unlucky.' : ''}</p></div>` : ''}<ol class="steps">${r.how(LEVEL[o.lvl]).map(t => `<li><span>${t}</span></li>`).join('')}</ol>
      <div class="pay"><h3>${r.pay || (r.kind === 'quick' ? 'You win whatever number it’s on' : `${r.best} wins`)}</h3>${r.each ? `<div class="prizes solo"><div><b>${money(o.last ? r.each * 2 : r.each)}</b></div></div>` : prizes(o.last, r.kind, n)}${r.kind === 'quick' ? '<p>Get it wrong and you just wait for the next number.</p>' : ''}</div>${readyFoot()}`, 2.6); if (o.who === ME.id) buzzer([80, 60, 80]); return readyUp(o);
  },
  last(o) {
    const [ask] = HIT[o.type], me = o.low === ME.id, rest = o.P.filter(p => p.on && p.id !== o.low); colour(o.type); bar('Drop', at(o));
    card(me ? `<h2>You’re last</h2><p class="how">So you get to mess with somebody. ${ask}</p>${ticker}${pickers(rest)}` : `<h2>${named(o.low)}’s last</h2><p class="how">So ${named(o.low)} gets to mess with somebody. Look innocent.</p>${ticker}<div class="one">${face(who(o.low)?.face, 1)}</div>${nag(`Waiting for ${named(o.low)}`)}`);
    if (me) { buzzer(60); picking(id => act('who', { who: id })); } return o => run($('.tick i'), o.left, o.T);
  },
  rat(o) {
    const me = you(), rat = o.rat.id === ME.id; bar('The Rat', at(o)); let seen = o.in.includes(ME.id);
    card(`<h2 class="big">There’s <br>a Rat</h2><div class="peek" id="peek"><div class="pic">${PIC.rat}</div><p class="how">One of you’s about to see the answer. ${me ? 'Hold the button to find out if it’s you, and keep a straight face.' : 'Everyone check your phones, and keep a straight face.'}</p></div>${ticker}<p class="tag" id="sub">You all vote afterwards. Spot the Rat and you get 200. If ${o.need} of you do, the Rat gets nothing for this round.</p>${me ? '<div class="foot"><button class="b main hold" id="hold">Hold to look</button></div>' : ''}`);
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
    card(`<h2 class="big">${me ? 'It was you' : `It was ${named(o.who)}`}</h2><div class="one">${face(who(o.who)?.face, o.caught ? -1 : 1)}</div><p class="how"><b>${o.caught ? `Caught. ${o.won ? `${me ? 'You don’t' : `${named(o.who)} doesn’t`} get to keep the ${money(o.won)}.` : 'And didn’t even win anything.'}` : `Got away with it. ${me ? 'You keep' : `${named(o.who)} keeps`} the lot.`}</b> ${n ? `${list([...spot ? ['You'] : [], ...o.spot.filter(id => id !== ME.id).map(named)])} spotted it and get${n > 1 || spot ? '' : 's'} 200${n > 1 ? ' each' : ''}.` : 'Nobody spotted it.'}</p>${foot('Next')}`); if (spot || me && !o.caught) confetti(40);
  },
  reveal(o, was) {
    const n = o.d[ME.id] || 0, me = you(), N = nums(o), quickie = ROUND[o.type].kind === 'quick', order = o.P.filter(p => p.id in o.did).sort((a, b) => (o.d[b.id] || 0) - (o.d[a.id] || 0) || (o.place[a.id] ?? 99) - (o.place[b.id] ?? 99));
    colour(o.type); bar(ROUND[o.type].name, at(o)); Object.values(o.d).some(x => x > 0) ? S.win() : S.lose();
    card(`<div class="top res"><div><h2 class="ans${o.head[0].length > 16 ? ' long' : ''}">${o.head[0]}</h2><p>${o.head[1]}</p></div>${me ? `<b class="stamp ${n > 0 ? 'up' : ''}">${n ? plus(n) : 0}</b>` : ''}</div>${o.at ? '<div class="map" id="map"></div>' : ''}
      <div class="rows">${order.map(p => { const x = o.d[p.id]; return `<div class="row${quickie ? '' : ' rank'}${p.id === ME.id ? ' me' : ''}">${quickie ? '' : `<em>${o.place[p.id] === undefined ? '' : nth(o.place[p.id])}</em>`}${face(p.face, Math.sign(x || 0))}<b>${p.name}</b><i class="${x > 0 ? 'up' : ''}">${x ? plus(x) : '0'}</i><small>${o.did[p.id]}</small></div>`; }).join('')}</div>
      ${o.song?.length ? `<p class="src">${o.song.map((id, i) => `<a href="https://music.apple.com/gb/song/${+id}" target="_blank" rel="noopener">Hear all of ${o.song.length > 1 ? ['the first one', 'the second one'][i] : 'it'} on Apple Music</a>`).join('. ')}</p>` : o.by ? `<p class="src">Photo: ${o.by}, Wikimedia Commons</p>` : ''}${foot(o.rat ? 'Who was the Rat?' : o.last ? 'Who won?' : 'See the scores')}`, 4.35);
    if (n) buzzer(40); if (n >= N[0]) confetti(30);
    if (o.at) drawMap($('#map'), true, 3, m => {   // everyone's pins, and how far off they were
      const end = [o.at[1], o.at[0]], box = new maplibregl.LngLatBounds(end, end), lines = [];
      for (const l of o.pins) { const p = [l.at[1] + 360 * Math.round((end[0] - l.at[1]) / 360), l.at[0]]; box.extend(p); lines.push([p, end]); if (l.p === ME.id) flag(m, who(l.p)?.face, p).getElement().style.zIndex = 2; else flag(m, who(l.p)?.face, p); }
      const spot = document.createElement('div'); spot.className = 'spot'; new maplibregl.Marker({ element: spot }).setLngLat(end).addTo(m); m.fitBounds(box, { padding: { top: 56, bottom: 26, left: 32, right: 32 }, maxZoom: 6, duration: 0 });
      m.on('load', () => m.addLayer({ id: 'far', type: 'line', source: { type: 'geojson', data: { type: 'MultiLineString', coordinates: lines } }, paint: { 'line-color': '#1d1626', 'line-width': 2.5, 'line-dasharray': [2, 1.6] } }));
    });
    if (o.snds) later(() => o.snds.length > 1 ? pair(o.snds, 13) : clip(o.snds[0], 28), 200);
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
  const s = sheet('<h2>Settings</h2>' + row('mix', 'Songs', [['hits', 'Big hits'], ['mix', 'A mix'], ['deep', 'Proper niche']], 'How famous the songs are.') + (HOST.solo ? '' : row('rat', 'The Rat', [[1, 'On'], ['', 'Off']], 'One of you secretly sees the answer, and the rest of you have to catch them. Needs three of you.')) + row('slow', 'Clock', [['', 'Normal'], [1, 'Slower']], 'Slower gives everyone half as long again.') + (HOST.solo ? '' : row('kids', 'Head start for under-14s', [[1, 'On'], ['', 'Off']], '400 points in a full game, 250 in a quick one.')));
  const show = () => { for (const b of $$('[data-k]', s)) b.setAttribute('aria-pressed', String(HOST.set[b.dataset.k]) === b.dataset.v); }; for (const b of $$('[data-k]', s)) b.onclick = () => { HOST.change(b.dataset.k, b.dataset.v); show(); }; show();
}
function menu() {
  const inGame = G && (HOST || you()), big = scaleUp(), rest = inGame && HOST && !HOST.solo ? G.P.filter(p => p.id !== ME.id) : [];
  const s = sheet(`${inGame && !G.solo ? `<div class="code small"><div class="qr" id="qr2"></div><div><p>Let someone else in</p><strong>${G.code}</strong></div></div>` : '<h2>Drop</h2>'}
    ${inGame && HOST && G.v !== 'lobby' ? `<fieldset><legend>How hard?</legend>${levels()}<p>Kicks in from the next round.</p></fieldset><div class="two"><button class="b" id="skip">Skip this round</button><button class="b" id="stopit">End this game</button></div>` : ''}
    ${rest.length ? `<fieldset><legend>Boot someone out</legend><div class="boot">${rest.map(p => `<button class="b" data-boot="${p.id}">${face(p.face)}<span>${p.name}</span></button>`).join('')}</div></fieldset>` : ''}
    <fieldset><legend>Writing</legend><div class="seg"><button data-b="" aria-pressed="${!big}">Normal</button><button data-b="1" aria-pressed="${big}">Bigger</button></div></fieldset>
    ${loud ? `<fieldset><legend>Background music</legend><div class="seg"><button data-m="1" aria-pressed="${keep.get('tunes') !== 0}">On</button><button data-m="0" aria-pressed="${keep.get('tunes') === 0}">Off</button></div></fieldset>` : ''}
    ${inGame ? `<button class="b" id="bye">${HOST && !HOST.solo ? 'Close the game for everyone' : 'Leave the game'}</button>` : ''}<p class="src">${CREDITS}</p>`);
  if ($('#qr2')) drawQR($('#qr2'), G.code); if ($('#lvl', s)) wireLevels(s); if ($('#skip')) { twice($('#skip'), () => { s.close(); HOST.skip = true; HOST.went = true; HOST.ring(); }); twice($('#stopit'), () => { s.close(); HOST.quit(); }); }
  for (const b of $$('[data-boot]', s)) twice(b, () => { HOST.kick(b.dataset.boot); s.close(); }); for (const b of $$('[data-b]', s)) b.onclick = () => { keep.set('big', +b.dataset.b); fit(); for (const x of $$('[data-b]', s)) x.setAttribute('aria-pressed', x === b); };
  for (const b of $$('[data-m]', s)) b.onclick = () => { keep.set('tunes', +b.dataset.m); if (G) under(G); for (const x of $$('[data-m]', s)) x.setAttribute('aria-pressed', x === b); };
  if ($('#bye')) twice($('#bye'), async () => { s.close(); if (HOST) { HOST.solo ? HOST.close() : await HOST.shutUp(); home(); } else { const r = ROOM; ROOM = null; r?.send({ id: ME.id, bye: 1 }); await sleep(250); r?.close(); leave(); } });
}
const CREDITS = 'Song clips are Apple’s own 30 second previews. Chart history is from Wikipedia (CC BY-SA). Photos are from Wikimedia Commons, credited on each answer. The map is OpenFreeMap, © OpenMapTiles, data from OpenStreetMap. Where singers come from is from Wikidata. The background music is clips too. Sound effects are from Wikimedia Commons: goose by Ryan Hodnett (CC BY-SA 4.0), drums by Cln (CC BY-SA 3.0), bell by TeWeBs (CC BY-SA 4.0), and gong, drum roll and applause, which are free for anyone.';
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
    <label class="line">Year you were born<input id="born" inputmode="numeric" maxlength="4" placeholder="e.g. 1976" autocomplete="bday-year" enterkeyhint="done"></label><p class="tiny">So you get songs you’d actually know.</p>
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
function leaveQuietly() { editing = false; ROOM?.close(); ROOM = null; wanting = false; acts = []; got = preK = ''; for (const f of tidy.splice(0)) f(); map?.remove(); map = null; stop(); bed(''); offlineSay(0); $('#cover').hidden = true; if ($('#sheet').open) $('#sheet').close(); }
function leave(why) { leaveQuietly(); keep.set('at', null); if (location.hash) history.replaceState(null, '', location.pathname + location.search); home(why); }

// ---------- the start screen ----------
function home(why = '') {
  leaveQuietly(); G = null; drawn = ''; update = null; const old = keep.get('host'), on = old && Date.now() - old.t < 3 * 36e5 && old.P?.length;
  body.dataset.v = 'home'; stage.className = ''; bar('Drop'); $('#mine').textContent = '';
  stage.innerHTML = `<h1>Drop</h1><p class="how"><b>Songs, maps, stupid facts and a goose.</b> Everyone plays on their own phone, and the best answer always wins.</p>${why ? `<p class="oops">${why}</p>` : ''}${on ? `<button class="b main" id="carry">Carry on hosting ${old.code}</button>` : ''}
    <form id="enter" novalidate><label for="code">Got a code?</label><div><input id="code" maxlength="4" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-describedby="oops"><button class="b main">Join</button></div><p class="oops" id="oops" role="alert"></p></form>
    <button class="b" id="host">Host a game<small>You get a code to give out</small></button><button class="b" id="solo">Practise on your own<small>Against four computer players</small></button>`;
  const code = $('#code'); code.oninput = () => { code.value = code.value.toUpperCase().replace(/[0185]/g, d => ({ 0: 'O', 1: 'I', 8: 'B', 5: 'S' })[d]).replace(/[^A-Z]/g, ''); $('#oops').textContent = ''; };
  $('#enter').onsubmit = e => { e.preventDefault(); const c = code.value; if (c.length < 4) { $('#oops').textContent = 'It’s four letters. The host’s got it on their screen.'; return code.focus(); } if (!WORDS.includes(c)) { $('#oops').textContent = `${c} isn’t one of ours. Check the host’s screen.`; return code.select(); } code.blur(); join(c); };
  $('#host').onclick = () => form('host'); $('#solo').onclick = () => form('solo'); if (on) $('#carry').onclick = () => host({ saved: old });
  let live = true; body.dataset.kind = ''; tidy.push(() => live = false); (async () => { const demo = [[1, 0], [2, 1], [3, 1], [0, 3]], R = Object.keys(ROUND), f = ['curls', 'cap', 'beard', 'bob']; G = null; for (let n = 0; live; n++) { colour(R[n % R.length]); rail.dataset.n = 1; rail.innerHTML = NUM.map((n, i) => `<div class="z" style="--z:${i}"><b>${n}<i></i></b><div class="who"></div></div>`).join(''); for (let k = 0; k < 5 && live; k++) { level(k); zone(k); run($('.z.on b i'), 1400, 1400); await sleep(650); for (const [p, s] of demo) if (s === k && live) stick(f[p], k); await sleep(750); } } })();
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
