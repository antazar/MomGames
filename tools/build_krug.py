"""Builds the levels for «Словокруг» (letters in a circle + a small crossword).

Source: OpenRussian.org data (CC BY-SA 4.0), the same csv files as build_slova.py.

Usage:
  python3 tools/build_krug.py <folder with the csv files> krug            writes krug/levels.js
  python3 tools/build_krug.py <folder with the csv files> krug --review   prints the answers instead

Word meanings are our own, in tools/krug_meanings.txt (lemma = meaning). A word is used as an
answer only if its dictionary form has a meaning there, except in --review mode.
tools/krug_skip.txt lists answers we don't want (odd forms, gloomy words).
"""
import csv, json, math, os, random, re, sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(__file__))
from build_slova import FORM_COLUMNS, blocked, entry_ok, forms_of, norm

HERE = os.path.dirname(os.path.abspath(__file__))
# Only lemmas at least this frequent can be answers.
EVERYDAY = {"nouns": 6500, "verbs": 1300, "adjectives": 700, "others": 600}

# key, letters in the circle, levels, answers (min..max), grid limit, share of inflected forms
SETTINGS = [
    ("easy",     5, 80, (5, 6),   7, 0.34),
    ("medium",   6, 80, (7, 9),   8, 0.40),
    ("hard",     7, 80, (9, 11),  9, 0.45),
    ("veryhard", 8, 80, (10, 13), 9, 0.50),
]

def read_list(name):
    p = os.path.join(HERE, name)
    if not os.path.exists(p): return []
    return [l.strip() for l in open(p, encoding="utf-8") if l.strip() and not l.startswith("#")]

def load(folder):
    """form -> [(rank, kind, lemma)], and the set of every real form."""
    forms, every, accents = defaultdict(list), set(), {}
    for kind in ["nouns", "adjectives", "verbs", "others"]:
        rank = 0
        for row in csv.DictReader(open(os.path.join(folder, kind + ".csv"), encoding="utf-8"), delimiter="\t"):
            if not entry_ok(row, kind): continue
            bare = row["bare"].strip(); lemma = norm(bare); fs = forms_of(row, kind)
            if blocked(lemma) or any(blocked(f) for f in fs): continue
            for w in {lemma, *fs}:
                if len(w) >= 3: every.add(w)
            rank += 1
            if rank <= EVERYDAY[kind]:
                accents.setdefault((lemma, kind), row["accented"].strip() or bare)
                if kind == "adjectives":   # no superlatives or short forms as answers
                    fs = [f for col in FORM_COLUMNS[kind] if col.startswith("decl_")
                          for f in forms_of({col: row.get(col)}, "adjectives")]
                if kind == "nouns" and row.get("sg_only") == "1":
                    fs = [f for col in FORM_COLUMNS[kind] if col.startswith("sg_") for f in forms_of({col: row.get(col)}, "nouns")]
                for w in sorted({lemma, *fs}):   # sorted: the same levels on every run
                    if 3 <= len(w) <= 8: forms[w].append((rank / EVERYDAY[kind], kind, lemma))
    for w in forms: forms[w].sort()
    return forms, every, accents

# ---------- crossword layout ----------

def try_layout(words, limit, want, rng):
    """Places words one by one so that each crosses the ones already there."""
    cells, placed = {}, []
    def fits(w, r, c, d):
        dr, dc = (0, 1) if d == 0 else (1, 0)
        if (r - dr, c - dc) in cells or (r + dr * len(w), c + dc * len(w)) in cells: return 0
        cross = 0
        for i, ch in enumerate(w):
            p = (r + dr * i, c + dc * i)
            if p in cells:
                if cells[p] != ch: return 0
                cross += 1
            elif (p[0] + dc, p[1] + dr) in cells or (p[0] - dc, p[1] - dr) in cells: return 0
        return cross if cross < len(w) else 0
    def put(w, r, c, d):
        dr, dc = (0, 1) if d == 0 else (1, 0)
        for i, ch in enumerate(w): cells[(r + dr * i, c + dc * i)] = ch
        placed.append((w, r, c, d))
    put(words[0], 0, 0, rng.randint(0, 1))
    queue, misses = list(words[1:]), 0
    while queue and len(placed) < want and misses < len(queue):
        w = queue.pop(0); best = None
        rs = [p[0] for p in cells]; cs = [p[1] for p in cells]
        r0, r1, c0, c1 = min(rs), max(rs), min(cs), max(cs)
        seen = set()
        for (r, c), ch in cells.items():
            for i, x in enumerate(w):
                if x != ch: continue
                for d in (0, 1):
                    R, C = (r, c - i) if d == 0 else (r - i, c)
                    if (R, C, d) in seen: continue
                    seen.add((R, C, d))
                    h = max(r1, R + (len(w) - 1) * d) - min(r0, R) + 1
                    wd = max(c1, C + (len(w) - 1) * (1 - d)) - min(c0, C) + 1
                    if h > limit or wd > limit: continue
                    k = fits(w, R, C, d)
                    if not k: continue
                    s = k * 6 - h * wd * 0.12 - abs(h - wd) * 0.5 + rng.random()
                    if best is None or s > best[0]: best = (s, R, C, d)
        if best: put(w, *best[1:]); misses = 0
        else: queue.append(w); misses += 1
    r0 = min(p[0] for p in cells); c0 = min(p[1] for p in cells)
    h = max(p[0] for p in cells) - r0 + 1; wd = max(p[1] for p in cells) - c0 + 1
    crossings = sum(len(w) for w, *_ in placed) - len(cells)
    return [(w, r - r0, c - c0, d) for w, r, c, d in placed], h, wd, crossings

def choose_words(src, cand, forms, hi, share, rng, used):
    """The whole-circle word plus a mix of everyday words that fit, not too many forms of one word."""
    out, lemmas, inflected = [src], Counter([forms[src][0][2]]), 0
    def weight(w):
        rank, _, lemma = forms[w][0]
        return rank + used[lemma] * 0.07 + used[w] * 0.25 + rng.random() * 0.7 - (0.12 * len(w)) + (0.35 if w != lemma else 0)
    for w in sorted((w for w in cand if w != src), key=weight):
        lemma = forms[w][0][2]
        if lemmas[lemma] >= 1 and not (lemmas[lemma] == 1 and rng.random() < 0.15): continue
        if w != lemma:
            if inflected + 1 > share * hi: continue
            inflected += 1
        lemmas[lemma] += 1; out.append(w)
        if len(out) >= hi + 5: break
    return out

def build_levels(forms, rng):
    words = [(w, Counter(w)) for w in forms]
    used, all_levels = Counter(), {}
    for key, n, count, (lo, hi), limit, share in SETTINGS:
        srcs, seen = [], set()
        for w in forms:
            k = "".join(sorted(w))
            if len(w) == n and w == forms[w][0][2] and k not in seen:   # the long word is in its dictionary form
                sc = Counter(w)
                cand = [x for x, xc in words if len(x) <= n and all(sc[c] >= m for c, m in xc.items())]
                if len({forms[x][0][2] for x in cand}) >= hi: seen.add(k); srcs.append((w, cand))
        rng.shuffle(srcs)
        levels = []
        for src, cand in srcs:
            if len(levels) >= count * 1.6: break
            best = None
            for _ in range(60):
                ws = choose_words(src, cand, forms, hi, share, rng, used)
                head, rest = ws[0], ws[1:]
                rest.sort(key=lambda w: -len(w) + rng.random() * 2)
                lay, h, wd, cr = try_layout([head] + rest, limit, hi, rng)
                if len(lay) < lo: continue
                score = len(lay) * 4 + cr * 2 - h * wd * 0.15 - abs(h - wd)
                if best is None or score > best[0]: best = (score, lay, h, wd)
            if not best: continue
            for w, *_ in best[1]: used[w] += 1; used[forms[w][0][2]] += 1
            avg = sum(forms[w][0][0] + (0.4 if w != forms[w][0][2] else 0) for w, *_ in best[1]) / len(best[1])
            levels.append((avg, src, best[1], best[2], best[3]))
        # The easiest levels (most common words) are kept and come first, lightly shuffled.
        levels.sort(key=lambda l: l[0]); levels = levels[:count]
        out = []
        for i in range(0, len(levels), 8):
            band = levels[i:i + 8]; rng.shuffle(band); out += band
        all_levels[key] = out
        print(f"{key}: {len(srcs)} possible circles, {len(out)} levels, "
              f"{min(len(l[2]) for l in out)}-{max(len(l[2]) for l in out)} words, "
              f"grids up to {max(l[3] for l in out)}x{max(l[4] for l in out)}", file=sys.stderr)
    return all_levels

def main():
    folder, out_dir, review = sys.argv[1], sys.argv[2], "--review" in sys.argv
    forms, every, accents = load(folder)
    skip = {norm(w) for w in read_list("krug_skip.txt")}
    meanings = {}
    for l in read_list("krug_meanings.txt"):
        k, v = l.split("=", 1); meanings[norm(k.strip())] = v.strip()
    for w in list(forms):
        e = [x for x in forms[w] if x[2] not in skip and (review or x[2] in meanings)]
        if w in skip or not e: del forms[w]
        else: forms[w] = e
    levels = build_levels(forms, random.Random(11))
    answers = {w for ls in levels.values() for l in ls for w, *_ in l[2]}
    lemmas = Counter(forms[w][0][2] for ls in levels.values() for l in ls for w, *_ in l[2])
    print(f"{len(answers)} different answers from {len(lemmas)} words", file=sys.stderr)
    if review:
        by = defaultdict(set)
        for w in answers: by[forms[w][0][2]].add(w)
        for l in sorted(by): print(l, *sorted(by[l] - {l}))
        return
    write(out_dir, levels, forms, every, accents, meanings, answers)

def write(out_dir, levels, forms, every, accents, meanings, answers):
    circles = [Counter(l[1]) for ls in levels.values() for l in ls]
    sets = [set(c) for c in circles]
    def fits(w):
        s, c = set(w), Counter(w)
        return any(s <= ss and all(cc[x] >= m for x, m in c.items()) for ss, cc in zip(sets, circles))
    bonus = sorted(w for w in every if len(w) <= 8 and fits(w))
    info, used_lemmas = {}, {}
    for w in sorted(answers):
        ls = [w] if w in meanings else []   # «очки» are first of all glasses, not points
        for _, kind, lemma in forms[w]:
            if lemma not in ls: ls.append(lemma)
        info[w] = ls[:2]
        for l in ls[:2]: used_lemmas[l] = meanings[l]
    with open(os.path.join(out_dir, "levels.js"), "w", encoding="utf-8") as f:
        f.write("// Уровни «Словокруга». Создано скриптом tools/build_krug.py\n"
                "// из данных OpenRussian.org (CC BY-SA 4.0). Не редактируйте вручную.\n"
                "// Уровень: буквы круга|высота|ширина|слово,строка,столбец,направление (0 — вправо, 1 — вниз);…\n")
        f.write("const KRUG_LEVELS = {\n")
        for k, ls in levels.items():
            f.write(f"  {k}: [\n")
            for _, src, lay, h, wd in ls:
                f.write('    "' + f"{src}|{h}|{wd}|" + ";".join(f"{w},{r},{c},{d}" for w, r, c, d in lay) + '",\n')
            f.write("  ],\n")
        f.write("};\n")
        f.write("// Ответ -> словарная форма (если отличается или их две).\n")
        f.write("const KRUG_FORMS = " + json.dumps({w: "/".join(l) for w, l in info.items() if l != [w]}, ensure_ascii=False, separators=(",", ":")) + ";\n")
        f.write("// Толкования — наши собственные.\n")
        f.write("const KRUG_MEANINGS = " + json.dumps(used_lemmas, ensure_ascii=False, separators=(",", ":")) + ";\n")
        yo = {}
        for (lemma, _), a in accents.items():
            a = a.replace("'", "").split(",")[0].strip()
            if lemma in used_lemmas and "ё" in a and norm(a) == lemma: yo.setdefault(lemma, a)
        f.write("// Слова, которые правильно писать через «ё».\n")
        f.write("const KRUG_YO = " + json.dumps(yo, ensure_ascii=False, separators=(",", ":")) + ";\n")
        f.write(f"// Все {len(bonus)} настоящих слов и форм, которые складываются из букв какого-нибудь круга.\n")
        f.write('const KRUG_WORDS = "' + " ".join(bonus) + '";\n')
    print(f"levels.js: {os.path.getsize(os.path.join(out_dir, 'levels.js')) // 1024} KB, {len(bonus)} accepted words, {len(used_lemmas)} meanings", file=sys.stderr)

if __name__ == "__main__":
    main()
