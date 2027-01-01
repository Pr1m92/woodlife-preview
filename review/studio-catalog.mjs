import { directions, solutions, rooms, groups } from "./studio-solutions.mjs?v=words4";

import { favoritesKey, readFavorites, sceneById } from "./studio-scenes.mjs?v=words4";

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
  const categories = document.querySelector("#category-list");
  const search = document.querySelector("#item-search");
  const input = search.querySelector("input");
  const clear = search.querySelector("button");
  const noResults = document.querySelector(".no-results");
  const savedLink = document.querySelector(".saved-link");
  let active = "all";
  let section = "solutions";
  let group = "";
  function normalize(value) {
    return value.toLowerCase().replaceAll("ё", "е").trim();
  }
  function selectSection(page, requested) {
    section = page;
    const sets = page === "rooms" ? rooms : page === "items" ? groups : null;
    group = sets && Object.hasOwn(sets, requested) ? requested : Object.keys(sets || {})[0];
    categories.hidden = !sets;
    search.hidden = page !== "items";
    categories.replaceChildren();
    input.value = "";
    list.classList.toggle("pieces", Boolean(sets));
    if (sets) {
      for (const [key, [label]] of Object.entries(sets)) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = label;
        button.dataset.key = key;
        button.addEventListener("click", () => {
          input.value = "";
          group = key;
          history.replaceState(null, "", "#" + page + "/" + key);
          render("all");
        });
        categories.append(button);
      }
    }
    render(page === "saved" ? "saved" : "all");
  }
  input.addEventListener("input", () => render("all"));
  clear.addEventListener("click", () => {
    input.value = "";
    render("all");
    input.focus();
  });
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
    savedLink.setAttribute("aria-label", "Избранное. Сохранено вариантов: " + saved.size);
    title.textContent = ({ rooms: "Мебель по комнатам", items: "Какую мебель ищете?", saved: "Избранное" })[section] || "Решения для дома";
    document.querySelector(".catalog-end span").textContent = active === "saved"
      ? "Подборка хранится в этом браузере."
      : "Иллюстрации созданы с помощью ИИ.";
    filters.hidden = section !== "solutions";
    const words = normalize(input.value).split(/\s+/).filter(Boolean);
    clear.hidden = !input.value;
    for (const button of categories.children) {
      button.setAttribute("aria-pressed", String(!words.length && button.dataset.key === group));
    }
    const selected = section === "rooms" ? rooms[group] : section === "items" ? groups[group] : null;
    const sortKey = selected && !words.length ? section + group : "all";
    if (list.dataset.sort !== sortKey) {
      const ids = sortKey === "all" ? Object.keys(solutions) : selected.slice(1);
      list.prepend(...ids.map(id => document.getElementById("solution-" + id)));
      list.dataset.sort = sortKey;
    }
    let visible = 0;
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
      const item = solutions[id];
      if (active === "saved") card.hidden = !saved.has(id);
      else if (words.length) {
        const terms = normalize([item.title, item.hint, item.terms, item.problem].join(" "));
        card.hidden = !words.every(word => terms.includes(word));
      } else if (selected) card.hidden = !selected.includes(id);
      else card.hidden = !item.direction || (active !== "all" && active !== item.direction);
      if (!card.hidden) visible++;
      updateSaveButton(card.querySelector(".save-idea"), id);
    }
    noResults.hidden = !words.length || visible > 0;
    empty.hidden = active !== "saved" || saved.size > 0;
  }

  function toggle(id) {
    if (saved.has(id)) saved.delete(id);
    else saved.add(id);
    try { localStorage.setItem(favoritesKey, JSON.stringify([...saved])); }
    catch { empty.querySelector("p").textContent = "Браузер не смог сохранить подборку. Она доступна, пока открыта страница."; }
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
    document.querySelector("#idea-pick").firstChild.textContent = idea.hint ? "Обсудить заказ " : "Обсудить проект ";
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
    const build = document.querySelector("#build-kitchen");
    build.hidden = idea.product !== "kitchen";
    const project = new URL("./", location.href);
    for (const key of ["utm_source", "utm_medium", "utm_campaign"]) {
      const value = new URL(location.href).searchParams.get(key);
      if (value) project.searchParams.set(key, value);
    }
    project.searchParams.set("solution", id);
    project.searchParams.set("build", "1");
    project.hash = "brief";
    build.href = project.href;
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

  for (const id of Object.keys(solutions)) {
    const idea = solutions[id];
    const card = document.createElement("article");
    card.dataset.id = id;
    card.id = "solution-" + id;
    card.innerHTML = `
      <button type="button" class="view-idea" aria-haspopup="dialog">
        <span class="idea-frame"><img src="${photo(id)}" alt="" loading="lazy"></span>
        <span class="card-title">${idea.title}<svg class="icon" aria-hidden="true"><use href="#i-arrow-up-right"></use></svg></span>
        <span class="problem">${idea.hint || idea.problem}</span>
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
  empty.querySelector("button").addEventListener("click", () => { location.hash = "rooms"; });
  like.addEventListener("click", () => toggle(sceneId));
  return {
    select(id) { sceneId = id; updateSaveButton(like, id); },
    selectSection,
  };
}
