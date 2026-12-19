// Связь игры с общим приложением «Мамины игры».
(() => {
  // Кнопка «Все игры» в меню — только если игру открыли из общего приложения.
  // У отдельно установленных игр её нет: им возвращаться некуда.
  if (new URLSearchParams(location.search).has("app")) {
    const style = document.createElement("style");
    style.textContent = `
      .home-btn {
        display: inline-flex; align-items: center; min-height: 48px; padding: 0 18px;
        font-size: 19px; font-weight: 600; border-radius: 16px;
        background: var(--card); border: 2px solid var(--line);
      }
      .home-btn:active { transform: scale(0.96); }`;
    document.head.append(style);

    const btn = document.createElement("button");
    btn.className = "home-btn";
    btn.id = "home-btn";
    btn.textContent = "← Все игры";
    document.querySelector(".menu-head").before(btn);

    // Возвращаемся «назад», а не открываем главную заново: иначе кнопка «Назад»
    // на телефоне водила бы по кругу вместо выхода из приложения.
    let leaving = false, timer;
    const toHome = () => {
      leaving = true;
      clearTimeout(timer);
      timer = setTimeout(() => location.replace("../"), 700); // если возвращаться некуда
      history.back();
    };
    btn.onclick = () => { if (!leaving) toHome(); };
    // После перезагрузки посреди игры в истории лежит лишний шаг — проходим и его.
    window.addEventListener("popstate", () => { if (leaving) toHome(); });
    window.addEventListener("pagehide", () => { leaving = false; clearTimeout(timer); });
  }

  // Общее приложение уже хранит файлы всех игр, поэтому вторая копия не нужна.
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.getRegistration("../")
      .then((shared) => shared || navigator.serviceWorker.register("sw.js"));
  }
})();
