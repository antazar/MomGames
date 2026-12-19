// Первым делом — сохранить игры на телефон, чтобы ошибка ниже не помешала играть без интернета.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

// Главная страница: все игры в одном приложении.
// Чтобы добавить игру: допишите её сюда и в tools/build_app.py, затем запустите python3 tools/build_app.py
const GAMES = [
  ["wordsearch", "Найди слова"],
  ["slova", "Слова из слова"],
  ["bolts", "Гайки и болты"],
  ["gems", "Самоцветы"],
  ["krug", "Словокруг"],
];

for (const [dir, name] of GAMES) {
  const card = document.createElement("button");
  card.className = "card";
  card.id = `open-${dir}`;
  const img = document.createElement("img");
  img.src = `${dir}/icons/icon-192.png`;
  img.alt = "";
  img.width = img.height = 192;
  const label = document.createElement("span");
  label.textContent = name;
  card.append(img, label);
  // ?app — чтобы игра показала кнопку «Все игры» (см. shared/home-button.js)
  card.onclick = () => { location.href = `${dir}/?app`; };
  document.getElementById("games").append(card);
}

// Записка и фотография меняются каждый день (по местному времени).
function showDay() {
  const now = new Date();
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  document.getElementById("note").textContent = HOME_NOTES[day % HOME_NOTES.length];
  const photo = PHOTOS[day % PHOTOS.length].replace("../", "");
  document.getElementById("bg").style.backgroundImage = `url("${photo}")`;
}
showDay();
window.addEventListener("pageshow", showDay);
document.addEventListener("visibilitychange", () => { if (!document.hidden) showDay(); });
