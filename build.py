#!/usr/bin/env python3
"""Puts everything in src/ together into one page, index.html. Run it after changing anything: python3 build.py"""
import json, re, subprocess
from pathlib import Path
here = Path(__file__).parent; src = here / "src"; read = lambda n: (src / n).read_text()
js = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
lines = lambda n: [l for l in read(n).split("\n")[1:] if l.strip()]
bad = []

places = []
for l in lines("places.txt"):
    p = [x.strip() for x in l.split(" | ")]
    if len(p) != 8: bad.append(l); continue
    fx, fy = map(float, p[4].split()); places.append(dict(t=int(p[0]), file=p[1], lat=float(p[2]), lon=float(p[3]), fx=fx, fy=fy, name=p[5], fact=p[6], by=p[7], key=p[5]))
trivia = []
for b in re.split(r"\n\s*\n", read("trivia.txt").split("\n", 1)[1].strip()):
    h, *clues = b.strip().split("\n"); t, cat, *opts = [x.strip() for x in h.split(" | ")]
    if len(opts) != 4 or len(clues) != 5 or t not in "123": bad.append(b); continue
    trivia.append(dict(t=int(t), cat=cat, opts=opts, clues=clues, key=opts[0]))
sizes = []
for l in lines("sizes.txt"):
    p = [x.strip() for x in l.split(" | ")]
    if len(p) != 5 or p[2] not in ("kg", "m"): bad.append(l); continue
    sizes.append(dict(emo=p[0], ask=p[1], u=p[2], v=float(p[3]), fact=p[4]))
songs = json.loads(read("songs.json")); known = {r.split("\t")[3] for r in songs["rows"].split("\n")}
def shared(a, b):   # what two halves of a smash have in common: whole words if they can be, or just letters
    A, B = a.split(), b.split(); n = lambda w: re.sub(r"[^\w]", "", w.lower()); x, y = n(a), n(b)
    words = next((" ".join(B[:k]) for k in range(min(len(A), len(B)), 0, -1) if [n(w) for w in A[-k:]] == [n(w) for w in B[:k]]), "")
    return words or next((y[:k] for k in range(min(len(x), len(y)), 1, -1) if x.endswith(y[:k])), "")
smashes, odd = [], []
for l in lines("smashes.txt"):
    p = [x.strip() for x in l.split(" | ")]; link = len(p) == 7 and shared(p[3], p[6])
    if link is False or p[1] not in known or p[4] not in known: bad.append(l); continue
    if not link: odd.append(l)
    smashes.append("\t".join([p[0], p[1], p[2], p[3], p[4], p[5], p[6], link]))
starts = []
for l in lines("intros.txt"):   # song | where to start playing | when the first word is
    i, a, b = [x.strip() for x in l.split(" | ")][:3]
    if i not in known or float(b) - float(a) < 5: bad.append(l); continue
    starts.append(f"{i} {a} {b}")
pics = []
for l in lines("pictures.txt"):
    p = [x.strip() for x in l.split(" | ")]
    if len(p) != 11 or len(set(p[3:9])) != 6: bad.append(l); continue
    fx, fy = map(float, p[2].replace("%", "").split()); pics.append(dict(t=int(p[0]), file=p[1], fx=fx, fy=fy, opts=p[3:9], fact=p[9], by=p[10], key=p[3]))
assert not bad, bad
if odd: print(len(odd), "smashes share nothing I can spot, so they get no hint about it:", *odd[:12], sep="\n  ")
data = f"""const PLACES = {js(places)};
const PENNY = {js(trivia)};
const JAW = {js(sizes)};
const PICS = {js(pics)};
// the songs: year since 1900, title, artist, Apple's number for it, how big it was then (1 to 9), niche or not, then two digits: how much it's still played, and how well it's lasted next to others from back then
const SONGS = {js(songs["rows"])}.split('\\n').map(r => {{ const [y, t, a, id, f, deep, e] = r.split('\\t'); return {{ y: 1900 + +y, t, a, id: parseInt(id, 36), f: +f, deep: deep === '1', e: +e[0], l: +e[1] }}; }});
// two songs that make one phrase: the phrase, then for each song Apple's number for it, title or singer, and that half of it, then the bit they share
const MASH = {js(chr(10).join(smashes))}.split('\\n').map(r => {{ const [a, i, j, k, l, m, n, link] = r.split('\\t'); return {{ a, id: [parseInt(i, 36), parseInt(l, 36)], k: [j, m], h: [k, n], link }}; }});
// songs with a good long intro: where to start, and when the singing does, in seconds
const STARTS = {js(chr(10).join(starts))}.split('\\n').map(r => {{ const [i, a, b] = r.split(' '); return {{ id: parseInt(i, 36), from: +a, word: +b }}; }});
const HOMES = {js(songs["home"])};   // where singers are from: town, country, map position, born there or got together there"""

rem = lambda m: m[0] if float(m[1]) < 4 else f"{float(m[1]) / 16:g}rem"   # so everything scales together
css = re.sub(r"(?<![\w.#-])(\d*\.?\d+)px", rem, read("style.css"))
css = re.sub(r"-(\d*\.?\d+)px", lambda m: m[0] if float(m[1]) < 4 else f"-{float(m[1]) / 16:g}rem", css)
code = "\n".join(read(n) for n in ("base.js", "net.js", "rules.js", "eyes.js", "host.js", "mini.js", "view.js"))
page = read("page.html").replace("/*CSS*/", css).replace("/*JS*/", data + "\n\n" + code)
(here / "index.html").write_text(page)
print(f"index.html: {len(page.encode()) // 1024} KB, {len(songs['rows'].splitlines())} songs, {len(places)} places, {len(trivia)} trivia, {len(sizes)} sizes, {len(smashes)} smashes, {len(starts)} intros, {len(pics)} pictures")
