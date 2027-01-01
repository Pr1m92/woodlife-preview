import { styles, scenes, sceneById, readFavorites, variants } from "./studio-scenes.mjs?v=picker2";

// Only share the two public image IDs. A comparison never contains the project draft.
export function mountComparison(choose) {
  const dialog = document.createElement("dialog");
  dialog.id = "comparison";
  dialog.setAttribute("aria-labelledby", "compare-title");
  dialog.innerHTML = `
    <div class="compare-head">
      <h2 id="compare-title">Сравните варианты</h2>
      <button type="button" class="dismiss" aria-label="Закрыть сравнение" autofocus>×</button>
    </div>
    <div class="compare-pair"></div>
    <div class="compare-foot">
      <p></p>
      <button type="button" class="subtle-link" aria-live="polite">Скопировать ссылку на сравнение</button>
      <a hidden></a>
    </div>`;
  const picker = document.createElement("dialog");
  picker.id = "compare-picker";
  picker.setAttribute("aria-labelledby", "picker-title");
  picker.innerHTML = `
    <div class="compare-head">
      <h2 id="picker-title"></h2>
      <button type="button" class="dismiss" aria-label="Закрыть выбор" autofocus>×</button>
    </div>
    <div class="compare-types" role="group" aria-label="Тип изображения">
      <button type="button">Фотографии</button>
      <button type="button">Визуализации</button>
    </div>
    <div class="compare-grid"></div>`;
  document.body.append(dialog, picker);
  const types = picker.querySelector(".compare-types");
  const grid = picker.querySelector(".compare-grid");
  const pair = [];
  let items, saved, compact, editing;
  const copy = dialog.querySelector(".compare-foot button");
  const fallback = dialog.querySelector(".compare-foot a");
  const columns = [0, 1].map(index => {
    const card = document.createElement("section");
    card.innerHTML = `
      <button type="button" class="compare-change" aria-haspopup="dialog" aria-controls="compare-picker">
        <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
          <rect x="2" y="2" width="6" height="6" rx="1"/><rect x="12" y="2" width="6" height="6" rx="1"/>
          <rect x="2" y="12" width="6" height="6" rx="1"/><rect x="12" y="12" width="6" height="6" rx="1"/>
        </svg>
        <span><strong></strong><small></small></span>
      </button>
      <figure><img alt=""><figcaption></figcaption></figure>
      <div class="compare-choice"><p></p><button class="button ink" type="button">Выбрать</button></div>`;
    dialog.querySelector(".compare-pair").append(card);
    const change = card.querySelector(".compare-change");
    const pick = card.querySelector(".button");
    change.addEventListener("click", () => {
      editing = index;
      picker.querySelector("h2").innerHTML = position(index, ["Левый вариант", "Правый вариант"], ["Верхний вариант", "Нижний вариант"]);
      showOptions(Boolean(pair[index].author));
      picker.showModal();
    });
    pick.addEventListener("click", () => {
      dialog.close();
      choose(pair[index]);
    });
    return { change, pick, image: card.querySelector("img"), credit: card.querySelector("figcaption"),
      colors: card.querySelector("p") };
  });

  function position(index, wide, narrow) {
    return `<span class="wide-side">${wide[index]}</span><span class="narrow-side">${narrow[index]}</span>`;
  }

  function label(item) {
    const name = compact || (!item.author && !item.solutionId) ? styles[item.style].name : item.title;
    return name + (saved.includes(item) ? " ♥" : "");
  }

  types.children[0].onclick = () => showOptions(true);
  types.children[1].onclick = () => showOptions(false);
  function showOptions(photos) {
    types.children[0].setAttribute("aria-pressed", photos);
    types.children[1].setAttribute("aria-pressed", !photos);
    grid.replaceChildren();
    for (const item of items) {
      if (Boolean(item.author) !== photos) continue;
      const tile = document.createElement("button");
      tile.type = "button";
      const side = pair.indexOf(item);
      tile.disabled = side === 1 - editing;
      tile.setAttribute("aria-pressed", side === editing);
      tile.innerHTML = `<img alt="" loading="lazy"><span></span>`;
      tile.querySelector("img").src = item.thumb;
      tile.querySelector("span").textContent = label(item).replace(" · Фото ", " · ");
      if (side !== -1) {
        const badge = document.createElement("small");
        badge.innerHTML = position(side, ["Слева", "Справа"], ["Сверху", "Снизу"]);
        tile.append(badge);
      }
      tile.onclick = () => {
        pair[editing] = item;
        render();
        picker.close();
      };
      grid.append(tile);
    }
    grid.scrollTop = 0;
  }

  function render() {
    copy.textContent = "Скопировать ссылку на сравнение";
    fallback.hidden = true;
    columns.forEach(({ change, image, credit, colors, pick }, index) => {
      const item = pair[index];
      change.disabled = items.length <= 2;
      change.querySelector("strong").textContent = label(item);
      change.querySelector("small").textContent = compact ? "Сменить стиль" : "Сменить изображение";
      image.src = item.image;
      image.alt = item.alt;
      pick.setAttribute("aria-label", "Выбрать " + item.title);
      colors.textContent = styles[item.style].palette.join(" · ");
      credit.replaceChildren();
      if (item.author) {
        const link = document.createElement("a");
        link.href = item.source;
        link.textContent = item.author + " / Unsplash ↗";
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        credit.append(link);
      } else credit.textContent = "Визуализация · ИИ";
    });
  }

  copy.addEventListener("click", async () => {
    const url = new URL("inspiration.html", location.href);
    url.searchParams.set("scene", pair[0].id);
    url.searchParams.set("compare", pair[1].id);
    url.hash = "styles";
    try {
      await navigator.clipboard.writeText(url.href);
      copy.textContent = "Ссылка скопирована";
    } catch {
      fallback.textContent = fallback.href = url.href;
      fallback.hidden = false;
    }
  });
  for (const modal of [dialog, picker]) {
    modal.querySelector(".dismiss").onclick = () => modal.close();
    modal.addEventListener("click", event => {
      if (event.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) modal.close();
    });
  }

  return (first, second, scope) => {
    saved = [...readFavorites()].map(sceneById).filter(Boolean);
    const fromSaved = !first && !scope;
    first ||= (fromSaved && saved[0]) || scenes["scandi-1"];
    const sameSubject = variants[first.solutionId] || Object.values(scenes);
    const available = fromSaved ? saved : sameSubject;
    if (!second || second === first) {
      second = saved.find(item => item !== first && available.includes(item))
        || sameSubject.find(item => item.style !== first.style && Boolean(item.author) === Boolean(first.author));
    }
    items = [...new Set([...available, first, second])];
    compact = first.solutionId && items.every(item => item.solutionId === first.solutionId);
    types.hidden = !items.some(item => item.author) || items.every(item => item.author);
    pair[0] = first;
    pair[1] = second;
    dialog.querySelector("h2").textContent = compact ? first.title.split(" · ")[0] : "Сравните варианты";
    dialog.querySelector(".compare-foot p").textContent = items.length > 2 ? "Нажмите на название стиля, чтобы сменить вариант." : "";
    render();
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}
