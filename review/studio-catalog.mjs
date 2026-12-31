import { directions, solutions } from "./studio-solutions.mjs";

const shapes = {
  "compact-kitchen": "M9 15h55v39H9z M9 15h55v15H9z M23 15v15m15-15v15m13-15v15 M42 20h6v5h-6z",
  "kitchen-window": "M9 16h55v38H9z M9 16h55v12H9z M9 28h12v26H9z M52 28h12v26H52z M25 10h22m-22 3h22",
  "wardrobe-niche": "M9 11v46m55-46v46 M14 13h45v40H14z M31 13v40m13-40v40 M17 22h11m7 18h6m-6 7h6m6-25h9m-9 13h9",
  "narrow-hallway": "M9 12h55v40H9z M9 13h55v12H9z M24 13v12m15-12v12m12-12v12 M9 52h14m-14-1 13-13a18 18 0 0 1 4 14",
  "bathroom-storage": "M16 11h41v45H16z M22 16h29v34H22z M22 34h29 M35 33V21h9v12 m-5 5v9m-4-4h8",
  "window-workspace": "M9 18h55v19H9z M23 18v19m26-19v19 M9 37v11h14V37m26 0v11h15V37 M23 10h26m-26 3h26 M29 29h14",
};

function node(tag, value, className) {
  const item = document.createElement(tag);
  if (value) item.textContent = value;
  if (className) item.className = className;
  return item;
}

function drawing(id) {
  const figure = node("div", "", "solution-figure");
  figure.setAttribute("aria-hidden", "true");
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  const path = document.createElementNS(ns, "path");
  svg.setAttribute("viewBox", "0 0 73 66");
  path.setAttribute("d", shapes[id]);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "currentColor");
  path.setAttribute("stroke-width", "1.5");
  path.setAttribute("stroke-linejoin", "round");
  path.setAttribute("stroke-linecap", "round");
  svg.append(path);
  figure.append(svg);
  return figure;
}

export function mountCatalog(choose, selectedDirection) {
  const filters = document.querySelector("#catalog-filters");
  const list = document.querySelector("#catalog-list");
  const cards = new Map();
  for (const [id, solution] of Object.entries(solutions)) {
    const card = node("article", "", "solution");
    card.id = "solution-" + id;
    const top = node("div", "", "solution-top");
    const headings = node("div");
    headings.append(node("p", solution.problem, "solution-problem"), node("h3", solution.title));
    top.append(drawing(id), headings);

    const actions = node("div", "", "solution-actions");
    const pick = node("a", "Попробовать в конструкторе", "button outline");
    const target = new URL(location.href);
    for (const key of ["product", "layout", "finish", "width"]) target.searchParams.delete(key);
    target.searchParams.set("solution", id);
    target.hash = "brief";
    pick.href = target.href;
    pick.setAttribute("aria-label", "Попробовать в конструкторе: " + solution.title);
    pick.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      choose(id);
    });
    actions.append(pick);
    if (solution.proof) {
      const [href, label] = solution.proof;
      const link = node("a", label, "subtle-link");
      link.href = href;
      actions.append(link);
    }
    const prep = node("details");
    prep.append(node("summary", "Что подготовить к замеру"), node("p", solution.prep));
    card.append(top, node("p", solution.description, "solution-description"), actions, prep);
    cards.set(id, card);
  }
  list.replaceChildren(...cards.values());
  const choices = new Map();
  for (const [id, label] of Object.entries(directions)) {
    const filter = node("button", label);
    filter.type = "button";
    filter.addEventListener("click", () => selectDirection(id));
    choices.set(id, filter);
  }
  filters.replaceChildren(...choices.values());

  function selectDirection(direction) {
    for (const [id, filter] of choices) filter.setAttribute("aria-pressed", String(id === direction));
    for (const [id, card] of cards) card.hidden = direction !== "all" && solutions[id].direction !== direction;
  }
  selectDirection(selectedDirection || "all");
}
