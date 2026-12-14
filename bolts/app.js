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
let busy = false;         // гайки летят или идёт перемотка — нажатия не принимаем

let selected = null;      // номер выбранного болта
let feedbackTimer = null;

function newGame(level) {
  const bolts = generateLevel(level);
  store.current = { level, start: bolts, bolts, history: [], moves: 0, photo: drawFromBag("photo", PHOTOS.length) };
  save();
  showGame();
}

function showGame() {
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
  const rows = n <= 4 ? [n] : [Math.ceil(n / 2), Math.floor(n / 2)];
  const gap = 6, rowGap = 10;
  const cols = rows[0];
  const colW = Math.min(100, (bw - (cols - 1) * gap) / cols);
  const rowPerW = 4 * 0.36 + 0.2165 + 1.35 * 0.36 + 0.3 + 0.12; // высота ряда на единицу ширины гайки
  const W = Math.min(colW * 0.86, ((bh - (rows.length - 1) * rowGap) / rows.length - 6) / rowPerW);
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

// landing: { bolt, visible } — во время полёта на этом болту видны только первые visible гаек,
// остальные ещё в воздухе, и стержень рисуется по старой верхней гайке.
function render(landing = null) {
  const g = store.current;
  const bolts = g.bolts;
  $("level-title").textContent = LEVELS[g.level].label;
  $("moves").textContent = `Ходов: ${g.moves}`;
  $("undo").disabled = !g.history.length;
  $("extra").disabled = bolts.length - g.start.length >= MAX_EXTRA;

  const board = $("board");
  geo = computeGeo(bolts.length);
  board.innerHTML = "";
  bolts.forEach((b, i) => {
    const pos = geo.bolts[i];
    const slot = document.createElement("button");
    slot.className = "bolt" + (selected === i ? " selected" : "");
    slot.dataset.i = i;
    slot.setAttribute("aria-label", `Болт ${i + 1}`);
    Object.assign(slot.style, { left: `${pos.left}px`, top: `${pos.top}px`, width: `${geo.colW}px`, height: `${geo.rowH}px` });
    slot.innerHTML = boltSVG(i);
    slot.onclick = () => tapBolt(i);
    board.append(slot);

    const liftFrom = selected === i ? b.length - topRun(b) : b.length;     // с этой гайки и выше — приподняты
    const onBolt = landing && landing.bolt === i ? landing.visible : b.length; // сколько гаек уже на месте
    b.forEach((color, k) => {
      const nut = document.createElement("div");
      nut.className = "nut";
      nut.dataset.bolt = i;
      nut.dataset.slot = k;
      const lifted = k >= liftFrom;
      const { x, y } = nutPos(i, k);
      const top = y - (lifted ? geo.lift : 0);
      Object.assign(nut.style, { left: `${x}px`, top: `${top}px` });
      nut.innerHTML = nutSVG(color);
      board.append(nut);
      if (k >= onBolt) return; // ещё летит
      // Верхняя грань открыта, если сверху нет гайки или над ней зазор (верхние приподняты).
      const exposed = k === onBolt - 1 || (k === liftFrom - 1 && liftFrom < onBolt);
      if (exposed) {
        const front = rodFront(i, top + geo.a);
        if (front) board.append(front);
      }
    });
  });
}

// Полёт гаек: подъём со своего болта, дуга по воздуху и посадка — около 0,6 секунды.
const FLIGHT_MS = 600, STAGGER_MS = 90;

function flyNuts(from, to, count, fromLen, toLen) {
  const g = geo;
  const nuts = $("board").querySelectorAll(".nut");
  const src = g.bolts[from], dst = g.bolts[to];
  const hoverAbove = (bolt) => bolt.rodTop - (2 * g.a + g.H) - g.H * 0.3;   // гайка целиком выше стержня
  let longest = 0;
  const landed = []; // куски стержня над уже севшими гайками
  for (let q = 0; q < count; q++) {
    // Первой улетает верхняя гайка и садится ниже всех новых.
    const oldPos = nutPos(from, fromLen - 1 - q);
    oldPos.y -= g.lift; // она была приподнята, когда болт выбрали
    const newPos = nutPos(to, toLen + q);
    const el = [...nuts].find((n) => +n.dataset.bolt === to && +n.dataset.slot === toLen + q);
    if (!el) continue;
    const dx = oldPos.x - newPos.x;
    const up1 = Math.min(oldPos.y, hoverAbove(src)) - newPos.y;
    const up2 = Math.min(newPos.y, hoverAbove(dst)) - newPos.y;
    const peak = Math.min(up1, up2) - g.H * 1.2;
    const tilt = dx > 0 ? -14 : 14;
    const ys = [oldPos.y - newPos.y, up1, peak, up2, 3, 0];
    const offsets = [0, 0.22, 0.5, 0.76, 0.93, 1];
    const easings = ["ease-out", "ease-in-out", "ease-in-out", "ease-in", "ease-out", "linear"];
    const xs = [dx, dx, dx / 2, 0, 0, 0];
    const timing = { duration: FLIGHT_MS, delay: q * STAGGER_MS, fill: "backwards" };
    el.classList.add("flying");
    const anim = el.animate(ys.map((y, k) => ({
      transform: `translate(${xs[k]}px, ${y}px)` + (k === 2 ? ` rotate(${tilt}deg)` : ""),
      offset: offsets[k], easing: easings[k],
    })), timing);

    // Пока гайка надета на стержень (при взлёте и при посадке), стержень должен выходить
    // из её отверстия: рисуем над ней кусок стержня, который укорачивается/растёт вместе с ней.
    const holeAt = (k) => newPos.y + g.a + ys[k];
    // keys — какие ключевые кадры относятся к этому болту; в остальных берём ближайший из них,
    // чтобы кусок стержня оставался скрытым. Длина считается без округления до нуля,
    // поэтому кусок исчезает ровно тогда, когда отверстие гайки проходит конец стержня.
    const overlay = (bi, keys) => {
      const R = g.bolts[bi].rodTop;
      const v = ys.map((_, k) => holeAt(Math.min(Math.max(k, keys[0]), keys[keys.length - 1])) - R);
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
    const lift = overlay(from, [0, 1]);                  // взлёт: от начала до подъёма над стержнем
    const land = overlay(to, [3, 4, 5]);                 // посадка: от зависания над болтом до конца
    anim.onfinish = () => {
      el.classList.remove("flying");
      lift?.remove();
      // Предыдущая севшая гайка теперь закрыта этой — её кусок стержня больше не нужен.
      landed.at(-1)?.remove();
      if (land) { land.classList.replace("over", "settled"); landed.push(land); }
    };
    longest = FLIGHT_MS + q * STAGGER_MS;
  }
  return longest;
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

// Выбранные гайки плавно поднимаются.
function animateLift(i) {
  const b = store.current.bolts[i];
  const from = b.length - topRun(b);
  $("board").querySelectorAll(`.nut[data-bolt="${i}"]`).forEach((el) => {
    if (+el.dataset.slot >= from) el.animate([{ transform: `translateY(${geo.lift}px)` }, { transform: "none" }], { duration: 160, easing: "ease-out" });
  });
}

function tapBolt(i) {
  if (busy) return;
  const prevSelected = selected;
  const g = store.current;
  const bolts = g.bolts;
  if (selected === null) {
    if (!bolts[i].length || (bolts[i].length === CAP && topRun(bolts[i]) === CAP)) { shakeBolt(i); return; }
    selected = i;
  } else if (selected === i) {
    selected = null;
  } else {
    const n = movable(bolts, selected, i);
    if (n) {
      const from = selected, fromLen = bolts[from].length, toLen = bolts[i].length;
      g.history.push(snapshot(g));
      g.bolts = applyMove(bolts, from, i);
      g.moves++;
      selected = null;
      save();
      render({ bolt: i, visible: toLen });
      // Пока гайки летят, нажатия не принимаем.
      busy = true;
      const ms = flyNuts(from, i, n, fromLen, toLen);
      setTimeout(() => {
        busy = false;
        render(); // все гайки сели — стержень проходит через новую верхнюю
        if (navigator.vibrate) navigator.vibrate(20);
        afterMove();
      }, ms);
      return;
    }
    if (bolts[i].length) selected = i;   // выбрали другой болт
    else shakeBolt(i);
  }
  render();
  if (selected !== null && selected !== prevSelected) animateLift(selected);
}

function afterMove() {
  const g = store.current;
  if (isSolved(g.bolts)) {
    store.solved[g.level]++;
    $("win-message").textContent = MESSAGES[drawFromBag("message", MESSAGES.length)];
    $("win-emoji").textContent = WIN_EMOJI[Math.floor(Math.random() * WIN_EMOJI.length)];
    $("win-sub").textContent = `Всё разложено по местам за ${g.moves} ${movesWord(g.moves)}`;
    save();
    setTimeout(() => { $("win").hidden = false; }, 300);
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
