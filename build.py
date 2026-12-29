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
    h, *clues = b.strip().split("\n"); t, *opts = [x.strip() for x in h.split(" | ")]
    if len(opts) != 4 or len(clues) != 5 or t not in "123": bad.append(b); continue
    trivia.append(dict(t=int(t), opts=opts, clues=clues, key=opts[0]))
sizes = []
for l in lines("sizes.txt"):
    p = [x.strip() for x in l.split(" | ")]
    if len(p) != 5 or p[2] not in ("kg", "m"): bad.append(l); continue
    sizes.append(dict(emo=p[0], ask=p[1], u=p[2], v=float(p[3]), fact=p[4]))
assert not bad, bad
songs = json.loads(read("songs.json"))
data = f"""const PLACES = {js(places)};
const PENNY = {js(trivia)};
const JAW = {js(sizes)};
// the songs: year since 1900, title, artist, Apple's number for it, how big it was then (1 to 9), niche or not, then two digits: how much it's still played, and how well it's lasted next to others from back then
const SONGS = {js(songs["rows"])}.split('\\n').map(r => {{ const [y, t, a, id, f, deep, e] = r.split('\\t'); return {{ y: 1900 + +y, t, a, id: parseInt(id, 36), f: +f, deep: deep === '1', e: +e[0], l: +e[1] }}; }});
const HOMES = {js(songs["home"])};   // where singers are from: town, country, map position, born there or got together there"""

rem = lambda m: m[0] if float(m[1]) < 4 else f"{float(m[1]) / 16:g}rem"   # so everything scales together
css = re.sub(r"(?<![\w.#-])(\d*\.?\d+)px", rem, read("style.css"))
css = re.sub(r"-(\d*\.?\d+)px", lambda m: m[0] if float(m[1]) < 4 else f"-{float(m[1]) / 16:g}rem", css)
code = "\n".join(read(n) for n in ("base.js", "net.js", "rules.js", "host.js", "mini.js", "view.js"))
page = read("page.html").replace("/*CSS*/", css).replace("/*JS*/", data + "\n\n" + code)
(here / "index.html").write_text(page)
print(f"index.html: {len(page.encode()) // 1024} KB, {len(songs['rows'].splitlines())} songs, {len(places)} places, {len(trivia)} trivia, {len(sizes)} sizes")
