"""Writes the root sw.js, which keeps «Мамины игры» and all its games on the phone.

Run after changing anything in any game:  python3 tools/build_app.py
The file list comes from each game's own sw.js; the version is a hash of the files,
so it changes by itself whenever something changed."""
import hashlib, json, posixpath, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GAMES = ["wordsearch", "slova", "bolts", "gems", "krug"]
files = ["./", "index.html", "home.css", "notes.js", "home.js", "manifest.webmanifest",
         "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png"]
for game in GAMES:
    text = (ROOT / game / "sw.js").read_text(encoding="utf-8")
    for f in re.findall(r'"([^"]+)"', re.search(r"const FILES = \[(.*?)\];", text, re.S)[1]):
        path = f"{game}/" if f == "./" else posixpath.normpath(f"{game}/{f}")
        if path not in files: files.append(path)

template = (ROOT / "tools" / "app_sw_template.js").read_text(encoding="utf-8")
digest = hashlib.sha256(template.encode())
for f in files:
    digest.update(f.encode())
    digest.update((ROOT / f / "index.html" if f.endswith("/") else ROOT / f).read_bytes())
version = "mom-" + digest.hexdigest()[:10]
listing = "\n".join(f"  {json.dumps(f)}," for f in files)
(ROOT / "sw.js").write_text(template.replace("%VERSION%", version).replace("%FILES%", listing), encoding="utf-8")
print(version, len(files), "files")
