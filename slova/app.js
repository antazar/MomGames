// «Слова из слова»: составляйте короткие слова из букв длинного слова.

const STORAGE_KEY = "slova-v1";
const $ = (id) => document.getElementById(id);

const COMMON = DICT_COMMON.split(" ");      // частые слова — их нужно искать
const RARE = new Set(DICT_RARE.split(" ")); // редкие — засчитываются как бонусные

const store = load();

function load() {
  const empty = { passed: 0, levels: {} };
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
  } catch {
    return empty;
  }
}
function save() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

// «Мешок»: все элементы по разу в случайном порядке, потом новый круг.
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

// ---------- Слова внутри слова ----------

function letterCounts(w) {
  const c = {};
  for (const ch of w) c[ch] = (c[ch] || 0) + 1;
  return c;
}
function fitsInside(word, counts) {
  const c = {};
  for (const ch of word) {
    c[ch] = (c[ch] || 0) + 1;
    if (c[ch] > (counts[ch] || 0)) return false;
  }
  return true;
}

const answerCache = {};
function answers(i) {
  if (!answerCache[i]) {
    const src = PUZZLES[i];
    const counts = letterCounts(src);
    answerCache[i] = COMMON.filter((w) => w !== src && w.length <= src.length && fitsInside(w, counts));
  }
  return answerCache[i];
}

// Сколько слов нужно найти, чтобы пройти слово.
function target(i) {
  return Math.max(10, Math.min(20, Math.round(answers(i).length / 3)));
}

// Прогресс хранится по самому слову, а не по номеру: порядок слов может меняться.
function levelState(i) {
  const key = PUZZLES[i];
  if (!store.levels[key]) store.levels[key] = { found: [], bonus: [], passed: false, hint: null, photo: null };
  return store.levels[key];
}

// Первое ещё не пройденное слово.
function frontier() {
  for (let i = 0; i < PUZZLES.length; i++) if (!store.levels[PUZZLES[i]]?.passed) return i;
  return -1;
}

const up = (w) => w.toUpperCase();
function lettersWord(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "буква";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "буквы";
  return "букв";
}

// ---------- Фото ----------

function showPhoto(i) {
  let photo;
  if (i == null) photo = Math.floor(Math.random() * PHOTOS.length);
  else {
    const st = levelState(i);
    if (st.photo == null || st.photo >= PHOTOS.length) { st.photo = drawFromBag("photo", PHOTOS.length); save(); }
    photo = st.photo;
  }
  $("bg").style.backgroundImage = `url("${PHOTOS[photo]}")`;
}

// ---------- Меню ----------

function renderMenu() {
  const f = frontier();
  $("menu-progress").textContent = f === -1
    ? `Все ${PUZZLES.length} слов пройдены! 🏆`
    : `Пройдено слов: ${store.passed} из ${PUZZLES.length}`;
  $("play").textContent = f === -1 ? "▶ Играть" : `▶ Играть — слово ${f + 1}`;

  const list = $("levels");
  list.innerHTML = "";
  let any = false;
  for (let i = PUZZLES.length - 1; i >= 0; i--) {
    const st = store.levels[PUZZLES[i]];
    if (!st?.passed) continue;
    any = true;
    const b = document.createElement("button");
    b.className = "level";
    const done = st.found.length === answers(i).length;
    b.innerHTML = `<span class="num">${i + 1}.</span><span class="word">${up(PUZZLES[i])}</span>` +
      `<span class="count">${done ? "✓ все" : `${st.found.length} из ${answers(i).length}`}</span>`;
    b.onclick = () => openLevel(i);
    list.append(b);
  }
  $("levels-empty").hidden = any;
}

function showMenu() {
  $("game").hidden = true;
  $("win").hidden = true;
  $("menu").hidden = false;
  renderMenu();
  window.scrollTo(0, 0);
}

function goToMenu() {
  if (history.state?.screen === "game") history.back();
  else showMenu();
}

window.addEventListener("popstate", () => {
  if (history.state?.screen !== "game") showMenu();
});

// ---------- Игра ----------

let level = 0;
let picked = []; // номера нажатых плиток по порядку
let feedbackTimer = null;

function openLevel(i) {
  level = i;
  picked = [];
  levelState(i);
  save();
  $("menu").hidden = true;
  $("win").hidden = true;
  $("game").hidden = false;
  if (history.state?.screen !== "game") history.pushState({ screen: "game" }, "");
  showPhoto(i);
  $("feedback").textContent = "";
  renderTiles();
  renderGame();
}

function renderTiles() {
  const src = PUZZLES[level];
  const tiles = $("tiles");
  const cols = src.length <= 6 ? src.length : Math.ceil(src.length / 2);
  tiles.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
  tiles.innerHTML = "";
  [...src].forEach((ch, k) => {
    const b = document.createElement("button");
    b.className = "tile";
    b.textContent = up(ch);
    b.onclick = () => pick(k);
    tiles.append(b);
  });
}

function renderGame(newWord) {
  const st = levelState(level);
  const all = answers(level);
  const goal = target(level);
  $("level-title").textContent = up(PUZZLES[level]);
  $("progress").textContent = `№ ${level + 1} · ` + (st.passed
    ? `найдено ${st.found.length} из ${all.length} ✓`
    : `найдено ${st.found.length}, цель ${goal}`);
  const fill = $("bar-fill");
  fill.style.width = `${Math.min(1, st.passed ? st.found.length / all.length : st.found.length / goal) * 100}%`;
  fill.classList.toggle("done", st.passed);

  const box = $("found");
  box.innerHTML = "";
  if (!st.found.length && !st.bonus.length) {
    box.innerHTML = `<div class="empty">Составляйте слова из букв этого слова: нажимайте на буквы внизу, потом «Проверить». Подходят любые слова от 3 букв: существительные, глаголы, наречия — и в любой форме.</div>`;
  }
  const byLength = (a, b) => a.length - b.length || a.localeCompare(b, "ru");
  const addChips = (words, cls) => {
    for (const w of [...words].sort(byLength)) {
      const c = document.createElement("span");
      c.className = "chip" + (cls ? " " + cls : "") + (w === newWord ? " new" : "");
      c.textContent = up(w);
      box.append(c);
    }
  };
  addChips(st.found);
  if (st.bonus.length) {
    const g = document.createElement("div");
    g.className = "group";
    g.textContent = `Бонусные слова (${st.bonus.length}) — другие формы и редкие слова:`;
    box.append(g);
    addChips(st.bonus, "bonus");
  }
  if (newWord) box.querySelector(".new")?.scrollIntoView({ block: "nearest" });

  renderHint();
  renderTyped();
}

function renderTyped(state) {
  const src = PUZZLES[level];
  const typed = $("typed");
  typed.textContent = picked.map((k) => up(src[k])).join("");
  typed.className = "typed" + (state ? " " + state : "");
  [...$("tiles").children].forEach((t, k) => t.classList.toggle("used", picked.includes(k)));
}

function pick(k) {
  if (picked.includes(k)) return;
  picked.push(k);
  renderTyped();
}

function say(text) {
  const fb = $("feedback");
  fb.textContent = text;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => { fb.textContent = ""; }, 2200);
}

function check() {
  const src = PUZZLES[level];
  const st = levelState(level);
  const w = picked.map((k) => src[k]).join("");
  if (!w) return;
  if (w.length < 3) { say("Нужно хотя бы 3 буквы"); renderTyped("bad"); return; }
  if (w === src) { say("Это само слово 🙂"); renderTyped("bad"); return; }
  if (st.found.includes(w) || st.bonus.includes(w)) { say("Это слово уже найдено"); renderTyped("bad"); return; }

  if (answers(level).includes(w)) {
    st.found.push(w);
    if (st.hint?.word === w) st.hint = null;
    say(`+1 ✓  ${up(w)}`);
    Sound.play("slovoFound");
  } else if (RARE.has(w)) {
    st.bonus.push(w);
    say(`Бонусное слово! ⭐ ${up(w)}`);
    Sound.play("slovoBonus");
  } else {
    say("Такого слова нет в словаре");
    renderTyped("bad");
    return;
  }
  if (navigator.vibrate) navigator.vibrate(30);
  picked = [];
  renderTyped("good");
  setTimeout(() => renderTyped(), 400);

  const all = answers(level);
  let celebrate = null;
  if (!st.passed && st.found.length >= target(level)) {
    st.passed = true;
    store.passed++;
    celebrate = `Слово пройдено! Найдено ${st.found.length} из ${all.length}.`;
  } else if (st.found.length === all.length && st.found.includes(w)) {
    celebrate = `Вы нашли все слова (${all.length})!`;
  }
  save();
  renderGame(w);
  if (celebrate) showWin(celebrate);
}

function showWin(sub) {
  $("win-message").textContent = MESSAGES[drawFromBag("message", MESSAGES.length)];
  $("win-emoji").textContent = WIN_EMOJI[Math.floor(Math.random() * WIN_EMOJI.length)];
  $("win-sub").textContent = sub;
  save();
  const next = level + 1 < PUZZLES.length;
  $("next").hidden = !next;
  setTimeout(() => { $("win").hidden = false; Sound.win(); }, 500);
}

// ---------- Подсказка ----------
// Показывает первую букву и длину ненайденного слова; повторное нажатие открывает ещё букву.

function renderHint() {
  const st = levelState(level);
  const line = $("hint-line");
  if (!st.hint) { line.hidden = true; return; }
  const { word, shown } = st.hint;
  const letters = [...word].map((ch, k) => (k < shown ? up(ch) : "_")).join("");
  line.innerHTML = `Подсказка: <b>${letters}</b> (${word.length} ${lettersWord(word.length)})`;
  line.hidden = false;
}

$("hint").onclick = () => {
  const st = levelState(level);
  const left = answers(level).filter((w) => !st.found.includes(w));
  if (!left.length) { say("Все слова уже найдены!"); return; }
  if (st.hint && left.includes(st.hint.word)) {
    if (st.hint.shown < st.hint.word.length) st.hint.shown++;
  } else {
    // Начинаем с коротких слов — их легче увидеть.
    const shortest = Math.min(...left.map((w) => w.length));
    const easy = left.filter((w) => w.length <= shortest + 1);
    st.hint = { word: easy[Math.floor(Math.random() * easy.length)], shown: 1 };
  }
  save();
  renderHint();
};

// ---------- Кнопки и клавиатура ----------

$("erase").onclick = () => { picked.pop(); renderTyped(); };
$("clear").onclick = () => { picked = []; renderTyped(); };
$("check").onclick = check;
$("back").onclick = goToMenu;
$("play").onclick = () => { const f = frontier(); openLevel(f === -1 ? PUZZLES.length - 1 : f); };
$("next").onclick = () => openLevel(level + 1);
$("stay").onclick = () => { $("win").hidden = true; };

document.addEventListener("keydown", (e) => {
  if ($("game").hidden || !$("win").hidden) return;
  if (e.key === "Enter") return check();
  if (e.key === "Backspace") { picked.pop(); return renderTyped(); }
  if (e.key === "Escape") { picked = []; return renderTyped(); }
  const ch = e.key.toLowerCase().replace("ё", "е");
  const src = PUZZLES[level];
  const k = [...src].findIndex((c, idx) => c === ch && !picked.includes(idx));
  if (k !== -1) pick(k);
});

// ---------- Запуск ----------

Sound.init("slova");

history.replaceState({ screen: "menu" }, "");
const f0 = frontier();
showPhoto(f0 === -1 ? null : f0);
renderMenu();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
