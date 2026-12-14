// «Гайки и болты»: правила, решатель и создание уровней. Без работы с экраном.
//
// Болт — это массив цветов снизу вверх, например [0, 2, 2] (сверху две гайки цвета 2).
// Ход: все гайки одного цвета сверху переезжают на другой болт, если он пуст
// или сверху у него тот же цвет, — сколько поместится.

const CAP = 4; // гаек на одном болте

const LEVELS = {
  easy:   { label: "Лёгкая",  colors: 4, empty: 2 },
  medium: { label: "Средняя", colors: 6, empty: 2 },
  hard:   { label: "Трудная", colors: 9, empty: 2 },
};
const MAX_EXTRA = 2; // сколько дополнительных болтов можно добавить в одном уровне

function topRun(bolt) {
  if (!bolt.length) return 0;
  const c = bolt[bolt.length - 1];
  let n = 0;
  for (let i = bolt.length - 1; i >= 0 && bolt[i] === c; i--) n++;
  return n;
}

// Сколько гаек переедет с from на to (0 — ход невозможен).
function movable(bolts, from, to) {
  if (from === to) return 0;
  const a = bolts[from], b = bolts[to];
  if (!a.length || b.length >= CAP) return 0;
  if (b.length && b[b.length - 1] !== a[a.length - 1]) return 0;
  return Math.min(topRun(a), CAP - b.length);
}

function applyMove(bolts, from, to) {
  const n = movable(bolts, from, to);
  const next = bolts.map((b) => b.slice());
  for (let i = 0; i < n; i++) next[to].push(next[from].pop());
  return next;
}

const isDone = (b) => b.length === 0 || (b.length === CAP && b.every((x) => x === b[0]));
function isSolved(bolts) {
  return bolts.every(isDone);
}

function hasAnyMove(bolts) {
  for (let i = 0; i < bolts.length; i++)
    for (let j = 0; j < bolts.length; j++) if (movable(bolts, i, j)) return true;
  return false;
}

// Ходы, которые стоит пробовать (без бессмысленных), лучшие — первыми.
function usefulMoves(bolts) {
  const merges = [], toEmpty = [];
  let firstEmpty = -1;
  for (let j = 0; j < bolts.length; j++) if (!bolts[j].length) { firstEmpty = j; break; }
  for (let i = 0; i < bolts.length; i++) {
    const a = bolts[i];
    if (!a.length || isDone(a)) continue;
    const uniform = topRun(a) === a.length;
    for (let j = 0; j < bolts.length; j++) {
      if (!movable(bolts, i, j)) continue;
      if (!bolts[j].length) {
        // На пустой болт: только на первый пустой и только если болт не однородный.
        if (j === firstEmpty && !uniform) toEmpty.push([i, j]);
      } else {
        const n = movable(bolts, i, j);
        // Выше ценим ходы, которые переносят всю верхнюю группу.
        merges.push([i, j, n === topRun(a) ? 0 : 1]);
      }
    }
  }
  merges.sort((x, y) => x[2] - y[2]);
  return merges.map(([i, j]) => [i, j]).concat(toEmpty);
}

const stateKey = (bolts) => bolts.map((b) => b.join("")).sort().join("|");

// Ищет решение. Возвращает { path: [[from, to], ...] } или null; aborted — если не успел.
// avoid — позиции, где уже были (для подсказки: не советовать ход назад).
function solve(bolts, limit = 200000, avoid = []) {
  const seen = new Set(avoid.map(stateKey));
  seen.delete(stateKey(bolts));
  const path = [];
  let nodes = 0, aborted = false;
  function dfs(st) {
    if (isSolved(st)) return true;
    if (++nodes > limit) { aborted = true; return false; }
    const k = stateKey(st);
    if (seen.has(k)) return false;
    seen.add(k);
    for (const [i, j] of usefulMoves(st)) {
      path.push([i, j]);
      if (dfs(applyMove(st, i, j))) return true;
      if (aborted) return false;
      path.pop();
    }
    return false;
  }
  const ok = dfs(bolts);
  return { path: ok ? path : null, aborted, nodes };
}

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Новый уровень: перемешанные гайки, обязательно решаемый.
function generateLevel(levelKey, rng = Math.random) {
  const { colors, empty } = LEVELS[levelKey];
  for (let attempt = 0; attempt < 200; attempt++) {
    const nuts = shuffle(Array.from({ length: colors * CAP }, (_, i) => i % colors), rng);
    const bolts = [];
    for (let c = 0; c < colors; c++) bolts.push(nuts.slice(c * CAP, c * CAP + CAP));
    for (let e = 0; e < empty; e++) bolts.push([]);
    // Не даём готовых болтов и слишком длинных одноцветных групп в начале.
    if (bolts.some((b) => b.length && topRun(b) >= 3)) continue;
    if (bolts.some((b) => b.length === CAP && b.every((x) => x === b[0]))) continue;
    const res = solve(bolts);
    if (res.path) return bolts;
  }
  throw new Error("could not generate a level");
}

if (typeof module !== "undefined") {
  module.exports = { CAP, LEVELS, MAX_EXTRA, topRun, movable, applyMove, isSolved, hasAnyMove, usefulMoves, solve, generateLevel, stateKey };
}
