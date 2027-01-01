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
      <p>Выберите два варианта в списках над изображениями.</p>
      <button type="button" class="subtle-link" aria-live="polite">Скопировать ссылку на сравнение</button>
      <a hidden></a>
    </div>`;
  document.body.append(dialog);
  const copy = dialog.querySelector(".compare-foot button");
  const fallback = dialog.querySelector(".compare-foot a");
  const columns = [0, 1].map(index => {
    const card = document.createElement("section");
    card.innerHTML = `
      <select aria-label="${index ? "Второй вариант" : "Первый вариант"}"></select>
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

  return (first, second, scope) => {
    const saved = [...readFavorites()].map(sceneById).filter(Boolean);
    const fromSaved = !first && !scope;
    first ||= (fromSaved && saved[0]) || scenes["scandi-1"];
    const sameSubject = variants[first.solutionId] || Object.values(scenes);
    const available = fromSaved ? saved : sameSubject;
    if (!second || second === first) {
      second = saved.find(item => item !== first && available.includes(item))
        || sameSubject.find(item => item.style !== first.style && Boolean(item.author) === Boolean(first.author));
    }
    const items = [...new Set([...available, first, second])];
    const compact = first.solutionId && items.every(item => item.solutionId === first.solutionId);
    dialog.querySelector("h2").textContent = compact ? first.title.split(" · ")[0] : "Сравните варианты";
    dialog.querySelector(".compare-foot p").textContent = compact ? "Выберите два стиля в списках над изображениями." : "Выберите два варианта в списках над изображениями.";
    columns.forEach(({ select }, index) => {
      select.replaceChildren();
      for (const [style, { name }] of Object.entries(styles)) {
        const entries = items.filter(entry => entry.style === style);
        if (!entries.length) continue;
        const group = document.createElement("optgroup");
        group.label = name;
        for (const item of entries) {
          const label = compact ? name : item.title;
          const option = new Option(label + (saved.includes(item) ? " ♥" : ""), item.id);
          (compact ? select : group).append(option);
        }
        if (!compact) select.append(group);
      }
      select.value = (index ? second : first).id;
    });
    render();
    dialog.showModal();
    dialog.scrollTop = 0;
  };
}
