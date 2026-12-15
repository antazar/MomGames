// Экран и управление игрой.

const STORAGE_KEY = "wordsearch-v1";
const COLORS = [
  "#7cc4a4", "#8fb8e8", "#f2a65a", "#c99be0", "#f28b8b", "#e6cf5c",
  "#6fc7d1", "#b5c95a", "#e89cc4", "#a4a4e8", "#d9a066", "#8ed18e",
];
const MIXED = -1;

const $ = (id) => document.getElementById(id);
const store = load();

function load() {
  try {
    return { level: "medium", solved: 0, current: null, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return { level: "medium", solved: 0, current: null };
  }
}
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

// «Мешок»: все элементы по разу в случайном порядке, потом новый круг.
// Последний элемент круга не повторяется первым в следующем.
function drawFromBag(name, count) {
  const bagKey = name + "Bag", lastKey = name + "Last";
  let bag = (store[bagKey] || []).filter((i) => i < count);
  if (!bag.length) {
    bag = Array.from({ length: count }, (_, i) => i);
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (count > 1 && bag[bag.length - 1] === store[lastKey]) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
  }
  const i = bag.pop();
  store[bagKey] = bag;
  store[lastKey] = i;
  return i;
}

// ---------- Фоновое фото ----------

function showPhoto() {
  const g = store.current;
  if (g && (g.photo == null || g.photo >= PHOTOS.length)) { g.photo = drawFromBag("photo", PHOTOS.length); save(); }
  const i = g ? g.photo : Math.floor(Math.random() * PHOTOS.length);
  $("bg").style.backgroundImage = `url("${PHOTOS[i]}")`;
}

// ---------- Меню ----------

function renderMenu() {
  $("solved").textContent = store.solved ? `Решено головоломок: ${store.solved}` : "";
  $("continue").hidden = !(store.current && !isComplete(store.current));

  const levels = $("levels");
  levels.innerHTML = "";
  for (const [key, lvl] of Object.entries(LEVELS)) {
    const b = document.createElement("button");
    b.className = "level" + (store.level === key ? " active" : "");
    b.innerHTML = `${lvl.label}<small>${lvl.size}×${lvl.size}</small>`;
    b.onclick = () => { store.level = key; save(); renderMenu(); };
    levels.append(b);
  }

  const themes = $("themes");
  themes.innerHTML = "";
  const addTheme = (emoji, name, onclick, special) => {
    const b = document.createElement("button");
    b.className = "theme" + (special ? " special" : "");
    b.innerHTML = `<span class="emoji">${emoji}</span><span>${name}</span>`;
    b.onclick = onclick;
    themes.append(b);
  };
  addTheme("🎲", "Случайная тема", () => startGame(Math.floor(Math.random() * THEMES.length)), true);
  addTheme("🔀", "Все слова вперемешку", () => startGame(MIXED), true);
  THEMES.forEach((t, i) => addTheme(t.icon, t.name, () => startGame(i)));
}

// ---------- Игра ----------

function startGame(themeIndex) {
  const pool = themeIndex === MIXED ? allWords(THEMES) : wordsOf(THEMES[themeIndex]);
  // Помним, в какой головоломке каждое слово было последний раз,
  // чтобы слова не повторялись, пока в теме есть другие.
  store.lastUsed = store.lastUsed || {};
  const puzzle = generatePuzzle(pool, store.level, Math.random, store.lastUsed);
  store.puzzleNo = (store.puzzleNo || 0) + 1;
  for (const w of puzzle.words) store.lastUsed[w.word] = store.puzzleNo;
  store.current = {
    themeIndex,
    title: themeIndex === MIXED ? "Вперемешку" : THEMES[themeIndex].name,
    size: puzzle.size,
    grid: puzzle.grid,
    words: puzzle.words.map((w) => ({ ...w, found: false })),
    marks: [], // найденные линии: {r1, c1, r2, c2, color}
    photo: drawFromBag("photo", PHOTOS.length),
  };
  save();
  showGame();
}

function isComplete(game) {
  return game.words.every((w) => w.found);
}

function showGame() {
  $("menu").hidden = true;
  $("win").hidden = true;
  $("game").hidden = false;
  if (history.state?.screen !== "game") history.pushState({ screen: "game" }, "");
  showPhoto();
  renderGame();
}

function showMenu() {
  $("game").hidden = true;
  $("win").hidden = true;
  $("menu").hidden = false;
  renderMenu();
  window.scrollTo(0, 0);
}

function goToMenu() {
  if (history.state?.screen === "game") history.back(); // вызовет showMenu через popstate
  else showMenu();
}

window.addEventListener("popstate", () => {
  if (history.state?.screen !== "game") showMenu();
});

function renderGame() {
  const g = store.current;
  $("theme-title").textContent = g.title;

  const cells = $("cells");
  cells.style.gridTemplateColumns = `repeat(${g.size}, 1fr)`;
  cells.innerHTML = "";
  g.grid.forEach((row) => {
    for (const ch of row) {
      const d = document.createElement("div");
      d.className = "cell";
      d.textContent = ch;
      cells.append(d);
    }
  });
  $("marks").setAttribute("viewBox", `0 0 ${g.size} ${g.size}`);
  sizeLetters();
  renderWords();
  drawMarks();
}

function sizeLetters() {
  const g = store.current;
  if (!g) return;
  const cellPx = $("cells").clientWidth / g.size;
  // На больших сетках клетки мельче, поэтому буквы занимают бо́льшую часть клетки.
  const fill = g.size >= 12 ? 0.74 : g.size >= 10 ? 0.66 : 0.6;
  $("cells").style.fontSize = `${Math.round(cellPx * fill)}px`;
}
window.addEventListener("resize", sizeLetters);

function renderWords() {
  const g = store.current;
  const list = $("word-list");
  list.innerHTML = "";
  g.words.forEach((w, i) => {
    const li = document.createElement("li");
    li.textContent = w.word;
    li.dataset.index = i;
    if (w.found) {
      li.className = "found";
      li.style.background = w.color;
    }
    list.append(li);
  });
  const done = g.words.filter((w) => w.found).length;
  $("progress").textContent = `Найдено ${done} из ${g.words.length}`;
}

// ---------- Рисование отметок ----------

const SVG_NS = "http://www.w3.org/2000/svg";

function line(r1, c1, r2, c2, cls, color) {
  const l = document.createElementNS(SVG_NS, "line");
  l.setAttribute("x1", c1 + 0.5);
  l.setAttribute("y1", r1 + 0.5);
  l.setAttribute("x2", c2 + 0.5);
  l.setAttribute("y2", r2 + 0.5);
  l.setAttribute("stroke-width", 0.78);
  l.setAttribute("class", cls);
  if (color) l.setAttribute("stroke", color);
  return l;
}

function drawMarks() {
  const svg = $("marks");
  svg.innerHTML = "";
  for (const m of store.current.marks) svg.append(line(m.r1, m.c1, m.r2, m.c2, "found", m.color));
  if (pending) {
    const dot = document.createElementNS(SVG_NS, "circle");
    dot.setAttribute("cx", pending.c + 0.5);
    dot.setAttribute("cy", pending.r + 0.5);
    dot.setAttribute("r", 0.39);
    dot.setAttribute("class", "pending");
    svg.append(dot);
  }
  if (drag) svg.append(line(drag.start.r, drag.start.c, drag.end.r, drag.end.c, "sel"));
}

function flashBad(a, b) {
  const l = line(a.r, a.c, b.r, b.c, "sel bad");
  $("marks").append(l);
  setTimeout(() => l.remove(), 350);
}

// ---------- Выделение пальцем ----------
// Можно провести пальцем от первой буквы до последней,
// или нажать на первую букву, а потом на последнюю.

let drag = null;    // {start, end, moved}
let pending = null; // первая буква при выборе двумя нажатиями

function cellAt(e) {
  const rect = $("cells").getBoundingClientRect();
  const n = store.current.size;
  const clamp = (v) => Math.max(0, Math.min(n - 1, v));
  return {
    r: clamp(Math.floor(((e.clientY - rect.top) / rect.height) * n)),
    c: clamp(Math.floor(((e.clientX - rect.left) / rect.width) * n)),
  };
}

// Выравниваем линию по ближайшему из 8 направлений.
function snap(start, cell) {
  const dr = cell.r - start.r;
  const dc = cell.c - start.c;
  if (!dr && !dc) return start;
  const oct = Math.round(Math.atan2(dr, dc) / (Math.PI / 4));
  const sr = Math.round(Math.sin((oct * Math.PI) / 4));
  const sc = Math.round(Math.cos((oct * Math.PI) / 4));
  const n = store.current.size;
  let len = Math.max(Math.abs(dr), Math.abs(dc));
  while (len > 0) {
    const r = start.r + sr * len;
    const c = start.c + sc * len;
    if (r >= 0 && r < n && c >= 0 && c < n) return { r, c };
    len--;
  }
  return start;
}

const same = (a, b) => a && b && a.r === b.r && a.c === b.c;

const board = $("board");

board.addEventListener("pointerdown", (e) => {
  if (!store.current || isComplete(store.current)) return;
  e.preventDefault();
  board.setPointerCapture(e.pointerId);
  const cell = cellAt(e);
  drag = { start: cell, end: cell, moved: false };
  drawMarks();
});

board.addEventListener("pointermove", (e) => {
  if (!drag) return;
  const end = snap(drag.start, cellAt(e));
  if (!same(end, drag.end)) {
    drag.end = end;
    if (!same(end, drag.start)) drag.moved = true;
    drawMarks();
  }
});

board.addEventListener("pointerup", () => {
  if (!drag) return;
  const { start, end, moved } = drag;
  drag = null;
  if (moved) {
    pending = null;
    if (!same(start, end)) tryWord(start, end);
  } else if (pending && !same(pending, start)) {
    const a = pending;
    pending = null;
    tryWord(a, snap(a, start));
  } else {
    pending = same(pending, start) ? null : start;
  }
  drawMarks();
});

board.addEventListener("pointercancel", () => {
  drag = null;
  drawMarks();
});

function lettersBetween(a, b) {
  const g = store.current;
  const sr = Math.sign(b.r - a.r);
  const sc = Math.sign(b.c - a.c);
  const len = Math.max(Math.abs(b.r - a.r), Math.abs(b.c - a.c));
  let s = "";
  for (let i = 0; i <= len; i++) s += g.grid[a.r + sr * i][a.c + sc * i];
  return s;
}

function tryWord(a, b) {
  const g = store.current;
  const s = lettersBetween(a, b);
  const rev = [...s].reverse().join("");
  const word = g.words.find((w) => !w.found && (w.word === s || w.word === rev));
  if (!word) {
    if (s.length > 2) flashBad(a, b);
    return;
  }
  const used = g.marks.length;
  word.found = true;
  word.color = COLORS[used % COLORS.length];
  g.marks.push({ r1: a.r, c1: a.c, r2: b.r, c2: b.c, color: word.color });
  if (navigator.vibrate) navigator.vibrate(30);
  Sound.play("wordFound", { n: used });
  save();
  renderWords();
  drawMarks();
  if (isComplete(g)) {
    store.solved++;
    $("win-message").textContent = MESSAGES[drawFromBag("message", MESSAGES.length)];
    $("win-emoji").textContent = WIN_EMOJI[Math.floor(Math.random() * WIN_EMOJI.length)];
    save();
    setTimeout(() => { $("win").hidden = false; Sound.win(); }, 600);
  }
}

// ---------- Подсказка ----------

$("hint").onclick = () => {
  const g = store.current;
  const left = g.words.map((w, i) => ({ w, i })).filter(({ w }) => !w.found);
  if (!left.length) return;
  const { w, i } = left[Math.floor(Math.random() * left.length)];
  const cell = $("cells").children[w.r * g.size + w.c];
  const chip = $("word-list").children[i];
  for (const el of [cell, chip]) {
    const cls = el === cell ? "hint" : "hinted";
    el.classList.remove(cls);
    void el.offsetWidth; // перезапуск анимации
    el.classList.add(cls);
  }
};

// ---------- Кнопки ----------

$("back").onclick = goToMenu;
$("continue").onclick = showGame;
$("next").onclick = () => startGame(store.current.themeIndex);
$("to-menu").onclick = goToMenu;

// ---------- Запуск ----------

Sound.init("wordsearch");

history.replaceState({ screen: "menu" }, "");
showPhoto();
renderMenu();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
