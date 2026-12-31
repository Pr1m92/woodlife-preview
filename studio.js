import { api, finishes, has, products, stages } from "./studio-shared.mjs";
import { mountCatalog } from "./studio-catalog.mjs";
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
let requestId = null;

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
  document.querySelector("#selected-solution").hidden = !solution;
  document.querySelector("#selected-solution-title").textContent = solution?.title ?? "";
  document.querySelector("#selected-solution-prep").textContent = solution ? solution.prep : "";
  try { localStorage.setItem(draftKey, JSON.stringify({ product, layout, finish, width, timing, solutionId })); }
  catch { /* The form still works without browser storage. */ }
}

const sharedSolution = params.get("solution");
const sharedProduct = has(solutions, sharedSolution) ? solutions[sharedSolution].product : params.get("product");
const draft = has(products, sharedProduct)
  ? { product: sharedProduct, layout: params.get("layout") || solutions[sharedSolution]?.layout, finish: params.get("finish"), width: params.get("width"), solutionId: sharedSolution }
  : readDraft();
if (has(products, draft.product)) form.elements.product.value = draft.product;
if (has(finishes, draft.finish)) form.elements.finish.value = draft.finish;
if (Number(draft.width) >= 30 && Number(draft.width) <= 2000) form.elements.width.value = draft.width;
if (draft.timing && [...form.elements.timing.options].some((option) => option.value === draft.timing)) form.elements.timing.value = draft.timing;
if (has(solutions, draft.solutionId) && solutions[draft.solutionId].product === form.elements.product.value) solutionId = draft.solutionId;
buildLayouts(draft.layout || lastLayout);
updatePlan();

function updateSolutionLink(hash = location.hash) {
  const target = new URL(location.href);
  for (const key of ["solution", "product", "layout", "finish", "width"]) target.searchParams.delete(key);
  if (solutionId) {
    target.searchParams.set("solution", solutionId);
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
  if (form.elements.product.value !== solution.product) form.elements.width.value = "";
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
mountCatalog(pickSolution, solutions[solutionId]?.direction);
document.querySelector("#clear-solution").addEventListener("click", () => {
  solutionId = "";
  requestId = null;
  updatePlan();
  updateSolutionLink();
  document.querySelector("#brief-heading").focus({ preventScroll: true });
});

form.addEventListener("input", (event) => {
  requestId = null;
  if (event.target.name === "product") {
    solutionId = "";
    form.elements.width.value = "";
    buildLayouts();
  }
  updatePlan();
  if (["product", "layout", "finish", "width"].includes(event.target.name)) updateSolutionLink();
});
for (const link of document.querySelectorAll("[data-preset]")) {
  link.addEventListener("click", () => {
    solutionId = "";
    if (form.elements.product.value !== link.dataset.preset) form.elements.width.value = "";
    form.elements.product.value = link.dataset.preset;
    requestId = null;
    buildLayouts();
    updatePlan();
    updateSolutionLink();
  });
}

function briefText() {
  const values = Object.fromEntries(new FormData(form));
  const product = products[values.product];
  return [
    "Бриф Woodlife",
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
    const result = await api("leads", { ...Object.fromEntries(new FormData(form)), solutionId, requestId, ...utm });
    show(briefMessage, "Бриф принят. Код заявки: " + result.code + ". По нему можно посмотреть статус внизу страницы.");
    document.querySelector("#tracking-form").elements.code.value = result.code;
    form.elements.name.value = preview ? "Демо-клиент" : "";
    form.elements.contact.value = preview ? "@woodlife_demo" : "";
    form.elements.note.value = "";
    form.elements.consent.checked = false;
    requestId = null;
  } catch (error) {
    show(briefMessage, error.message + " Бриф можно скопировать и отправить в ВК.");
  } finally { button.disabled = false; }
});

const tracking = document.querySelector("#tracking-form");
if (preview) {
  const { labelPreview } = await import("./studio-demo.mjs");
  labelPreview();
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

