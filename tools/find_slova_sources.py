"""Lists candidate long words for «Слова из слова» with how many words hide inside them.
Usage: python3 tools/find_slova_sources.py slova/dict.js [min_common]"""
import re, sys
from collections import Counter

def load(path):
    s = open(path, encoding="utf-8").read()
    get = lambda name: re.search(name + r' = "([^"]*)"', s).group(1).split()
    return get("DICT_COMMON"), get("DICT_RARE")

def inside(word, source_counter):
    c = Counter(word)
    return all(source_counter[ch] >= n for ch, n in c.items())

def candidates(common, rare, min_common=25):
    out = []
    for rank, src in enumerate(common):
        if not 9 <= len(src) <= 12: continue
        sc = Counter(src)
        com = [w for w in common if w != src and len(w) <= len(src) and inside(w, sc)]
        if len(com) < min_common: continue
        bon = [w for w in rare if len(w) <= len(src) and inside(w, sc)]
        out.append((src, rank, len(com), len(bon)))
    return out

if __name__ == "__main__":
    common, rare = load(sys.argv[1])
    res = candidates(common, rare, int(sys.argv[2]) if len(sys.argv) > 2 else 25)
    for src, rank, nc, nb in sorted(res, key=lambda x: x[1]):
        print(f"{src} {rank} {nc} {nb}")
