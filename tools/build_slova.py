"""Builds the dictionary and puzzle list for «Слова из слова».

Source: OpenRussian.org data, https://github.com/Badestrand/russian-dictionary (CC BY-SA 4.0):
nouns.csv, adjectives.csv, verbs.csv, others.csv. Rows are ordered by frequency (for the
first several thousand), and each row lists the word's forms.

Usage:
  python3 tools/build_slova.py <folder with the csv files> slova
      writes slova/dict.js and slova/puzzles.js
  python3 tools/build_slova.py <folder> --candidates
      lists long everyday nouns that hide many words (to pick new puzzle words)

Target words (DICT_COMMON) are everyday words in their dictionary form, plus everyday noun
plurals. Every other real form (красная, читал, котами, rarer words) is a bonus word
(DICT_RARE). Only words that fit inside at least one puzzle word are kept, which keeps the
file small enough for a phone.
"""
import csv, os, random, re, sys
from collections import Counter

# How many of the most frequent words of each kind count as "everyday".
COMMON = {"nouns": 8000, "adjectives": 2500, "verbs": 3000, "others": 1500}
PLURAL_TARGETS = 5000  # noun plurals count as targets only for this many most common nouns

FORM_COLUMNS = {
    "nouns": ["sg_nom", "sg_gen", "sg_dat", "sg_acc", "sg_inst", "sg_prep",
              "pl_nom", "pl_gen", "pl_dat", "pl_acc", "pl_inst", "pl_prep"],
    "adjectives": ["comparative", "superlative", "short_m", "short_f", "short_n", "short_pl"] +
                  [f"decl_{g}_{c}" for g in "m f n pl".split() for c in "nom gen dat acc inst prep".split()],
    "verbs": ["imperative_sg", "imperative_pl", "past_m", "past_f", "past_n", "past_pl",
              "presfut_sg1", "presfut_sg2", "presfut_sg3", "presfut_pl1", "presfut_pl2", "presfut_pl3"],
    "others": [],
}

# Crude, vulgar and offensive words: a whole entry is dropped if its dictionary form
# or any of its forms matches.
BLOCK_PARTS = """хуй хуё хуе хуя хуяр пизд бляд блят мудак мудил мудоз жоп говн дерьм срак срат срал засран
обосс ссык пидор пидар педераст шлюх гандон гондон залуп дроч сучк сучар сучон
мраз гнид ублюд шалав потаскух проститут минет сперм вагин клитор презерват оргазм мастурб
педофил нацист фашист трахат трахн трахал перде пердн пердун""".split()
BLOCK_WORDS = set("""сука суки суку сукой сукин манда хер херня херов жид жидовка жидовский хохол хохлушка
хохляцкий чурка чучмек хач негр негритянка москаль кацап пиндос нацмен урод уродина дебил идиот
идиотка кретин придурок тупица сволочь тварь падла быдло лох чмо шваль трепло задница
ссать пенис педик""".split())
# Verbs and nouns built on «еб/ёб» (with or without a prefix), but not words like «небо».
BLOCK_EB = re.compile(r"^(?:вы|за|на|по|у|от|до|раз|рас|про|пере|при|с|съ|подъ|въ|объ|изъ|о|недо)?[её]б(?![еоя])")

def norm(w):
    return w.replace("ё", "е")

def blocked(w):
    return (w in BLOCK_WORDS or any(p in w for p in (norm(x) for x in BLOCK_PARTS))
            or BLOCK_EB.match(w) is not None)

def forms_of(row, kind):
    out = []
    for col in FORM_COLUMNS[kind]:
        for f in (row.get(col) or "").replace("'", "").split(","):
            f = f.strip().lower()
            if re.fullmatch(r"[а-яё]+", f):
                out.append(norm(f))
    return out

def entry_ok(row, kind):
    w = row["bare"].strip()
    if not re.fullmatch(r"[а-яё]+", w):
        return False                        # proper names (capitalised), hyphenated words
    tr = (row.get("translations_en") or "").strip()
    if kind == "nouns" and row["indeclinable"] == "":
        return False                        # abbreviations like тэк, мкад
    if re.match(r"[A-Z]{2,}\b", tr):
        return False                        # нато = NATO
    if kind == "others" and (not tr or tr[0].isupper()):
        return False                        # surnames and names, unexplained junk
    return True

def load(folder):
    common, everything = {}, set()
    for kind in ["nouns", "adjectives", "verbs", "others"]:
        rows = list(csv.DictReader(open(os.path.join(folder, kind + ".csv"), encoding="utf-8"), delimiter="\t"))
        rank = 0
        for row in rows:
            if not entry_ok(row, kind):
                continue
            lemma = norm(row["bare"].strip())
            forms = forms_of(row, kind)
            if blocked(lemma) or any(blocked(f) for f in forms):
                continue
            words = {lemma, *forms}
            everything |= {w for w in words if len(w) >= 3}
            if rank < COMMON[kind]:
                target = {lemma}
                # Plurals are targets only for the most common nouns that really have a plural.
                if kind == "nouns" and row.get("pl_nom") and rank < PLURAL_TARGETS and row.get("sg_only") != "1":
                    target |= {f for f in forms_of({"pl_nom": row["pl_nom"]}, "nouns") if f}
                for w in target:
                    if len(w) >= 3 and w not in common:
                        common[w] = len(common)
            rank += 1
    return common, everything

def letters(w):
    return Counter(w)

def fits(word_counts, src_counts):
    return all(src_counts[ch] >= n for ch, n in word_counts.items())

def build(folder, out_dir):
    common, everything = load(folder)
    picked = [norm(l.strip()) for l in open(os.path.join(os.path.dirname(__file__), "slova_picked.txt"), encoding="utf-8")
              if l.strip() and not l.startswith("#")]
    sources = [(s, letters(s), set(s)) for s in picked]
    allowed = set().union(*(set(s) for s in picked))

    keep_common, keep_rare = [], []
    common_by_src = Counter()
    for w in sorted(everything, key=lambda w: common.get(w, 10**9)):
        if not set(w) <= allowed:
            continue
        wc = letters(w)
        hits = [s for s, sc, ss in sources if len(w) <= len(s) and w != s and set(w) <= ss and fits(wc, sc)]
        if not hits:
            continue
        if w in common:
            keep_common.append(w)
            for s in hits:
                common_by_src[s] += 1
        else:
            keep_rare.append(w)

    # Easier puzzles first (more hidden everyday words), shuffled within bands of 10.
    scored = sorted(((common_by_src[s], s) for s in picked), reverse=True)
    rng = random.Random(7)
    ordered = []
    for i in range(0, len(scored), 10):
        band = scored[i:i + 10]; rng.shuffle(band); ordered += band

    with open(os.path.join(out_dir, "dict.js"), "w", encoding="utf-8") as f:
        f.write("// Словарь для «Слова из слова». Создан скриптом tools/build_slova.py\n")
        f.write("// из данных OpenRussian.org (CC BY-SA 4.0). Не редактируйте вручную.\n")
        f.write("// Оставлены только слова, которые можно составить хотя бы из одного слова игры.\n")
        f.write(f"// DICT_COMMON — {len(keep_common)} частых слов в словарной форме (их нужно искать),\n")
        f.write(f"// DICT_RARE — {len(keep_rare)} остальных настоящих слов и форм (бонусные).\n")
        f.write('const DICT_COMMON = "' + " ".join(keep_common) + '";\n')
        f.write('const DICT_RARE = "' + " ".join(sorted(keep_rare)) + '";\n')
    with open(os.path.join(out_dir, "puzzles.js"), "w", encoding="utf-8") as f:
        f.write("// Длинные слова для «Слова из слова», от лёгких к трудным.\n")
        f.write("// Создано скриптом tools/build_slova.py из tools/slova_picked.txt.\n")
        f.write("// Число — сколько частых слов спрятано внутри.\n")
        f.write("const PUZZLES = [\n")
        for n, w in ordered:
            f.write(f'  "{w}", // {n}\n')
        f.write("];\n")
    print(f"all real words and forms: {len(everything)} (everyday: {len(common)})")
    print(f"kept, fitting some puzzle: {len(keep_common)} everyday + {len(keep_rare)} bonus = {len(keep_common) + len(keep_rare)}")
    print(f"hidden everyday words per puzzle: {scored[-1][0]}..{scored[0][0]}, median {scored[len(scored) // 2][0]}")

def candidates(folder):
    common, _ = load(folder)
    nouns = [w for w in common if 9 <= len(w) <= 12]
    words = list(common)
    for src in nouns:
        sc = letters(src)
        n = sum(1 for w in words if w != src and len(w) <= len(src) and fits(letters(w), sc))
        if n >= 40:
            print(src, n)

if __name__ == "__main__":
    if len(sys.argv) > 2 and sys.argv[2] == "--candidates":
        candidates(sys.argv[1])
    else:
        build(sys.argv[1], sys.argv[2])
