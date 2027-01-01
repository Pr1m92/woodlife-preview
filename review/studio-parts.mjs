// Stable keys are used in saved projects, shared links and orders.
export const kitchenParts = {
  "wall-cabinets": ["Навесной шкаф", "Над столешницей"],
  "base-cabinets": ["Напольная тумба", "Под столешницей"],
  "pullout-drawers": ["Выдвижной ящик", "Для приборов или посуды"],
  countertop: ["Столешница", "Для рабочей зоны"],
};

export function decodeParts(value) {
  const counts = {};
  if (!value) return counts;
  if (typeof value !== "string" || value.length > 100) return null;
  for (const token of value.split(",")) {
    const [key, count, extra] = token.split(":");
    if (extra !== undefined || !Object.hasOwn(kitchenParts, key) || Object.hasOwn(counts, key) || !/^[1-9]\d?$/.test(count)) return null;
    counts[key] = Number(count);
  }
  return counts;
}

export function encodeParts(counts) {
  return Object.keys(kitchenParts).filter(key => counts[key]).map(key => key + ":" + counts[key]).join(",");
}

const forms = {
  "wall-cabinets": { few: "навесных шкафа", many: "навесных шкафов" },
  "base-cabinets": { few: "напольные тумбы", many: "напольных тумб" },
  "pullout-drawers": { few: "выдвижных ящика", many: "выдвижных ящиков" },
  countertop: { few: "столешницы", many: "столешниц" },
};
const plural = new Intl.PluralRules("ru");
const list = new Intl.ListFormat("ru");

export function partsText(value) {
  return list.format(Object.entries(decodeParts(value) || {}).map(([key, count]) => {
    const label = forms[key][plural.select(count)] || kitchenParts[key][0].toLowerCase();
    return count + " " + label;
  }));
}
