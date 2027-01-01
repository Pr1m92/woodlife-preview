import { api, finishes, has, products, stages } from "./studio-shared.mjs";
import { readFavorites, sceneById } from "./studio-scenes.mjs";
import { solutions } from "./studio-solutions.mjs";
import { preview } from "./studio-config.mjs";

const form = document.querySelector("#brief-form");
const layoutChoices = document.querySelector("#layout-choices");
const plan = document.querySelector("#project-plan");
const draftKey = "woodlife_studio_draft_v2";
const briefMessage = document.querySelector("#brief-message");
const params = new URLSearchParams(location.search);
const utm = Object.fromEntries(["utm_source", "utm_medium", "utm_campaign"].map((key) => [key, params.get(key)?.slice(0, 100) ?? ""]));
const segments = {
  straight: [[58, 44, 244, 44]],
  corner: [[58, 44, 244, 44], [58, 88, 44, 112]],
  u: [[58, 44, 244, 44], [58, 88, 44, 112], [258, 88, 44, 112]],
  open: [[58, 44, 244, 44], [58, 94, 44, 106], [258, 94, 44, 106]],
  custom: [],
};
let lastLayout = "custom";
let solutionId = "";
let scene = null;
let requestId = null;
const settings = document.querySelector("#settings");
const confirmation = document.querySelector("#confirmation");
const menu = document.querySelector(".menu");
const nav = document.querySelector("#site-nav");
const viewPlan = plan.querySelector(".view-plan");
const conceptFinishes = { "compact-kitchen": "milk", "kitchen-window": "graphite", "narrow-hallway": "milk", "bathroom-storage": "graphite" };
function toggleMenu(open) {
  menu.setAttribute("aria-expanded", String(open));
  menu.querySelector("use").setAttribute("href", open ? "#i-x" : "#i-menu");
  nav.classList.toggle("expanded", open);
}
menu.addEventListener("click", () => toggleMenu(!nav.classList.contains("expanded")));
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target) && nav.classList.contains("expanded")) toggleMenu(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("expanded")) {
    toggleMenu(false);
    menu.focus();
  }
});
function showSketch(on) {
  plan.querySelector(".sketch").hidden = !on;
  document.querySelector("#brief-photo").hidden = on;
  plan.querySelector(".photo-caption").hidden = on;
  viewPlan.textContent = on ? "Вернуться к идее" : "Показать схему";
}
viewPlan.addEventListener("click", () => showSketch(plan.querySelector(".sketch").hidden));
form.elements.width.addEventListener("invalid", () => { settings.open = true; });

function show(node, message) {
  node.textContent = message;
  node.hidden = false;
}

function readDraft() {
  try { return JSON.parse(localStorage.getItem(draftKey)) ?? {}; }
  catch { return {}; }
}

function buildLayouts(preferred) {
  const product = products[form.elements.product.value];
  lastLayout = has(product.layouts, preferred) ? preferred : product.default;
  layoutChoices.replaceChildren(...Object.entries(product.layouts).map(([id, title]) => {
    const label = document.createElement("label");
    const control = document.createElement("input");
    const text = document.createElement("span");
    control.type = "radio";
    control.name = "layout";
    control.value = id;
    control.checked = id === lastLayout;
    text.textContent = title;
    label.append(control, text);
    return label;
  }));
}

function updatePlan() {
  const { product, layout, finish, width, timing } = Object.fromEntries(new FormData(form));
  lastLayout = layout;
  plan.dataset.finish = finish;
  document.querySelector("#size-label").textContent = ({
    kitchen: "Длина основной стены, см", wardrobe: "Ширина ниши, см", "built-in": "Ширина места, см",
  })[product];
  document.querySelector("#plan-kind").textContent = products[product].label;
  document.querySelector("#plan-layout").textContent = products[product].layouts[layout];
  document.querySelector("#plan-finish").textContent = finishes[finish];
  document.querySelector("#plan-size").textContent = Number(width) > 0 ? width + " см" : "размер после замера";
  const blocks = segments[layout].map(([x, y, w, h]) => {
    const rectangle = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    for (const [key, value] of Object.entries({ x, y, width: w, height: h, rx: 2 })) rectangle.setAttribute(key, value);
    return rectangle;
  });
  document.querySelector("#plan-shape").replaceChildren(...blocks);
  const solution = solutions[solutionId];
  document.querySelector("#selected-solution").hidden = !solution && !scene;
  document.querySelector("#selected-solution-title").textContent = [solution?.title, scene?.title].filter(Boolean).join(" · ");
  document.querySelector("#change-idea").href = scene
    ? scene.href + (solution ? "&solution=" + solutionId : "") : "inspiration.html#solutions";
  plan.querySelector(".photo-caption").textContent = scene?.author ? "Фото · " + scene.author + " / Unsplash" : "Идея · визуализация";
  const image = solutionId || { kitchen: "compact-kitchen", wardrobe: "wardrobe-niche", "built-in": "window-workspace" }[product];
  const photo = document.querySelector("#brief-photo");
  const path = scene?.image || "assets/woodlife/" + image + ".webp";
  if (photo.getAttribute("src") !== path) photo.src = path;
  viewPlan.hidden = layout === "custom";
  if (viewPlan.hidden) showSketch(false);
  document.querySelector("#settings-summary").textContent = [
    !solution && products[product].label, products[product].layouts[layout], finishes[finish],
    width && width + " см", timing,
  ].filter(Boolean).join(" · ");
  try { localStorage.setItem(draftKey, JSON.stringify({ product, layout, finish, width, timing, solutionId, scene: scene?.id })); }
  catch { /* The form still works without browser storage. */ }
}

const sharedSolution = params.get("solution");
const sharedScene = sceneById(params.get("scene"));
const sharedProduct = has(solutions, sharedSolution) ? solutions[sharedSolution].product : sharedScene ? "kitchen" : params.get("product");
const draft = params.has("custom") ? {} : has(products, sharedProduct)
  ? { product: sharedProduct, scene: sharedScene?.id, layout: params.get("layout") || solutions[sharedSolution]?.layout, finish: params.get("finish") || sharedScene?.finish || conceptFinishes[sharedSolution], width: params.get("width"), solutionId: sharedSolution }
  : readDraft();
if (has(products, draft.product)) form.elements.product.value = draft.product;
if (has(finishes, draft.finish)) form.elements.finish.value = draft.finish;
if (Number(draft.width) >= 30 && Number(draft.width) <= 2000) form.elements.width.value = draft.width;
if (draft.timing && [...form.elements.timing.options].some((option) => option.value === draft.timing)) form.elements.timing.value = draft.timing;
if (has(solutions, draft.solutionId) && solutions[draft.solutionId].product === form.elements.product.value) solutionId = draft.solutionId;
buildLayouts(draft.layout || lastLayout);
if (form.elements.product.value === "kitchen") scene = sceneById(draft.scene);
settings.open = !solutionId && !scene;
updatePlan();

function updateSolutionLink(hash = location.hash) {
  const target = new URL(location.href);
  for (const key of ["solution", "product", "layout", "finish", "width"]) target.searchParams.delete(key);
  target.searchParams.delete("custom");
  target.searchParams.delete("scene");
  if (solutionId || scene) {
    if (scene) target.searchParams.set("scene", scene.id);
    if (solutionId) target.searchParams.set("solution", solutionId);
    for (const key of ["layout", "finish", "width"]) {
      const value = form.elements[key]?.value;
      if (value) target.searchParams.set(key, value);
    }
  }
  target.hash = hash;
  history.replaceState(null, "", target);
}

function pickSolution(id) {
  const solution = solutions[id];
  form.hidden = false;
  confirmation.hidden = true;
  settings.open = false;
  showSketch(false);
  if (form.elements.product.value !== solution.product) form.elements.width.value = "";
  form.elements.finish.value = conceptFinishes[id] || "oak";
  scene = null;
  solutionId = id;
  form.elements.product.value = solution.product;
  buildLayouts(solution.layout);
  requestId = null;
  briefMessage.hidden = true;
  updatePlan();
  updateSolutionLink("#brief");
  document.querySelector("#brief").scrollIntoView();
  document.querySelector("#brief-heading").focus({ preventScroll: true });
}
function updateCount() {
  const count = document.querySelector("#saved-count");
  const size = readFavorites().size;
  count.hidden = !size;
  count.textContent = size;
  count.parentElement.setAttribute("aria-label", "Открыть избранное, идей: " + size);
}
updateCount();
window.addEventListener("pageshow", updateCount);
window.addEventListener("storage", updateCount);
for (const link of document.querySelectorAll('a[href^="inspiration.html"]')) {
  const url = new URL(link.href);
  for (const [key, value] of Object.entries(utm)) if (value) url.searchParams.set(key, value);
  link.href = url.href;
}

form.addEventListener("input", (event) => {
  requestId = null;
  if (event.target.name === "product") {
    scene = null;
    solutionId = "";
    form.elements.width.value = "";
    buildLayouts();
  }
  updatePlan();
  if (["product", "layout", "finish", "width"].includes(event.target.name)) updateSolutionLink();
});
for (const link of document.querySelectorAll("[data-preset]")) {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    pickSolution(link.dataset.preset === "kitchen" ? "compact-kitchen" : "wardrobe-niche");
  });
}

function briefText() {
  const values = Object.fromEntries(new FormData(form));
  const product = products[values.product];
  return [
    "Бриф Woodlife",
    scene && "Стиль: " + scene.title + " " + new URL(scene.href, location.href).href,
    solutionId && "Задача: " + solutions[solutionId].problem,
    solutionId && "Решение: " + solutions[solutionId].title,
    "Изделие: " + product.label,
    "Форма: " + product.layouts[values.layout],
    "Фактура: " + finishes[values.finish],
    values.width && "Ширина: " + values.width + " см",
    values.timing && "Старт: " + values.timing,
    values.note.trim() && "Пожелания: " + values.note.trim(),
  ].filter(Boolean).join("\n");
}

document.querySelector("#copy-brief").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(briefText());
    show(briefMessage, "Бриф скопирован. Его можно вставить в сообщение Woodlife.");
  } catch {
    show(briefMessage, briefText());
  }
});

document.querySelector("#share-brief").addEventListener("click", async () => {
  const values = new FormData(form);
  const url = new URL(location.pathname, location.origin);
  if (scene) url.searchParams.set("scene", scene.id);
  if (solutionId) url.searchParams.set("solution", solutionId);
  for (const key of ["product", "layout", "finish", "width"]) {
    if (values.get(key)) url.searchParams.set(key, values.get(key));
  }
  url.hash = "brief";
  try {
    await navigator.clipboard.writeText(url.href);
    show(briefMessage, "Ссылка скопирована. В ней только настройки проекта, без контактов.");
  } catch {
    const link = document.createElement("a");
    link.href = url.href;
    link.textContent = url.href;
    briefMessage.replaceChildren(link);
    briefMessage.hidden = false;
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  requestId ??= globalThis.crypto?.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, "0")).join("");
  try {
    const result = await api("leads", { ...Object.fromEntries(new FormData(form)), solutionId, sceneId: scene?.id || "", requestId, ...utm });
    form.hidden = true;
    confirmation.hidden = false;
    document.querySelector("#sent-title").textContent = preview ? "Демо-заявка создана" : "Заявка принята";
    document.querySelector("#sent-detail").textContent = preview
      ? "Откройте кабинет в этом браузере, чтобы увидеть заявку. В мастерскую она не отправлена."
      : "Сохраните код заявки. По нему можно проверить статус заказа на сайте.";
    document.querySelector("#copy-code span").textContent = result.code;
    document.querySelector("#code-status").textContent = "";
    document.querySelector("#tracking-result").hidden = true;
    confirmation.focus();
    document.querySelector("#tracking-form").elements.code.value = result.code;
    form.elements.name.value = preview ? "Демо-клиент" : "";
    form.elements.contact.value = preview ? "@woodlife_demo" : "";
    form.elements.note.value = "";
    form.elements.consent.checked = preview;
    requestId = null;
  } catch (error) {
    show(briefMessage, error.message + " Бриф можно скопировать и отправить в ВК.");
  } finally { button.disabled = false; }
});

const tracking = document.querySelector("#tracking-form");
document.querySelector("#copy-code").addEventListener("click", async () => {
  const status = document.querySelector("#code-status");
  try {
    await navigator.clipboard.writeText(document.querySelector("#copy-code span").textContent);
    status.textContent = "Код скопирован";
  } catch { status.textContent = "Выделите код и скопируйте его вручную."; }
});
document.querySelector("#check-now").addEventListener("click", () => {
  tracking.elements.code.value = document.querySelector("#copy-code span").textContent;
  tracking.requestSubmit();
});
document.querySelector("#another").addEventListener("click", () => {
  confirmation.hidden = true;
  briefMessage.hidden = true;
  form.hidden = false;
  settings.querySelector("summary").focus();
});
if (preview) {
  for (const el of document.querySelectorAll(".demo-label, #demo-notice, #demo-desk")) el.hidden = false;
  for (const el of document.querySelectorAll("#comment, #client-data, .consent")) el.hidden = true;
  form.elements.consent.checked = true;
  form.elements.name.readOnly = true;
  form.elements.contact.readOnly = true;
  form.elements.name.value = "Демо-клиент";
  form.elements.contact.value = "@woodlife_demo";
  document.querySelector("#brief-submit").childNodes[0].textContent = "Отправить демо-заявку ";
  tracking.elements.code.placeholder = "Например, WL-DEMO-KITCHEN";
}
tracking.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = tracking.querySelector("button");
  const result = document.querySelector("#tracking-result");
  button.disabled = true;
  show(result, "Ищем заказ…");
  try {
    const order = await api("tracking", { code: tracking.elements.code.value });
    const date = order.deadline ? new Intl.DateTimeFormat("ru", { dateStyle: "long" }).format(new Date(order.deadline + "T12:00:00")) : "";
    show(result, "Этап: " + stages[order.stage] + (date ? ". Плановый срок: " + date + "." : "."));
  } catch (error) { show(result, error.message); }
  finally { button.disabled = false; }
});
