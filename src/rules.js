// ---------- how hard it is ----------
// clip: seconds of music at each step. hint: the step where you get told who sings it. fame: which songs come up (over 0 likes the obvious ones, under 0 likes the ones you'd have to dig for)
// deep: how often a song's a niche one. zoom: how far in the photo is. names: 3 everything's named on the map, 2 countries only, 1 borders only, 0 just land and sea
// gap: how much the size slider covers, in powers of ten. tier: how often easy, hard and evil questions come up
const LEVEL = [null,
  { name: 'Easy', say: 'Long clips, massive hits, loads of help.', clip: [2, 4, 7, 11, 15], hint: 2, fame: 3, deep: 0, zoom: [5, 3, 2, 1.4, 1], names: 3, gap: 2.2, tier: [1, 0, 0] },
  { name: 'Normal', say: 'Hard to start with, fine by the end.', clip: [1, 2, 4, 7, 12], hint: 3, fame: 1.6, deep: .1, zoom: [8, 4.6, 2.8, 1.65, 1], names: 3, gap: 3, tier: [.8, .2, 0] },
  { name: 'Hard', say: 'Shorter clips, tighter zooms, tougher trivia.', clip: [.7, 1.5, 3, 6, 10], hint: 3, fame: .8, deep: .2, zoom: [11, 7, 4.2, 2.4, 1.3], names: 2, gap: 4, tier: [.2, .6, .2] },
  { name: 'Cracked', say: 'Half a second of music, and nobody tells you who’s singing. No names on the map.', clip: [.5, 1, 2, 4, 7], hint: 9, fame: 0, deep: .3, zoom: [13, 9, 5.5, 3.2, 1.8], names: 1, gap: 5.2, tier: [0, .5, .5] },
  { name: 'Evil', say: 'A third of a second of music, evil trivia, and no borders on the map.', clip: [.3, .6, 1.2, 2.5, 5], hint: 9, fame: -.8, deep: .5, zoom: [16, 11, 7, 4.4, 2.6], names: 0, gap: 99, tier: [0, .1, .9] },
];

// ---------- the points ----------
// There are only ever five prizes, and nobody can lose any. If you're naming something, it's how early you got it. For everything else it's where you came
const NUM = [500, 400, 300, 200, 100], nums = q => q.x2 ? NUM.map(n => n * 2) : NUM;
const nth = i => i + 1 + (['st', 'nd', 'rd'][i] || 'th');
const placed = (L, key) => L.map(l => ({ ...l, place: L.filter(x => key(x) < key(l)).length }));   // same answer, same place
function judge(q, L) {   // who gets what. A better answer always beats a worse one, however long it took
  const N = nums(q); if (q.opts) return Object.fromEntries(L.map(l => [l.p, l.ok ? N[l.s] : 0]));
  const d = {}; for (const l of placed(L, l => l.err)) { d[l.p] = l.ok === false ? 0 : N[l.place] || 0; L.find(x => x.p === l.p).place = l.place; } return d;
}
const times = (g, v) => +(Math.max(g, v) / Math.min(g, v)).toFixed(2);   // how many times out a guess is. Half of it's as far out as double
// where somebody's come, and what they'd have to do about it
const spotOf = (P, p) => P.filter(x => x.score > p.score).length;
function chase(P, me) {   // how you're doing, in one line
  const r = [...P].sort((a, b) => b.score - a.score), i = spotOf(P, me), level = r.filter(p => p !== me && p.score === me.score).map(p => p.name), top = r[0]; if (r.length < 2) return '';
  return !i ? level.length ? `You’re joint 1st with ${list(level)}.` : `You’re winning, ${money(me.score - r[1].score)} ahead of ${r[1].name}.` : `You’re ${level.length ? 'joint ' : ''}${nth(i)}, ${money(top.score - me.score)} behind ${top.name}.`;
}
function needed(P, me) {   // before the last round: what's it going to take? Prizes are doubled, and it's best answer first
  const N = NUM.map(n => n * 2), rest = P.filter(p => p !== me), t = Math.max(...rest.map(p => p.score)), up = rest.find(p => p.score === t); if (!up) return '';
  if (me.score > t) { if (me.score > t + N[0]) return 'You’ve already won. Try not to be smug about it.'; let k = 0; while (k < 4 && me.score + N[k + 1] > t + N[0]) k++; return k >= rest.length ? 'Get any pin down and you’ve won.' : `Come ${nth(k)}${k ? ' or better' : ''} and you’ve won.`; }
  for (let j = 1; j <= rest.length; j++) if (me.score + N[0] > t + (N[j] || 0)) return j === 1 ? `Come 1st and you beat ${up.name}.` : `You need to come 1st, with ${up.name} ${nth(j)} or lower.`;
  return `You’d need a miracle to catch ${up.name}. Go for the best place you can get.`;
}
// level on points? The closer pin on the last question takes it. If there's nothing between them it's a draw
const offBy = (near, p) => near?.[p.id] ?? 1e9, ranked = (P, near) => [...P].sort((a, b) => b.score - a.score || offBy(near, a) - offBy(near, b)), champs = (r, near) => r.filter(p => p.score === r[0].score && offBy(near, p) === offBy(near, r[0]));
const need = voters => Math.max(2, Math.ceil(voters / 2));   // how many have to spot the Rat to catch them

// quick: name it before the number drops. place: best answer wins. mini: a minigame, and best wins those as well
// how: what you do, step by step. best: how you score
const ROUND = {
  beat: { name: 'Beat Drop', kind: 'quick', how: l => [`You hear ${l.clip[0] < 1 ? 'a split second' : l.clip[0] === 1 ? 'one second' : 'two seconds'} of a song.`, 'Know it? Hit the red button and type the title or the singer.', 'If not, the number drops and you hear a bit more.'] },
  penny: { name: 'Penny Drop', kind: 'quick', how: () => ['You get a clue. Who or what is it?', 'Know it? Hit the red button and type it in.', 'If not, the number drops and you get an easier clue.'] },
  pin: { name: 'Pin Drop', kind: 'place', how: () => ['Where was the photo taken? It zooms out as you go.', 'Tap the map to drop your pin. Move it as much as you like.', 'Lock it in. Being quick doesn’t matter, being close does.'], best: 'Closest pin' },
  jaw: { name: 'Jaw Drop', kind: 'place', how: () => ['How big or heavy is it?', 'Slide to your best guess and lock it in.', 'Half the real answer is just as far out as double.'], best: 'Closest guess' },
  mic: { name: 'Mic Drop', kind: 'place', how: () => ['Hear a song. Where’s the singer from?', 'Tap the map to drop your pin, then lock it in.', 'It’s the last round, so everything’s worth double.'], best: 'Closest pin' },
  goose: { name: 'Goose Drop', kind: 'mini', how: () => ['Somebody’s got a goose, and it’s about to honk.', 'If it’s you, tap somebody to chuck it at them.', 'Got it when it honks? You’re out.'], best: 'Last one left' },
  piano: { name: 'Piano Drop', kind: 'mini', how: () => ['Hold the button to stand under a piano.', 'Let go to jump out. The longer you stay, the more seconds you get.', 'If it drops on you, that go’s worth nothing. Three goes, added up.'], best: 'Most seconds' },
  egg: { name: 'Egg Drop', kind: 'mini', how: () => ['An egg falls behind the clouds, so you can’t see it.', 'Tap the moment you think it hits the pan.', 'Three eggs, and how far out you were gets added up.'], best: 'Best timing' },
  rain: { name: 'Rain Drop', kind: 'mini', how: () => ['It’s about to rain all sorts of things.', 'Only count the ones it tells you to.', 'Then type in how many you saw.'], best: 'Closest count' },
  face: { name: 'Face Drop', kind: 'mini', how: () => ['A crowd of happy faces, and one’s miserable.', 'Find the miserable one and tap it. Then do four more.', 'Tap a happy one and you’re stuck for two seconds.'], best: 'First to find all five' },
  eye: { name: 'Eye Drop', kind: 'mini', how: () => ['Five quick tests of your eyes and your timing.', 'You get a mark out of 100% for each. Closer’s better.', 'Your average over all five is what counts.'], best: 'Best average' },
};
// The five tests in Eye Drop. tol: how far out gets you 61%. Half that's 88%, and double's 14%. out: how far out an answer is
const EYE = {
  dots: { tol: .2, out: (t, v) => Math.abs(v - t.n) / t.n },
  goose: { tol: .1, out: (t, v) => Math.abs(v - t.land) },
  pizza: { tol: 10, out: (t, v) => { const d = Math.abs(v - t.deg) % 360; return Math.min(d, 360 - d); } },
  beat: { tol: .06, out: (t, v) => v },
  chop: { tol: .05, out: (t, v) => Math.abs(v - t.at) },
};
const eyeMark = (t, v) => Number.isFinite(v) ? Math.round(100 * Math.exp(-.5 * (EYE[t.k].out(t, v) / EYE[t.k].tol) ** 2)) : 0;
const eyeSecs = t => ({ dots: 2 + 12, goose: t.T * t.see + 10, pizza: 12, beat: t.gap * 16 + 3, chop: 10 })[t.k];   // how long you get
const offBeat = (taps, gap) => { const d = taps.map((t, i) => t - taps[0] - i * gap), mid = [...d].sort((a, b) => a - b)[d.length >> 1]; return d.reduce((n, x) => n + Math.abs(x - mid), 0) / d.length; };   // seconds out, on average. Only the speed counts, not when you came in
const MINIS = Object.keys(ROUND).filter(k => ROUND[k].kind === 'mini');
const TIME = { pin: [9, 7, 7, 7, 10], penny: [8, 7, 7, 7, 9], jaw: [5, 5, 5, 5, 5], mic: [7, 7, 7, 7, 7] }, HURRY = 10, TYPE = 12;   // seconds. Once half of you are in, the rest get 10. Once you've buzzed, you've got 12 to type it, and every letter keeps you going a bit longer
const secs = (q, lvl) => q.type === 'beat' ? LEVEL[lvl].clip.map((c, i) => Math.max(5, c + (i > 3 ? 4 : 3.5))) : TIME[q.type];
const RANGE = { kg: [-1.3, 7], m: [-1.7, 5] };   // powers of ten: 50 g to 10,000 tonnes, 2 cm to 100 km
function gap(v, u, w) { const [a, b] = RANGE[u], x = Math.log10(v); w = Math.min(w, b - a); const lo = clamp(x - w * rnd(.15, .85), a, b - w); return [lo, lo + w]; }   // what the slider covers. The answer's always on it somewhere

// ---------- picking the questions ----------
const used = { song: new Set(), place: new Set(), penny: new Set(), jaw: new Set() };   // nothing comes round twice until it's all been out
for (const [k, v] of Object.entries(keep.get('used') || {})) if (used[k] && Array.isArray(v)) used[k] = new Set(v);
const keepUsed = () => keep.set('used', Object.fromEntries(Object.entries(used).map(([k, v]) => [k, [...v]])));
const fresh = (list, set, key, heavy = () => 1) => {
  let l = list.filter(x => !set.has(key(x))); if (!l.length) { for (const x of list) set.delete(key(x)); l = list; }
  let r = Math.random() * l.reduce((n, x) => n + heavy(x), 0); const x = l.find(x => (r -= heavy(x)) <= 0) || l[0]; set.add(key(x)); return x;
};
function tiered(list, set, tier) {   // go easy, hard or evil, and if that lot's been used up take the next nearest
  let r = Math.random(), t = tier.findIndex(p => (r -= p) < 0); if (t < 0) t = tier.lastIndexOf(Math.max(...tier));
  for (const k of [t, ...[0, 1, 2].filter(k => k !== t).sort((a, b) => tier[b] - tier[a] || Math.abs(a - t) - Math.abs(b - t))]) { const l = list.filter(x => x.t === k + 1 && !set.has(x.key)); if (l.length) return fresh(l, set, x => x.key); }
  return fresh(list.filter(x => x.t === t + 1), set, x => x.key);
}
const plain = t => { const s = t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); return s.replace(/\(.*?\)|[^a-z0-9]/g, '') || s.replace(/\s/g, ''); };
// How likely a song is to ring a bell for somebody, from 0 to 1. era: the year they turned 14. s.e: how much it's still played today, by anybody. s.l: how well it's lasted next to everything else from back then. Both 0 to 9.
// You know what was out when you were young whether it lasted or not. Anything from before your time, you only know if people never stopped playing it. And past 40 or so, not much new gets in
function rings(era, s) {
  const age = s.y - era + 14, chart = (s.deep ? .1 : .3 + .15 * s.f / 9) + .55 * s.l / 9;
  const lived = age < -8 ? 0 : age < 10 ? ((age + 8) / 18) ** 1.5 : age <= 23 ? 1 : age <= 38 ? 1 - (age - 23) * .042 : Math.max(.08, .37 - (age - 38) * .015);
  const handed = (s.e / 9) ** 2.2 * (age < 4 ? Math.max(.5, 1 - (4 - age) * .007) : age <= 32 ? 1 : Math.max(.1, 1 - (age - 32) * .035));
  return clamp(Math.max(lived * chart, handed), .01, 1);
}
// how much we want to play it for them. Easy goes for the ones they'd get in a heartbeat, Evil for the ones they'd have to dig for
const suits = (era, s, k) => { const r = rings(era, s); return r ** 2.5 * (k < 0 ? (1.05 - r) ** -k : r ** k); };
const when = (p, y) => { const age = y - p.era + 14, n = `${p.name}’s`; return age < 0 ? `Before ${n} time` : age < 5 ? `From ${n} nappy days` : age < 13 ? `From when ${p.name} was little` : age < 20 ? `From ${n} teens` : age < 30 ? `From ${n} twenties` : `One for ${p.name}`; };
const around = (y, deep, gap, min) => { let l; do l = SONGS.filter(s => s.deep === deep && Math.abs(s.y - y) <= gap); while (l.length < min && gap++ < 40); return l; };
const DEAL = {
  beat({ lvl, mix }, home) {
    const L = LEVEL[lvl], deep = mix === 'deep' || mix === 'mix' && Math.random() < L.deep, f = s => suits(home.era, s, L.fame);
    const song = fresh(SONGS.filter(s => s.deep === deep), used.song, s => s.id, f), o = [song], near = shuf(around(song.y, deep, 1, 24)), add = s => { if (o.length < 4 && !o.some(x => plain(x.t) === plain(s.t))) o.push(s); };
    if (lvl > 2) shuf(SONGS.filter(s => s.a === song.a && s !== song && Math.abs(s.y - song.y) < 8)).slice(0, lvl > 4 ? 2 : 1).forEach(add);   // on the harder levels, one of the wrong ones is by the same singer
    for (const s of near.sort((a, b) => f(b) * Math.random() - f(a) * Math.random())) if (!o.some(x => x.a === s.a)) add(s);
    const tag = deep ? `Deep cut from ${song.y}` : when(home, song.y);
    return { type: 'beat', song, deep, tag, a: song.t, opts: shuf(o).map(s => s.t), who: Object.fromEntries(o.map(s => [s.t, s.a])), clip: L.clip };
  },
  pin({ lvl }) { const x = tiered(PLACES, used.place, LEVEL[lvl].tier); return { type: 'pin', file: x.file, at: [x.lat, x.lon], fx: x.fx, fy: x.fy, place: x.name, fact: x.fact, by: x.by, wide: lvl > 2 ? 1920 : 1280 }; },
  penny({ lvl }) { const x = tiered(PENNY, used.penny, LEVEL[lvl].tier); return { type: 'penny', a: x.opts[0], opts: shuf(x.opts), clues: x.clues }; },
  jaw({ lvl }) { const x = fresh(JAW, used.jaw, x => x.ask); return { type: 'jaw', emo: x.emo, ask: x.ask, u: x.u, v: x.v, fact: x.fact, gap: gap(x.v, x.u, LEVEL[lvl].gap) }; },
  mic({ lvl }, home) {   // a third from round here, a fifth from America, and the rest from anywhere
    const r = Math.random(), near = c => /United Kingdom|Ireland/.test(c), us = c => c === 'United States', want = r < .33 ? near : r < .53 ? us : c => !near(c) && !us(c);
    const song = fresh(SONGS.filter(s => HOMES[s.a] && (lvl > 3 || !s.deep) && want(HOMES[s.a][1])), used.song, s => s.id, s => suits(home.era, s, LEVEL[lvl].fame)), [town, land, lat, lon, born] = HOMES[song.a];
    return { type: 'mic', song, place: `${town}, ${land.replace('United States', 'USA').replace('United Kingdom', 'UK')}`, born, at: [lat, lon] };
  },
  goose() { return { type: 'goose' }; },
  piano() { return { type: 'piano', drop: [1, 2, 3].map(() => +rnd(3, 14).toFixed(2)) }; },   // when each one falls. Every moment's as likely as any other, so there's no knowing
  egg({ lvl }) { return { type: 'egg', eggs: shuf([rnd(2, 2.7), rnd(2.7, 3.5), rnd(3.5, 4.4)]).map(t => +t.toFixed(2)), see: [0, .5, .42, .36, .3, .24][lvl] }; },   // see: how much of the fall you get to watch
  rain({ lvl }) { const [a, b] = [0, [8, 14], [11, 19], [15, 26], [20, 34], [26, 44]][lvl], l = shuf(RAIN).slice(0, lvl < 3 ? 3 : 4); return { type: 'rain', of: l.map(x => x[0]), many: l[0][1], n: Math.round(rnd(a, b)), rest: [0, .5, .7, .9, 1.1, 1.3][lvl], fall: [0, 2.8, 2.5, 2.2, 1.9, 1.6][lvl], seed: Math.random() * 1e9 | 0 }; },
  face({ lvl }, home, here) { const l = shuf(here), n = [0, [6, 9, 12, 16, 20], [9, 12, 16, 20, 25], [12, 16, 20, 25, 30], [16, 20, 25, 30, 36], [20, 25, 30, 36, 42]][lvl]; return { type: 'face', boards: n.map((n, i) => ({ n, at: Math.random() * n | 0, f: l[i % l.length].face, who: l[i % l.length].name })) }; },
};
DEAL.eye = ({ lvl }) => {
  const any = (a, b, step, not) => { let x; do x = Math.round(rnd(a, b) / step) * step; while (not.some(n => Math.abs(x - n) < 4)); return x; }, up = rnd(.62, .88), y0 = rnd(.12, .42), wall = lvl > 4, end = wall ? 2 - rnd(.3, .86) : rnd(.5, .94), left = Math.random() < .5;
  const cut = lvl > 1 ? null : pick([[1 / 3, 'a third'], [1 / 4, 'a quarter'], [1 / 5, 'a fifth'], [2 / 3, 'two thirds'], [3 / 4, 'three quarters'], [2 / 5, 'two fifths']]), pc = any(10, 90, lvl > 2 ? 1 : 5, [50]), part = cut ? cut[0] : pc / 100, right = Math.random() < .5;
  return { type: 'eye', T: [
    { k: 'dots', n: Math.round(rnd(...[0, [18, 34], [28, 52], [40, 75], [45, 90], [55, 110]][lvl])), seed: Math.random() * 1e9 | 0, move: +(lvl > 4) },
    { k: 'goose', y0, up, end, wall: +wall, flip: +left, land: +(left ? 1 - (wall ? 2 - end : end) : wall ? 2 - end : end).toFixed(3), T: rnd(1.6, 2.1), see: [0, .66, .6, .54, .5, .46][lvl], trail: +(lvl < 4) },
    { k: 'pizza', deg: any(30, 330, [0, 15, 10, 5, 1, 1][lvl], [90, 180, 270]), from: lvl > 3 ? Math.round(rnd(20, 340)) : 0 },
    { k: 'beat', gap: +rnd(...[0, [.5, .65], [.46, .72], [.42, .8], [.4, .9], [.36, 1]][lvl]).toFixed(3) },
    { k: 'chop', at: +(right ? 1 - part : part).toFixed(3), say: cut ? cut[1] : pc + '%', right: +right, long: rnd(.62, .86), tilt: lvl > 3 ? pick([-1, 1]) * rnd(8, 20) : 0 },
  ] };
};
const RAIN = [['🍌', 'bananas'], ['🦆', 'ducks'], ['🧦', 'socks'], ['🍩', 'doughnuts'], ['🐟', 'fish'], ['🎈', 'balloons'], ['🥕', 'carrots'], ['🍕', 'slices of pizza'], ['🌵', 'cactuses'], ['👑', 'crowns']];
// 'mini' gets swapped for a minigame. They all come out once before any comes out again
const PLAN = { quick: ['beat', 'mini', 'pin', 'mini', 'penny', 'mini', 'jaw', 'mic'], full: ['beat', 'mini', 'pin', 'penny', 'mini', 'beat', 'jaw', 'mini', 'penny', 'pin', 'mini', 'beat', 'jaw', 'mini', 'mic'] };

// ---------- typing your answer in ----------
// Type a bit of the title or the singer and it finds the rest. It copes with bad spelling
const flat = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/['’‘.]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const same = (a, b) => plain(String(a)) === plain(String(b));
let shelf; const shelves = () => shelf ||= {
  beat: SONGS.map(s => ({ t: s.t, s: s.a, f: s.f, k: flat(s.t), w: flat(s.t).split(' '), x: flat(s.a).split(' ') })),
  penny: [...new Set(PENNY.flatMap(p => p.opts))].map(t => ({ t, s: '', f: 1, k: flat(t), w: flat(t).split(' '), x: [] })),
};
function slips(a, b, max) {   // is a within this many slips of the start of b?
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) r[j] = Math.min(row[j] + 1, r[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = r; }
  return Math.min(...row.slice(Math.max(0, a.length - max))) <= max;
}
function look(type, q, n = 5) {
  const k = flat(q), t = k.split(' ').filter(Boolean); if (k.length < 2) return [];
  const go = (hit, spare) => { const l = []; for (const e of shelves()[type]) { let sc = e.f, off = 0; for (const w of t) { if (e.w.some(x => hit(w, x))) sc += 14; else if (e.x.some(x => hit(w, x))) sc += 6; else if (++off > spare) { sc = -1; break; } } if (sc > 0) l.push([sc - off * 9 + (e.k === k ? 90 : e.k.startsWith(k) ? 40 : 0), e]); } return l; };
  const memo = {}, near = (w, x) => (memo[w + ' ' + x] ??= w.length > 2 ? (x[0] === w[0] || w.length > 4 && (x[1] === w[1] || x[1] === w[0] || x[0] === w[1])) && slips(w, x, w.length > 6 ? 2 : 1) : x.startsWith(w));
  let l = go((w, x) => x.startsWith(w), 0); if (!l.length) l = go(near, 0); if (!l.length && t.length > 2) l = go(near, 1);   // spelt right, then nearly right, then nearly right with a word that's just wrong
  const seen = new Set(); return l.sort((a, b) => b[0] - a[0]).map(x => x[1]).filter(e => { const id = e.k + '|' + e.s; return !seen.has(id) && seen.add(id); }).slice(0, n);
}

// ---------- how the computer players think, for practising on your own ----------
const SEE = [.3, .52, .72, .88, 1];
function knows(p, q, lvl) {
  let k = q.type === 'jaw' ? .5 : q.type === 'penny' ? p.penny : p.pin;
  if (q.type === 'beat') k = clamp(.1 + .9 * rings(p.era, q.song), .12, .95);
  if (q.type !== 'jaw') k -= (lvl - 2) * .06;
  k += gauss() * .16; if (q.victim === p.id) k *= .5;
  return clamp(k, .05, .98);
}
function think(p, q, lvl) {   // naming: a list of goes, each with when and whether they're right. Anything else: when they lock in, and where
  const k = knows(p, q, lvl);
  if (q.opts) { const l = []; for (let s = 0; s < 4; s++) { const c = k * SEE[s] + gauss() * .07; if (c < rnd(.4, .62)) continue; const ok = Math.random() < clamp(c * 1.2, .3, .95); l.push({ s, t: rnd(.2, .8), ok }); if (ok) return l; } l.push({ s: 4, t: rnd(.25, .8), ok: Math.random() < .25 + k * .7 }); return l; }
  const t = rnd(.25, .9); if (q.at) return { t, at: away(q.at, Math.min(15000, Math.exp(Math.log(150 + 5600 * (1 - clamp(k * 1.05, .1, .97)) ** 1.6) + gauss() * .75)), rnd(0, 6.28)) };
  return { t, guess: 10 ** clamp(Math.log10(q.v) + gauss() * .55 * (q.victim === p.id ? 1.4 : 1), ...q.gap) };
}
const BOTS = [{ id: 'nan', name: 'Nan', face: 'curls', era: 1965, pin: .6, penny: .72 }, { id: 'dad', name: 'Dad', face: 'beard', era: 1990, pin: .62, penny: .6 }, { id: 'mum', name: 'Mum', face: 'bob', era: 1993, pin: .6, penny: .62 }, { id: 'kid', name: 'Kid', face: 'cap', era: 2028, pin: .42, penny: .36 }];
const YOUNG = () => new Date().getFullYear() + 1;   // era is the year you turned 14, or will do. Anyone who hasn't yet can have a head start

// four letters, easy to shout across a room, easy to spell, and only one way to spell them
const WORDS = 'BABY BALL BARN BATH BELL BELT BIKE BIRD BOAT BOLD BOOK BOOT BOWL BURP BUSY BUZZ CAFE CAKE CALF CARD CAVE CHAT CHEF CHEW CHIN CHIP CITY COAT COLA COLD COMB COOK CORK CORN CRAB CUBE CURL CURE DART DESK DICE DISC DISH DIVE DOCK DODO DOOR DRUM DUCK DUNE DUST EASY EGGS FARM FAST FERN FILM FISH FIVE FLAG FOAM FOOT FORK FROG FUZZ GAME GIFT GLUE GOAL GOAT GOLD GOLF GONG GOOP GRIN HAND HARP HATS HAWK HERO HILL HOOK HOPS HUGE HUGS JADE JAZZ JOKE JUDO JUMP KEYS KICK KIND KING KITE KIWI LAKE LAMP LAVA LAZY LEAF LEGS LIME LION LOAF LOUD LUCK LYNX MARS MILK MINT MOON MOSS MOTH NAIL NAPS NECK NEST NEWT NINE NODS OATS OGRE OPAL ORCA PALM PARK PIES PINE PINK PLAY PLUM POET POLO POND PONY POOL PUMA QUIZ RACE RAFT RAKE REEF RICE ROCK ROPE RUBY SALT SAND SEED SHED SHIN SHIP SHOE SHOP SILK SING SINK SKIP SLOW SLUG SNAP SNOW SOAP SOCK SOFA SOFT SONG SOUP SPIN SPUD STAR STEW SWAN SWIM TACO TAPE TART TAXI TENT TINY TOAD TOFU TOWN TRAM TREE TUBA TUNA TUNE TWIN VEST VINE WAND WARM WASP WILD WIND WINK WISH WOLF WORM YAWN YELL YETI YOGA YOYO ZERO ZOOM'.split(' ');
