import "./studio-nav.mjs";
import { mountComparison } from "./studio-compare.mjs?v=compare3";
import { kitchenParts, decodeParts, encodeParts, partsText } from "./studio-parts.mjs";
import { api, finishes, has, products, stages } from "./studio-shared.mjs?v=picker2";
import { readFavorites, sceneById, styles, variant, matchesProject } from "./studio-scenes.mjs?v=picker2";
import { solutions } from "./studio-solutions.mjs?v=picker2";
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
  single: [], custom: [],
};
let lastLayout = "custom";
let solutionId = "";
let scene = null;
let requestId = null;
const settings = document.querySelector("#settings");
const confirmation = document.querySelector("#confirmation");
const viewPlan = plan.querySelector(".view-plan");
const styleTools = document.querySelector("#brief-style");
const removeStyle = document.querySelector("#remove-style");
const compareButton = styleTools.querySelector("button");
const compare = mountComparison(applyStyle);
compareButton.addEventListener("click", () => compare(scene || variant(solutionId, "scandi"), null, solutionId || "interiors"));
removeStyle.addEventListener("click", () => {
  applyStyle(null);
  compareButton.focus({ preventScroll: true });
});
function applyStyle(item) {
  if (item?.solutionId && (!scene || form.elements.finish.value === scene.finish)) form.elements.finish.value = item.finish;
  scene = item;
  showSketch(false);
  requestId = null;
  briefMessage.hidden = true;
  updatePlan();
  updateSolutionLink("#brief");
}

const galleryLinks = [...document.querySelectorAll('a[href^="inspiration.html"]')].map(link => [link, link.href]);
function updateGalleryLinks({ product, layout, finish, width, timing }) {
  const resume = solutionId || (product === "kitchen" && Boolean(scene || width || timing || Object.keys(counts).length || layout !== "custom" || finish !== "oak"));
  for (const [link, base] of galleryLinks) {
    const url = new URL(link.id === "change-idea" ? link.href : base);
    for (const [key, value] of Object.entries(utm)) if (value) url.searchParams.set(key, value);
    if (resume && !(product !== "kitchen" && url.searchParams.has("scene") && link.id !== "change-idea")) {
      for (const [key, value] of Object.entries({ product, layout, finish, width, timing, solution: solutionId, parts: encodeParts(counts) })) {
        if (value) url.searchParams.set(key, value);
      }
      if (scene && !url.searchParams.has("scene")) url.searchParams.set("scene", scene.id);
    }
    link.href = url.href;
  }
}
const conceptFinishes = { "compact-kitchen": "milk", "kitchen-window": "graphite", "narrow-hallway": "milk", "bathroom-storage": "graphite" };
function showSketch(on) {
  plan.querySelector(".sketch").hidden = !on;
  document.querySelector("#brief-photo").hidden = on;
  plan.querySelector(".photo-caption").hidden = on;
  viewPlan.textContent = on ? "Вернуться к интерьеру" : "Показать схему";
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

const parts = document.querySelector("#parts");
const partsSummary = document.querySelector("#parts-summary");
const rows = new Map();
let counts = {};

function updateParts(product, layout) {
  parts.hidden = product !== "kitchen";
  if (parts.hidden) return;
  const ids = Object.keys(counts);
  if (layout === "single") {
    if (!ids.includes(solutionId)) solutionId = ids[0] || "";
  } else if (Object.hasOwn(kitchenParts, solutionId)) solutionId = "";
  partsSummary.textContent = partsText(encodeParts(counts)) || "Шкафы, тумбы, ящики и столешница";
  document.querySelector("#parts-action").textContent = parts.open ? "Свернуть" : ids.length ? "Изменить" : "Выбрать";
  document.querySelector("#reset-parts").disabled = !ids.length;
  for (const [id, row] of rows) {
    const n = counts[id] || 0;
    row.querySelector("output").textContent = n;
    row.querySelector(".less").disabled = !n;
    row.querySelector(".more").disabled = n === 99;
    row.classList.toggle("chosen", n > 0);
  }
}

function changeParts(next) {
  const keys = Object.keys(next);
  const oldKeys = Object.keys(counts);
  if (lastLayout === "single" && ((keys.length > 1) !== (oldKeys.length > 1) || (keys.length <= 1 && keys[0] !== oldKeys[0]))) {
    form.elements.width.value = "";
  }
  counts = next;
  requestId = null;
  briefMessage.hidden = true;
  updatePlan();
  updateSolutionLink();
}

for (const [id, [label, hint]] of Object.entries(kitchenParts)) {
  const row = document.createElement("div");
  row.className = "part-row";
  row.innerHTML = `<img alt="" loading="lazy" src="assets/woodlife/${id}.webp">
    <span>${label}<small>${hint}</small></span>
    <div role="group" aria-label="${label}">
      <button class="less" aria-label="Уменьшить количество — ${label}" type="button">−</button>
      <output aria-label="${label}, количество">0</output>
      <button class="more" aria-label="Увеличить количество — ${label}" type="button">+</button>
    </div>`;
  for (const button of row.querySelectorAll("button")) {
    button.addEventListener("click", () => {
      const next = { ...counts };
      const n = (counts[id] || 0) + (button.classList.contains("more") ? 1 : -1);
      if (n > 0) next[id] = n;
      else delete next[id];
      changeParts(next);
      if (button.disabled) row.querySelector("button:enabled").focus({preventScroll:true});
    });
  }
  rows.set(id, row);
  document.querySelector("#parts-list").append(row);
}
parts.addEventListener("toggle", () => {
  updateParts(form.elements.product.value, lastLayout);
  updateSolutionLink();
});
document.querySelector("#reset-parts").addEventListener("click", () => changeParts({}));
document.querySelector("#finish-parts").addEventListener("click", () => {
  parts.open = false;
  parts.querySelector("summary").focus();
});
function projectTitle() {
  if (lastLayout === "single" && Object.keys(counts).length > 1) return "Мебель для кухни";
  return solutions[solutionId]?.title;
}

function updatePlan() {
  const { product, layout, finish, width, timing } = Object.fromEntries(new FormData(form));
  lastLayout = layout;
  plan.dataset.finish = finish;
  const single = layout === "single";
  updateParts(product, layout);
  if (scene?.solutionId && scene.solutionId !== solutionId) scene = variant(solutionId, scene.style);
  const several = product === "kitchen" && single && Object.keys(counts).length > 1;
  const length = solutionId === "countertop" && !several;
  document.querySelector("#layout-label").textContent = ({
    kitchen: "Какая планировка вам подходит?", wardrobe: "Какой шкаф вам нужен?", "built-in": "Где будет стоять мебель?",
  })[product];
  form.elements.width.placeholder = single && !length && !several ? "Например, 60" : "Например, 300";
  document.querySelector("#size-label").textContent = several ? "Длина стены, см" : single ? (length ? "Длина столешницы, см" : "Ширина изделия, см") : ({
    kitchen: "Длина основной стены, см", wardrobe: layout === "straight" ? "Ширина ниши, см" : "Ширина шкафа или гардеробной, см", "built-in": "Доступная ширина, см",
  })[product];
  document.querySelector("#plan-kind").textContent = products[product].label;
  document.querySelector("#plan-layout").textContent = products[product].layouts[layout];
  document.querySelector("#plan-finish").textContent = finishes[finish];
  document.querySelector("#plan-size").textContent = Number(width) > 0 ? width + " см" : "Размер уточним на замере";
  const blocks = segments[layout].map(([x, y, w, h]) => {
    const rectangle = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    for (const [key, value] of Object.entries({ x, y, width: w, height: h, rx: 2 })) rectangle.setAttribute(key, value);
    return rectangle;
  });
  document.querySelector("#plan-shape").replaceChildren(...blocks);
  const solution = solutions[solutionId];
  document.querySelector("#selected-solution").hidden = !solution && !scene;
  document.querySelector("#selected-solution-title").textContent = [projectTitle(), scene && styles[scene.style].name].filter(Boolean).join(" · ");
  const changeIdea = document.querySelector("#change-idea");
  changeIdea.href = scene ? scene.href + "#styles" : solution?.hint ? "inspiration.html#items" : "inspiration.html#solutions";
  changeIdea.textContent = scene ? "Все стили" : "Выбрать другой вариант";
  styleTools.hidden = !solutionId && product !== "kitchen";
  removeStyle.hidden = !scene;
  updateGalleryLinks({ product, layout, finish, width, timing });
  plan.querySelector(".photo-caption").textContent = scene?.author ? "Фото · " + scene.author + " / Unsplash" : "Пример интерьера · ИИ";
  const image = solutionId || { kitchen: "compact-kitchen", wardrobe: "wardrobe-niche", "built-in": "window-workspace" }[product];
  const photo = document.querySelector("#brief-photo");
  photo.alt = scene?.alt || solution?.title || products[product].label;
  const path = scene?.image || (image === "island" ? variant(image, "scandi").image : "assets/woodlife/" + image + ".webp");
  if (photo.getAttribute("src") !== path) photo.src = path;
  viewPlan.hidden = single || layout === "custom";
  if (viewPlan.hidden) showSketch(false);
  document.querySelector("#settings-summary").textContent = [
    !solution && products[product].label, !(single && solution) && products[product].layouts[layout], finishes[finish],
    width && width + " см", timing,
  ].filter(Boolean).join(" · ");
  try { localStorage.setItem(draftKey, JSON.stringify({ product, layout, finish, width, timing, solutionId, parts: encodeParts(counts), scene: scene?.id })); }
  catch { /* The form still works without browser storage. */ }
}

const sharedScene = sceneById(params.get("scene"));
const sharedSolution = params.get("solution") || sharedScene?.solutionId;
const sharedProduct = has(solutions, sharedSolution) ? solutions[sharedSolution].product : sharedScene ? "kitchen" : params.get("product");
const draft = params.has("custom") ? {} : has(products, sharedProduct)
  ? { product: sharedProduct, parts: params.get("parts"), scene: sharedScene?.id, layout: params.get("layout") || solutions[sharedSolution]?.layout, finish: params.get("finish") || sharedScene?.finish || solutions[sharedSolution]?.finish || conceptFinishes[sharedSolution], width: params.get("width"), solutionId: sharedSolution }
  : readDraft();
if (params.has("timing") && has(products, sharedProduct)) draft.timing = params.get("timing");
if (has(products, draft.product)) form.elements.product.value = draft.product;
if (has(finishes, draft.finish)) form.elements.finish.value = draft.finish;
if (Number(draft.width) >= 30 && Number(draft.width) <= 2000) form.elements.width.value = draft.width;
if (draft.timing && [...form.elements.timing.options].some((option) => option.value === draft.timing)) form.elements.timing.value = draft.timing;
if (has(solutions, draft.solutionId) && solutions[draft.solutionId].product === form.elements.product.value) solutionId = draft.solutionId;
if (form.elements.product.value === "kitchen") {
  counts = decodeParts(draft.parts) || {};
  if (!Object.keys(counts).length && Object.hasOwn(kitchenParts, solutionId)) counts[solutionId] = 1;
  parts.open = params.get("build") === "1";
}
buildLayouts(draft.layout || lastLayout);
if (matchesProject(sceneById(draft.scene), solutionId, form.elements.product.value)) scene = sceneById(draft.scene);
settings.open = !solutionId && !scene;
updatePlan();

function updateSolutionLink(hash = location.hash) {
  const target = new URL(location.href);
  for (const key of ["solution", "product", "layout", "finish", "width", "timing"]) target.searchParams.delete(key);
  target.searchParams.delete("custom");
  target.searchParams.delete("parts");
  if (parts.open && !parts.hidden) target.searchParams.set("build", "1");
  else target.searchParams.delete("build");
  if (Object.keys(counts).length) target.searchParams.set("parts", encodeParts(counts));
  target.searchParams.delete("scene");
  if (solutionId || scene || Object.keys(counts).length || target.searchParams.has("build") || params.has("product") || params.has("solution")) {
    target.searchParams.set("product", form.elements.product.value);
    if (scene) target.searchParams.set("scene", scene.id);
    if (solutionId) target.searchParams.set("solution", solutionId);
    for (const key of ["layout", "finish", "width", "timing"]) {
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
  if (form.elements.product.value !== solution.product || lastLayout === "single") form.elements.width.value = "";
  form.elements.finish.value = conceptFinishes[id] || "oak";
  scene = null;
  solutionId = id;
  counts = {};
  parts.open = false;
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
  count.parentElement.setAttribute("aria-label", "Избранное. Сохранено вариантов: " + size);
}
updateCount();
window.addEventListener("pageshow", updateCount);
window.addEventListener("storage", updateCount);

form.addEventListener("input", (event) => {
  requestId = null;
  briefMessage.hidden = true;
  if (event.target.name === "layout" && (lastLayout === "single" || event.target.value === "single")) {
    form.elements.width.value = "";
  }
  if (event.target.name === "product") {
    counts = {};
    parts.open = false;
    scene = null;
    solutionId = "";
    form.elements.width.value = "";
    buildLayouts();
  }
  updatePlan();
  if (["product", "layout", "finish", "width", "timing"].includes(event.target.name)) updateSolutionLink();
});
for (const link of document.querySelectorAll("[data-preset]")) {
  link.addEventListener("click", (event) => {
    event.preventDefault();
    pickSolution(link.dataset.preset === "kitchen" ? "compact-kitchen" : "wardrobe-niche");
  });
}

function briefText() {
  const values = Object.fromEntries(new FormData(form));
  const items = partsText(encodeParts(counts));
  const project = {
    kitchen: { straight: "прямую кухню", corner: "угловую кухню", u: "П‑образную кухню", custom: "кухню", single: "часть кухонного гарнитура" },
    wardrobe: { single: "отдельный шкаф", straight: "шкаф в нишу", corner: "угловой шкаф", open: "открытую гардеробную", custom: "шкаф или гардеробную" },
    "built-in": { straight: "мебель вдоль стены", corner: "мебель в угол", single: "мебель по своим размерам", custom: "мебель по своим размерам" },
  };
  const finish = { oak: "под тёплый дуб", milk: "молочного цвета", graphite: "графитового цвета", sage: "цвета шалфея" };
  return [
    "Здравствуйте! Хочу заказать " + project[values.product][values.layout] + ".",
    solutionId && !Object.hasOwn(kitchenParts, solutionId) && solutionId !== "kitchen-set" && "Мне понравился вариант «" + projectTitle() + "» на вашем сайте.",
    items && "В заказе — " + items + ".",
    scene && "Вот пример интерьера, который мне нравится — " + new URL(scene.href, location.href).href,
    values.layout === "custom" && "Помогите, пожалуйста, с выбором.",
    "Мне нравится отделка " + finish[values.finish] + ".",
    values.width && document.querySelector("#size-label").textContent.replace(", см", "") + " — " + values.width + " см.",
    values.timing && "Планирую начать " + values.timing.toLowerCase() + ".",
    values.note.trim(),
    "Подскажите, сколько это может стоить и какие размеры вам нужны?",
  ].filter(Boolean).join("\n");
}

document.querySelector("#copy-brief").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(briefText());
    show(briefMessage, "Описание скопировано. Вставьте его в сообщение мастеру.");
  } catch {
    show(briefMessage, briefText());
  }
});

document.querySelector("#share-brief").addEventListener("click", async () => {
  const values = new FormData(form);
  const url = new URL(location.pathname, location.origin);
  if (scene) url.searchParams.set("scene", scene.id);
  if (Object.keys(counts).length) url.searchParams.set("parts", encodeParts(counts));
  if (solutionId) url.searchParams.set("solution", solutionId);
  for (const key of ["product", "layout", "finish", "width", "timing"]) {
    if (values.get(key)) url.searchParams.set(key, values.get(key));
  }
  url.hash = "brief";
  try {
    await navigator.clipboard.writeText(url.href);
    show(briefMessage, "Ссылка скопирована. В ней нет ваших контактов и комментария.");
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
    const result = await api("leads", { ...Object.fromEntries(new FormData(form)), solutionId, parts: encodeParts(counts), sceneId: scene?.id || "", requestId, ...utm });
    form.hidden = true;
    confirmation.hidden = false;
    document.querySelector("#sent-title").textContent = preview ? "Пробная заявка готова" : "Спасибо! Мы получили заявку";
    document.querySelector("#sent-detail").textContent = preview
      ? "Откройте кабинет, чтобы посмотреть, как мастер увидит ваш заказ. Заявка осталась в этом браузере."
      : "По этому коду можно проверить статус заказа на сайте. Нажмите на код, чтобы скопировать его.";
    document.querySelector("#copy-code span").textContent = result.code;
    document.querySelector("#code-status").textContent = "";
    document.querySelector("#tracking-result").hidden = true;
    confirmation.focus();
    document.querySelector("#tracking-form").elements.code.value = result.code;
    form.elements.name.value = preview ? "Пример клиента" : "";
    form.elements.contact.value = preview ? "@woodlife_demo" : "";
    form.elements.note.value = "";
    form.elements.consent.checked = preview;
    requestId = null;
  } catch (error) {
    show(briefMessage, error.message);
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
  form.elements.name.value = "Пример клиента";
  form.elements.contact.value = "@woodlife_demo";
  document.querySelector("#brief-submit").childNodes[0].textContent = "Создать пробную заявку ";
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
    const updates = {
      lead: "Заявка получена.", measure: "Уточняем размеры мебели.", design: "Готовим дизайн-проект.",
      contract: "Согласовываем проект, стоимость и сроки.", production: "Изготавливаем мебель.",
      delivery: "Ваш заказ на этапе доставки.", install: "Идёт установка мебели.",
      done: "Заказ выполнен.", closed: "Заявка закрыта.",
    };
    show(result, (updates[order.stage] || stages[order.stage]) + (date && !["done","closed"].includes(order.stage) ? " Ориентировочная дата готовности — " + date + "." : ""));
  } catch (error) { show(result, error.message); }
  finally { button.disabled = false; }
});
