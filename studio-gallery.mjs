import "./studio-nav.mjs";
import { mountComparison } from "./studio-compare.mjs?v=compare3";
import { styles, scenes, sceneById, variants, variant } from "./studio-scenes.mjs?v=picker2";
import { solutions } from "./studio-solutions.mjs?v=picker2";
import { mountCatalog } from "./studio-catalog.mjs?v=picker2";

const $ = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const zoom = $("#zoom");
const strip = $("#style-strip");
const modeButtons = document.querySelectorAll("[data-mode]");
const themes = Object.keys(styles);
const initial = sceneById(params.get("scene"));
const requested = params.get("solution");
let task = initial?.solutionId || (Object.hasOwn(solutions, requested) ? requested : "");
const initialStyle = Object.hasOwn(styles, params.get("style")) ? params.get("style") : "scandi";
let scene = initial && (!task || initial.solutionId || solutions[task].product === "kitchen")
  ? initial : variant(task, initialStyle) || scenes[initialStyle + "-1"];
let resume = !!params.get("product") && params.get("product") === (solutions[task]?.product || "kitchen");
const startingTask = task;
const subject = $("#style-subject");
const picker = $("#subject-picker");
const search = picker.querySelector("input");
const pickerGrid = $("#subject-grid");
const groups = [
  ["Кухни", ["", "kitchen-set", "compact-kitchen", "kitchen-window", "island"]],
  ["Части кухни", ["wall-cabinets", "base-cabinets", "pullout-drawers", "countertop"]],
  ["Шкафы", ["freestanding-wardrobe", "wardrobe-niche", "narrow-hallway", "bathroom-storage"]],
  ["Тумбы и столы", ["media-console", "shoe-cabinet", "vanity", "window-workspace"]],
];
const ids = groups.flatMap(([, items]) => items);
const titleFor = id => solutions[id]?.title || "Кухни в интерьере";
const normalize = text => text.toLowerCase().replaceAll("ё", "е").trim();
let group = 0;
let lastInterior = initial && !initial.solutionId ? initial : null;

function subjectImage(id) {
  if (id) return variant(id, scene.style);
  if (!scene.solutionId) return scene;
  if (lastInterior?.style === scene.style) return lastInterior;
  return scenes[scene.style + (lastInterior && !lastInterior.author ? "-ai" : "-1")];
}

function chooseSubject(id) {
  if (picker.open) picker.close();
  if (id === (scene.solutionId || "")) return;
  const item = subjectImage(id);
  task = id;
  resume = task === startingTask && params.get("product") === (solutions[task]?.product || "kitchen");
  render(item);
}

function showSubjects() {
  const words = normalize(search.value).split(/\s+/).filter(Boolean);
  for (const [i, button] of [...$("#subject-groups").children].entries()) {
    button.setAttribute("aria-pressed", String(!words.length && i === group));
  }
  const visible = words.length ? ids.filter(id => {
    const item = solutions[id];
    const text = normalize([titleFor(id), item?.detail, item?.hint, item?.terms, item?.problem,
      !id && "фото интерьеры фотографии кухня примеры"].filter(Boolean).join(" "));
    return words.every(word => text.includes(word));
  }) : groups[group][1];
  pickerGrid.replaceChildren();
  pickerGrid.classList.toggle("five", visible.length >= 5);
  for (const id of visible) {
    const button = document.createElement("button");
    button.type = "button";
    button.setAttribute("aria-pressed", String(id === (scene.solutionId || "")));
    const photo = document.createElement("img");
    photo.alt = "";
    photo.src = subjectImage(id).thumb;
    const label = document.createElement("span");
    label.textContent = titleFor(id);
    button.append(photo, label);
    button.addEventListener("click", () => chooseSubject(id));
    pickerGrid.append(button);
  }
  $(".picker-empty").hidden = !!visible.length;
  picker.scrollTop = 0;
}

groups.forEach(([label], index) => {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.addEventListener("click", () => {
    group = index;
    search.value = "";
    showSubjects();
  });
  $("#subject-groups").append(button);
});
search.addEventListener("input", showSubjects);
search.addEventListener("keydown", event => {
  if (event.key === "Enter" && pickerGrid.childElementCount === 1) pickerGrid.firstElementChild.click();
});
subject.addEventListener("click", () => {
  search.value = "";
  group = groups.findIndex(([, items]) => items.includes(scene.solutionId || ""));
  showSubjects();
  picker.showModal();
});
$(".picker-close").addEventListener("click", () => picker.close());
picker.addEventListener("click", event => {
  if (event.target !== picker) return;
  const rect = picker.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) picker.close();
});
for (const button of document.querySelectorAll("[data-subject-step]")) {
  button.addEventListener("click", () => {
    const index = ids.indexOf(scene.solutionId || "");
    chooseSubject(ids[(index + Number(button.dataset.subjectStep) + ids.length) % ids.length]);
  });
}

function activate(item) {
  if (item.solutionId !== scene.solutionId) {
    task = item.solutionId || "";
    resume = false;
  }
  scene = item;
  if ($("#styles").hidden) location.hash = "styles";
  else render(item);
}
const projectKeys = ["product", "layout", "finish", "width", "timing", "parts"];
const compare = mountComparison(activate);
$("#compare-scene").addEventListener("click", () => compare(scene));
$("#compare-saved").addEventListener("click", () => compare());
const choices = { photo: {}, ai: {} };
const byMode = {
  photo: Object.values(scenes).filter(item => item.author),
  ai: Object.values(scenes).filter(item => !item.author),
};
const mode = () => scene.author ? "photo" : "ai";

function project(solution, item) {
  const url = new URL("./", location.href);
  for (const key of ["utm_source", "utm_medium", "utm_campaign"]) {
    if (params.get(key)) url.searchParams.set(key, params.get(key));
  }
  if (solution) url.searchParams.set("solution", solution);
  if (item) url.searchParams.set("scene", item.id);
  if (resume && solution === task) {
    for (const key of projectKeys) if (params.get(key)) url.searchParams.set(key, params.get(key));
  }
  if (item?.solutionId && (!initial || params.get("finish") === initial.finish)) url.searchParams.set("finish", item.finish);
  url.hash = "brief";
  return url.href;
}

const catalog = mountCatalog((id, item) => project(id, item || (resume && id === task ? initial : null)), (id, item) => {
  if (id !== task) resume = false;
  task = id;
  scene = item || variant(id, scene.style);
  location.hash = "styles";
}, id => activate(sceneById(id)), style => {
  scene = variant(scene.solutionId, style) || scenes[style + "-" + scene.id.split("-").at(-1)];
});

for (const style of themes) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.style = style;
  button.innerHTML = '<img alt=""><span>' + styles[style].name + '</span>';
  button.addEventListener("click", () => select(style, mode()));
  strip.append(button);
}

function select(style, source) {
  if (scene.solutionId) return render(variant(scene.solutionId, style));
  const suffix = source === "ai" ? "ai" : scene.author ? scene.id.at(-1) : "1";
  render(choices[source][style] || scenes[style + "-" + suffix]);
}

function step(direction) {
  const items = variants[scene.solutionId] || byMode[mode()];
  render(items[(items.indexOf(scene) + direction + items.length) % items.length]);
}

function render(item) {
  scene = item;
  const source = mode();
  const style = styles[item.style];
  const items = variants[item.solutionId] || byMode[source];
  if (!item.solutionId) choices[source][item.style] = item;
  if (!item.solutionId) lastInterior = item;
  subject.querySelector("strong").textContent = titleFor(item.solutionId);
  subject.querySelector("img").src = item.thumb;
  $(".mode").hidden = !!item.solutionId;
  $(".stage").classList.toggle("furniture-view", !!item.solutionId);
  document.body.dataset.theme = item.style;
  const photo = $("#interior");
  photo.src = item.image;
  photo.alt = item.alt;
  if (zoom.open) updateZoom();
  const credit = $("#credit");
  credit.replaceChildren();
  if (item.author) {
    const link = document.createElement("a");
    link.href = item.source;
    link.textContent = item.author + " / Unsplash ↗";
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    credit.append("Фото · ", link);
  } else credit.textContent = "Интерьер создан с помощью ИИ";
  const portfolio = document.createElement("a");
  portfolio.href = "./#projects";
  portfolio.textContent = "Смотреть работы Woodlife";
  $(".disclaimer").replaceChildren(item.solutionId ? "Варианты для вдохновения. Размеры и отделку подберём для вашего дома. " : item.author
    ? "Здесь мы собрали примеры интерьеров с Unsplash. "
    : "Сравните, как выглядит одна и та же кухня в четырёх стилях. ", portfolio);
  $("#position").textContent = String(items.indexOf(item)+1).padStart(2, "0") + " / 0" + items.length;
  $("#style-name").textContent = style.name;
  $("#kind").textContent = task ? solutions[task].title : resume ? "Ваша кухня" : "Кухни на заказ";
  $("#clear-task").hidden = !resume;
  $("#description").textContent = item.copy;
  $("#palette").replaceChildren(...style.palette.map(color => {
    const chip = document.createElement("li");
    chip.textContent = color;
    return chip;
  }));
  for (const button of modeButtons) button.setAttribute("aria-pressed", String(source === button.dataset.mode));
  for (const button of strip.children) {
    const key = button.dataset.style;
    button.setAttribute("aria-pressed", String(item.style === key));
    const preview = variant(item.solutionId, key) || choices[source][key] || scenes[key + (source === "ai" ? "-ai" : "-" + item.id.at(-1))];
    button.querySelector("img").src = preview.thumb;
  }
  catalog.select(scene.id);
  $("#discuss").href = project(task, item);
  $("#discuss").firstChild.textContent = resume ? "Выбрать для проекта " : task ? "Обсудить заказ " : "Хочу такую кухню ";
  for (const link of document.querySelectorAll('.site-head a[href$="#brief"]')) link.href = project(task, item);
  $("#copy-fallback").hidden = true;
  $("#copy-scene").lastChild.textContent = " Скопировать ссылку";
  const url = new URL(location.href);
  url.searchParams.delete("style");
  url.searchParams.delete("compare");
  if (!resume) for (const key of projectKeys) url.searchParams.delete(key);
  url.searchParams.set("scene", item.id);
  if (task) url.searchParams.set("solution", task);
  else url.searchParams.delete("solution");
  history.replaceState(null, "", url);
}

function route() {
  const [routeName, category] = location.hash.slice(1).split("/");
  const section = ["rooms", "items", "solutions", "saved"].includes(routeName) ? routeName : "styles";
  const showStyles = section === "styles";
  if (!showStyles && picker.open) picker.close();
  $("#styles").hidden = !showStyles;
  $("#solutions").hidden = showStyles;
  for (const link of document.querySelectorAll(".browse-nav a, .site-head .saved-link")) {
    if (link.hash === "#" + section) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  if (!showStyles) {
    document.body.dataset.theme = "neutral";
    for (const link of document.querySelectorAll('.site-head a[href$="#brief"]')) link.href = resume ? project(task, scene.solutionId || initial ? scene : null) : "./#brief";
  }
  catalog.selectSection(section, category);
  if (showStyles) render(scene);
  window.scrollTo({top:0, behavior:"instant"});
}

for (const button of modeButtons) button.addEventListener("click", () => select(scene.style, button.dataset.mode));
for (const button of document.querySelectorAll("[data-step]")) button.addEventListener("click", () => step(Number(button.dataset.step)));
$("#clear-task").addEventListener("click", () => { task = scene.solutionId || ""; resume = false; render(scene); });
$("#copy-scene").addEventListener("click", async () => {
  const url = new URL(scene.href, location.href);
  if (task) url.searchParams.set("solution", task);
  try {
    await navigator.clipboard.writeText(url.href);
    $("#copy-scene").lastChild.textContent = " Ссылка скопирована";
  } catch {
    const fallback = $("#copy-fallback");
    fallback.href = fallback.textContent = url.href;
    fallback.hidden = false;
  }
});
function updateZoom() {
  const image = zoom.querySelector("img");
  image.src = scene.image;
  image.alt = scene.alt;
}
$(".enlarge").addEventListener("click", () => { updateZoom(); zoom.showModal(); });
zoom.addEventListener("click", () => zoom.close());
document.addEventListener("keydown", event => {
  if (picker.open || $("#styles").hidden || $("#comparison").open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
  event.preventDefault();
  step(event.key === "ArrowRight" ? 1 : -1);
});
let start;
const photo = $("#interior");
photo.addEventListener("touchstart", event => { start = event.touches.length === 1 ? event.touches[0] : null; }, {passive:true});
photo.addEventListener("touchend", event => {
  if (!start) return;
  const dx = event.changedTouches[0].clientX - start.clientX;
  const dy = event.changedTouches[0].clientY - start.clientY;
  if (Math.abs(dx) > Math.max(50, Math.abs(dy)*1.5)) step(dx < 0 ? 1 : -1);
  start = null;
});
window.addEventListener("hashchange", route);
route();
const partner = sceneById(params.get("compare"));
if (partner && partner !== scene && !$("#styles").hidden) compare(scene, partner);
