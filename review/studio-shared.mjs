import { preview } from "./studio-config.mjs";

export const stages = {
  lead: "Новая заявка", measure: "Замер", design: "Дизайн-проект",
  contract: "Согласование", production: "Производство", delivery: "Доставка",
  install: "Монтаж", done: "Готово", closed: "Закрыта",
};

export const products = {
  kitchen: { label: "Кухня", layouts: { single: "Отдельный модуль", straight: "Прямая", corner: "Угловая", u: "П‑образная", custom: "Нужен совет" }, default: "custom" },
  wardrobe: { label: "Шкаф / гардеробная", layouts: { single: "Отдельно стоящий", straight: "В нишу", corner: "Угловая", open: "Открытая", custom: "Нужен совет" }, default: "custom" },
  "built-in": { label: "Другая мебель", layouts: { single: "Отдельное изделие", straight: "Вдоль стены", corner: "В угол", custom: "Обсудим на замере" }, default: "custom" },
};

export const finishes = { oak: "Тёплый дуб", milk: "Молочный", graphite: "Графит" };
export const sources = { website: "Сайт", vk: "ВКонтакте", telegram: "Telegram", referral: "Рекомендация", other: "Другое" };

export async function api(path, body, method = body === undefined ? "GET" : "POST") {
  if (preview) {
    const { previewRequest } = await import("./studio-demo.mjs?v=styles2");
    return previewRequest(path, body, method);
  }
  let response;
  try {
    response = await fetch(new URL("api/" + path, location.href), {
      method,
      credentials: "same-origin",
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error("Сервер недоступен. Проверьте подключение и попробуйте ещё раз.");
  }
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("Сервер Woodlife недоступен.");
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Действие не выполнено. Попробуйте ещё раз.");
  return result;
}

export const has = (table, key) => Object.hasOwn(table, key);
