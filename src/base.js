// ---------- small helpers ----------
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const rnd = (a, b) => a + Math.random() * (b - a), pick = a => a[Math.random() * a.length | 0];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const shuf = a => { a = [...a]; for (let i = a.length; i > 1;) { const j = Math.random() * i-- | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
const sleep = ms => new Promise(r => setTimeout(r, ms));
const Q = new URLSearchParams(location.search), FAST = +Q.get('fast') || 1;   // ?fast=8 and ?mute are for testing
const root = document.documentElement;
const keep = { get(k) { try { return JSON.parse(localStorage.getItem('drop-' + k)); } catch { return null; } }, set(k, v) { try { v === null ? localStorage.removeItem('drop-' + k) : localStorage.setItem('drop-' + k, JSON.stringify(v)); } catch {} } };
// anything that came from another phone gets cleaned before it goes on the screen
const clean = o => typeof o === 'string' ? o.replace(/</g, '‹').replace(/>/g, '›').replace(/"/g, '”') : Array.isArray(o) ? o.map(clean) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [clean(k), clean(v)])) : o;
const tidyName = s => Array.from(clean(String(s || '')).replace(/['`]/g, '’').replace(/\s+/g, ' ').trim()).slice(0, 12).join('').trim();
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a.at(-1);

// ---------- faces ----------
const INK = '#1d1626', HAT = `stroke="${INK}" stroke-width="2" stroke-linejoin="round"`;
const FACES = {   // colour, what's behind the head, what's in front, name
  phones: ['#ffffff', '', `<path d="M6 21a14 14 0 0 1 28 0" fill="none" stroke="${INK}" stroke-width="3.5"/><rect x="2" y="17" width="7" height="11" rx="3.5" fill="${INK}"/><rect x="31" y="17" width="7" height="11" rx="3.5" fill="${INK}"/>`, 'Headphones'],
  curls: ['#cdb9ff', '<g fill="#fff" stroke="#1d1626" stroke-width="2"><circle cx="6" cy="18" r="5"/><circle cx="34" cy="18" r="5"/><circle cx="9" cy="10" r="5.5"/><circle cx="31" cy="10" r="5.5"/><circle cx="16" cy="6" r="5.5"/><circle cx="24" cy="6" r="5.5"/></g>', '<g fill="#ffffff90" stroke="#1d1626" stroke-width="1.8"><circle cx="14.5" cy="20" r="4.8"/><circle cx="25.5" cy="20" r="4.8"/><path d="M19.3 20h1.4"/></g>', 'Curls and glasses'],
  beard: ['#8fd0ff', '', '<path d="M5.5 21q1 15 14.5 15t14.5-15q-2 5-7 4.5-3-2.5-7.5-2.5t-7.5 2.5q-5 .5-7-4.5z" fill="#6b4331"/><path d="M8 13q4-8 12-8t12 8q-5-4-12-4t-12 4z" fill="#6b4331"/>', 'Beard'],
  bob: ['#ffb38a', `<path d="M2 33V19a18 17 0 0 1 36 0v14z" fill="#8a2f45" ${HAT}/>`, '<path d="M6 18q6-9 14-10 8 1 14 10-7-5-14-5t-14 5z" fill="#8a2f45"/>', 'Long hair'],
  cap: ['#ffe25e', '', `<path d="M5 17a15 12 0 0 1 30 0z" fill="#ff4f4f" ${HAT}/><path d="M33 13.5h7q0 4-5 4h-4z" fill="#ff4f4f" ${HAT}/>`, 'Cap'],
  bun: ['#ffa8d2', `<circle cx="20" cy="4" r="6" fill="#4b3a86" ${HAT}/>`, '<path d="M5.5 19q2-13.500 14.500-13.500t14.500 13.500q-6-7.500-14.500-7.500t-14.500 7.500z" fill="#4b3a86"/>', 'Bun'],
  tache: ['#7fe0cf', '', `<path d="M10 26.500q2.500-5.500 10-2.500 7.500-3 10 2.500-5.500 1.500-10-.8-4.500 2.300-10 .8z" fill="${INK}"/><path d="M10 15.500h7M23 15.500h7" stroke="${INK}" stroke-width="2.400" stroke-linecap="round"/>`, 'Moustache'],
  beanie: ['#a6e37a', '', `<path d="M6 15a14 13 0 0 1 28 0z" fill="#2f7d4f" ${HAT}/><rect x="4" y="12.500" width="32" height="5.500" rx="2.700" fill="#46b277" ${HAT}/><circle cx="20" cy="1.500" r="3.600" fill="#fff" ${HAT}/>`, 'Bobble hat'],
  spike: ['#ff9a8f', '', `<path d="M9 11 9 2l5 4 6-8 6 8 5-4v9q-11-6-22 0z" fill="#7a3cff" ${HAT}/>`, 'Spiky hair'],
  party: ['#b9c4ff', '', `<path d="M11.500 9.500 20-6l8.500 15.500q-8.500-4-17 0z" fill="#ff5fa2" ${HAT}/><circle cx="20" cy="-6" r="3" fill="#ffe25e" ${HAT}/><path d="M15.500 3.500l9 3.200" stroke="#fff" stroke-width="2.400"/>`, 'Party hat'],
  cat: ['#cfcad8', `<path d="M6 17 4.500 2 16 8zM34 17 35.500 2 24 8z" fill="#cfcad8" ${HAT}/>`, `<path d="M2 22h6M2 27l6-1.500M38 22h-6M38 27l-6-1.500" stroke="${INK}" stroke-width="1.600" stroke-linecap="round"/><path d="M18 23h4l-2 2.500z" fill="${INK}"/>`, 'Cat'],
  dog: ['#e8c08c', '', `<path d="M8 10q-8 1-6.500 15 5.500 3 8.500-6zM32 10q8 1 6.500 15-5.500 3-8.500-6z" fill="#8a5a35" ${HAT}/><ellipse cx="20" cy="24.300" rx="3" ry="2.100" fill="${INK}"/>`, 'Dog'],
  robot: ['#a9d5e0', `<path d="M20 8V1" stroke="${INK}" stroke-width="2.400"/><circle cx="20" cy="0" r="3" fill="#ff4f4f" ${HAT}/><path d="M1.500 16.500h5v10h-5zM33.500 16.500h5v10h-5z" fill="#6f8f99" ${HAT}/>`, `<rect x="8.500" y="14.500" width="23" height="11" rx="4" fill="#ffffffa0" ${HAT}/>`, 'Robot'],
  alien: ['#c8f169', `<path d="M13 9 8 0M27 9l5-9" stroke="${INK}" stroke-width="2.200"/><circle cx="8" cy="0" r="2.600" fill="#c8f169" ${HAT}/><circle cx="32" cy="0" r="2.600" fill="#c8f169" ${HAT}/>`, `<ellipse cx="13.700" cy="19.500" rx="4" ry="5.200" transform="rotate(-18 13.700 19.500)" fill="${INK}"/><ellipse cx="26.300" cy="19.500" rx="4" ry="5.200" transform="rotate(18 26.300 19.500)" fill="${INK}"/><circle cx="14.700" cy="17.500" r="1.200" fill="#fff"/><circle cx="27.300" cy="17.500" r="1.200" fill="#fff"/>`, 'Alien'],
};
const tint = k => (FACES[k] || FACES.phones)[0];
const face = (k, mood = 0, cls = '') => { const f = FACES[k] || FACES.phones; return `<svg class="f ${cls}" viewBox="0 0 40 40" aria-hidden="true">${f[1]}<circle cx="20" cy="21" r="15" fill="${f[0]}" stroke="${INK}" stroke-width="2.4"/>${k === 'alien' ? '' : `<circle cx="14.5" cy="20" r="1.9" fill="${INK}"/><circle cx="25.5" cy="20" r="1.9" fill="${INK}"/>`}${f[2]}<path d="${mood > 0 ? 'M14 27.5q6 6.5 12 0z' : mood < 0 ? 'M14.5 31.5q5.5-5.5 11 0' : 'M15.5 29h9'}" fill="${mood > 0 ? '#fff' : 'none'}" stroke="${k === 'beard' ? '#fff' : INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`; };

// ---------- sound ----------
let AC, out, deck, vol, quiet = Q.has('mute'), loud = false;   // loud: this phone plays the songs. The host's does, and anyone who's not in the room
const le = n => String.fromCharCode(n & 255, n >> 8 & 255, n >> 16 & 255, n >> 24 & 255);
const wav = (samples, rate) => 'data:audio/wav;base64,' + btoa('RIFF' + le(36 + samples.length) + 'WAVEfmt ' + le(16) + '\x01\0\x01\0' + le(rate) + le(rate) + '\x01\0\x08\0data' + le(samples.length) + samples);
const honker = new Audio(wav(Array.from({ length: 4400 }, (_, i) => { const t = i / 11025, f = 330 - 420 * t, p = f * t % 1; return String.fromCharCode(128 + 110 * (p * 2 - 1) * Math.min(1, t * 60) * Math.exp(-t * 5) * (Math.sin(t * 90) > -.6 ? 1 : .5) | 0); }).join(''), 11025));   // a real sound file, so it honks even when a phone's on silent
const desk = () => { if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); out = AC.createGain(); out.connect(AC.destination); deck = AC.createGain(); vol = AC.createGain(); deck.connect(vol); vol.connect(AC.destination); hush(); } return AC; };   // sound effects go through out. Songs go through deck, then vol
let woken, hum;
function wake() {   // phones won't let a page make any noise till somebody's tapped it
  desk(); if (AC.state !== 'running') AC.resume();
  if (!woken) { woken = true; honker.muted = true; honker.play().then(() => { honker.pause(); honker.currentTime = 0; honker.muted = false; }).catch(() => { honker.muted = false; }); }
  if (loud) {   // an iPhone that's switched to silent plays no songs unless you tell it this is what it's for. Old ones can't be told, but they take the hint if something else is playing, so that's a loop of nothing
    if (navigator.audioSession) { if (navigator.audioSession.type !== 'playback') navigator.audioSession.type = 'playback'; }
    else if (!hum && /iP(hone|ad|od)/.test(navigator.userAgent)) { hum = new Audio(wav('\x80'.repeat(32000), 8000)); hum.loop = true; hum.play().catch(() => { hum = null; }); }
  }
  hush();
}
function hush() { if (AC) { out.gain.value = quiet ? 0 : .5; vol.gain.value = quiet ? 0 : 1; } const on = loud && !quiet; $('#snd').hidden = !loud; document.body.classList.toggle('loud', loud); $('#snd').setAttribute('aria-pressed', !on); $('#snd').setAttribute('aria-label', on ? 'Turn the sound off' : 'Turn the sound on'); }
function note(a, b, len, type = 'sine', vol = .5, at = 0) {
  if (!AC || !loud) return;
  const t = AC.currentTime + at, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
const S = {
  drop: () => { note(190, 42, .5, 'sine', .95); note(95, 30, .35, 'triangle', .5); },
  lock: () => note(380, 820, .1, 'triangle', .35),
  join: () => { note(420, 640, .09, 'triangle', .35); note(640, 960, .12, 'triangle', .35, .09); },
  win: () => { note(523, 523, .16, 'triangle', .4); note(784, 784, .32, 'triangle', .4, .13); },
  drum: (n, gap) => { for (let i = 0; i < n; i++) note(i ? 210 : 250, 70, .16, 'sine', .95, i * gap); },
  lose: () => { note(220, 150, .4, 'sawtooth', .14); },
  poke: () => { note(700, 300, .12, 'square', .2); note(700, 300, .12, 'square', .2, .15); },
  honk: () => { if (!quiet) { honker.currentTime = 0; honker.play().catch(() => {}); } },   // this one's allowed on any phone
};
// Songs get loaded whole and cut up here, and the sound card does the timing. An ordinary audio player can't start or stop on a split second, and on iPhones it gives the song away while it's loading
const tracks = new Map();   // a song's link -> the song, ready to play. Only ever keeps two: this one and the next one
function cue(url) {
  if (!/^https:\/\//.test(url || '')) return Promise.resolve(false);
  if (!tracks.has(url)) {
    tracks.set(url, (async () => {
      const c = new AbortController(), t = setTimeout(() => c.abort(), 12000);
      try { const raw = await (await fetch(url, { signal: c.signal })).arrayBuffer(); return await new Promise((ok, no) => desk().decodeAudioData(raw, ok, no)); } catch { tracks.delete(url); return null; } finally { clearTimeout(t); }
    })()); for (const k of [...tracks.keys()].slice(0, -2)) tracks.delete(k);
  }
  return tracks.get(url).then(Boolean);
}
const GAP = .45;   // seconds between a drop and the song. Long enough for the boom to finish and everybody's screen to catch up
let turn = 0, cuts = [], spins = [];
function cut(song, at, sec) {   // this many seconds of it, starting half a second in, with the tiniest fade at each end so it doesn't click
  const s = AC.createBufferSource(), g = AC.createGain(), end = at + Math.min(sec, song.duration - .5); s.buffer = song; s.connect(g); g.connect(deck);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(1, at + .008); g.gain.setValueAtTime(1, end - .012); g.gain.linearRampToValueAtTime(0, end); s.start(at, .5, end - at); cuts.push([s, g]);
}
async function clip(url, sec, again = 0, gap = GAP) {   // again: play it once more after this many seconds
  stop(); const me = turn, disc = on => $('#disc')?.classList.toggle('on', on), song = loud && await tracks.get(url); if (me !== turn) return;
  if (song) {
    if (AC.state !== 'running') await Promise.race([AC.resume(), sleep(500)]); if (me !== turn || AC.state !== 'running') return;   // not been tapped yet, so it'd only save it all up and play it later
    cut(song, AC.currentTime + gap, sec); if (again) cut(song, AC.currentTime + gap + again, sec);
  }
  for (const t of again ? [gap, gap + again] : [gap]) spins.push(setTimeout(disc, t * 1000, true), setTimeout(disc, (t + sec) * 1000, false));
}
function stop() {
  turn++; for (const t of spins.splice(0)) clearTimeout(t); $('#disc')?.classList.remove('on');
  for (const [s, g] of cuts.splice(0)) { const t = AC.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .012); try { s.stop(t + .06); } catch {} }
}
const LINK = {};   // Apple's song number -> a link to its 30 second preview
const links = ids => new Promise(done => {
  const f = '_it' + ids[0], tag = document.createElement('script'), end = () => { window[f] = () => {}; tag.remove(); done(); };
  window[f] = d => { for (const x of d.results || []) if (x.previewUrl) LINK[x.trackId] = x.previewUrl; end(); };
  tag.onerror = end; setTimeout(end, 9000); tag.src = `https://itunes.apple.com/lookup?id=${ids}&country=GB&callback=${f}`; document.head.append(tag);
});
const shots = {}, shot = url => shots[url] ||= new Promise(r => { const i = new Image(), end = v => { if (!v) delete shots[url]; r(v); }; i.onload = () => end(true); i.onerror = () => end(false); setTimeout(() => end(i.complete && i.naturalWidth > 0), 15000); i.src = url; });
const photo = (f, w = 1280) => `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(f)}?width=${w}`;

// ---------- distances, sizes, words ----------
const RAD = Math.PI / 180;
const km = (a, b) => { const h = Math.sin((b[0] - a[0]) * RAD / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin((b[1] - a[1]) * RAD / 2) ** 2; return 12742 * Math.asin(Math.sqrt(Math.min(1, h))); };
function away(p, d, brg) { const D = d / 6371, a = p[0] * RAD, y = Math.asin(Math.sin(a) * Math.cos(D) + Math.cos(a) * Math.sin(D) * Math.cos(brg)); return [y / RAD, (p[1] + Math.atan2(Math.sin(brg) * Math.sin(D) * Math.cos(a), Math.cos(D) - Math.sin(a) * Math.sin(y)) / RAD + 540) % 360 - 180]; }
const sig = (v, n = 2) => { if (!(v > 0)) return 0; const f = 10 ** Math.max(0, Math.floor(Math.log10(v)) - n + 1); return v >= 10 ** (n - 1) ? Math.round(v / f) * f : +v.toPrecision(n); };
const num = (v, n = 2) => sig(v, n).toLocaleString('en-GB', { maximumFractionDigits: 2 });
const size = (v, u, n = 2) => { const f = x => num(x, n); return u === 'kg' ? v < 1 ? f(v * 1000) + ' g' : v < 1000 ? f(v) + ' kg' : f(v / 1000) + (sig(v / 1000, n) === 1 ? ' tonne' : ' tonnes') : v < 1 ? f(v * 100) + ' cm' : v < 1000 ? f(v) + ' m' : f(v / 1000) + ' km'; };
const THINGS = {   // what the slider compares things to
  kg: [[.06, 'an egg', 'eggs'], [.2, 'a phone', 'phones'], [1, 'a bag of sugar', 'bags of sugar'], [4.5, 'a cat', 'cats'], [12, 'a toddler', 'toddlers'], [70, 'a washing machine', 'washing machines'], [480, 'a grand piano', 'grand pianos'], [1200, 'a small car', 'small cars'], [6000, 'an elephant', 'elephants'], [12500, 'a double-decker bus', 'double-decker buses'], [140000, 'a blue whale', 'blue whales'], [420000, 'the Space Station', 'Space Stations']],
  m: [[.023, 'a pound coin', 'pound coins'], [.18, 'a banana', 'bananas'], [.3, 'a ruler', 'rulers'], [1.6, 'one Nan', 'Nans'], [4.3, 'a car', 'cars'], [11, 'a double-decker bus', 'double-decker buses'], [105, 'a football pitch', 'football pitches'], [310, 'the Shard', 'Shards'], [1345, 'Ben Nevis', 'Ben Nevises'], [8849, 'Everest', 'Everests'], [33000, 'Dover to Calais', 'trips from Dover to Calais']],
};
function like(v, u) { const t = [...THINGS[u]].reverse().find(t => t[0] <= v * 1.1) || THINGS[u][0], n = v / t[0]; return n < .8 ? 'less than ' + t[1] : n < 1.4 ? 'about ' + t[1] : 'about ' + (n < 10 ? Math.round(n * 2) / 2 : +sig(n)).toLocaleString('en-GB').replace(/\.5$/, '½').replace(/^0½/, '½') + ' ' + t[2]; }
const bananas = (v, u) => { const n = v / (u === 'kg' ? .12 : .18); return n >= 1e6 ? num(n / 1e6) + ' million' : n < 1 ? '½' : num(n); };
const plus = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-GB'), money = n => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('en-GB');
