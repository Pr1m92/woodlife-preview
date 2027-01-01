import { directions, solutions } from "./studio-solutions.mjs";

import { favoritesKey, readFavorites, sceneById } from "./studio-scenes.mjs";

const photo = (id) => "assets/woodlife/" + id + ".webp";

export function mountCatalog(choose, styleForTask) {
  const saved = new Set([...readFavorites()].filter(id => Object.hasOwn(solutions, id) || sceneById(id)));
  const savedScenes = document.querySelector("#saved-scenes");
  const like = document.querySelector("#like");
  let sceneId = "";
  const filters = document.querySelector("#catalog-filters");
  const list = document.querySelector("#catalog-list");
  const empty = document.querySelector("#empty-saved");
  const count = document.querySelector("#saved-count");
  const modal = document.querySelector("#idea");
  const saveButton = document.querySelector("#idea-save");
  const title = document.querySelector("#catalog-heading");
  const buttons = new Map();
  let active = "all";
  let current = "";

  function updateSaveButton(button, id) {
    button.setAttribute("aria-pressed", String(saved.has(id)));
    button.setAttribute("aria-label", (saved.has(id) ? "Убрать из избранного: " : "В избранное: ") + (sceneById(id) || solutions[id]).title);
  }

  function render(direction) {
    active = direction;
    count.hidden = !saved.size;
    count.textContent = saved.size;
    if (sceneId) updateSaveButton(like, sceneId);
    title.textContent = active === "saved" ? "Избранное" : "Идеи для дома";
    document.querySelector(".catalog-end span").textContent = active === "saved"
      ? "Подборка хранится в этом браузере."
      : "Для этих решений показаны визуализации.";
    filters.hidden = active === "saved";
    savedScenes.replaceChildren();
    if (active === "saved") {
      for (const id of saved) {
        const scene = sceneById(id);
        if (!scene) continue;
        const entry = document.createElement("article");
        entry.innerHTML = `<a class="view-idea" href="${scene.href}"><span class="idea-frame"><img src="${scene.thumb}" alt=""></span><span class="card-title">${scene.title}</span></a>
          <button type="button" class="save-idea"><svg class="icon" aria-hidden="true"><use href="#i-heart"></use></svg></button>`;
        const button = entry.querySelector("button");
        button.addEventListener("click", () => toggle(id));
        updateSaveButton(button, id);
        savedScenes.append(entry);
      }
    }
    savedScenes.hidden = !savedScenes.childElementCount;
    for (const [id, button] of buttons) button.setAttribute("aria-pressed", String(active === id));
    for (const card of list.children) {
      const id = card.dataset.id;
      card.hidden = active === "saved" ? !saved.has(id) : active !== "all" && active !== solutions[id].direction;
      updateSaveButton(card.querySelector(".save-idea"), id);
    }
    empty.hidden = active !== "saved" || saved.size > 0;
  }

  function toggle(id) {
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    try { localStorage.setItem(favoritesKey, JSON.stringify([...saved])); }
    catch { empty.querySelector("p").textContent = "Сохранённые идеи доступны, пока открыта эта страница."; }
    render(active);
    if (modal.open) updateSaveButton(saveButton, current);
    else if (active === "saved") title.focus({preventScroll: true});
  }

  function open(id) {
    current = id;
    const idea = solutions[id];
    document.querySelector("#idea-photo").src = photo(id);
    document.querySelector("#idea-photo").alt = "Визуализация — " + idea.title;
    document.querySelector("#idea-title").textContent = idea.title;
    document.querySelector("#idea-description").textContent = idea.description;
    document.querySelector("#idea-prep").textContent = idea.prep;
    const proof = document.querySelector("#idea-proof");
    proof.hidden = !idea.proof;
    if (idea.proof) {
      const [address, label] = idea.proof;
      proof.href = address.startsWith("#") ? "./" + address : address;
      proof.textContent = label;
    }
    modal.querySelector("details").open = false;
    updateSaveButton(saveButton, id);
    document.querySelector("#style-task").hidden = idea.product !== "kitchen";
    modal.showModal();
  }

  for (const [id, label] of Object.entries(directions)) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = id === "all" ? "Все" : label;
    if (id === "work") {
      button.innerHTML = '<span class="long-filter">Рабочие зоны</span><span class="short-filter">Кабинет</span>';
    }

    button.addEventListener("click", () => render(id));
    buttons.set(id, button);
    filters.append(button);
  }

  const order = ["compact-kitchen", "wardrobe-niche", "window-workspace",
    "kitchen-window", "narrow-hallway", "bathroom-storage"];
  for (const id of order) {
    const idea = solutions[id];
    const card = document.createElement("article");
    card.dataset.id = id;
    card.id = "solution-" + id;
    card.innerHTML = `
      <button type="button" class="view-idea" aria-haspopup="dialog">
        <span class="idea-frame"><img src="${photo(id)}" alt="" loading="lazy"></span>
        <span class="card-title">${idea.title}<svg class="icon" aria-hidden="true"><use href="#i-arrow-up-right"></use></svg></span>
        <span class="problem">${idea.problem}</span>
      </button>
      <button type="button" class="save-idea"><svg class="icon" aria-hidden="true"><use href="#i-heart"></use></svg></button>
      <a class="pick-direct" href="./?solution=${id}#brief" aria-label="Обсудить проект: ${idea.title}">Обсудить проект</a>`;
    card.querySelector(".view-idea").addEventListener("click", () => open(id));
    card.querySelector(".save-idea").addEventListener("click", () => toggle(id));
    card.querySelector(".pick-direct").addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      choose(id);
    });
    list.append(card);
  }
  saveButton.addEventListener("click", () => toggle(current));
  document.querySelector("#idea-pick").addEventListener("click", () => {
    modal.close();
    choose(current);
  });
  document.querySelector("#idea-proof").addEventListener("click", () => modal.close());
  modal.querySelector(".close-idea").addEventListener("click", () => modal.close());
  modal.addEventListener("click", (event) => { if (event.target === modal) modal.close(); });
  modal.addEventListener("close", () => {
    if (active === "saved" && !saved.has(current)) title.focus({preventScroll:true});
  });
  document.querySelector("#style-task").addEventListener("click", (event) => {
    event.preventDefault();
    modal.close();
    styleForTask(current);
  });
  empty.querySelector("button").addEventListener("click", () => { location.hash = "solutions"; });
  like.addEventListener("click", () => toggle(sceneId));
  return {
    select(id) { sceneId = id; updateSaveButton(like, id); },
    render,
  };
}
