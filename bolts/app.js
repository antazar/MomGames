// «Гайки и болты»: экран и управление.

const STORAGE_KEY = "bolts-v1";
const $ = (id) => document.getElementById(id);
const store = load();

function load() {
  const empty = { solved: { easy: 0, medium: 0, hard: 0 }, current: null };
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

function showPhoto() {
  const g = store.current;
  const i = g && g.photo != null ? g.photo : Math.floor(Math.random() * PHOTOS.length);
  $("bg").style.backgroundImage = `url("${PHOTOS[i % PHOTOS.length]}")`;
}

const colorsWord = (n) => (n >= 5 ? "цветов" : "цвета");

// ---------- Меню ----------

function renderMenu() {
  const total = store.solved.easy + store.solved.medium + store.solved.hard;
  $("menu-stats").textContent = total ? `Собрано головоломок: ${total}` : "";
  const g = store.current;
  $("continue").hidden = !(g && !isSolved(g.bolts));
  if (g) $("continue").textContent = `▶ Продолжить — ${LEVELS[g.level].label.toLowerCase()}`;

  const box = $("levels");
  box.innerHTML = "";
  for (const [key, lvl] of Object.entries(LEVELS)) {
    const b = document.createElement("button");
    b.className = "level";
    b.innerHTML = `${lvl.label}<small>${lvl.colors} ${colorsWord(lvl.colors)}</small>`;
    b.onclick = () => newGame(key);
    box.append(b);
  }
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

// Шаг истории: позиция и число ходов на тот момент (старые сохранения хранили только позицию).
const snapshot = (g) => ({ bolts: g.bolts, moves: g.moves });
const entryBolts = (e) => (Array.isArray(e) ? e : e.bolts);
function restore(g, e) {
  if (Array.isArray(e)) { g.bolts = e; g.moves = Math.max(0, g.moves - 1); }
  else { g.bolts = e.bolts; g.moves = e.moves; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let busy = false;         // идёт перемотка назад — нажатия не принимаем

let selected = null;      // номер выбранного болта
let landed = null;        // { bolt, count } — гайки, которые только что приехали
let feedbackTimer = null;

function newGame(level) {
  const bolts = generateLevel(level);
  store.current = { level, start: bolts, bolts, history: [], moves: 0, photo: drawFromBag("photo", PHOTOS.length) };
  save();
  showGame();
}

function showGame() {
  selected = null;
  landed = null;
  $("menu").hidden = true;
  $("win").hidden = true;
  $("game").hidden = false;
  if (history.state?.screen !== "game") history.pushState({ screen: "game" }, "");
  showPhoto();
  say("");
  render();
}

// Делим болты на один или два ряда и подбираем размер гаек под экран.
function layout(n) {
  const rows = n <= 4 ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)];
  const board = $("board");
  const cols = rows[0];
  const colW = Math.min(90, (board.clientWidth - (cols - 1) * 6) / cols);
  const byWidth = colW * 0.52;
  const byHeight = ((board.clientHeight - (rows.length - 1) * 14) / rows.length - 14) / 5.3;
  const nutH = Math.max(20, Math.min(44, byWidth, byHeight));
  document.documentElement.style.setProperty("--nut-h", `${nutH.toFixed(1)}px`);
  document.documentElement.style.setProperty("--col-w", `${colW.toFixed(1)}px`);
  return rows;
}

function render() {
  const g = store.current;
  const bolts = g.bolts;
  $("level-title").textContent = LEVELS[g.level].label;
  $("moves").textContent = `Ходов: ${g.moves}`;
  $("undo").disabled = !g.history.length;
  $("extra").disabled = bolts.length - g.start.length >= MAX_EXTRA;

  const board = $("board");
  const rows = layout(bolts.length);
  board.innerHTML = "";
  let i = 0;
  for (const count of rows) {
    const row = document.createElement("div");
    row.className = "row";
    for (let k = 0; k < count; k++, i++) row.append(boltEl(bolts, i));
    board.append(row);
  }
}

function boltEl(bolts, i) {
  const b = bolts[i];
  const el = document.createElement("button");
  el.className = "bolt" + (selected === i ? " selected" : "");
  el.dataset.i = i;
  el.setAttribute("aria-label", `Болт ${i + 1}`);
  el.innerHTML = `<div class="rod"></div><div class="base"></div>`;
  const lift = selected === i ? topRun(b) : 0;
  b.forEach((color, k) => {
    const nut = document.createElement("div");
    nut.className = `nut c${color}`;
    if (k >= b.length - lift) nut.classList.add("lifted");
    if (landed && landed.bolt === i && k >= b.length - landed.count) nut.classList.add("landed");
    nut.style.bottom = `calc(12px + var(--nut-h) * ${k})`;
    nut.innerHTML = `<svg><use href="#s${color}"/></svg>`;
    el.append(nut);
  });
  el.onclick = () => tapBolt(i);
  return el;
}

function say(text, ms = 2600) {
  const fb = $("feedback");
  fb.textContent = text;
  clearTimeout(feedbackTimer);
  if (text) feedbackTimer = setTimeout(() => { fb.textContent = ""; }, ms);
}

function shakeBolt(i) {
  const el = $("board").querySelector(`.bolt[data-i="${i}"]`);
  if (!el) return;
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

function tapBolt(i) {
  if (busy) return;
  const g = store.current;
  const bolts = g.bolts;
  landed = null;
  if (selected === null) {
    if (!bolts[i].length) { shakeBolt(i); return; }
    selected = i;
  } else if (selected === i) {
    selected = null;
  } else {
    const n = movable(bolts, selected, i);
    if (n) {
      g.history.push(snapshot(g));
      g.bolts = applyMove(bolts, selected, i);
      g.moves++;
      landed = { bolt: i, count: n };
      selected = null;
      if (navigator.vibrate) navigator.vibrate(20);
      save();
      render();
      afterMove();
      return;
    }
    if (bolts[i].length) selected = i;   // выбрали другой болт
    else shakeBolt(i);
  }
  render();
}

function afterMove() {
  const g = store.current;
  if (isSolved(g.bolts)) {
    store.solved[g.level]++;
    $("win-message").textContent = MESSAGES[drawFromBag("message", MESSAGES.length)];
    $("win-emoji").textContent = WIN_EMOJI[Math.floor(Math.random() * WIN_EMOJI.length)];
    $("win-sub").textContent = `Всё разложено по местам за ${g.moves} ${movesWord(g.moves)}`;
    save();
    setTimeout(() => { $("win").hidden = false; }, 600);
  } else if (!hasAnyMove(g.bolts)) {
    say("Ходов больше нет — нажмите 💡, и игра вернётся туда, где можно выиграть", 6000);
  }
}

function movesWord(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "ход";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "хода";
  return "ходов";
}

// ---------- Помощники ----------

$("undo").onclick = () => {
  const g = store.current;
  if (busy || !g.history.length) return;
  restore(g, g.history.pop());
  selected = null;
  landed = null;
  save();
  render();
};

// «Заново» тоже можно отменить: прежняя позиция остаётся в истории.
$("restart").onclick = () => {
  const g = store.current;
  if (busy || (g.history.length === 0 && g.bolts.length === g.start.length)) return;
  g.history.push(snapshot(g));
  g.bolts = g.start.map((b) => b.slice());
  g.moves = 0;
  selected = null;
  landed = null;
  say("Уровень начат заново. «Отменить» вернёт как было.");
  save();
  render();
};

$("extra").onclick = () => {
  const g = store.current;
  if (busy || g.bolts.length - g.start.length >= MAX_EXTRA) return;
  g.history.push(snapshot(g));
  g.bolts = g.bolts.concat([[]]);
  selected = null;
  landed = null;
  say("Добавлен пустой болт");
  save();
  render();
};

// Подсказка. Если из текущей позиции выиграть уже нельзя, игра сама отматывает ходы
// назад до последней позиции, из которой ещё можно выиграть, и показывает верный ход.
function findHint(g) {
  // Сначала ищем путь, не возвращаясь в уже пройденные позиции.
  let res = solve(g.bolts, 200000, g.history.map(entryBolts));
  if (!res.path && !res.aborted) res = solve(g.bolts);
  return res;
}

function stepsWord(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "шаг";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "шага";
  return "шагов";
}

$("hint").onclick = async () => {
  const g = store.current;
  if (busy || isSolved(g.bolts)) return;
  selected = null;
  landed = null;
  let res = findHint(g);
  let back = 0;
  if (!res.path && !res.aborted) {
    let k = g.history.length - 1;
    while (k >= 0 && !solve(entryBolts(g.history[k])).path) k--;
    if (k < 0) { say("Не получилось найти подсказку — попробуйте «Заново»", 5000); return; }
    back = g.history.length - k;
    busy = true;
    say(`Отсюда уже не собрать — возвращаемся на ${back} ${stepsWord(back)} назад…`, 20000);
    while (g.history.length > k) {
      restore(g, g.history.pop());
      render();
      await sleep(back > 8 ? 140 : 300);
    }
    busy = false;
    save();
    res = findHint(g);
  }
  if (!res.path) {
    say("Не получилось найти подсказку — попробуйте «Отменить»", 5000);
    return;
  }
  const [from, to] = res.path[0];
  render();
  const els = $("board").querySelectorAll(".bolt");
  els[from].classList.add("hint-from");
  els[to].classList.add("hint-to");
  say(back
    ? `Вернулись на ${back} ${stepsWord(back)} назад. Теперь: с жёлтого болта — на зелёный`
    : "Подсказка: с жёлтого болта — на зелёный", back ? 7000 : 3500);
};

// ---------- Кнопки ----------

$("back").onclick = goToMenu;
$("continue").onclick = showGame;
$("next").onclick = () => newGame(store.current.level);
$("to-menu").onclick = goToMenu;
window.addEventListener("resize", () => { if (!$("game").hidden) render(); });

// ---------- Запуск ----------

history.replaceState({ screen: "menu" }, "");
showPhoto();
renderMenu();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
