// «Самоцветы»: раскраска по номерам камешками.

const STORAGE_KEY = "gems-v1";
const $ = (id) => document.getElementById(id);
const store = load();

function load() {
  const empty = { size: 1, solved: 0, current: null, pics: {}, done: {} };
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

const picKey = (photo, size) => `${photo}-${size}`;
const gemsWord = (n) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "камешек";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "камешка";
  return "камешков";
};
const colorsWord = (n) => {
  const m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return "цвет";
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "цвета";
  return "цветов";
};

// Заполненность храним битами в base64 (картина 60×80 — около 800 символов).
function packBits(arr) {
  const bytes = new Uint8Array(Math.ceil(arr.length / 8));
  arr.forEach((v, i) => { if (v) bytes[i >> 3] |= 1 << (i & 7); });
  return btoa(String.fromCharCode(...bytes));
}
function unpackBits(str, n) {
  const out = new Uint8Array(n);
  if (!str) return out;
  const bytes = atob(str);
  for (let i = 0; i < n; i++) out[i] = (bytes.charCodeAt(i >> 3) >> (i & 7)) & 1;
  return out;
}

// ---------- Меню ----------

function renderMenu() {
  $("menu-stats").textContent = store.solved ? `Собрано картин: ${store.solved}` : "";
  const cur = store.current && store.pics[store.current];
  $("continue").hidden = !cur;
  if (cur) {
    const [photo, size] = store.current.split("-").map(Number);
    $("continue").textContent = `▶ Продолжить — картина ${photo + 1}, ${SIZES[size].label.toLowerCase()}`;
  }

  $("size-slider").value = store.size;
  const ticks = $("size-ticks");
  ticks.innerHTML = SIZES.map((s, i) => {
    const n = SIZES.length - 1;
    const style = i === 0 ? "left:0" : i === n ? "right:0" : `left:calc(17px + (100% - 34px) * ${i}/${n});transform:translateX(-50%)`;
    return `<span style="${style}">${s.w}×${s.h}</span>`;
  }).join("");
  describeSize();
  renderGallery();
}

function describeSize() {
  const s = SIZES[store.size];
  $("size-name").textContent = s.label;
  $("size-desc").textContent = `${s.w}×${s.h} — ${s.w * s.h} ${gemsWord(s.w * s.h)}, до ${s.colors} ${colorsWord(s.colors)}`;
}

function renderGallery() {
  const box = $("gallery");
  box.innerHTML = "";
  PHOTOS.forEach((src, photo) => {
    const key = picKey(photo, store.size);
    const t = document.createElement("button");
    t.className = "tile" + (store.done[key] ? " done" : "");
    t.style.backgroundImage = `url("${src}")`;
    t.setAttribute("aria-label", `Картина ${photo + 1}`);
    const p = store.pics[key];
    const total = SIZES[store.size].w * SIZES[store.size].h;
    const badge = store.done[key] ? "✓ готово" : p ? `${Math.floor((p.count / total) * 100)}%` : "";
    t.innerHTML = badge ? `<span class="badge">${badge}</span>` : "";
    t.onclick = () => openPicture(photo, store.size);
    box.append(t);
  });
}

$("size-slider").addEventListener("input", (e) => { store.size = +e.target.value; describeSize(); renderGallery(); save(); });

function showMenu() {
  $("game").hidden = true;
  $("win").hidden = true;
  $("menu").hidden = false;
  $("bg").hidden = false;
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

// ---------- Игра: состояние ----------

let pic = null;          // { w, h, cells, palette }
let filled = null;       // 1 — камешек на месте
let remaining = [];      // сколько осталось для каждого цвета
let filledCount = 0;
let selected = 0;        // выбранный цвет
let key = null, photoNo = 0, sizeNo = 0;
const view = { cs: 10, ox: 0, oy: 0, minCs: 4, maxCs: 48 }; // cs — размер клетки в CSS-пикселях
let cw = 0, ch = 0, dpr = 1;
let pulse = null;        // мигающее кольцо вокруг найденного камешка

async function openPicture(photo, size) {
  photoNo = photo; sizeNo = size; key = picKey(photo, size);
  $("menu").hidden = true;
  $("win").hidden = true;
  $("game").hidden = false;
  $("bg").hidden = true;
  if (history.state?.screen !== "game") history.pushState({ screen: "game" }, "");
  $("loading").hidden = false;
  $("pic-title").textContent = `Картина ${photo + 1} · ${SIZES[size].label}`;
  pic = await makePicture(PHOTOS[photo], size, photo + 1);
  const saved = store.pics[key];
  const n = pic.w * pic.h;
  filled = store.done[key] ? new Uint8Array(n).fill(1) : unpackBits(saved?.bits, n);
  remaining = new Array(pic.palette.length).fill(0);
  filledCount = 0;
  for (let i = 0; i < n; i++) { if (filled[i]) filledCount++; else remaining[pic.cells[i]]++; }
  selected = saved && saved.selected < pic.palette.length && remaining[saved.selected] ? saved.selected : firstUnfinished(0);
  if (!store.done[key]) { store.current = key; save(); }
  $("loading").hidden = true;
  renderPalette();          // сначала палитра: она занимает место внизу экрана
  resizeCanvas();
  fitView();
  updateProgress();
  draw();
  // Палитра сразу показывает выбранный цвет (готовые цвета могут быть в начале списка).
  requestAnimationFrame(() => $("palette").children[selected]?.scrollIntoView({ inline: "center", block: "nearest" }));
}

function firstUnfinished(from) {
  for (let k = 0; k < remaining.length; k++) {
    const c = (from + k) % remaining.length;
    if (remaining[c] > 0) return c;
  }
  return 0;
}

function updateProgress() {
  const total = pic.w * pic.h;
  $("progress").textContent = `${Math.floor((filledCount / total) * 100)}% · осталось ${total - filledCount}`;
}

let saveTimer = null;
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
}
function saveNow() {
  clearTimeout(saveTimer);
  if (!key || store.done[key]) return;
  store.pics[key] = { bits: packBits(filled), count: filledCount, selected };
  save();
}

// ---------- Палитра ----------

function renderPalette() {
  const box = $("palette");
  box.innerHTML = "";
  pic.palette.forEach((col, c) => {
    const b = document.createElement("button");
    b.className = "chip";
    b.dataset.c = c;
    const [r, g, bl] = col;
    const light = 0.299 * r + 0.587 * g + 0.114 * bl > 150;
    b.innerHTML = `<span class="dot" style="background:rgb(${r},${g},${bl});color:${light ? "#222" : "#fff"}">${c + 1}</span><span class="left"></span>`;
    b.onclick = () => selectColor(c);
    box.append(b);
  });
  updateChips();
}

function updateChips() {
  [...$("palette").children].forEach((b, c) => {
    b.classList.toggle("selected", c === selected);
    b.classList.toggle("done", remaining[c] === 0);
    b.querySelector(".left").textContent = remaining[c] === 0 ? "✓" : remaining[c];
  });
}

function selectColor(c, scroll = true) {
  selected = c;
  updateChips();
  if (scroll) $("palette").children[c]?.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
  saveSoon();
  draw();
}

function pulseChip(c) {
  const el = $("palette").children[c];
  if (!el) return;
  el.classList.remove("pulse");
  void el.offsetWidth;
  el.classList.add("pulse");
  el.scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
}

let feedbackTimer = null;
function say(text, ms = 2200) {
  $("feedback").textContent = text;
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => { $("feedback").textContent = ""; }, ms);
}

// ---------- Рисование ----------

const canvas = $("canvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
  dpr = window.devicePixelRatio || 1;
  cw = canvas.clientWidth; ch = canvas.clientHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
}

function fitView() {
  view.minCs = Math.min(cw / pic.w, ch / pic.h);
  view.cs = view.minCs;
  view.ox = (cw - pic.w * view.cs) / 2;
  view.oy = (ch - pic.h * view.cs) / 2;
}

// Не даём увести картину за край: если она меньше окна — по центру.
function clampView() {
  view.cs = Math.max(view.minCs, Math.min(view.maxCs, view.cs));
  const pw = pic.w * view.cs, ph = pic.h * view.cs;
  view.ox = pw <= cw ? (cw - pw) / 2 : Math.min(0, Math.max(cw - pw, view.ox));
  view.oy = ph <= ch ? (ch - ph) / 2 : Math.min(0, Math.max(ch - ph, view.oy));
}

function zoomAt(px, py, cs) {
  const u = (px - view.ox) / view.cs, v = (py - view.oy) / view.cs;
  view.cs = Math.max(view.minCs, Math.min(view.maxCs, cs));
  view.ox = px - u * view.cs;
  view.oy = py - v * view.cs;
  clampView();
  draw();
}

// Картинки камешков и пустых гнёзд готовим заранее под текущий размер клетки.
let sprites = null;
function makeSprites() {
  const size = Math.max(4, Math.round(view.cs * dpr));
  if (sprites && sprites.size === size && sprites.colors === pic.palette) return sprites;
  const mk = (paint) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    paint(c.getContext("2d"), size);
    return c;
  };
  const gems = pic.palette.map(([r, g, b]) => mk((x, s) => {
    const R = s * 0.47, cx = s / 2, cy = s / 2;
    // Основа камешка с объёмом: светлее сверху-слева, темнее снизу-справа.
    const grd = x.createRadialGradient(cx - s * 0.16, cy - s * 0.18, s * 0.04, cx, cy, R);
    grd.addColorStop(0, `rgb(${Math.min(255, r + 90)},${Math.min(255, g + 90)},${Math.min(255, b + 90)})`);
    grd.addColorStop(0.55, `rgb(${r},${g},${b})`);
    grd.addColorStop(1, `rgb(${Math.round(r * 0.62)},${Math.round(g * 0.62)},${Math.round(b * 0.62)})`);
    x.fillStyle = grd;
    x.beginPath(); x.arc(cx, cy, R, 0, Math.PI * 2); x.fill();
    // Грани: восьмиугольник поменьше.
    if (s >= 10) {
      x.strokeStyle = "rgba(255,255,255,0.28)";
      x.lineWidth = Math.max(1, s * 0.035);
      x.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (Math.PI / 4) * k + Math.PI / 8, rr = R * 0.58;
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
        if (k) x.lineTo(px, py); else x.moveTo(px, py);
      }
      x.closePath(); x.stroke();
    }
    // Блик.
    x.fillStyle = "rgba(255,255,255,0.75)";
    x.beginPath(); x.ellipse(cx - s * 0.15, cy - s * 0.17, s * 0.09, s * 0.06, -0.6, 0, Math.PI * 2); x.fill();
  }));
  const socket = (fill, ring) => mk((x, s) => {
    x.fillStyle = fill;
    x.beginPath(); x.arc(s / 2, s / 2, s * 0.44, 0, Math.PI * 2); x.fill();
    x.strokeStyle = ring; x.lineWidth = Math.max(1, s * 0.05);
    x.stroke();
  });
  sprites = { size, colors: pic.palette, gems, empty: socket("#f7f3ec", "#d9d1c4"), hi: socket("#fff1b8", "#e8b93c") };
  return sprites;
}

let drawQueued = false;
function draw() {
  if (drawQueued) return;
  drawQueued = true;
  requestAnimationFrame(() => { drawQueued = false; paint(); });
}

function paint() {
  if (!pic) return;
  if (canvas.clientWidth !== cw || canvas.clientHeight !== ch) { onCanvasResize(); return; }
  const sp = makeSprites();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  const cs = view.cs;
  const x0 = Math.max(0, Math.floor(-view.ox / cs)), x1 = Math.min(pic.w - 1, Math.ceil((cw - view.ox) / cs));
  const y0 = Math.max(0, Math.floor(-view.oy / cs)), y1 = Math.min(pic.h - 1, Math.ceil((ch - view.oy) / cs));
  // Подложка картины.
  ctx.fillStyle = "#fbf8f2";
  ctx.fillRect(view.ox, view.oy, pic.w * cs, pic.h * cs);
  const showNumbers = cs >= 14;
  if (showNumbers) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
  }
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const i = y * pic.w + x, c = pic.cells[i];
      const px = view.ox + x * cs, py = view.oy + y * cs;
      if (filled[i]) { ctx.drawImage(sp.gems[c], px, py, cs, cs); continue; }
      ctx.drawImage(c === selected ? sp.hi : sp.empty, px, py, cs, cs);
    }
  }
  if (showNumbers) {
    const fs = Math.floor(cs * 0.42);
    for (const sel of [false, true]) {
      ctx.font = `${sel ? 800 : 500} ${fs}px system-ui, sans-serif`;
      ctx.fillStyle = sel ? "#3b2a00" : "#a39b8f";
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * pic.w + x, c = pic.cells[i];
        if (filled[i] || (c === selected) !== sel) continue;
        ctx.fillText(String(c + 1), view.ox + (x + 0.5) * cs, view.oy + (y + 0.52) * cs);
      }
    }
  }
  if (pulse) {
    const t = (performance.now() - pulse.t0) / 1000;
    if (t > 2) pulse = null;
    else {
      const px = view.ox + (pulse.x + 0.5) * cs, py = view.oy + (pulse.y + 0.5) * cs;
      const r = cs * (0.7 + 0.5 * Math.abs(Math.sin(t * Math.PI * 2)));
      ctx.strokeStyle = "rgba(233, 84, 32, 0.95)";
      ctx.lineWidth = Math.max(3, cs * 0.14);
      ctx.beginPath(); ctx.arc(px, py, r, 0, Math.PI * 2); ctx.stroke();
      draw();
    }
  }
}

// ---------- Пальцы: один палец выкладывает, два — приближают и двигают ----------

const pointers = new Map();
let mode = null;            // "paint" | "pinch" | "wait" (после щипка ждём, пока отпустят)
let stroke = null;          // { last: {x, y}, moved, filledAny, startCell }
let pinch = null;

function canvasPoint(e) {
  const r = canvas.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function cellAt(p) {
  const x = Math.floor((p.x - view.ox) / view.cs), y = Math.floor((p.y - view.oy) / view.cs);
  return x >= 0 && y >= 0 && x < pic.w && y < pic.h ? { x, y } : null;
}

function placeAt(p) {
  const cell = cellAt(p);
  if (!cell) return false;
  const i = cell.y * pic.w + cell.x;
  if (filled[i] || pic.cells[i] !== selected) return false;
  filled[i] = 1;
  filledCount++;
  remaining[selected]--;
  return true;
}

// Проводим пальцем: заполняем все клетки вдоль линии, даже при быстром движении.
function strokeTo(p) {
  const a = stroke.last, d = Math.hypot(p.x - a.x, p.y - a.y);
  const steps = Math.max(1, Math.ceil(d / (view.cs * 0.3)));
  let any = false;
  for (let k = 1; k <= steps; k++) any = placeAt({ x: a.x + ((p.x - a.x) * k) / steps, y: a.y + ((p.y - a.y) * k) / steps }) || any;
  stroke.last = p;
  if (any) afterPlace();
}

function afterPlace() {
  stroke && (stroke.filledAny = true);
  Sound.play("gem");
  updateChips();
  updateProgress();
  saveSoon();
  draw();
  if (remaining[selected] === 0) colorDone();
}

function colorDone() {
  const done = selected;
  if (navigator.vibrate) navigator.vibrate(40);
  if (filledCount === pic.w * pic.h) { finishPicture(); return; }
  Sound.play("colorDone");
  say(`Цвет ${done + 1} готов! ✓`);
  selectColor(firstUnfinished(done + 1));
}

canvas.addEventListener("pointerdown", (e) => {
  if (!pic) return;
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, canvasPoint(e));
  if (pointers.size === 1) {
    mode = "paint";
    const p = canvasPoint(e);
    stroke = { last: p, moved: false, filledAny: false, start: p };
    if (placeAt(p)) afterPlace();
  } else if (pointers.size === 2) {
    mode = "pinch";
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, cs: view.cs, ox: view.ox, oy: view.oy };
  }
});

canvas.addEventListener("pointermove", (e) => {
  if (!pointers.has(e.pointerId)) return;
  const p = canvasPoint(e);
  pointers.set(e.pointerId, p);
  if (mode === "paint") {
    if (Math.hypot(p.x - stroke.start.x, p.y - stroke.start.y) > 6) stroke.moved = true;
    strokeTo(p);
  } else if (mode === "pinch" && pointers.size >= 2) {
    const [a, b] = [...pointers.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y), mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const cs = Math.max(view.minCs, Math.min(view.maxCs, pinch.cs * (d / pinch.d)));
    // Точка картины под пальцами остаётся под пальцами.
    const u = (pinch.mid.x - pinch.ox) / pinch.cs, v = (pinch.mid.y - pinch.oy) / pinch.cs;
    view.cs = cs;
    view.ox = mid.x - u * cs;
    view.oy = mid.y - v * cs;
    clampView();
    draw();
  }
});

function endPointer(e) {
  if (!pointers.has(e.pointerId)) return;
  pointers.delete(e.pointerId);
  if (mode === "paint" && pointers.size === 0) {
    // Нажали мимо: подскажем, какой здесь цвет.
    if (!stroke.moved && !stroke.filledAny) {
      const cell = cellAt(stroke.start);
      if (cell) {
        const i = cell.y * pic.w + cell.x;
        if (!filled[i] && pic.cells[i] !== selected) { say(`Здесь цвет ${pic.cells[i] + 1}`); pulseChip(pic.cells[i]); }
      }
    }
    mode = null;
  } else if (mode === "pinch") {
    mode = pointers.size ? "wait" : null;
  } else if (pointers.size === 0) {
    mode = null;
  }
}
canvas.addEventListener("pointerup", endPointer);
canvas.addEventListener("pointercancel", endPointer);

canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  const p = canvasPoint(e);
  zoomAt(p.x, p.y, view.cs * (e.deltaY < 0 ? 1.15 : 1 / 1.15));
}, { passive: false });

$("zoom-in").onclick = () => zoomAt(cw / 2, ch / 2, view.cs * 1.5);
$("zoom-out").onclick = () => zoomAt(cw / 2, ch / 2, view.cs / 1.5);
$("zoom-fit").onclick = () => { fitView(); draw(); };

// ---------- 🔍 Найти камешек выбранного цвета ----------

$("find").onclick = () => {
  if (!pic) return;
  if (remaining[selected] === 0) selectColor(firstUnfinished(selected));
  // Ближайший к центру экрана незаполненный камешек этого цвета.
  const cu = (cw / 2 - view.ox) / view.cs, cv = (ch / 2 - view.oy) / view.cs;
  let best = null, bd = Infinity;
  for (let i = 0; i < pic.cells.length; i++) {
    if (filled[i] || pic.cells[i] !== selected) continue;
    const x = i % pic.w, y = Math.floor(i / pic.w), d = (x + 0.5 - cu) ** 2 + (y + 0.5 - cv) ** 2;
    if (d < bd) { bd = d; best = { x, y }; }
  }
  if (!best) return;
  view.cs = Math.max(view.cs, Math.min(view.maxCs, 30));
  view.ox = cw / 2 - (best.x + 0.5) * view.cs;
  view.oy = ch / 2 - (best.y + 0.5) * view.cs;
  clampView();
  pulse = { ...best, t0: performance.now() };
  say(`Цвет ${selected + 1}: осталось ${remaining[selected]}`);
  draw();
};

// ---------- Картина собрана ----------

function finishPicture() {
  saveNow();
  store.done[key] = true;
  delete store.pics[key];
  if (store.current === key) store.current = null;
  store.solved++;
  save();
  updateChips();
  fitView();
  draw();
  $("win-message").textContent = MESSAGES[drawFromBag("message", MESSAGES.length)];
  $("win-emoji").textContent = WIN_EMOJI[Math.floor(Math.random() * WIN_EMOJI.length)];
  setTimeout(() => { $("win").hidden = false; Sound.win(); }, 1200);
}

// Следующая ещё не собранная картина того же размера.
function nextPhoto() {
  for (let k = 1; k <= PHOTOS.length; k++) {
    const p = (photoNo + k) % PHOTOS.length;
    if (!store.done[picKey(p, sizeNo)]) return p;
  }
  return (photoNo + 1) % PHOTOS.length;
}

// ---------- Кнопки ----------

$("back").onclick = () => { saveNow(); goToMenu(); };
$("continue").onclick = () => {
  const [photo, size] = store.current.split("-").map(Number);
  openPicture(photo, size);
};
$("next").onclick = () => openPicture(nextPhoto(), sizeNo);
$("look").onclick = () => { $("win").hidden = true; };
$("to-menu").onclick = goToMenu;
// Если поле для картины поменяло размер (палитра, поворот экрана, панель браузера),
// пересчитываем размеры — иначе картина растянется, а пальцы будут попадать мимо.
function onCanvasResize() {
  if ($("game").hidden || !pic) return;
  if (canvas.clientWidth === cw && canvas.clientHeight === ch) return;
  const wasFit = view.cs <= view.minCs + 0.01;
  resizeCanvas();
  view.minCs = Math.min(cw / pic.w, ch / pic.h);
  if (wasFit) fitView(); else clampView();
  sprites = null;
  draw();
}
if (window.ResizeObserver) new ResizeObserver(onCanvasResize).observe(canvas);
window.addEventListener("resize", onCanvasResize);
document.addEventListener("visibilitychange", () => { if (document.hidden) saveNow(); });

// ---------- Запуск ----------

Sound.init("gems");

history.replaceState({ screen: "menu" }, "");
$("bg").style.backgroundImage = `url("${PHOTOS[Math.floor(Math.random() * PHOTOS.length)]}")`;
renderMenu();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js");
}
