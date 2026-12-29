// checks every smash and every eye test marks people fairly. build first, then run: node answers.test.mjs
import { readFileSync } from 'node:fs';
const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), js = page.slice(page.lastIndexOf('<script>') + 8), upto = js.slice(0, js.indexOf('class Host'));
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} }; globalThis.location = { search: '?mute' }; globalThis.document = { documentElement: { style: {} }, body: {}, querySelector: () => ({ style: {}, classList: { toggle() {} } }), querySelectorAll: () => [], addEventListener() {} }; globalThis.Audio = class { play() { return Promise.resolve(); } }; globalThis.window = globalThis; globalThis.addEventListener = () => {};
const { MASH, smashed, EYES, eyeMark, eyeOut, eyeGuess, eyeDeal, blanks, SONGS, BYID, PENNY, DEAL, judge, STARTS, PICS } = new Function(upto + ';return {MASH,smashed,EYES,eyeMark,eyeOut,eyeGuess,eyeDeal,blanks,SONGS,BYID,PENNY,DEAL,judge,STARTS,PICS}')();
let bad = 0; const ok = (name, l) => { l = l === true ? [] : l || ['no']; console.log(l.length ? 'FAIL' : 'ok  ', name, l.length ? `${l.length}: ${l.slice(0, 8).join('  /  ')}` : ''); if (l.length) bad++; }, plain = t => t.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '');
// Double Drop
ok('typing a smash exactly gets it', MASH.filter(q => smashed(q.a, q) !== 1).map(q => q.a));
ok('so does typing it with no capitals or punctuation', MASH.filter(q => smashed(plain(q.a), q) !== 1).map(q => q.a));
ok('and with a letter missing', MASH.filter(q => { const a = plain(q.a), i = a.length >> 1; return a.length > 7 && smashed(a.slice(0, i) + a.slice(i + 1), q) !== 1; }).map(q => q.a));
ok('and typing both halves out in full', MASH.filter(q => smashed(q.h.join(' '), q) !== 1).map(q => q.a));
const TYPOS = { 'ies as ys': t => t.replace(/ies\b/g, 'ys'), 'y as ie': t => t.replace(/y\b/g, 'ie'), 'double letters once': t => t.replace(/([b-df-hj-np-tv-z])\1/g, '$1'), 'you as u': t => t.replace(/\byou\b/g, 'u').replace(/\byou.?re\b|\byour\b/g, 'ur'), 'to as 2': t => t.replace(/\bto\b/g, '2'), 'and as &': t => t.replace(/\band\b/g, '&'), 'ing as in': t => t.replace(/ing\b/g, 'in'), 'night as nite': t => t.replace(/ight/g, 'ite'), 'ie and ei swapped': t => t.replace(/ie|ei/, m => m === 'ie' ? 'ei' : 'ie'), 'ck as k': t => t.replace(/ck/g, 'k'), 'no spaces': t => t.replace(/ /g, ''), 'two letters swapped': t => { const i = t.length >> 1; return t.length > 11 ? t.slice(0, i) + t[i + 1] + t[i] + t.slice(i + 2) : t; } };
for (const [k, f] of Object.entries(TYPOS)) ok('and with ' + k, MASH.filter(q => smashed(f(q.a.toLowerCase()), q) !== 1).map(q => `${f(q.a.toLowerCase())}`));
const by = {}; for (const q of MASH) for (const h of q.h) (by[h.toLowerCase()] ||= new Set()).add(q);
ok('the ones that share a song never get mixed up', MASH.flatMap(q => q.h.flatMap(h => [...by[h.toLowerCase()]]).filter(x => x.a.toLowerCase() !== q.a.toLowerCase() && smashed(x.a, q) === 1).map(x => `${x.a} for ${q.a}`)));
ok('only one half never gets it', MASH.flatMap(q => q.h.filter(h => smashed(h, q) === 1).map(h => `${h} for ${q.a}`)));
ok('a different smash never gets it', MASH.flatMap((q, i) => [1, 7, 50, 311].map(k => MASH[(i + k) % MASH.length]).filter(x => x.a.toLowerCase() !== q.a.toLowerCase() && smashed(x.a, q) === 1).map(x => `${x.a} for ${q.a}`)));
ok('no smash twice', [...new Set(MASH.map(q => q.a.toLowerCase()).filter((a, i, l) => l.indexOf(a) !== i))]);
// Eye Drop
const all = Object.entries(EYES), odd = [];
for (const [k, E] of all) for (let lvl = 1; lvl < 6; lvl++) for (let n = 0; n < 150; n++) {
  const t = { k, ...E.make(lvl) }, b = E.best(t), m = eyeMark(t, b); if (m < 99) odd.push(`${k} ${lvl}: the right answer gets ${m}`); if (eyeMark(t, null) !== 0) odd.push(k + ' gives marks for nothing'); if (JSON.stringify(t).length > 900) odd.push(k + ' is too big to send');
  if ([b].flat().some(x => !Number.isFinite(x))) odd.push(k + ' has no answer'); const secs = E.secs(t); if (!(secs > 4 && secs < 34)) odd.push(`${k} ${lvl} takes ${secs}`); if (['hide', 'mirror', 'blob'].includes(k) && b.some(x => x < 6 || x > 94)) odd.push(`${k} is off the edge at ${b}`);
  let last = 101; for (const off of [0, .5, 1, 2, 3]) { const g = k === 'cake' ? null : Array.isArray(b) ? [b[0] + off * E.tol, b[1]] : b + off * E.tol * (E.rel ? b : 1), x = g === null ? last : eyeMark(t, g); if (x > last) odd.push(k + ' marks a worse answer higher'); last = x; }
}
ok('all 18 eye tests can be done, and closer always gets more', [...new Set(odd)]); ok('there are 18 of them', all.length === 18 ? true : [all.length]);
ok('five different sorts each time', Array.from({ length: 200 }, () => new Set(eyeDeal(3).map(t => EYES[t.k].sort)).size).every(n => n === 5));
// Penny Drop, and the rest of the data
ok('the blanks never give the answer away', PENNY.flatMap(q => [0, 1, 2, 3].filter(s => blanks(q.opts[0], s) === q.opts[0]).map(s => `${q.opts[0]} at ${s}`)));
ok('every song in a smash or an intro is one of ours', [...MASH.flatMap(q => q.id), ...STARTS.map(s => s.id)].filter(id => !BYID[id])); ok('five clues and four answers each', PENNY.filter(q => q.clues.length !== 5 || new Set(q.opts).size !== 4 || !q.cat).map(q => q.opts[0])); ok('six answers to every picture', PICS.filter(p => new Set(p.opts).size !== 6).map(p => p.key));
// Needle Drop pays the same for every tune
const d = judge({ each: 200 }, [{ p: 'a', won: 3 }, { p: 'b', won: 0 }, { p: 'c', won: 2 }]); ok('200 a tune', d.a === 600 && d.b === 0 && d.c === 400);
console.log(`${MASH.length} smashes, ${all.length} eye tests, ${PENNY.length} Penny Drop questions, ${STARTS.length} intros, ${PICS.length} pictures`); process.exit(bad ? 1 : 0);
