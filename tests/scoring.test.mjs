// checks the scoring is fair: a better answer can never get fewer points, whenever anybody locked in. run: node scoring.test.mjs
import { readFileSync } from 'node:fs';
const base = readFileSync(new URL('../src/base.js', import.meta.url), 'utf8'), rules = readFileSync(new URL('../src/rules.js', import.meta.url), 'utf8'), grab = (src, from, to) => src.slice(src.indexOf(from), src.indexOf(to));
const { judge, needed, NUM } = new Function('const list=a=>a.join(" and "),money=String;' + grab(rules, 'const NUM =', '// level on points?') + 'return {judge,needed,NUM}')();
let bad = 0; const ok = (name, yes) => { console.log(yes ? 'ok  ' : 'FAIL', name); if (!yes) bad++; }, rnd = n => Math.random() * n | 0;
let worse = 0, ties = 0, minus = 0;
for (let k = 0; k < 100000; k++) {
  const L = Array.from({ length: 2 + rnd(11) }, (_, i) => ({ p: 'p' + i, s: rnd(5), err: Math.random() < .1 ? 190 : Math.round(Math.exp(Math.random() * 9.6)) })), d = judge({}, L);
  for (const a of L) { if (d[a.p] < 0) minus++; for (const b of L) if (a.err < b.err ? d[a.p] < d[b.p] || d[a.p] === d[b.p] && d[a.p] : a.err === b.err && d[a.p] !== d[b.p]) a.err === b.err ? ties++ : worse++; }
}
ok('closer always gets more', !worse); ok('the same answer gets the same points', !ties); ok('nobody loses points', !minus);
const one = judge({}, [{ p: 'far', s: 2, err: 720 }, { p: 'near', s: 2, err: 190 }]); ok('190 km beats 720 km', one.near === 500 && one.far === 400);
const two = judge({}, [{ p: 'blind', s: 0, err: 10000 }, { p: 'late', s: 4, err: 300 }]); ok('a blind guess straight away never beats a good one at the last second', two.late > two.blind);
const three = judge({ opts: [] }, [{ p: 'a', s: 0, ok: false }, { p: 'b', s: 4, ok: true }]); ok('wrong at 500 gets nothing, right at 100 gets 100', three.a === 0 && three.b === 100);
const P = [900, 700, 100].map((score, i) => ({ name: 'abc'[i], score })); ok('it tells you what you need', /Come 1st and you’ve won/.test(needed(P, P[0])) && /come 1st, with a 3rd/.test(needed(P, P[1])));
process.exit(bad ? 1 : 0);
