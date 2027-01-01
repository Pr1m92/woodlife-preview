export const styles = {
  scandi: { name: "Сканди", palette: ["Мел", "Дерево", "Лён"] },
  minimal: { name: "Минимализм", palette: ["Графит", "Камень", "Сталь"] },
  country: { name: "Кантри", palette: ["Шалфей", "Дуб", "Глина"] },
  classic: { name: "Неоклассика", palette: ["Слоновая кость", "Латунь", "Трюфель"] },
};

// Снимки используются как примеры стиля по лицензии https://unsplash.com/license.
const entries = [
  ["scandi-1","Белая кухня с ореховыми фасадами и мансардными окнами","Светлая столешница соединяет мойку и варочную панель. Деревянные фасады добавляют тепла белой кухне.","oak","Clay Banks","https://unsplash.com/photos/modern-kitchen-with-wooden-cabinets-and-island-XU_ODlSO9ac"],
  ["scandi-2","Белые фасады с деревянной столешницей","Стойка из тёмного дерева отделяет кухню от обеденной зоны. За ней удобно позавтракать или выпить кофе.","milk","Alex Tyson","https://unsplash.com/photos/a-kitchen-with-a-wooden-counter-top-and-white-cabinets-Cp5avBNYA2w"],
  ["minimal-1","Контрастная кухня с чёрным фартуком","На фоне тёмного фартука хорошо видна светлая столешница. Справа под ней оставили место для табурета.","graphite","Lisa Anna","https://unsplash.com/photos/a-kitchen-with-a-wooden-floor-and-white-cabinets-4dl-F9W_Ehk"],
  ["minimal-2","Прямая кухня с матовыми чёрными фасадами","Все шкафы стоят вдоль одной стены. Светлый фартук и тонкая столешница выделяются на фоне чёрных дверец.","graphite","Lisa Anna","https://unsplash.com/photos/a-kitchen-with-black-cabinets-and-white-walls-eBuQBpPJbhg"],
  ["country-1","Кухня с деревянным столом и плетёным светильником","В центре кухни — деревянный стол под плетёным светильником. Чашки и тарелки для завтрака всегда под рукой на открытой полке.","oak","Sosey Interiors","https://unsplash.com/photos/rustic-kitchen-with-wooden-island-and-stools-YABErdnJPGc"],
  ["country-2","Деревянная кухня с рамочными фасадами","За стеклянными дверцами видно любимую посуду. Светлая столешница подчёркивает рисунок дерева на фасадах.","oak","Alex Tyson","https://unsplash.com/photos/a-kitchen-with-wooden-cabinets-and-white-counter-tops-EoT9i3b_F3I"],
  ["classic-1","Кухня с островом и рамочными фасадами","Столешница выступает за край острова, поэтому за ним удобно сидеть. На дверцах острова и шкафов — одинаковые тонкие рамки.","milk","Clay Banks","https://unsplash.com/photos/modern-kitchen-with-island-and-pendant-lights-i6SOaGYmNOA"],
  ["classic-2","Светлая кухня у окна с тёмным островом","У окна удобно готовить при дневном свете. Тёмный остров добавляет ещё одну рабочую поверхность.","milk","Franco Debartolo","https://unsplash.com/photos/bright-kitchen-interior-with-island-wooden-beam-and-green-view-p9yu5Hc2FtA"],
  ["scandi-ai","Кухня с дубовыми фасадами и бумажными светильниками","Остров и дверцы шкафов отделаны светлым дубом. Бумажные абажуры мягко рассеивают свет над столешницей.","oak"],
  ["minimal-ai","Графитовая кухня с каменным островом","У высоких шкафов гладкие дверцы без ручек. Подсветка под верхним рядом освещает столешницу по всей длине.","graphite"],
  ["country-ai","Шалфейная кухня с деревянным островом","К зелёным фасадам подобрали дубовую столешницу. Над островом на деревянной балке висят два плетёных светильника.","oak"],
  ["classic-ai","Кремовая кухня с латунными ручками","Светлый камень на острове повторяет рисунок кухонного фартука. На молочных дверцах выделяются латунные ручки.","milk"],
];

export const scenes = Object.fromEntries(entries.map(([id, alt, copy, finish, author, source]) => {
  const style = id.split("-")[0];
  const image = "assets/woodlife/style-" + id;
  return [id, {
    id, style, alt, copy, finish, author, source,
    title: styles[style].name + " · " + (author ? "Фото " + id.at(-1) : "Визуализация"),
    image: image + ".webp", thumb: image + (author ? "-thumb" : "") + ".webp",
    href: "inspiration.html?scene=" + id,
  }];
}));

export function sceneById(id) {
  return Object.hasOwn(scenes, id) ? scenes[id] : null;
}

export const favoritesKey = "woodlife_saved_ideas_v1";
export function readFavorites() {
  try {
    const ids = JSON.parse(localStorage.getItem(favoritesKey));
    if (Array.isArray(ids)) return new Set(ids.filter(id => typeof id === "string"));
  } catch { /* Избранное остаётся доступным в текущей вкладке. */ }
  return new Set();
}
