// ---------- how hard it is ----------
// clip: seconds of music at each step. fame: which songs come up (over 0 likes famous ones, under 0 likes obscure ones). deep: how often a song's a niche one
// zoom: how far in the photo is. near: this many km off always counts as right. names: 3 everything's named on the map, 2 countries only, 1 borders only, 0 just land and sea
// wall: how wide the gap is on the slider, in powers of ten. exact: this close always counts as right. tier: how often easy, hard and evil questions come up
// buzz: how many steps the options stay hidden for
const LEVEL = [null,
  { name: 'Easy', say: 'Long clips, massive hits, loads of help.', clip: [2, 4, 7, 11, 15], fame: 3, deep: 0, zoom: [5, 3, 2, 1.4, 1], near: 400, names: 3, wall: [9, 4.2, 2.8, 1.7, 1], exact: .4, tier: [1, 0, 0], buzz: 0 },
  { name: 'Normal', say: 'Hard to start with, fine by the end.', clip: [1, 2, 4, 7, 12], fame: 1.6, deep: .2, zoom: [8, 4.6, 2.8, 1.65, 1], near: 250, names: 3, wall: [9, 5.4, 3.6, 2.3, 1.3], exact: .25, tier: [.8, .2, 0], buzz: 0 },
  { name: 'Hard', say: 'Shorter clips, tighter zooms, tougher trivia.', clip: [.7, 1.5, 3, 6, 10], fame: .6, deep: .3, zoom: [11, 7, 4.2, 2.4, 1.3], near: 150, names: 2, wall: [9, 6.4, 4.8, 3.4, 2.2], exact: .15, tier: [.2, .6, .2], buzz: 0 },
  { name: 'Cracked', say: 'The options stay hidden at first. No names on the map.', clip: [.5, 1, 2, 4, 7], fame: 0, deep: .4, zoom: [13, 9, 5.5, 3.2, 1.8], near: 75, names: 1, wall: [9, 7, 5.8, 4.6, 3.4], exact: .1, tier: [0, .5, .5], buzz: 2 },
  { name: 'Evil', say: 'A third of a second of music. No options till you buzz. No borders.', clip: [.3, .6, 1.2, 2.5, 5], fame: -.8, deep: .6, zoom: [16, 11, 7, 4.4, 2.6], near: 25, names: 0, wall: [9, 7.6, 6.8, 5.8, 4.6], exact: .05, tier: [0, .1, .9], buzz: 5 },
];
const NUM = [500, 400, 300, 200, 100], nums = q => q.deep ? NUM.map(n => n * 2) : NUM;
const ROUND = {
  beat: { name: 'Beat Drop', how: l => l.buzz ? 'Name the song. Buzz when you know it, then pick it out. You don’t see the options till then.' : `Name the song. You get ${l.clip[0] < 1 ? 'less than a second' : l.clip[0] === 1 ? 'one second' : 'a couple of seconds'} to start with, then a bit more after every drop.` },
  pin: { name: 'Pin Drop', how: l => `Where is this? The photo zooms out after every drop. The closest half win what they went in at and the rest lose it. Get within ${l.near} km and you can’t lose.` },
  penny: { name: 'Penny Drop', how: l => l.buzz ? 'Who or what am I? The clues get easier. Buzz when the penny drops, then pick it out.' : 'Who or what am I? The clues get easier after every drop. Lock in when the penny does.' },
  jaw: { name: 'Jaw Drop', how: () => 'How big is it, or how heavy? Nobody knows these. The closest half win what they went in at and the rest lose it.' },
  mic: { name: 'Mic Drop', how: () => 'Last one, and you decide what it’s worth. Hear a song, then pin where they’re from.' },
};
const THINK = { pin: [12, 8, 8, 8, 10], penny: [8, 7, 7, 7, 9], jaw: [10, 7, 7, 7, 9], mic: [8, 8, 8, 8, 8] };
const secs = (q, lvl) => q.type === 'beat' ? LEVEL[lvl].clip.map((c, i) => Math.max(5, c + (i > 3 ? 2 : 3.5))) : THINK[q.type];
const RANGE = { kg: [-1.3, 7], m: [-1.7, 5] };   // powers of ten: 50 g to 10,000 tonnes, 2 cm to 100 km
function walls(v, u, W) {   // the gap you can guess in after each drop, always with the answer inside
  const [a, b] = RANGE[u], x = Math.log10(v), w = [[a, b]]; W = W.map(n => Math.min(n, b - a));
  let lo = x, hi = x;
  for (let s = 4; s > 0; s--) { const l0 = Math.max(a, hi - W[s]), l1 = Math.min(lo, b - W[s]); lo = s === 4 ? clamp(x - W[s] * rnd(.2, .8), l0, l1) : rnd(l0, l1); hi = lo + W[s]; w[s] = [lo, hi]; }
  return w;
}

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
const plain = t => t.toLowerCase().replace(/\(.*?\)|[^a-z0-9]/g, '');
const fame = (s, k) => k < 0 ? (10 - s.f) ** -k : s.f ** k;
const around = (y, deep, gap, min) => { let l; do l = SONGS.filter(s => s.deep === deep && Math.abs(s.y - y) <= gap); while (l.length < min && gap++ < 40); return l; };
const DEAL = {
  beat({ lvl, mix }, home) {
    const L = LEVEL[lvl], deep = mix === 'deep' || mix === 'mix' && Math.random() < L.deep, f = s => fame(s, L.fame);
    const song = fresh(around(Math.min(home.era, LAST), deep, 2, 30), used.song, s => s.id, f), o = [song], near = shuf(around(song.y, deep, 1, 24)), add = s => { if (o.length < 4 && !o.some(x => plain(x.t) === plain(s.t))) o.push(s); };
    if (lvl > 2) shuf(SONGS.filter(s => s.a === song.a && s !== song && Math.abs(s.y - song.y) < 8)).slice(0, lvl > 4 ? 2 : 1).forEach(add);   // on the harder levels, one of the wrong ones is by the same singer
    for (const s of near.sort((a, b) => f(b) * Math.random() - f(a) * Math.random())) if (!o.some(x => x.a === s.a)) add(s);
    const tag = deep ? `Deep cut, ${song.y}. Double points` : home.era > LAST ? `From ${song.y}, so it’s ${home.name}’s turf` : `From ${home.name}’s teens`;
    return { type: 'beat', song: { id: song.id, t: song.t, a: song.a, y: song.y }, deep, tag, a: song.t, opts: shuf(o).map(s => s.t), who: Object.fromEntries(o.map(s => [s.t, s.a])), clip: L.clip };
  },
  pin({ lvl }) { const x = tiered(PLACES, used.place, LEVEL[lvl].tier); return { type: 'pin', file: x.file, at: [x.lat, x.lon], fx: x.fx, fy: x.fy, place: x.name, fact: x.fact, by: x.by, wide: lvl > 2 ? 1920 : 1280 }; },
  penny({ lvl }) { const x = tiered(PENNY, used.penny, LEVEL[lvl].tier); return { type: 'penny', a: x.opts[0], opts: shuf(x.opts), clues: x.clues }; },
  jaw({ lvl }) { const x = fresh(JAW, used.jaw, x => x.ask); return { type: 'jaw', emo: x.emo, ask: x.ask, u: x.u, v: x.v, fact: x.fact, walls: walls(x.v, x.u, LEVEL[lvl].wall) }; },
  mic({ lvl }) {   // a third from round here, a fifth from America, and the rest from anywhere
    const r = Math.random(), near = c => /United Kingdom|Ireland/.test(c), us = c => c === 'United States', want = r < .33 ? near : r < .53 ? us : c => !near(c) && !us(c), least = [0, 8, 6, 4, 2, 0][lvl];
    const song = fresh(SONGS.filter(s => HOMES[s.a] && s.f > least && (lvl > 3 || !s.deep) && want(HOMES[s.a][1])), used.song, s => s.id), [town, land, lat, lon, born] = HOMES[song.a];
    return { type: 'mic', song: { id: song.id, t: song.t, a: song.a, y: song.y }, place: `${town}, ${land.replace('United States', 'USA').replace('United Kingdom', 'UK')}`, born, at: [lat, lon] };
  },
};
const PLAN = { quick: ['beat', 'beat', 'pin', 'penny', 'jaw', 'mic'], full: ['beat', 'beat', 'beat', 'pin', 'pin', 'penny', 'penny', 'jaw', 'jaw', 'mic'] };

// ---------- who gets what ----------
// right wins the number and wrong loses it. On maps and sizes, the closest half win (rounded up) and the rest lose, but nobody loses for being bang on
function judge(q, L, lvl) {
  const d = {}, lost = l => -(l.risk ?? l.stake); if (q.opts) for (const l of L) d[l.p] = l.pick === q.a ? l.stake : lost(l);
  else { const n = L.length, h = n + 1 >> 1; for (const l of L) {
    const better = L.filter(x => x.err < l.err - 1e-9).length, worse = L.filter(x => x.err > l.err + 1e-9).length;   // people who tie get treated the same, so a tie across the middle is worth nothing
    l.bang = q.at ? l.err <= LEVEL[lvl].near : l.err <= Math.log10(1 + LEVEL[lvl].exact); d[l.p] = n - worse <= h || l.bang ? l.stake : better >= h ? lost(l) : 0;
  } }
  return d;
}
// what you can win on the last one: play it safe, go halves, or enough to win the whole thing. You can't lose more than you've got, or 400 if you've got less than that
const risk = (n, mine) => Math.min(n, Math.max(400, mine));
function stakes(mine, all) { const top = Math.max(...all), high = Math.max(400, mine, mine < top ? top - mine + 50 : 0), r = n => Math.round(n / 50) * 50, o = [200, Math.max(250, r(high / 2)), Math.max(300, r(high))]; if (risk(o[1], mine) === risk(o[2], mine)) o.splice(1, 1); return o; }
// level on points? The closer pin on the last question takes it. If there's nothing between them it's a draw
const offBy = (near, p) => near?.[p.id] ?? 1e9, ranked = (P, near) => [...P].sort((a, b) => b.score - a.score || offBy(near, a) - offBy(near, b)), champs = (r, near) => r.filter(p => p.score === r[0].score && offBy(near, p) === offBy(near, r[0]));
const need = voters => Math.max(2, Math.ceil(voters / 2));   // how many have to spot the Rat to catch them

// ---------- how the computer players think, for practising on your own ----------
const SEE = [.3, .52, .72, .88, 1], NERVE = [.66, .62, .58, .54, .32];
function knows(p, q, lvl) {
  let k = q.type === 'jaw' ? .5 : q.type === 'penny' ? p.penny : p.pin;
  if (q.type === 'beat') k = p.era > 2024 ? clamp(.92 - (2018 - q.song.y) * .017, .15, .92) : clamp(.97 - Math.abs(q.song.y - p.era) * .024, .15, .95);
  if (q.deep) k *= .55; if (q.type !== 'jaw') k -= (lvl - 2) * .06;
  k += gauss() * .16; if (q.victim === p.id) k *= .5;
  return clamp(k, .05, .98);
}
function think(p, q, lvl, bet) {   // comes back with when they lock in, and what they say. null means they bottle it
  const k = knows(p, q, lvl), me = { t: rnd(.25, .92) }; let c = .5, s = 0;
  if (q.type === 'jaw') s = pick([0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 4]);
  else if (q.type === 'mic') { s = pick([1, 1, 2, 2, 3]); c = clamp(k * 1.05, .1, .97); }
  else { for (; s < 5; s++) { c = clamp(k * 1.12 * SEE[s] + .08 + gauss() * .05, .25, .97); if (c > NERVE[s]) break; } if (s > 4) return null; }
  me.s = s; if (bet) me.stake = bet;
  if (q.opts) me.pick = Math.random() < c ? q.a : pick(q.opts.filter(o => o !== q.a));
  else if (q.at) me.at = away(q.at, Math.min(15000, Math.exp(Math.log(150 + 5600 * (1 - c) ** 1.6) + gauss() * .75)), rnd(0, 6.28));
  else { const w = q.walls[s]; me.guess = 10 ** clamp(Math.log10(q.v) + gauss() * [1.2, 1, .8, .6, .4][s], w[0], w[1]); }
  return me;
}
const BOTS = [{ id: 'nan', name: 'Nan', face: 'curls', era: 1965, pin: .6, penny: .72 }, { id: 'dad', name: 'Dad', face: 'beard', era: 1990, pin: .62, penny: .6 }, { id: 'mum', name: 'Mum', face: 'bob', era: 1993, pin: .6, penny: .62 }, { id: 'kid', name: 'Kid', face: 'cap', era: 2028, pin: .42, penny: .36 }];
const YOUNG = () => new Date().getFullYear() + 1;   // era is the year you turned 14, or will do. Anyone who hasn't yet can have a head start

// four letters, easy to shout across a room, easy to spell, and only one way to spell them
const WORDS = 'BABY BALL BARN BATH BELL BELT BIKE BIRD BOAT BOLD BOOK BOOT BOWL BURP BUSY BUZZ CAFE CAKE CALF CARD CAVE CHAT CHEF CHEW CHIN CHIP CITY COAT COLA COLD COMB COOK CORK CORN CRAB CUBE CURL CURE DART DESK DICE DISC DISH DIVE DOCK DODO DOOR DRUM DUCK DUNE DUST EASY EGGS FARM FAST FERN FILM FISH FIVE FLAG FOAM FOOT FORK FROG FUZZ GAME GIFT GLUE GOAL GOAT GOLD GOLF GONG GOOP GRIN HAND HARP HATS HAWK HERO HILL HOOK HOPS HUGE HUGS JADE JAZZ JOKE JUDO JUMP KEYS KICK KIND KING KITE KIWI LAKE LAMP LAVA LAZY LEAF LEGS LIME LION LOAF LOUD LUCK LYNX MARS MILK MINT MOON MOSS MOTH NAIL NAPS NECK NEST NEWT NINE NODS OATS OGRE OPAL ORCA PALM PARK PIES PINE PINK PLAY PLUM POET POLO POND PONY POOL PUMA QUIZ RACE RAFT RAKE REEF RICE ROCK ROPE RUBY SALT SAND SEED SHED SHIN SHIP SHOE SHOP SILK SING SINK SKIP SLOW SLUG SNAP SNOW SOAP SOCK SOFA SOFT SONG SOUP SPIN SPUD STAR STEW SWAN SWIM TACO TAPE TART TAXI TENT TINY TOAD TOFU TOWN TRAM TREE TUBA TUNA TUNE TWIN VEST VINE WAND WARM WASP WILD WIND WINK WISH WOLF WORM YAWN YELL YETI YOGA YOYO ZERO ZOOM'.split(' ');
