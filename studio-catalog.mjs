import { directions, solutions } from "./studio-solutions.mjs";

const storageKey = "woodlife_saved_ideas_v1";
const photo = (id) => "assets/woodlife/" + id + ".webp";

function loadSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(ids)) return new Set(ids.filter((id) => Object.hasOwn(solutions, id)));
  } catch { /* Private browsing can disable storage. */ }
  return new Set();
}

export function mountCatalog(choose) {
  const saved = loadSaved();
  const filters = document.querySelector("#catalog-filters");
  const list = document.querySelector("#catalog-list");
  const empty = document.querySelector("#empty-saved");
  const count = document.querySelector("#saved-count");
  const modal = document.querySelector("#idea");
  const saveButton = document.querySelector("#idea-save");
  const headerSaved = document.querySelector(".saved-link");
  const buttons = new Map();
  let active = "all";
  let current = "";

  function updateSaveButton(button, id) {
    button.setAttribute("aria-pressed", String(saved.has(id)));
    button.setAttribute("aria-label", (saved.has(id) ? "Убрать из избранного: " : "В избранное: ") + solutions[id].title);
  }

  function render(direction) {
    active = direction;
    count.hidden = !saved.size;
    count.textContent = saved.size;
    headerSaved.setAttribute("aria-label", "Открыть избранное, идей: " + saved.size);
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
    try { localStorage.setItem(storageKey, JSON.stringify([...saved])); }
    catch { empty.querySelector("p").textContent = "Сохранённые идеи доступны, пока открыта эта страница."; }
    render(active);
    if (modal.open) updateSaveButton(saveButton, current);
    else if (active === "saved") buttons.get("saved").focus({preventScroll: true});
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
    if (idea.proof) [proof.href, proof.textContent] = idea.proof;
    modal.querySelector("details").open = false;
    updateSaveButton(saveButton, id);
    modal.showModal();
  }

  for (const [id, label] of Object.entries({ ...directions, saved: "Избранное" })) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = id === "all" ? "Все" : label;
    if (id === "work") {
      button.innerHTML = '<span class="long-filter">Рабочие зоны</span><span class="short-filter">Кабинет</span>';
    }
    if (id === "saved") {
      button.setAttribute("aria-label", label);
      button.innerHTML = '<span class="long-filter">Избранное</span><svg class="icon" aria-hidden="true"><use href="#i-heart"></use></svg>';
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
      <a class="pick-direct" href="?solution=${id}#brief" aria-label="Обсудить проект: ${idea.title}">Обсудить проект</a>`;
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
    if (active === "saved" && !saved.has(current)) buttons.get("saved").focus({preventScroll:true});
  });
  headerSaved.addEventListener("click", () => {
    render("saved");
    document.querySelector("#solutions").scrollIntoView();
    buttons.get("saved").focus({preventScroll:true});
  });
  empty.querySelector("button").addEventListener("click", () => {
    render("all");
    buttons.get("all").focus();
  });
  document.querySelectorAll('a[href="#solutions"]').forEach((link) => {
    link.addEventListener("click", () => render("all"));
  });
  render("all");
}
