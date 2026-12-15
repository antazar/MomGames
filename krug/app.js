// «Словокруг»: собирайте слова из букв круга, они встают в маленький кроссворд.

const STORAGE_KEY = "krug-v1";
const $ = (id) => document.getElementById(id);

const LEVELS = {
  easy:     { label: "Лёгкая",        letters: 5 },
  medium:   { label: "Средняя",       letters: 6 },
  hard:     { label: "Трудная",       letters: 7 },
  veryhard: { label: "Очень трудная", letters: 8 },
};
const LEVEL_KEYS = Object.keys(LEVELS);
const WORDS = new Set(KRUG_WORDS.split(" "));
const up = (w) => w.toUpperCase();

const store = load();

function load() {
  const empty = { level: "easy", solved: 0, roads: {} };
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

// ---------- Дорога уровней ----------
// У каждой сложности своя: road.n — номер кроссворда, road.state — что уже открыто в нём.
// Запоминаем и сам круг букв: если список кроссвордов изменится, старый прогресс не подойдёт к новому.

function road(key = store.level) {
  const list = KRUG_LEVELS[key];
  const r = store.roads[key] || (store.roads[key] = { n: 0, state: null });
  if (r.n >= list.length) r.n = 0;
  const circle = list[r.n].split("|")[0];
  if (!r.state || r.state.circle !== circle) {
    r.state = { circle, order: shuffled([...circle].map((_, k) => k), circle), found: [], open: [], bonus: [], photo: drawFromBag("photo", PHOTOS.length) };
  }
  return r;
}

// Перемешиваем так, чтобы по кругу не читалось само слово и порядок точно изменился.
function shuffled(order, circle, spell = (o) => o.map((k) => circle[k]).join("")) {
  const before = spell(order), n = order.length;
  for (let t = 0; t < 50; t++) {
    const o = order.slice();
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; }
    const s = spell(o), round = s + s, back = [...round].reverse().join("");
    if (s !== before && !round.includes(circle) && !back.includes(circle)) return o;
  }
  return order.slice().reverse();
}

function parseLevel(text) {
  const [circle, h, w, words] = text.split("|");
  const lv = { circle, h: +h, w: +w, words: [], cells: new Map() };
  for (const item of words.split(";")) {
    const [word, r, c, d] = item.split(",");
    const cells = [...word].map((ch, i) => {
      const key = d === "1" ? `${+r + i},${+c}` : `${+r},${+c + i}`;
      if (!lv.cells.has(key)) lv.cells.set(key, { key, ch, words: [] });
      lv.cells.get(key).words.push(word);
      return key;
    });
    lv.words.push({ word, cells });
  }
  return lv;
}

// ---------- Меню ----------

function wordsCount(n) {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "слово";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "слова";
  return "слов";
}

function renderMenu() {
  $("menu-stats").textContent = store.solved ? `Собрано кроссвордов: ${store.solved}` : "";
  $("level-slider").value = LEVEL_KEYS.indexOf(store.level);
  const r = road(), lvl = LEVELS[store.level], lv = parseLevel(KRUG_LEVELS[store.level][r.n]);
  const started = r.state.found.length + r.state.open.length > 0;
  $("level-name").textContent = lvl.label;
  $("choice").textContent = `${lvl.letters} букв в круге · ${lv.words.length} ${wordsCount(lv.words.length)}`;
  $("play").textContent = `▶ ${started ? "Продолжить" : "Играть"} — ${r.n + 1} из ${KRUG_LEVELS[store.level].length}`;
}
$("level-slider").addEventListener("input", (e) => { store.level = LEVEL_KEYS[+e.target.value]; renderMenu(); save(); });

function showMenu() {
  $("game").hidden = true;
  $("win").hidden = true;
  $("meaning").hidden = true;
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

let lv = null;       // текущий кроссворд
let st = null;       // его сохранённое состояние
let picked = [];     // места в круге, нажатые по очереди
let swipe = null;    // места, через которые идёт палец
let target = null;   // клетка, выбранная для подсказки
let solved = false;

function openLevel() {
  const r = road();
  lv = parseLevel(KRUG_LEVELS[store.level][r.n]);
  st = r.state;
  picked = []; swipe = null; target = null;
  solved = false;
  save();
  $("menu").hidden = true;
  $("win").hidden = true;
  $("meaning").hidden = true;
  $("game").hidden = false;
  if (history.state?.screen !== "game") history.pushState({ screen: "game" }, "");
  $("bg").style.backgroundImage = `url("${PHOTOS[st.photo % PHOTOS.length]}")`;
  updateHeader();
  say("");
  renderBoard();
  renderWheel();
}

function updateHeader() {
  $("level-title").textContent = `${LEVELS[store.level].label} · ${road().n + 1}`;
  $("progress").textContent = `Слов: ${st.found.length} из ${lv.words.length}` + (st.bonus.length ? ` · ⭐ ${st.bonus.length}` : "");
}

// ---------- Кроссворд ----------

const cellEls = new Map();
const isDone = (cell) => cell.words.some((w) => st.found.includes(w));
const isShown = (cell) => isDone(cell) || st.open.includes(cell.key);

function renderBoard() {
  const board = $("board");
  const bw = board.clientWidth, bh = board.clientHeight, gap = 3;
  const size = Math.floor(Math.min(54, (bw - gap * (lv.w - 1)) / lv.w, (bh - gap * (lv.h - 1)) / lv.h));
  const x0 = (bw - lv.w * size - gap * (lv.w - 1)) / 2, y0 = (bh - lv.h * size - gap * (lv.h - 1)) / 2;
  board.innerHTML = "";
  cellEls.clear();
  for (const cell of lv.cells.values()) {
    const [r, c] = cell.key.split(",").map(Number);
    const el = document.createElement("button");
    Object.assign(el.style, {
      left: `${x0 + c * (size + gap)}px`, top: `${y0 + r * (size + gap)}px`,
      width: `${size}px`, height: `${size}px`, fontSize: `${Math.round(size * 0.6)}px`,
    });
    el.onclick = () => tapCell(cell);
    cellEls.set(cell.key, el);
    board.append(el);
  }
  paintCells();
}

function paintCells() {
  for (const cell of lv.cells.values()) {
    const el = cellEls.get(cell.key), done = isDone(cell), shown = isShown(cell);
    el.className = "cell" + (done ? " done" : shown ? " open" : "") + (target === cell.key ? " picked" : "");
    el.textContent = shown ? up(cell.ch) : "";
    el.setAttribute("aria-label", shown ? up(cell.ch) : "Пустая клетка");
  }
}

// Готовое слово — показываем, что оно значит. Пустая клетка: первое нажатие выбирает её,
// второе открывает букву (чтобы не открыть случайно).
function tapCell(cell) {
  const ready = cell.words.filter((w) => st.found.includes(w));
  if (ready.length) { showMeanings(ready); return; }
  if (isShown(cell)) return;
  if (target === cell.key) { openCell(cell.key); return; }
  target = cell.key;
  paintCells();
  say("Нажмите ещё раз — откроется буква");
}

function openCell(key) {
  st.open.push(key);
  target = null;
  Sound.play("krugOpen");
  // Если подсказками открыто всё слово, оно считается найденным.
  const full = lv.words.filter((x) => !st.found.includes(x.word) && x.cells.every((k) => isShown(lv.cells.get(k))));
  for (const x of full) st.found.push(x.word);
  save();
  updateHeader();
  paintCells();
  animate([key], "pop");
  say("");
  afterFound();
}

$("hint").onclick = () => {
  if (solved) return;
  // Открываем букву в слове, где осталось меньше всего пустых клеток; при равенстве — в любом.
  const left = (x) => x.cells.filter((k) => !isShown(lv.cells.get(k)));
  if (target) { openCell(target); return; }
  const open = lv.words.filter((x) => !st.found.includes(x.word)).map(left).filter((l) => l.length);
  if (!open.length) return;
  const min = Math.min(...open.map((l) => l.length));
  const best = open.filter((l) => l.length === min);
  openCell(best[Math.floor(Math.random() * best.length)][0]);
};

function animate(keys, cls) {
  keys.forEach((k, i) => {
    const el = cellEls.get(k);
    el.classList.remove(cls);
    void el.offsetWidth;
    el.style.animationDelay = `${i * 60}ms`;
    el.classList.add(cls);
  });
}

// ---------- Круг букв ----------

const wheel = $("wheel");
let geo = null;

function renderWheel() {
  const S = wheel.clientWidth, n = lv.circle.length;
  const d = Math.min(S * 0.27, S * (n === 8 ? 0.235 : 0.27)), R = S / 2 - d / 2 - S * 0.035;
  // hit — как близко к букве должен пройти палец. Меньше, чем расстояние от буквы до прямой
  // между её соседями: иначе, ведя через одну, случайно задевали бы букву посередине.
  geo = { S, d, hit: Math.min(d * 0.46, R * (1 - Math.cos((2 * Math.PI) / n)) * 0.82), at: st.order.map((_, p) => {
    const a = (2 * Math.PI * p) / n - Math.PI / 2;
    return { x: S / 2 + R * Math.cos(a), y: S / 2 + R * Math.sin(a) };
  }) };
  const box = $("letters");
  if (box.children.length !== n || box.dataset.circle !== lv.circle) {
    box.innerHTML = "";
    box.dataset.circle = lv.circle;
    for (let k = 0; k < n; k++) {
      const el = document.createElement("div");
      el.className = "letter";
      el.textContent = up(lv.circle[k]);
      box.append(el);
    }
  }
  // Элемент k — это k-я буква слова; st.order[p] говорит, какая буква стоит на месте p.
  st.order.forEach((k, p) => {
    Object.assign(box.children[k].style, {
      left: `${geo.at[p].x - d / 2}px`, top: `${geo.at[p].y - d / 2}px`,
      width: `${d}px`, height: `${d}px`, fontSize: `${Math.round(d * 0.56)}px`,
    });
  });
  paintWheel();
}

const path = () => swipe || picked;
const spell = (places) => places.map((p) => lv.circle[st.order[p]]).join("");

function paintWheel(finger) {
  const on = path();
  [...$("letters").children].forEach((el, k) => el.classList.toggle("on", on.includes(st.order.indexOf(k))));
  const pts = on.map((p) => geo.at[p]);
  if (swipe && finger) pts.push(finger);
  $("trace").innerHTML = pts.length > 1
    ? `<polyline points="${pts.map((q) => `${q.x.toFixed(1)},${q.y.toFixed(1)}`).join(" ")}" fill="none" stroke="var(--accent)" stroke-opacity="0.55" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>` : "";
  if (on.length) {
    clearTimeout(sayTimer);
    $("typed").className = "typed";
    $("typed").textContent = up(spell(on));
  } else if ($("typed").className === "typed") $("typed").textContent = "";
  $("erase").disabled = $("check").disabled = !picked.length;
}

let sayTimer = null;
function say(text, cls = "say", ms = 2600) {
  const el = $("typed");
  clearTimeout(sayTimer);
  el.textContent = text;
  el.className = text ? `typed ${cls}` : "typed";
  if (text) sayTimer = setTimeout(() => { el.textContent = ""; el.className = "typed"; }, ms);
}

function wheelPoint(e) {
  const r = wheel.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function letterAt(q, reach) {
  return geo.at.findIndex((a) => Math.hypot(a.x - q.x, a.y - q.y) <= reach);
}

let press = null; // { id, start, last }

wheel.addEventListener("pointerdown", (e) => {
  if (press || solved) return;
  const q = wheelPoint(e), p = letterAt(q, geo.d * 0.6);
  if (p === -1) return;
  e.preventDefault();
  try { wheel.setPointerCapture(e.pointerId); } catch { /* палец уже убрали */ }
  press = { id: e.pointerId, start: p, last: q };
  if (target) { target = null; paintCells(); }
});

wheel.addEventListener("pointermove", (e) => {
  if (!press || e.pointerId !== press.id) return;
  const q = wheelPoint(e), a = press.last;
  // Палец мог двигаться быстро — проверяем всю линию от прошлой точки.
  const steps = Math.max(1, Math.ceil(Math.hypot(q.x - a.x, q.y - a.y) / (geo.d * 0.2)));
  for (let i = 1; i <= steps; i++) {
    const p = letterAt({ x: a.x + ((q.x - a.x) * i) / steps, y: a.y + ((q.y - a.y) * i) / steps }, geo.hit);
    if (p === -1) continue;
    if (!swipe) {
      if (p === press.start) continue;
      swipe = [press.start];          // палец дошёл до второй буквы — это линия, а не нажатие
      picked = [];
      Sound.play("krugPick", { n: 0 });
    }
    if (swipe.length > 1 && p === swipe[swipe.length - 2]) swipe.pop();  // вернулись назад
    else if (!swipe.includes(p)) { swipe.push(p); Sound.play("krugPick", { n: swipe.length - 1 }); }
  }
  press.last = q;
  if (swipe) paintWheel(q);
});

function endPress(e, cancelled) {
  if (!press || e.pointerId !== press.id) return;
  const { start } = press;
  press = null;
  if (swipe) {
    // Там, где палец остановился, ловим букву с запасом: можно чуть не довести.
    const end = cancelled ? -1 : letterAt(wheelPoint(e), geo.d * 0.6);
    if (end !== -1 && !swipe.includes(end)) swipe.push(end);
    const word = spell(swipe);
    swipe = null;
    paintWheel();
    if (!cancelled) submit(word);
  } else if (!cancelled) {
    // Нажатие: добавляем букву; нажатие на последнюю выбранную — убирает её.
    if (picked[picked.length - 1] === start) picked.pop();
    else if (!picked.includes(start)) { picked.push(start); Sound.play("krugPick", { n: picked.length - 1 }); }
    paintWheel();
  }
}
wheel.addEventListener("pointerup", (e) => endPress(e, false));
wheel.addEventListener("pointercancel", (e) => endPress(e, true));

$("erase").onclick = () => { picked.pop(); paintWheel(); };
$("check").onclick = () => {
  const word = spell(picked);
  picked = [];
  paintWheel();
  if (word) submit(word);
};
$("shuffle").onclick = () => {
  if (swipe || solved) return;
  picked = [];
  st.order = shuffled(st.order, lv.circle);
  save();
  renderWheel();
};

// ---------- Проверка слова ----------

function submit(word) {
  const bad = (text) => { say(text); $("typed").classList.add("bad"); };
  if (word.length < 3) { bad("Нужно хотя бы 3 буквы"); return; }
  const hit = lv.words.find((x) => x.word === word);
  if (hit) {
    if (st.found.includes(word)) { say(`«${up(word)}» уже в кроссворде`); animate(hit.cells, "flash"); return; }
    st.found.push(word);
    // Слова, которые сложились сами из букв соседних слов и подсказок, тоже засчитываем.
    for (const x of lv.words) if (!st.found.includes(x.word) && x.cells.every((k) => isShown(lv.cells.get(k)))) st.found.push(x.word);
    if (navigator.vibrate) navigator.vibrate(30);
    Sound.play("krugWord");
    save();
    updateHeader();
    paintCells();
    animate(hit.cells, "pop");
    say(`✓ ${up(word)}`, "good", 1500);
    afterFound();
  } else if (st.bonus.includes(word)) {
    say(`Бонусное слово «${up(word)}» уже найдено`);
  } else if (WORDS.has(word)) {
    st.bonus.push(word);
    if (navigator.vibrate) navigator.vibrate(30);
    Sound.play("krugBonus");
    save();
    updateHeader();
    say(`Бонусное слово! ⭐ ${up(word)}`, "good", 2200);
  } else {
    bad("Такого слова нет в словаре");
  }
}

function afterFound() {
  if (solved || st.found.length < lv.words.length) return;
  solved = true;
  store.solved++;
  const r = road(), bonus = st.bonus.length;
  const wonWords = lv.words.map((x) => x.word);
  // Следующий кроссворд открываем сразу, чтобы прогресс не потерялся, если закрыть игру.
  r.n = (r.n + 1) % KRUG_LEVELS[store.level].length;
  r.state = null;
  $("win-message").textContent = MESSAGES[drawFromBag("message", MESSAGES.length)];
  $("win-emoji").textContent = WIN_EMOJI[Math.floor(Math.random() * WIN_EMOJI.length)];
  $("win-sub").textContent = bonus ? `Кроссворд собран! И ещё ${bonus} ${wordsCount(bonus)} сверху ⭐` : "Кроссворд собран!";
  $("words").onclick = () => showMeanings(wonWords);
  save();
  const won = lv;
  setTimeout(() => { if (lv === won && !$("game").hidden) { $("win").hidden = false; Sound.win(); } }, 900);
}

// ---------- Что значит слово ----------

function showMeanings(words) {
  const box = $("meaning-list");
  box.innerHTML = "";
  for (const w of words) {
    const lemmas = (KRUG_FORMS[w] || w).split("/");
    const name = (l) => KRUG_YO[l] || l;
    const div = document.createElement("div");
    div.className = "word-info";
    const own = lemmas[0] === w;
    div.innerHTML = `<b>${up(own ? name(w) : w)}</b>` + lemmas.map((l) =>
      (l === w ? "" : `<small>${own ? "или " : ""}форма слова «${name(l)}»</small>`) + `<div>${KRUG_MEANINGS[l]}</div>`).join("");
    box.append(div);
  }
  box.scrollTop = 0;
  $("meaning").hidden = false;
}
$("meaning-close").onclick = () => { $("meaning").hidden = true; };
$("meaning").onclick = (e) => { if (e.target === $("meaning")) $("meaning").hidden = true; };

// ---------- Кнопки ----------

$("play").onclick = openLevel;
$("next").onclick = openLevel;
$("back").onclick = goToMenu;
$("to-menu").onclick = goToMenu;

function relayout() {
  if ($("game").hidden || !lv) return;
  renderBoard();
  renderWheel();
}
window.addEventListener("resize", relayout);
if (window.ResizeObserver) {
  // Высота поля меняется, например, если заголовок занял две строки.
  let seen = "";
  new ResizeObserver(() => {
    const now = `${$("board").clientWidth}x${$("board").clientHeight}x${wheel.clientWidth}`;
    if (now !== seen) { seen = now; relayout(); }
  }).observe($("board"));
}

// ---------- Запуск ----------

Sound.init("krug");
history.replaceState({ screen: "menu" }, "");
$("bg").style.backgroundImage = `url("${PHOTOS[road().state.photo % PHOTOS.length]}")`;
renderMenu();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
