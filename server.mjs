import { decodeParts, encodeParts } from "./studio-parts.mjs";
import { sceneById, matchesProject } from "./studio-scenes.mjs";
import { createServer } from "node:http";
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { createReadStream, existsSync, mkdirSync, statSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { isIP } from "node:net";
import { finishes, has, products, sources, stages } from "./studio-shared.mjs";
import { solutions } from "./studio-solutions.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.WOODLIFE_PORT || 4173);
const publicUrl = process.env.WOODLIFE_PUBLIC_URL ? new URL(process.env.WOODLIFE_PUBLIC_URL) : null;
if (publicUrl && (publicUrl.protocol !== "https:" || publicUrl.pathname !== "/" || publicUrl.search || publicUrl.hash || publicUrl.username || publicUrl.password)) {
  throw new Error("WOODLIFE_PUBLIC_URL must be an HTTPS origin without a path.");
}
if (publicUrl && (process.env.WOODLIFE_PASSWORD?.trim().length ?? 0) < 14) {
  throw new Error("Set WOODLIFE_PASSWORD to a unique password of at least 14 characters.");
}
const host = publicUrl ? "0.0.0.0" : "127.0.0.1";
const password = process.env.WOODLIFE_PASSWORD?.trim() || randomBytes(12).toString("base64url");
const dataDir = resolve(root, process.env.WOODLIFE_DATA_DIR || ".woodlife-data");
mkdirSync(dataDir, { recursive: true });

const db = new DatabaseSync(resolve(dataDir, "woodlife.sqlite"));
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS studio_orders (
    id TEXT PRIMARY KEY, code TEXT NOT NULL UNIQUE, requestId TEXT UNIQUE,
    created TEXT NOT NULL, updated TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
    name TEXT NOT NULL, contact TEXT NOT NULL, product TEXT NOT NULL,
    layout TEXT NOT NULL DEFAULT '', finish TEXT NOT NULL DEFAULT '',
    width TEXT NOT NULL DEFAULT '', timing TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '', staffNote TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL, attribution TEXT NOT NULL DEFAULT '',
    solutionId TEXT NOT NULL DEFAULT '',
    stage TEXT NOT NULL DEFAULT 'lead', nextAction TEXT NOT NULL DEFAULT '',
    nextDate TEXT NOT NULL DEFAULT '', deadline TEXT NOT NULL DEFAULT '',
    budget INTEGER, paid INTEGER, owner TEXT NOT NULL DEFAULT ''
  );
  CREATE INDEX IF NOT EXISTS studio_orders_by_update ON studio_orders(updated DESC);
`);
if (!db.prepare("PRAGMA table_info(studio_orders)").all().some(({ name }) => name === "solutionId")) {
  db.exec("ALTER TABLE studio_orders ADD COLUMN solutionId TEXT NOT NULL DEFAULT ''");
}

if (!db.prepare("PRAGMA table_info(studio_orders)").all().some(({ name }) => name === "sceneId")) {
  db.exec("ALTER TABLE studio_orders ADD COLUMN sceneId TEXT NOT NULL DEFAULT ''");
}

if (!db.prepare("PRAGMA table_info(studio_orders)").all().some(({ name }) => name === "parts")) {
  db.exec("ALTER TABLE studio_orders ADD COLUMN parts TEXT NOT NULL DEFAULT ''");
}

const sessions = new Map();
const limits = new Map();
const clearExpired = setInterval(() => {
  const now = Date.now();
  for (const [key, expires] of sessions) if (now >= expires) sessions.delete(key);
  for (const [key, entry] of limits) if (now >= entry.until) limits.delete(key);
}, 60_000);
clearExpired.unref();

const files = new Set(["studio-compare.mjs", "studio-parts.mjs", "studio-nav.mjs", "inspiration.html", "studio-gallery.css", "studio-gallery.mjs", "studio-scenes.mjs", "index.html", "desk.html", "studio.css", "desk.css", "studio.js", "desk.js", "studio-shared.mjs", "studio-solutions.mjs", "studio-catalog.mjs", "studio-config.mjs", "studio-demo.mjs"]);
const contentTypes = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml" };

class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function requireValue(valid, message) {
  if (!valid) throw new RequestError(422, message);
}
function send(res, status, value, headers = {}) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers });
  res.end(JSON.stringify(value));
}
function text(value, max) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}
function date(value) {
  const clean = text(value, 16);
  if (!clean) return "";
  const time = new Date(clean + "T12:00:00Z");
  requireValue(/^\d{4}-\d{2}-\d{2}$/.test(clean) && Number.isFinite(+time) && time.toISOString().startsWith(clean), "Проверьте дату и введите её ещё раз.");
  return clean;
}
function amount(value) {
  if (value === "" || value == null) return null;
  const number = Number(value);
  requireValue(Number.isSafeInteger(number) && number >= 0 && number <= 100_000_000, "Укажите сумму в рублях без копеек (до 100 000 000 ₽).");
  return number;
}
function take(req, scope, limit, ms) {
  const forwardedIp = req.headers["x-woodlife-client-ip"];
  const ip = publicUrl && typeof forwardedIp === "string" && isIP(forwardedIp) ? forwardedIp : req.socket.remoteAddress;
  const key = scope + ":" + ip;
  const now = Date.now();
  let entry = limits.get(key);
  if (!entry || entry.until <= now) {
    entry = { count: 0, until: now + ms };
    limits.set(key, entry);
  }
  if (++entry.count > limit) throw new RequestError(429, "Слишком много попыток. Попробуйте позже.");
}
function assertSameOrigin(req) {
  const origin = req.headers.origin;
  const site = req.headers["sec-fetch-site"];
  const expected = publicUrl?.origin ?? "http://" + req.headers.host;
  if ((origin && origin !== expected) || site === "cross-site") {
    throw new RequestError(403, "Откройте форму с сайта Woodlife.");
  }
}
async function body(req) {
  assertSameOrigin(req);
  if (!req.headers["content-type"]?.startsWith("application/json")) throw new RequestError(415, "Не удалось прочитать форму. Обновите страницу и попробуйте ещё раз.");
  const chunks = [];
  let size = 0;
  let tooLarge = false;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16_384) tooLarge = true;
    if (!tooLarge) chunks.push(chunk);
  }
  if (tooLarge) throw new RequestError(413, "Сообщение слишком длинное. Сократите его и попробуйте ещё раз.");
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!value || Array.isArray(value) || typeof value !== "object") throw new Error();
    return value;
  } catch { throw new RequestError(400, "Не удалось прочитать данные формы."); }
}
function getSession(req) {
  const id = /(?:^|;\s*)wl_session=([\w-]+)/.exec(req.headers.cookie || "")?.[1];
  return id && sessions.get(id) > Date.now() ? id : null;
}
function staff(req) {
  if (!getSession(req)) throw new RequestError(401, "Войдите в кабинет Woodlife.");
}
const digest = (value) => createHash("sha256").update(value).digest();
function sessionCookie(value, age) {
  return "wl_session=" + value + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" + age + (publicUrl ? "; Secure" : "");
}

function readContact(value) {
  const name = text(value.name, 80);
  const contact = text(value.contact, 80);
  const product = text(value.product, 30);
  requireValue(name && contact, "Укажите имя и номер телефона или имя пользователя в Telegram.");
  requireValue(has(products, product), "Выберите изделие.");
  return { name, contact, product };
}

function readStaffFields(value) {
  const stage = text(value.stage, 30);
  const source = text(value.source, 30);
  requireValue(has(stages, stage), "Выберите этап.");
  requireValue(has(sources, source), "Укажите, откуда пришла заявка.");
  return {
    ...readContact(value), stage, source,
    nextAction: text(value.nextAction, 180), nextDate: date(value.nextDate),
    deadline: date(value.deadline), budget: amount(value.budget), paid: amount(value.paid),
    staffNote: text(value.staffNote, 4000), owner: text(value.owner, 80),
  };
}

function addOrder(fields) {
  const id = randomUUID();
  const code = "WL-" + randomBytes(10).toString("hex").toUpperCase();
  const now = new Date().toISOString();
  const record = { id, code, requestId: null, created: now, updated: now, ...fields };
  const names = Object.keys(record);
  db.prepare("INSERT INTO studio_orders (" + names.join(", ") + ") VALUES (" + names.map((name) => "@" + name).join(", ") + ")").run(record);
  return { id, code };
}

async function handleApi(req, res, url) {
  const path = url.pathname;
  const method = req.method;
  if (method === "POST" && path === "/api/leads") {
    const value = await body(req);
    const requestId = text(value.requestId, 50);
    requireValue(/^[\da-f-]{32,36}$/i.test(requestId), "Обновите страницу и отправьте заявку ещё раз.");
    const existing = db.prepare("SELECT code FROM studio_orders WHERE requestId = ?").get(requestId);
    if (existing) return send(res, 200, existing);
    take(req, "leads", 12, 60 * 60_000);
    const contact = readContact(value);
    const digits = contact.contact.replace(/\D/g, "");
    requireValue(/^@[A-Za-z0-9_]{5,32}$/.test(contact.contact) || (/^[+\d\s()\-]+$/.test(contact.contact) && digits.length >= 10 && digits.length <= 15), "Проверьте номер телефона или укажите имя в Telegram, например @username.");
    requireValue(value.consent === "on", "Подтвердите, что с вами можно связаться.");
    const width = text(value.width, 6);
    requireValue(!width || (/^\d+$/.test(width) && Number(width) >= 30 && Number(width) <= 2000), "Укажите размер от 30 до 2000 см, без дробной части.");
    requireValue(has(products[contact.product].layouts, value.layout), "Выберите вариант расположения мебели.");
    requireValue(has(finishes, value.finish), "Выберите отделку.");
    const counts = decodeParts(value.parts);
    requireValue(counts && (contact.product === "kitchen" || !Object.keys(counts).length), "Проверьте, какие части кухни вы выбрали.");
    const parts = encodeParts(counts);
    const sceneId = text(value.sceneId, 40);
    const solutionId = text(value.solutionId, 40);
    requireValue(!sceneId || matchesProject(sceneById(sceneId), solutionId, contact.product), "Выберите пример для вашей мебели ещё раз.");
    requireValue(!solutionId || (has(solutions, solutionId) && solutions[solutionId].product === contact.product), "Выберите мебель в каталоге ещё раз.");
    const attribution = ["utm_source", "utm_medium", "utm_campaign"].map((key) => text(value[key], 100)).filter(Boolean).join(" / ");
    const { code } = addOrder({
      ...contact, requestId, width, solutionId, sceneId, parts, layout: value.layout, finish: value.finish,
      source: "website", attribution, note: text(value.note, 1600), timing: text(value.timing, 80),
      nextAction: "Связаться с клиентом",
    });
    return send(res, 201, { code });
  }
  if (method === "POST" && path === "/api/tracking") {
    take(req, "tracking", 25, 60_000);
    const value = await body(req);
    const code = text(value.code, 80).toUpperCase();
    const order = db.prepare("SELECT stage, deadline FROM studio_orders WHERE code = ?").get(code);
    if (!order) throw new RequestError(404, "Не нашли заказ с таким кодом. Проверьте код или уточните его в мастерской.");
    return send(res, 200, order);
  }
  if (method === "POST" && path === "/api/login") {
    take(req, "login", 10, 10 * 60_000);
    const value = await body(req);
    if (!timingSafeEqual(digest(text(value.password, 300)), digest(password))) throw new RequestError(401, "Пароль не подошёл.");
    const previous = getSession(req);
    if (previous) sessions.delete(previous);
    const id = randomBytes(24).toString("base64url");
    const age = 8 * 60 * 60;
    sessions.set(id, Date.now() + age * 1000);
    return send(res, 200, { ok: true }, { "Set-Cookie": sessionCookie(id, age) });
  }
  if (method === "POST" && path === "/api/logout") {
    await body(req);
    sessions.delete(getSession(req));
    return send(res, 200, { ok: true }, { "Set-Cookie": sessionCookie("", 0) });
  }
  if (path === "/api/orders" || /^\/api\/orders\/[\da-f-]{36}$/.test(path)) {
    staff(req);
    if (method === "GET" && path === "/api/orders") {
      const orders = db.prepare("SELECT * FROM studio_orders ORDER BY updated DESC").all();
      return send(res, 200, { orders: orders.map(({ requestId, ...order }) => order) });
    }
    if (method === "POST" && path === "/api/orders") {
      const value = await body(req);
      return send(res, 201, addOrder(readStaffFields(value)));
    }
    if (method === "PATCH" && path !== "/api/orders") {
      const value = await body(req);
      const id = path.split("/").at(-1);
      const fields = readStaffFields(value);
      const assignments = Object.keys(fields).map((field) => field + " = @" + field);
      const result = db.prepare("UPDATE studio_orders SET " + assignments.join(", ") + ", updated = @updated, version = version + 1 WHERE id = @id AND version = @version")
        .run({ ...fields, id, version: Number(value.version) || 0, updated: new Date().toISOString() });
      if (!result.changes) throw new RequestError(409, "Карточка уже изменилась в другом окне. Обновите список перед сохранением.");
      return send(res, 200, { ok: true });
    }
  }
  throw new RequestError(404, "Раздел не найден.");
}

function staticFile(req, res, pathname) {
  const relative = pathname === "/" ? "index.html" : pathname.slice(1);
  const asset = /^assets\/woodlife\/[a-z\d-]+\.(?:jpg|webp|png|svg)$/i.test(relative);
  const filename = resolve(root, relative);
  const type = contentTypes[extname(relative)];
  if (!(files.has(relative) || asset) || !filename.startsWith(resolve(root) + sep) || !existsSync(filename) || !statSync(filename).isFile()) {
    throw new RequestError(404, "Страница не найдена.");
  }
  res.writeHead(200, {
    "Content-Type": type, "Content-Length": statSync(filename).size,
    "Cache-Control": asset ? "public, max-age=86400" : "no-cache",
  });
  if (req.method === "HEAD") res.end();
  else createReadStream(filename).pipe(res);
}

createServer(async (req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("Content-Security-Policy", "default-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
  try {
    const allowedHosts = publicUrl ? [publicUrl.host] : ["localhost:" + port, host + ":" + port];
    if (!allowedHosts.includes(req.headers.host)) throw new RequestError(403, "Откройте адрес сайта Woodlife.");
    const url = new URL(req.url, publicUrl?.origin ?? "http://" + host + ":" + port);
    if (url.pathname.startsWith("/api/")) await handleApi(req, res, url);
    else if (req.method === "GET" || req.method === "HEAD") staticFile(req, res, url.pathname);
    else throw new RequestError(405, "Это действие недоступно.");
  } catch (error) {
    if (!(error instanceof RequestError)) console.error(error);
    if (!res.headersSent) send(res, error.status || 500, { error: error.status ? error.message : "Не удалось обработать запрос. Попробуйте ещё раз чуть позже." });
  }
}).listen(port, host, () => {
  const base = publicUrl?.origin ?? "http://" + host + ":" + port;
  console.log("Woodlife: " + base);
  console.log("Кабинет: " + base + "/desk.html");
  if (!process.env.WOODLIFE_PASSWORD?.trim()) console.log("Пароль для локального сеанса: " + password);
});
