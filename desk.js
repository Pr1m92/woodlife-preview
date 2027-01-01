import "./studio-nav.mjs";
import { partsText } from "./studio-parts.mjs";
import { sceneById } from "./studio-scenes.mjs?v=picker2";
import { api, finishes, products, sources, stages } from "./studio-shared.mjs?v=picker2";
import { solutions } from "./studio-solutions.mjs?v=picker2";
import { preview } from "./studio-config.mjs";

const $ = (selector) => document.querySelector(selector);
const loginPanel = $("#login-panel");
const loginMessage = $("#login-message");
const workspace = $("#workspace");
const feedback = $("#desk-feedback");
const records = $("#records");
const search = $("#search");
const stageFilter = $("#stage-filter");
const dialog = $("#order-dialog");
const form = $("#order-form");
const orderMessage = $("#order-message");
const headings = { orders: "Заявки и заказы", schedule: "План работы", clients: "Клиенты" };
const stageOptions = { all: "Все этапы", active: "В работе", overdue: "Требуют внимания", ...stages };
const rubles = new Intl.NumberFormat("ru", { style: "currency", currency: "RUB", maximumFractionDigits: 0 });
const dates = new Intl.DateTimeFormat("ru", { day: "numeric", month: "short", year: "numeric" });
const formFields = ["name", "contact", "product", "source", "stage", "owner", "nextAction", "nextDate", "deadline", "budget", "paid", "staffNote"];

let orders = [];
let editing = null;
let view = "orders";
let customerFilter = "";
let signedIn = false;

if (preview) {
  const { labelPreview } = await import("./studio-demo.mjs");
  labelPreview();
  $("#login-panel h1").textContent = "Кабинет мастерской";
  const password = $("#login-form").elements.password;
  password.required = false;
  password.closest("label").hidden = true;
  $("#login-form button").textContent = "Открыть демоверсию";
  form.elements.name.readOnly = true;
  form.elements.contact.readOnly = true;
}

function el(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}
function message(node, value) {
  node.textContent = value;
  node.hidden = !value;
}
function showWorkspace(visible) {
  signedIn = visible;
  workspace.hidden = !visible;
  loginPanel.hidden = visible;
}
function options(control, choices) {
  control.replaceChildren(...Object.entries(choices).map(([value, name]) => new Option(name, value)));
}
options(stageFilter, stageOptions);
options(form.elements.product, Object.fromEntries(Object.entries(products).map(([id, product]) => [id, product.label])));
options(form.elements.source, sources);
options(form.elements.stage, stages);

function localDay() {
  const day = new Date();
  const part = (number) => String(number).padStart(2, "0");
  return day.getFullYear() + "-" + part(day.getMonth() + 1) + "-" + part(day.getDate());
}
const active = (order) => !["lead", "done", "closed"].includes(order.stage);
const pending = (order) => !["done", "closed"].includes(order.stage);
function late(order) {
  const today = localDay();
  return pending(order) && [order.nextDate, order.deadline].some((day) => day && day < today);
}
function attention(order) {
  return late(order) || (pending(order) && !order.nextAction);
}
function shortDate(value) {
  return value ? dates.format(new Date(value + "T12:00:00")) : "";
}
function contactKey(value) {
  const clean = value.trim().toLowerCase();
  if (clean.startsWith("@")) return clean;
  if (!/^[+\d\s()\-]+$/.test(clean)) return clean;
  const digits = clean.replace(/\D/g, "");
  return digits.length === 11 && digits.startsWith("8") ? "7" + digits.slice(1) : digits;
}
function setView(next, stage = "all", contact = "") {
  view = next;
  customerFilter = contact;
  if (contact) search.value = "";
  stageFilter.value = stage;
  $("#desk-heading").textContent = headings[view];
  $("#filter-label").hidden = view === "clients";
  for (const button of document.querySelectorAll("[data-view]")) {
    if (button.dataset.view === view) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  }
  render();
}
for (const tab of document.querySelectorAll("[data-view]")) tab.addEventListener("click", () => { search.value = ""; setView(tab.dataset.view); });
for (const quick of document.querySelectorAll("[data-stat]")) quick.addEventListener("click", () => { search.value = ""; setView("orders", quick.dataset.stat); });
search.addEventListener("input", () => { customerFilter = ""; render(); });
stageFilter.addEventListener("change", render);

function solutionTitle(order) {
  if (order.layout === "single" && order.parts?.includes(",")) return "Мебель для кухни";
  return solutions[order.solutionId]?.title;
}

function openLink(order, label = order.name) {
  const button = el("button", label, "record-link");
  button.type = "button";
  button.addEventListener("click", () => openOrder(order));
  return button;
}

function orderTable(list) {
  const scroller = el("div", undefined, "table-scroll");
  const table = el("table", undefined, "order-table");
  const header = table.createTHead().insertRow();
  for (const title of ["Клиент", "Этап", "Следующий шаг", "Кто отвечает"]) {
    const th = el("th", title);
    th.scope = "col";
    header.append(th);
  }
  const rows = table.createTBody();
  for (const order of list) {
    const row = rows.insertRow();
    const identity = row.insertCell();
    identity.append(openLink(order), el("span", (solutionTitle(order) ?? products[order.product]?.label ?? order.product) + " · " + (sources[order.source] ?? order.source), "record-meta"));
    const stage = row.insertCell();
    stage.append(el("span", stages[order.stage], "stage " + order.stage));
    const action = row.insertCell();
    action.append(el("span", order.nextAction || (pending(order) ? "Указать, что сделать дальше" : "—")));
    if (order.nextDate) action.append(el("span", shortDate(order.nextDate), "record-meta record-date" + (late(order) ? " late" : "")));
    if (order.deadline) action.append(el("span", "Срок: " + shortDate(order.deadline), "record-meta record-date"));
    const owner = row.insertCell();
    owner.append(el("span", order.owner || "—"));
    if (order.budget !== null) owner.append(el("span", rubles.format(Math.max(0, order.budget - (order.paid ?? 0))) + " к оплате", "record-meta"));
  }
  scroller.append(table);
  return scroller;
}

function clientsView(list) {
  const clients = new Map();
  for (const order of list) {
    const key = contactKey(order.contact);
    if (!clients.has(key)) clients.set(key, []);
    clients.get(key).push(order);
  }
  const sections = [];
  for (const [key, entries] of clients) {
    const details = el("details", undefined, "client-group");
    const { name, contact } = entries[0];
    const summary = el("summary", name);
    summary.append(el("span", contact + " · заказов: " + entries.length));
    const ul = el("ul");
    for (const item of entries) {
      const row = el("li");
      row.append(openLink(item, solutionTitle(item) ?? products[item.product]?.label ?? item.product), el("span", stages[item.stage], "record-meta"));
      ul.append(row);
    }
    const button = el("button", "Все заказы клиента", "subtle-link");
    button.type = "button";
    button.addEventListener("click", () => setView("orders", "all", key));
    details.append(summary, ul, button);
    sections.push(details);
  }
  return sections;
}

function render() {
  $("#stat-new").textContent = orders.filter((order) => order.stage === "lead").length;
  $("#stat-late").textContent = orders.filter(attention).length;
  $("#stat-active").textContent = orders.filter(active).length;
  const term = search.value.trim().toLowerCase();
  let list = orders.filter((order) => (!customerFilter || customerFilter === contactKey(order.contact)) && (
    !term || [order.name, order.contact, order.code, order.owner, sceneById(order.sceneId)?.title, products[order.product]?.label, solutions[order.solutionId]?.title, solutions[order.solutionId]?.terms, partsText(order.parts)]
      .some((value) => value?.toLowerCase().includes(term)) ||
      (/^[+\d\s()\-]+$/.test(term) && contactKey(order.contact).includes(contactKey(term)))
  ));
  if (view === "schedule") {
    list = list.filter(pending).sort((a, b) => (a.nextDate || "9999").localeCompare(b.nextDate || "9999"));
  }
  if (view !== "clients") {
    const filter = stageFilter.value;
    if (filter === "active") list = list.filter(active);
    else if (filter === "overdue") list = list.filter(attention);
    else if (filter !== "all") list = list.filter((order) => order.stage === filter);
  }
  if (!list.length) {
    const box = el("div", undefined, "empty");
    box.append(el("strong", orders.length ? "Ничего не найдено" : "Заявок пока нет"),
      el("p", orders.length ? "Измените запрос или выберите другой этап." : "Заявки с сайта появятся здесь. Если клиент написал во ВКонтакте или Telegram, добавьте его заявку вручную."));
    records.replaceChildren(box);
  } else {
    records.replaceChildren(...(view === "clients" ? clientsView(list) : [orderTable(list)]));
  }
}

async function refresh() {
  const button = $("#refresh");
  button.disabled = true;
  try {
    ({ orders } = await api("orders"));
    showWorkspace(true);
    message(feedback, "");
    render();
  } catch (error) {
    if (signedIn) message(feedback, error.message);
    else if (!error.message.startsWith("Войдите")) message(loginMessage, error.message);
  } finally { button.disabled = false; }
}

$("#login-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const login = event.currentTarget;
  const button = login.querySelector("button");
  button.disabled = true;
  message(loginMessage, "");
  try {
    await api("login", { password: login.elements.password.value });
    login.reset();
    await refresh();
  } catch (error) { message(loginMessage, error.message); }
  finally { button.disabled = false; }
});

$("#logout").addEventListener("click", async () => {
  try {
    await api("logout", {});
    orders = [];
    records.replaceChildren();
    showWorkspace(false);
    $("#login-form").elements.password.focus();
  } catch (error) { message(feedback, error.message); }
});
$("#refresh").addEventListener("click", refresh);
$("#new-order").addEventListener("click", () => openOrder(null));
$("#close-order").addEventListener("click", () => dialog.close());

function openOrder(order) {
  editing = order;
  $("#order-heading").textContent = order ? "Заказ" : "Новая заявка";
  form.reset();
  for (const name of formFields) {
    form.elements[name].value = order?.[name] ?? ({
      stage: "lead", product: "kitchen", source: "other", nextAction: "Связаться с клиентом",
      name: preview ? "Пример клиента" : "", contact: preview ? "@woodlife_demo" : "",
    })[name] ?? "";
  }
  const info = $("#brief-info");
  info.replaceChildren();
  info.hidden = !order;
  if (order) {
    info.append(el("strong", order.code));
    const summary = [order.layout === "single" && solutionTitle(order) ? "" : products[order.product]?.layouts[order.layout], finishes[order.finish], order.width && order.width + " см", order.timing].filter(Boolean).join(" · ");
    const scene = sceneById(order.sceneId);
    if (scene) {
      const link = el("a", "Посмотреть пример · " + scene.title + " ↗");
      link.href = scene.href;
      link.target = "_blank";
      link.rel = "noopener";
      info.append(link);
    }
    const items = partsText(order.parts);
    for (const line of [solutionTitle(order), items && "В заказе — " + items, summary, order.attribution && "Кампания: " + order.attribution, order.note]) {
      if (line) info.append(el("p", line));
    }
  }
  $("#copy-code").hidden = !order;
  message(orderMessage, "");
  dialog.showModal();
}

$("#copy-code").addEventListener("click", async () => {
  if (!editing) return;
  const text = "Ваш код заказа Woodlife — " + editing.code + "\nПроверить статус можно по ссылке " + new URL("./#tracking", location.href);
  try {
    await navigator.clipboard.writeText(text);
    message(orderMessage, "Готово! Вставьте код и ссылку в сообщение клиенту.");
  } catch { message(orderMessage, "Код заказа: " + editing.code); }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  const values = Object.fromEntries(new FormData(form));
  try {
    if (editing) await api("orders/" + editing.id, { ...values, version: editing.version }, "PATCH");
    else await api("orders", values);
    dialog.close();
    await refresh();
  } catch (error) { message(orderMessage, error.message); }
  finally { submit.disabled = false; }
});

refresh();
