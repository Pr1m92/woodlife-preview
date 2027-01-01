import { styles, scenes, sceneById, readFavorites } from "./studio-scenes.mjs?v=words4";

// Only share the two public image IDs. A comparison never contains the project draft.
export function mountComparison(choose) {
  const dialog = document.createElement("dialog");
  dialog.id = "comparison";
  dialog.setAttribute("aria-labelledby", "compare-title");
  dialog.innerHTML = `
    <div class="compare-head">
      <h2 id="compare-title">Сравните кухни</h2>
      <button type="button" class="dismiss" aria-label="Закрыть сравнение" autofocus>×</button>
    </div>
    <div class="compare-pair"></div>
    <div class="compare-foot">
      <p>В списке над каждой кухней можно выбрать другое фото или визуализацию.</p>
      <button type="button" class="subtle-link" aria-live="polite">Скопировать ссылку на сравнение</button>
      <a hidden></a>
    </div>`;
  document.body.append(dialog);
  const copy = dialog.querySelector(".compare-foot button");
  const fallback = dialog.querySelector(".compare-foot a");
  const columns = [0, 1].map(index => {
    const card = document.createElement("section");
    card.innerHTML = `
      <select aria-label="${index ? "Вторая кухня" : "Первая кухня"}"></select>
      <figure><img alt=""><figcaption></figcaption></figure>
      <div class="compare-choice"><p></p><button class="button ink" type="button">Выбрать</button></div>`;
    dialog.querySelector(".compare-pair").append(card);
    const select = card.querySelector("select");
    select.addEventListener("change", render);
    card.querySelector("button").addEventListener("click", () => {
      dialog.close();
      choose(sceneById(select.value));
    });
    return { select, image: card.querySelector("img"), credit: card.querySelector("figcaption"),
      colors: card.querySelector("p"), pick: card.querySelector("button") };
  });

  function render() {
    copy.textContent = "Скопировать ссылку на сравнение";
    fallback.hidden = true;
    columns.forEach(({ select, image, credit, colors, pick }, index) => {
      const item = sceneById(select.value);
      for (const option of select.options) option.disabled = option.value === columns[1-index].select.value;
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
    url.searchParams.set("scene", columns[0].select.value);
    url.searchParams.set("compare", columns[1].select.value);
    url.hash = "styles";
    try {
      await navigator.clipboard.writeText(url.href);
      copy.textContent = "Ссылка скопирована";
    } catch {
      fallback.textContent = fallback.href = url.href;
      fallback.hidden = false;
    }
  });
  dialog.querySelector(".dismiss").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });

  return (first, second) => {
    const saved = [...readFavorites()].map(sceneById).filter(Boolean);
    first ||= saved[0] || scenes["scandi-1"];
    if (!second || second === first) {
      second = saved.find(item => item !== first)
        || scenes[(first.style === "minimal" ? "scandi" : "minimal") + (first.author ? "-1" : "-ai")];
    }
    columns.forEach(({ select }, index) => {
      select.replaceChildren();
      for (const [style, { name }] of Object.entries(styles)) {
        const group = document.createElement("optgroup");
        group.label = name;
        for (const item of Object.values(scenes).filter(entry => entry.style === style)) {
          group.append(new Option(item.title + (saved.includes(item) ? " ♥" : ""), item.id));
        }
        select.append(group);
      }
      select.value = (index ? second : first).id;
    });
    render();
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}
