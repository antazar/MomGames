// Генератор головоломок. Чистые функции, без работы с экраном.

const LEVELS = {
  easy:   { label: "Лёгкая",  size: 8,  count: 6 },
  medium: { label: "Средняя", size: 10, count: 9 },
  hard:   { label: "Трудная", size: 12, count: 12 },
};

// Направления [строка, столбец]: вправо, вниз, по диагонали вниз и вверх.
// Слова всегда читаются слева направо или сверху вниз, без «задом наперёд».
const DIRECTIONS = [[0, 1], [1, 0], [1, 1], [-1, 1]];

// Буквы для заполнения пустых клеток, примерно по частоте в русском языке.
const FILLER = "ооооооооооееееееееааааааааииииииининннннннтттттттсссссррррррвввввллллкккккммммддддпппуууяяяыыыьььзззбббгггчччйййхххжжшшююццщщээфф"
  .toUpperCase();

function normalizeWord(w) {
  return w.toUpperCase().replace(/Ё/g, "Е");
}

function wordsOf(theme) {
  return [...new Set(theme.words.trim().split(/\s+/).map(normalizeWord))];
}

function allWords(themes) {
  return [...new Set(themes.flatMap(wordsOf))];
}

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function placements(grid, word) {
  const n = grid.length;
  const found = [];
  for (const [dr, dc] of DIRECTIONS) {
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const er = r + dr * (word.length - 1);
        const ec = c + dc * (word.length - 1);
        if (er < 0 || er >= n || ec < 0 || ec >= n) continue;
        let ok = true;
        let overlap = 0;
        for (let i = 0; i < word.length; i++) {
          const cell = grid[r + dr * i][c + dc * i];
          if (cell === null) continue;
          if (cell !== word[i]) { ok = false; break; }
          overlap++;
        }
        if (ok && overlap < word.length) found.push({ r, c, dr, dc, overlap });
      }
    }
  }
  return found;
}

// Порядок, в котором пробуем слова: сначала ни разу не встречавшиеся,
// потом те, что были давно. Недавние слова идут в самый конец.
// lastUsed — { СЛОВО: номер головоломки, где оно было в последний раз }.
function wordOrder(usable, lastUsed, rng) {
  const fresh = shuffle(usable.filter((w) => !(w in lastUsed)), rng);
  const old = shuffle(usable.filter((w) => w in lastUsed), rng).sort((a, b) => lastUsed[a] - lastUsed[b]);
  return fresh.concat(old);
}

// Возвращает { size, grid: [строки], words: [{word, r, c, dr, dc}] }.
function generatePuzzle(pool, levelKey, rng = Math.random, lastUsed = {}) {
  const { size, count } = LEVELS[levelKey];
  const usable = pool.filter((w) => w.length >= 3 && w.length <= size);
  let best = null;

  for (let attempt = 0; attempt < 40; attempt++) {
    const grid = Array.from({ length: size }, () => Array(size).fill(null));
    const placed = [];
    for (const word of wordOrder(usable, lastUsed, rng)) {
      if (placed.length === count) break;
      // Не берём слова, которые прячутся внутри друг друга (СОК и СОКОЛ).
      if (placed.some((p) => p.word.includes(word) || word.includes(p.word))) continue;
      const options = placements(grid, word);
      if (!options.length) continue;
      // Иногда предпочитаем пересечения — так сетка выглядит интереснее.
      const crossing = options.filter((o) => o.overlap > 0);
      const pickFrom = crossing.length && rng() < 0.35 ? crossing : options;
      const { r, c, dr, dc } = pickFrom[Math.floor(rng() * pickFrom.length)];
      for (let i = 0; i < word.length; i++) grid[r + dr * i][c + dc * i] = word[i];
      placed.push({ word, r, c, dr, dc });
    }
    if (!best || placed.length > best.placed.length) best = { grid, placed };
    if (placed.length === count) break;
  }

  const grid = best.grid.map((row) =>
    row.map((ch) => ch ?? FILLER[Math.floor(rng() * FILLER.length)]).join("")
  );
  const words = best.placed.sort((a, b) => a.word.localeCompare(b.word, "ru"));
  return { size, grid, words };
}

if (typeof module !== "undefined") {
  module.exports = { LEVELS, DIRECTIONS, normalizeWord, wordsOf, allWords, generatePuzzle };
}
