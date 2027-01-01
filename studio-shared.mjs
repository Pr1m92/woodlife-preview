import { preview } from "./studio-config.mjs";

export const stages = {
  lead: "Новая заявка", measure: "Замер", design: "Дизайн-проект",
  contract: "Согласование", production: "Производство", delivery: "Доставка",
  install: "Монтаж", done: "Готово", closed: "Закрыта",
};

export const products = {
  kitchen: { label: "Кухня", layouts: { single: "Часть гарнитура", straight: "Прямая", corner: "Угловая", u: "П‑образная", custom: "Нужен совет" }, default: "custom" },
  wardrobe: { label: "Шкаф или гардеробная", layouts: { single: "Отдельный шкаф", straight: "Шкаф в нише", corner: "Угловой шкаф", open: "Открытая гардеробная", custom: "Нужен совет" }, default: "custom" },
  "built-in": { label: "Другая мебель", layouts: { single: "Отдельный предмет", straight: "Вдоль стены", corner: "В угол", custom: "Нужен совет" }, default: "custom" },
};

export const finishes = { oak: "Тёплый дуб", milk: "Молочный", graphite: "Графит", sage: "Шалфей" };
export const sources = { website: "Сайт", vk: "ВКонтакте", telegram: "Telegram", referral: "Рекомендация", other: "Другое" };

export async function api(path, body, method = body === undefined ? "GET" : "POST") {
  if (preview) {
    const { previewRequest } = await import("./studio-demo.mjs?v=words4");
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
    throw new Error("Не удалось связаться с сайтом. Проверьте интернет и попробуйте ещё раз.");
  }
  if (!response.headers.get("content-type")?.includes("application/json")) {
    throw new Error("Сайт временно недоступен. Попробуйте позже.");
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Что-то пошло не так. Попробуйте ещё раз.");
  return result;
}

export const has = (table, key) => Object.hasOwn(table, key);
