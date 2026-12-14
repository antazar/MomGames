// «Самоцветы»: превращаем фотографию в картину из пронумерованных самоцветов.
//
// 1) Обрезаем фото по центру до пропорций 3:4 и уменьшаем до W×H клеток.
// 2) Подбираем N цветов методом k-средних (в пространстве Lab, оно ближе к зрению).
// 3) Убираем одинокие «шумные» клетки: такая клетка берёт цвет большинства соседей.
// 4) Нумеруем цвета от тёмных к светлым.
// Всё детерминировано (свой генератор случайных чисел), поэтому из одного фото
// на одном размере всегда получается одна и та же картина — прогресс можно сохранять.

const SIZES = [
  { label: "Крошечная", w: 24, h: 32, colors: 10 },
  { label: "Маленькая", w: 32, h: 43, colors: 14 },
  { label: "Средняя",   w: 40, h: 53, colors: 18 },
  { label: "Большая",   w: 50, h: 67, colors: 22 },
  { label: "Огромная",  w: 60, h: 80, colors: 26 },
];

function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

// sRGB -> Lab
function rgbToLab(r, g, b) {
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const R = lin(r), G = lin(g), B = lin(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let y = (R * 0.2126 + G * 0.7152 + B * 0.0722);
  let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x); y = f(y); z = f(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

// Самоцветы ярче фотографии: усиливаем насыщенность цвета (в HSL).
function vivid([r, g, b], boost = 1.35) {
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let hh = 0, s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    hh = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    hh /= 6;
  }
  s = Math.min(1, s * boost);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const conv = (t) => {
    if (t < 0) t += 1; if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  const out = s === 0 ? [l, l, l] : [conv(hh + 1 / 3), conv(hh), conv(hh - 1 / 3)];
  return out.map((v) => Math.round(v * 255));
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

// Возвращает { w, h, cells: Uint8Array (номер цвета 0..n-1), palette: [[r,g,b], ...] }.
async function makePicture(src, sizeIndex, seed = 1) {
  const { w, h, colors } = SIZES[sizeIndex];
  const img = await loadImage(src);

  // Обрезка до w:h по центру и уменьшение в два шага (сглаживание лучше усредняет).
  const want = w / h, have = img.naturalWidth / img.naturalHeight;
  let sw = img.naturalWidth, sh = img.naturalHeight, sx = 0, sy = 0;
  if (have > want) { sw = sh * want; sx = (img.naturalWidth - sw) / 2; } else { sh = sw / want; sy = (img.naturalHeight - sh) / 2; }
  const mid = document.createElement("canvas");
  mid.width = w * 4; mid.height = h * 4;
  const mctx = mid.getContext("2d");
  mctx.imageSmoothingQuality = "high";
  mctx.drawImage(img, sx, sy, sw, sh, 0, 0, mid.width, mid.height);
  const small = document.createElement("canvas");
  small.width = w; small.height = h;
  const sctx = small.getContext("2d", { willReadFrequently: true });
  sctx.imageSmoothingQuality = "high";
  sctx.drawImage(mid, 0, 0, w, h);
  const data = sctx.getImageData(0, 0, w, h).data;

  const n = w * h;
  // Растягиваем контраст: самые тёмные 2 % пикселей станут тёмными, самые светлые 2 % — светлыми.
  const lum = [];
  for (let i = 0; i < n; i++) lum.push(0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]);
  lum.sort((a, b) => a - b);
  const lo = lum[Math.floor(n * 0.02)], hi = Math.max(lo + 1, lum[Math.floor(n * 0.98)]);
  const stretch = (v) => Math.max(0, Math.min(255, ((v - lo) / (hi - lo)) * 235 + 10));
  const rgb = new Float32Array(n * 3), lab = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = stretch(data[i * 4]), g = stretch(data[i * 4 + 1]), b = stretch(data[i * 4 + 2]);
    rgb.set([r, g, b], i * 3);
    lab.set(rgbToLab(r, g, b), i * 3);
  }

  // k-средних с начальной расстановкой k-means++.
  const rand = seededRandom(seed * 7919 + sizeIndex * 104729);
  const k = colors;
  const centers = new Float32Array(k * 3);
  const dist2 = (i, c) => {
    const a = lab[i * 3] - centers[c * 3], b = lab[i * 3 + 1] - centers[c * 3 + 1], d = lab[i * 3 + 2] - centers[c * 3 + 2];
    return a * a + b * b + d * d;
  };
  const first = Math.floor(rand() * n);
  centers.set(lab.subarray(first * 3, first * 3 + 3), 0);
  const best = new Float32Array(n).fill(Infinity);
  for (let c = 1; c < k; c++) {
    let sum = 0;
    for (let i = 0; i < n; i++) { best[i] = Math.min(best[i], dist2(i, c - 1)); sum += best[i]; }
    let t = rand() * sum, pick = 0;
    for (let i = 0; i < n; i++) { t -= best[i]; if (t <= 0) { pick = i; break; } }
    centers.set(lab.subarray(pick * 3, pick * 3 + 3), c * 3);
  }
  const assign = new Uint8Array(n);
  for (let iter = 0; iter < 14; iter++) {
    for (let i = 0; i < n; i++) {
      let bi = 0, bd = Infinity;
      for (let c = 0; c < k; c++) { const d = dist2(i, c); if (d < bd) { bd = d; bi = c; } }
      assign[i] = bi;
    }
    const sums = new Float32Array(k * 3), counts = new Uint32Array(k);
    for (let i = 0; i < n; i++) {
      const c = assign[i]; counts[c]++;
      sums[c * 3] += lab[i * 3]; sums[c * 3 + 1] += lab[i * 3 + 1]; sums[c * 3 + 2] += lab[i * 3 + 2];
    }
    for (let c = 0; c < k; c++) if (counts[c]) for (let j = 0; j < 3; j++) centers[c * 3 + j] = sums[c * 3 + j] / counts[c];
  }

  // Убираем одинокие клетки: если у клетки меньше двух соседей того же цвета,
  // она берёт самый частый цвет среди восьми соседей. Два прохода.
  for (let pass = 0; pass < 2; pass++) {
    const next = assign.slice();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, tally = new Map();
      let same = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const c = assign[yy * w + xx];
        if (c === assign[i]) same++;
        tally.set(c, (tally.get(c) || 0) + 1);
      }
      if (same < 2) { let bc = assign[i], bn = -1; for (const [c, m] of tally) if (m > bn) { bn = m; bc = c; } next[i] = bc; }
    }
    assign.set(next);
  }

  // Цвета, которыми закрашено совсем мало клеток (меньше 0,4 % картины), сливаем с ближайшим цветом.
  {
    const counts = new Uint32Array(k);
    for (let i = 0; i < n; i++) counts[assign[i]]++;
    const tiny = (c) => counts[c] > 0 && counts[c] < Math.max(6, n * 0.004);
    const target = new Uint8Array(k).map((_, c) => c);
    for (let c = 0; c < k; c++) if (tiny(c)) {
      let bc = c, bd = Infinity;
      for (let o = 0; o < k; o++) {
        if (o === c || !counts[o] || tiny(o)) continue;
        const a = centers[c * 3] - centers[o * 3], b = centers[c * 3 + 1] - centers[o * 3 + 1], d = centers[c * 3 + 2] - centers[o * 3 + 2];
        const dd = a * a + b * b + d * d;
        if (dd < bd) { bd = dd; bc = o; }
      }
      target[c] = bc;
    }
    for (let i = 0; i < n; i++) assign[i] = target[assign[i]];
  }

  // Средний цвет каждого кластера в RGB, убираем пустые,
  // нумеруем от тёмных к светлым.
  const sums = new Float32Array(k * 3), counts = new Uint32Array(k);
  for (let i = 0; i < n; i++) {
    const c = assign[i]; counts[c]++;
    sums[c * 3] += rgb[i * 3]; sums[c * 3 + 1] += rgb[i * 3 + 1]; sums[c * 3 + 2] += rgb[i * 3 + 2];
  }
  const used = [];
  for (let c = 0; c < k; c++) if (counts[c]) {
    const col = vivid([0, 1, 2].map((j) => sums[c * 3 + j] / counts[c]));
    used.push({ c, col, L: rgbToLab(...col)[0] });
  }
  used.sort((a, b) => a.L - b.L);
  const remap = new Uint8Array(k);
  used.forEach((u, idx) => { remap[u.c] = idx; });
  const cells = new Uint8Array(n);
  for (let i = 0; i < n; i++) cells[i] = remap[assign[i]];
  return { w, h, cells, palette: used.map((u) => u.col) };
}
