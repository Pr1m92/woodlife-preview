const recordsKey = "woodlife_review_orders_v1";
const sessionKey = "woodlife_review_staff_v1";
const blank = {
  source: "website", attribution: "", solutionId: "", sceneId: "", stage: "lead",
  product: "kitchen", layout: "", finish: "", width: "", timing: "", note: "",
  staffNote: "", nextAction: "", nextDate: "", deadline: "",
  budget: null, paid: null, owner: "", version: 1,
};
let cached;

const examples = [
  { id: "demo-kitchen", code: "WL-DEMO-KITCHEN", name: "Анна · пример", contact: "@woodlife_demo", stage: "measure", solutionId: "kitchen-window", layout: "u", finish: "oak", width: "320", nextAction: "Проверить высоту подоконника", owner: "Дизайнер", budget: 240000, paid: 60000 },
  { id: "demo-wardrobe", code: "WL-DEMO-WARDROBE", name: "Игорь · пример", contact: "@woodlife_example", product: "wardrobe", source: "vk", solutionId: "wardrobe-niche", layout: "straight", finish: "milk", nextAction: "Запросить фото ниши" },
];

function orders() {
  try {
    const stored = JSON.parse(localStorage.getItem(recordsKey));
    if (Array.isArray(stored)) cached = stored;
  } catch { /* Continue with sample rows if storage is unavailable. */ }
  return cached ??= examples.map((row) => ({ ...blank, ...row }));
}

function save() {
  try { localStorage.setItem(recordsKey, JSON.stringify(cached)); }
  catch { /* Keep the same data in memory for the current page. */ }
}

function signedIn() {
  return sessionStorage.getItem(sessionKey) === "yes";
}

function newRecord(value) {
  const id = crypto.randomUUID();
  const row = { ...blank, ...value, id, code: "WL-" + id.replaceAll("-", "").slice(0, 14).toUpperCase() };
  orders().unshift(row);
  save();
  return row;
}

const staffFields = ["product", "source", "stage", "owner", "nextAction", "nextDate", "deadline", "staffNote"];

function staffChanges(body) {
  return {
    ...Object.fromEntries(staffFields.map((field) => [field, String(body[field] ?? "")])),
    budget: body.budget ? Number(body.budget) : null,
    paid: body.paid ? Number(body.paid) : null,
  };
}

export function previewRequest(path, body, method) {
  if (path === "login") {
    sessionStorage.setItem(sessionKey, "yes");
    return { ok: true };
  }
  if (path === "logout") {
    sessionStorage.removeItem(sessionKey);
    return { ok: true };
  }
  if (path === "leads") {
    const { requestId, product, layout, solutionId, sceneId, parts, finish, width, timing } = body;
    const existing = orders().find((row) => row.requestId === requestId);
    if (existing) return { code: existing.code };
    const { code } = newRecord({
      requestId, product, layout, solutionId, sceneId, parts, finish, width, timing,
      name: "Пробная заявка", contact: "@woodlife_demo", nextAction: "Связаться с клиентом",
    });
    return { code };
  }
  if (path === "tracking") {
    const order = orders().find((row) => row.code === String(body.code).trim().toUpperCase());
    if (!order) throw new Error("Не нашли заказ в этом браузере. Для проверки введите WL-DEMO-KITCHEN.");
    return { stage: order.stage, deadline: order.deadline };
  }
  if (!signedIn()) throw new Error("Войдите в кабинет Woodlife.");
  if (path === "orders" && method === "GET") return { orders: orders().map((row) => ({ ...row })) };
  if (path === "orders" && method === "POST") {
    const { id, code } = newRecord({ ...staffChanges(body), name: "Пробный заказ", contact: "@woodlife_demo" });
    return { id, code };
  }
  if (path.startsWith("orders/") && method === "PATCH") {
    const order = orders().find((row) => row.id === path.split("/")[1]);
    if (!order || order.version !== Number(body.version)) throw new Error("Заказ уже изменили. Обновите список и откройте его ещё раз.");
    Object.assign(order, staffChanges(body), { version: order.version + 1 });
    save();
    return { ok: true };
  }
  throw new Error("Эта возможность недоступна в демоверсии.");
}

export function labelPreview() {
  const banner = document.createElement("aside");
  banner.className = "demo-banner";
  banner.textContent = "Это демоверсия кабинета. Все изменения видны только в этом браузере.";
  document.body.prepend(banner);
}
