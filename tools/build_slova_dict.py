"""Builds the word list for «Слова из слова» from OpenRussian.org's nouns.csv.

Source: https://github.com/Badestrand/russian-dictionary (nouns.csv), CC BY-SA 4.0.
Usage:  python3 tools/build_slova_dict.py path/to/nouns.csv slova/dict.js

Rows in nouns.csv are ordered by frequency for roughly the first 13,000 words.
The first COMMON_RANK clean words become "everyday" words (the puzzle targets);
all other clean nouns are accepted as bonus words.
"""
import csv, re, sys
from collections import Counter

COMMON_RANK = 8000

# Crude, vulgar and offensive words are never accepted or shown.
BLOCK_PARTS = """хуй хуё хуе хуя пизд бля ебл ебан ёбан ебат ёбар мудак мудил мудозв жоп говн дерьм срак
ссык ссан пидор пидар педик педераст шлюх гандон гондон залуп дроч сучк сучар сучон мраз гнид ублюд
шалав потаскух проститут минет сперм пенис вагин клитор презерват оргазм мастурб педофил нацист фашист""".split()
BLOCK_WORDS = set("""сука манда хер херня жид жидовка хохол хохлушка чурка чучмек хач негр негритянка москаль
кацап пиндос нацмен урод уродина дебил идиот идиотка кретин придурок тупица сволочь тварь падла быдло лох
чмо шваль трепло задница""".split())

def clean_word(row):
    w = row["bare"].strip()
    if not re.fullmatch(r"[а-яё]+", w) or len(w) < 3:
        return None                                  # proper nouns, hyphens, short words
    if row["indeclinable"] == "":
        return None                                  # abbreviations like тэк, мкад, юнеско
    if re.match(r"\s*[A-Z]{2,}\b", row["translations_en"] or ""):
        return None                                  # нато = NATO, etc.
    w = w.replace("ё", "е")
    if w in BLOCK_WORDS or any(p.replace("ё", "е") in w for p in BLOCK_PARTS):
        return None
    return w

def main(src, out):
    rows = list(csv.DictReader(open(src, encoding="utf-8"), delimiter="\t"))
    seen, ordered = set(), []
    for row in rows:
        w = clean_word(row)
        if w and w not in seen:
            seen.add(w); ordered.append(w)
    common, rare = ordered[:COMMON_RANK], sorted(ordered[COMMON_RANK:])
    with open(out, "w", encoding="utf-8") as f:
        f.write("// Словарь для «Слова из слова». Создан скриптом tools/build_slova_dict.py\n")
        f.write("// из данных OpenRussian.org (CC BY-SA 4.0). Не редактируйте вручную.\n")
        f.write(f"// DICT_COMMON — {len(common)} частых слов (их нужно искать), DICT_RARE — {len(rare)} редких (бонусные).\n")
        f.write('const DICT_COMMON = "' + " ".join(common) + '";\n')
        f.write('const DICT_RARE = "' + " ".join(rare) + '";\n')
    print(f"common {len(common)}, rare {len(rare)}, blocked or skipped {len(rows) - len(ordered)}")

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
