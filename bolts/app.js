// «Гайки и болты»: экран и управление.

const STORAGE_KEY = "bolts-v1";
const $ = (id) => document.getElementById(id);
const store = load();

function load() {
  const empty = { solved: { easy: 0, medium: 0, hard: 0, veryhard: 0 }, current: null, cap: 4, level: "medium" };
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    return { ...empty, ...saved, solved: { ...empty.solved, ...saved.solved } };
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
const nutsWord = (n) => (n >= 5 ? "гаек" : "гайки");

// ---------- Меню ----------

const LEVEL_KEYS = ["easy", "medium", "hard", "veryhard"];

function renderMenu() {
  const total = Object.values(store.solved).reduce((x, y) => x + y, 0);
  $("menu-stats").textContent = total ? `Собрано головоломок: ${total}` : "";
  const g = store.current;
  const canContinue = !!(g && !isSolved(g.bolts));
  $("continue").hidden = !canContinue;
  if (g) $("continue").textContent = `▶ Продолжить — ${LEVELS[g.level].label.toLowerCase()}, ${g.cap || 4} ${nutsWord(g.cap || 4)}`;
  // Если есть начатая игра, главная кнопка — «Продолжить», а «Новая игра» — обычная.
  $("new-game").classList.toggle("primary", !canContinue);

  $("level-slider").value = LEVEL_KEYS.indexOf(store.level);
  $("cap-slider").value = store.cap;
  describeChoice();
}

// Подписи над ползунками и что получится: сколько цветов и запасных болтов.
function describeChoice() {
  const lvl = LEVELS[store.level];
  const colors = lvl.colors[store.cap];
  $("level-name").textContent = lvl.label;
  $("cap-name").textContent = store.cap;
  $("choice").textContent = `${colors} ${colorsWord(colors)} · ${lvl.empty === 1 ? "1 запасной болт" : `${lvl.empty} запасных болта`}`;
}

$("level-slider").addEventListener("input", (e) => { store.level = LEVEL_KEYS[+e.target.value]; describeChoice(); save(); });
$("cap-slider").addEventListener("input", (e) => { store.cap = +e.target.value; describeChoice(); save(); });
$("new-game").onclick = () => newGame(store.level);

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
let busy = false;         // идёт перемотка подсказки — нажатия не принимаем

let selected = null;      // номер выбранного болта
let feedbackTimer = null;

function newGame(level) {
  const cap = store.cap || 4;
  const bolts = generateLevel(level, cap);
  store.current = { level, cap, start: bolts, bolts, history: [], moves: 0, photo: drawFromBag("photo", PHOTOS.length) };
  save();
  showGame();
}

function showGame() {
  setCap(store.current.cap || 4); // старые сохранения — болты на 4 гайки
  selected = null;
  $("menu").hidden = true;
  $("win").hidden = true;
  $("game").hidden = false;
  if (history.state?.screen !== "game") history.pushState({ screen: "game" }, "");
  showPhoto();
  say("");
  render();
}

// ---------- Рисование: вид сверху под углом 30° ----------
//
// Гайка — шестигранная призма. Под углом 30° верхняя грань сжимается вдвое по высоте,
// а спереди видны три боковые грани: левая, передняя и правая (они по-разному освещены).

const NUT_COLORS = ["#e53935", "#fb8c00", "#fdd835", "#43a047", "#00acc1", "#1e63c8", "#8e24aa", "#ec407a", "#8d6e63"];
const DARK_SYMBOL = new Set([2]); // на жёлтой гайке значок тёмный

// Осветлить (f > 0) или затемнить (f < 0) цвет.
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(f >= 0 ? c + (255 - c) * f : c * (1 + f)));
  return `rgb(${ch.join(",")})`;
}

let geo = null; // размеры и координаты всех болтов в пикселях

// Подбираем размер под экран: болты в один или два ряда.
function computeGeo(n) {
  const board = $("board");
  const bw = board.clientWidth, bh = board.clientHeight;
  const gap = 6, rowGap = 10;
  const rowPerW = CAP * 0.36 + 0.2165 + 1.35 * 0.36 + 0.3 + 0.12; // высота ряда на единицу ширины гайки
  // Пробуем 1, 2 и 3 ряда и берём тот вариант, где гайки получаются крупнее всего.
  let best = null;
  for (let r = 1; r <= Math.min(3, n); r++) {
    const rws = Array.from({ length: r }, (_, k) => Math.floor(n / r) + (k < n % r ? 1 : 0));
    const cw = Math.min(100, (bw - (rws[0] - 1) * gap) / rws[0]);
    const w = Math.min(cw * 0.86, ((bh - (r - 1) * rowGap) / r - 6) / rowPerW);
    if (!best || w > best.W + 0.5) best = { rows: rws, colW: cw, W: w };
  }
  const { rows, colW, W } = best;
  const H = W * 0.36;            // видимая толщина гайки (шаг по высоте)
  const a = W * 0.2165;          // половина высоты верхней грани
  const g = {
    W, H, a, colW,
    rodW: W * 0.34,
    // Стержень кончается ровно в отверстии верхней гайки полного болта — не торчит над ней.
    lift: H * 1.35,              // насколько поднимаются выбранные гайки
    baseRx: Math.min(W * 0.62, colW * 0.5), baseThick: W * 0.12,
  };
  g.baseRy = g.baseRx * 0.5;
  g.rowH = CAP * H + a + g.lift + g.baseRy + g.baseThick + 6;
  const totalH = rows.length * g.rowH + (rows.length - 1) * rowGap;
  let top = Math.max(0, (bh - totalH) / 2);
  g.bolts = [];
  for (const m of rows) {
    const rowW = m * colW + (m - 1) * gap;
    const x0 = (bw - rowW) / 2;
    for (let j = 0; j < m; j++) {
      const left = x0 + j * (colW + gap);
      const baseY = top + g.rowH - g.baseThick - g.baseRy - 2;
      g.bolts.push({ left, top, cx: left + colW / 2, baseY, rodTop: baseY - CAP * H });
    }
    top += g.rowH + rowGap;
  }
  return g;
}

// Где стоит гайка: левый верхний угол её картинки на k-м месте болта i.
function nutPos(i, k) {
  const b = geo.bolts[i];
  return { x: b.cx - geo.W / 2, y: b.baseY - k * geo.H - geo.a - geo.H };
}

function nutSVG(color) {
  const { W, H, a } = geo, r = W / 2;
  const base = NUT_COLORS[color];
  const pt = (list) => list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  const top = pt([[0, a], [r / 2, 0], [1.5 * r, 0], [2 * r, a], [1.5 * r, 2 * a], [r / 2, 2 * a]]);
  const left = pt([[0, a], [r / 2, 2 * a], [r / 2, 2 * a + H], [0, a + H]]);
  const front = pt([[r / 2, 2 * a], [1.5 * r, 2 * a], [1.5 * r, 2 * a + H], [r / 2, 2 * a + H]]);
  const right = pt([[1.5 * r, 2 * a], [2 * r, a], [2 * r, a + H], [1.5 * r, 2 * a + H]]);
  const s = Math.min(H * 0.68, r * 0.62);
  const edge = `stroke="rgba(0,0,0,0.16)" stroke-width="0.8" stroke-linejoin="round"`;
  return `<svg width="${W.toFixed(1)}" height="${(2 * a + H).toFixed(1)}" viewBox="0 0 ${W.toFixed(1)} ${(2 * a + H).toFixed(1)}">
    <polygon points="${left}" fill="${shade(base, -0.1)}" ${edge}/>
    <polygon points="${front}" fill="${base}" ${edge}/>
    <polygon points="${right}" fill="${shade(base, -0.3)}" ${edge}/>
    <rect x="${(r / 2).toFixed(1)}" y="${(2 * a).toFixed(1)}" width="${r.toFixed(1)}" height="${(H * 0.45).toFixed(1)}" fill="url(#gloss)"/>
    <polygon points="${top}" fill="${shade(base, 0.32)}" ${edge}/>
    <ellipse cx="${r}" cy="${a}" rx="${(r * 0.42).toFixed(1)}" ry="${(r * 0.21).toFixed(1)}" fill="rgba(0,0,0,0.3)"/>
    <ellipse cx="${r}" cy="${(a + r * 0.03).toFixed(1)}" rx="${(r * 0.33).toFixed(1)}" ry="${(r * 0.16).toFixed(1)}" fill="rgba(0,0,0,0.45)"/>
    <use href="#s${color}" x="${(r - s / 2).toFixed(1)}" y="${(2 * a + (H - s) / 2).toFixed(1)}" width="${s.toFixed(1)}" height="${s.toFixed(1)}" fill="${DARK_SYMBOL.has(color) ? "#5b4a00" : "#fff"}"/>
  </svg>`;
}

// Стержень с резьбой и белая подставка-диск.
function boltSVG(i) {
  const b = geo.bolts[i], { colW, rowH, rodW, baseRx, baseRy, baseThick } = geo;
  const cx = colW / 2, by = b.baseY - b.top, rt = b.rodTop - b.top;
  return `<svg class="bolt-art" width="${colW.toFixed(1)}" height="${rowH.toFixed(1)}">
    <ellipse cx="${cx}" cy="${by + baseThick}" rx="${baseRx}" ry="${baseRy}" fill="#b9c2cc"/>
    <rect x="${cx - baseRx}" y="${by}" width="${2 * baseRx}" height="${baseThick}" fill="#b9c2cc"/>
    <ellipse cx="${cx}" cy="${by}" rx="${baseRx}" ry="${baseRy}" fill="url(#disc)"/>
    <rect x="${cx - rodW / 2}" y="${rt}" width="${rodW}" height="${by - rt}" fill="url(#rod)"/>
    <rect x="${cx - rodW / 2}" y="${rt}" width="${rodW}" height="${by - rt}" fill="url(#thread)"/>
    <ellipse cx="${cx}" cy="${rt}" rx="${rodW / 2}" ry="${rodW / 4}" fill="#f4f6f8" stroke="#aeb7c1" stroke-width="0.8"/>
  </svg>`;
}

// Кусок стержня, который выходит из отверстия гайки вверх. Рисуется поверх этой гайки,
// поэтому закрывает заднюю часть её верхней грани — как будто болт проходит насквозь.
// holeY — центр отверстия; если стержень кончается ниже, ничего не рисуем.
function rodFront(i, holeY) {
  const b = geo.bolts[i], w = geo.rodW, capRy = w / 4;
  if (holeY < b.rodTop - 0.5) return null;
  const len = holeY - b.rodTop;
  const el = document.createElement("div");
  el.className = "rod-front";
  Object.assign(el.style, { left: `${b.cx - w / 2}px`, top: `${b.rodTop - capRy}px` });
  el.innerHTML = `<svg width="${w.toFixed(1)}" height="${(len + 2 * capRy).toFixed(1)}">
    <rect x="0" y="${capRy}" width="${w}" height="${len}" fill="url(#rod)"/>
    <rect x="0" y="${capRy}" width="${w}" height="${len}" fill="url(#thread)"/>
    <ellipse cx="${w / 2}" cy="${capRy + len}" rx="${w / 2}" ry="${capRy}" fill="url(#rod)"/>
    <ellipse cx="${w / 2}" cy="${capRy}" rx="${w / 2 - 0.4}" ry="${capRy - 0.4}" fill="#f4f6f8" stroke="#aeb7c1" stroke-width="0.8"/>
  </svg>`;
  return el;
}

// ---------- Гайки на экране ----------
// У каждой гайки свой элемент, который живёт между ходами. После каждого нажатия гайки
// едут туда, где должны быть, — от того места, где они сейчас на экране, даже если ещё
// летят. Поэтому выбирать болты и делать ходы можно, не дожидаясь конца полёта.

let ids = [];              // ids[i][k] — номер гайки на k-м месте болта i
const nutEls = new Map();  // номер гайки -> её элемент
let slotEls = [];          // подложки болтов (по ним нажимают)
let nextId = 1;

function updateHeader() {
  const g = store.current;
  $("level-title").textContent = `${LEVELS[g.level].label}, ${CAP} ${nutsWord(CAP)}`;
  $("moves").textContent = `Ходов: ${g.moves}`;
  $("undo").disabled = !g.history.length;
  $("extra").disabled = g.bolts.length - g.start.length >= MAX_EXTRA;
}

// Полная перерисовка без анимации: начало игры, «Отменить», «Заново», новый болт,
// перемотка подсказки, поворот экрана. Полёты, если были, сразу заканчиваются.
function render() {
  const g = store.current;
  const board = $("board");
  updateHeader(); // сначала заголовок: от его высоты зависит, сколько места остаётся болтам
  geo = computeGeo(g.bolts.length);
  nutEls.forEach(stopFlight); // заодно отменяет звуки гаек, которые были в воздухе
  board.innerHTML = "";
  nutEls.clear();
  slotEls = [];
  ids = g.bolts.map((b) => b.map(() => nextId++));
  g.bolts.forEach((b, i) => {
    const pos = geo.bolts[i];
    const slot = document.createElement("button");
    slot.className = "bolt";
    slot.dataset.i = i;
    slot.setAttribute("aria-label", `Болт ${i + 1}`);
    Object.assign(slot.style, { left: `${pos.left}px`, top: `${pos.top}px`, width: `${geo.colW}px`, height: `${geo.rowH}px` });
    slot.innerHTML = boltSVG(i);
    slot.onclick = () => tapBolt(i);
    board.append(slot);
    slotEls.push(slot);
    b.forEach((color, k) => {
      const el = document.createElement("div");
      el.className = "nut";
      el.innerHTML = nutSVG(color);
      nutEls.set(ids[i][k], el);
      board.append(el);
    });
  });
  sync({ instant: true });
}

function targetOf(i, k, lifted) {
  const p = nutPos(i, k);
  return { x: p.x, y: p.y - (lifted ? geo.lift : 0) };
}

// Где гайка нарисована прямо сейчас (с учётом идущей анимации).
function shownAt(el) {
  const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
  return { x: parseFloat(el.style.left) + m.m41, y: parseFloat(el.style.top) + m.m42 };
}

// Расставляет гайки по местам. moved: { from, ids } — гайки, которые только что сделали ход.
function sync({ instant = false, moved = null } = {}) {
  const g = store.current;
  updateHeader();
  slotEls.forEach((s, i) => s.classList.toggle("selected", selected === i));
  const shown = new Map();
  if (!instant) for (const [id, el] of nutEls) if (el.style.left) shown.set(id, shownAt(el));

  g.bolts.forEach((b, i) => {
    const liftFrom = selected === i ? b.length - topRun(b) : b.length;
    b.forEach((_, k) => {
      const id = ids[i][k], el = nutEls.get(id);
      const t = targetOf(i, k, k >= liftFrom);
      const was = { x: parseFloat(el.style.left), y: parseFloat(el.style.top) };
      el.dataset.bolt = i;
      el.dataset.slot = k;
      el.style.left = `${t.x}px`;
      el.style.top = `${t.y}px`;
      if (instant) { stopFlight(el); el.style.zIndex = 10 + 2 * k; return; }
      const q = moved ? moved.ids.indexOf(id) : -1;
      const changed = !(Math.abs(was.x - t.x) < 0.5 && Math.abs(was.y - t.y) < 0.5);
      if (q === -1 && !changed) { if (!el.flight) el.style.zIndex = 10 + 2 * k; return; } // летящая летит дальше
      const p = shown.get(id) || t;
      const dx = p.x - t.x, dy = p.y - t.y;
      if (q !== -1) fly(el, dx, dy, { from: moved.from, to: i, delay: q * STAGGER_MS, midAir: !!el.flight, duration: FLIGHT_MS });
      else if (el.flight) fly(el, dx, dy, { from: null, to: i, delay: 0, midAir: true, duration: Math.max(200, el.flight.end - performance.now()) });
      else fly(el, dx, dy, { from: i, to: i, delay: 0, midAir: false, duration: 160 }); // подъём или опускание
    });
  });
  updateRods();
}

// Полёт гаек: подъём со своего болта, дуга по воздуху и посадка — около 0,6 секунды.
const FLIGHT_MS = 600, STAGGER_MS = 90;

function stopFlight(el) {
  el.getAnimations().forEach((a) => a.cancel());
  if (el.flight) { clearTimeout(el.flight.timer); el.flight.sounds.forEach(clearTimeout); el.flight.overlays.forEach((o) => o.remove()); }
  el.flight = null;
  el.classList.remove("flying");
}

// dx, dy — где гайка сейчас относительно своего нового места.
function fly(el, dx, dy, { from, to, delay, midAir, duration }) {
  stopFlight(el);
  const g = geo;
  const tY = parseFloat(el.style.top);
  const hover = (bi) => g.bolts[bi].rodTop - (2 * g.a + g.H) - g.H * 0.3 - tY; // целиком выше стержня
  const upT = Math.min(0, hover(to));
  let xs, ys, offsets, easings, tiltAt = -1, landKeys, liftKeys = null;
  if (Math.abs(dx) < 1) {
    // Тот же болт: просто вверх или вниз.
    xs = [0, 0]; ys = [dy, 0]; offsets = [0, 1]; easings = [dy < 0 ? "ease-in" : "ease-out", "linear"];
    landKeys = [0, 1];
  } else if (midAir) {
    // Уже в воздухе: сразу по дуге к новому болту.
    const peak = Math.min(dy, upT) - g.H * 0.8;
    xs = [dx, dx / 2, 0, 0, 0]; ys = [dy, peak, upT, 3, 0]; offsets = [0, 0.4, 0.72, 0.92, 1];
    easings = ["ease-in-out", "ease-in-out", "ease-in", "ease-out", "linear"]; tiltAt = 1; landKeys = [2, 3, 4];
  } else {
    const upS = Math.min(dy, hover(from));
    const peak = Math.min(upS, upT) - g.H * 1.2;
    xs = [dx, dx, dx / 2, 0, 0, 0]; ys = [dy, upS, peak, upT, 3, 0]; offsets = [0, 0.22, 0.5, 0.76, 0.93, 1];
    easings = ["ease-out", "ease-in-out", "ease-in-out", "ease-in", "ease-out", "linear"]; tiltAt = 2;
    landKeys = [3, 4, 5]; liftKeys = [0, 1];
  }
  const tilt = dx > 0 ? -14 : 14;
  const timing = { duration, delay, fill: "backwards" };
  el.classList.add("flying");
  el.style.zIndex = 100;
  const anim = el.animate(ys.map((y, k) => ({
    transform: `translate(${xs[k]}px, ${y}px)` + (k === tiltAt ? ` rotate(${tilt}deg)` : ""),
    offset: offsets[k], easing: easings[k],
  })), timing);

  // Пока гайка надета на стержень (при взлёте и при посадке), стержень должен выходить
  // из её отверстия: рисуем над ней кусок стержня, который укорачивается/растёт вместе с ней.
  // Длина считается без округления до нуля, поэтому кусок исчезает ровно тогда,
  // когда отверстие гайки проходит конец стержня.
  const overlay = (bi, keys) => {
    const R = g.bolts[bi].rodTop;
    const v = ys.map((_, k) => tY + g.a + ys[Math.min(Math.max(k, keys[0]), keys[keys.length - 1])] - R);
    const Lmax = Math.max(0, ...v);
    if (Lmax < 0.5) return null;
    const piece = rodFront(bi, R + Lmax);
    piece.classList.add("over");
    $("board").append(piece);
    const cap2 = g.rodW / 2, total = Lmax + cap2;
    piece.animate(v.map((l, k) => ({ clipPath: `inset(0 0 ${(total - (l + cap2)).toFixed(1)}px 0)`, offset: offsets[k], easing: easings[k] })),
      { ...timing, fill: "both" });
    return piece;
  };
  const overlays = [overlay(to, landKeys)];
  if (liftKeys && from !== null) overlays.push(overlay(from, liftKeys));
  const land = () => {
    if (el.flight?.anim !== anim) return;
    clearTimeout(el.flight.timer);
    el.flight.overlays.forEach((o) => o.remove());
    el.flight = null;
    el.classList.remove("flying");
    el.style.zIndex = 10 + 2 * +el.dataset.slot;
    updateRods();
    if (isMove) boltDoneSound(to);
  };
  // Запасной таймер: если сигнал об окончании не пришёл (например, экран погас во время
  // полёта), гайка всё равно садится на место.
  const timer = setTimeout(() => { if (el.flight?.anim === anim) { anim.finish(); land(); } }, delay + duration + 120);
  // Звуки хода: «вжух» при взлёте и звон, когда гайка касается места (чуть раньше конца
  // анимации — телефон выдаёт звук с небольшой задержкой).
  // from === null: гайка уже летела, а её болт тем временем выбрали или отпустили.
  const isMove = from !== to;
  const sounds = [];
  if (isMove && from !== null) sounds.push(setTimeout(() => Sound.play("nutFly"), delay));
  if (isMove) sounds.push(setTimeout(() => Sound.play("nutLand", { slot: +el.dataset.slot }), delay + duration * 0.9));
  el.flight = { anim, timer, sounds, end: performance.now() + delay + duration, overlays: overlays.filter(Boolean) };
  anim.onfinish = land;
}

// Болт собран целиком и все его гайки сели — праздничный звук.
function boltDoneSound(i) {
  const b = store.current.bolts[i];
  if (!b || b.length !== CAP || topRun(b) !== CAP) return;
  if (ids[i].some((id) => nutEls.get(id).flight)) return;
  Sound.play("boltDone");
}

// Куски стержня над открытыми верхними гранями севших гаек (летящие не считаются).
function updateRods() {
  const board = $("board");
  board.querySelectorAll(".rod-front:not(.over)").forEach((p) => p.remove());
  store.current.bolts.forEach((b, i) => {
    const liftFrom = selected === i ? b.length - topRun(b) : b.length;
    const sat = b.map((_, k) => !nutEls.get(ids[i][k]).flight);
    for (let k = 0; k < b.length; k++) {
      if (!sat[k]) continue;
      // Открыта, если выше нет севшей гайки или над ней зазор (верхние приподняты).
      const exposed = k === b.length - 1 || !sat[k + 1] || (k === liftFrom - 1);
      if (!exposed) continue;
      const piece = rodFront(i, parseFloat(nutEls.get(ids[i][k]).style.top) + geo.a);
      if (!piece) continue;
      piece.style.zIndex = 11 + 2 * k;
      board.append(piece);
    }
  });
}

function say(text, ms = 2600) {
  const fb = $("feedback");
  fb.textContent = text;
  clearTimeout(feedbackTimer);
  if (text) feedbackTimer = setTimeout(() => { fb.textContent = ""; }, ms);
}

function shakeBolt(i) {
  const el = slotEls[i];
  if (!el) return;
  el.classList.remove("shake");
  void el.offsetWidth;
  el.classList.add("shake");
}

function tapBolt(i) {
  if (busy) return; // идёт перемотка подсказки
  const g = store.current;
  const bolts = g.bolts;
  if (selected === null) {
    if (!bolts[i].length || (bolts[i].length === CAP && topRun(bolts[i]) === CAP)) { shakeBolt(i); return; }
    selected = i;
    Sound.play("nutLift");
  } else if (selected === i) {
    selected = null;
    Sound.play("nutLower");
  } else {
    const n = movable(bolts, selected, i);
    if (n) {
      const from = selected;
      // Первой улетает верхняя гайка и садится ниже всех новых.
      const movedIds = [];
      for (let q = 0; q < n; q++) { const id = ids[from].pop(); ids[i].push(id); movedIds.push(id); }
      g.history.push(snapshot(g));
      g.bolts = applyMove(bolts, from, i);
      g.moves++;
      selected = null;
      save();
      sync({ moved: { from, ids: movedIds } });
      if (navigator.vibrate) navigator.vibrate(20);
      afterMove();
      return;
    }
    if (bolts[i].length) { selected = i; Sound.play("nutLift"); } // выбрали другой болт
    else shakeBolt(i);
  }
  sync();
}

// Ждём, пока все гайки сядут.
function whenSettled(cb) {
  const busyNow = busy || [...nutEls.values()].some((el) => el.flight);
  if (busyNow) setTimeout(() => whenSettled(cb), 80);
  else cb();
}

function afterMove() {
  const g = store.current;
  if (isSolved(g.bolts)) {
    // Поздравление — когда последняя гайка села (и если за это время ничего не отменили).
    whenSettled(() => setTimeout(() => {
      if (store.current !== g || !isSolved(g.bolts) || !$("win").hidden || g.won) return;
      g.won = true;
      store.solved[g.level]++;
      $("win-message").textContent = MESSAGES[drawFromBag("message", MESSAGES.length)];
      $("win-emoji").textContent = WIN_EMOJI[Math.floor(Math.random() * WIN_EMOJI.length)];
      $("win-sub").textContent = `Всё разложено по местам за ${g.moves} ${movesWord(g.moves)}`;
      save();
      $("win").hidden = false;
      Sound.win();
    }, 250));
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
  save();
  render();
  Sound.play("nutLower");
};

// «Заново» тоже можно отменить: прежняя позиция остаётся в истории.
$("restart").onclick = () => {
  const g = store.current;
  if (busy || (g.history.length === 0 && g.bolts.length === g.start.length)) return;
  g.history.push(snapshot(g));
  g.bolts = g.start.map((b) => b.slice());
  g.moves = 0;
  selected = null;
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
      Sound.play("nutLower");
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
  sync();
  slotEls.forEach((s) => s.classList.remove("hint-from", "hint-to"));
  void slotEls[from].offsetWidth;
  slotEls[from].classList.add("hint-from");
  slotEls[to].classList.add("hint-to");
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

Sound.init("bolts");

history.replaceState({ screen: "menu" }, "");
showPhoto();
renderMenu();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
