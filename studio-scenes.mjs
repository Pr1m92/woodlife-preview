export const styles = {
  scandi: { name: "Сканди", palette: ["Мел", "Дерево", "Лён"] },
  minimal: { name: "Минимализм", palette: ["Графит", "Камень", "Сталь"] },
  country: { name: "Кантри", palette: ["Шалфей", "Дуб", "Глина"] },
  classic: { name: "Неоклассика", palette: ["Слоновая кость", "Латунь", "Трюфель"] },
};

// Снимки используются как примеры стиля по лицензии https://unsplash.com/license.
const entries = [
  ["scandi-1","Белая кухня с ореховыми фасадами и мансардными окнами","Светлая столешница соединяет мойку и варочную панель. Деревянные фасады добавляют тепла белой кухне.","oak","Clay Banks","https://unsplash.com/photos/modern-kitchen-with-wooden-cabinets-and-island-XU_ODlSO9ac"],
  ["scandi-2","Белые фасады с деревянной столешницей","Рабочая поверхность и барная стойка из тёмного дерева задают границы кухни в светлом пространстве.","milk","Alex Tyson","https://unsplash.com/photos/a-kitchen-with-a-wooden-counter-top-and-white-cabinets-Cp5avBNYA2w"],
  ["minimal-1","Контрастная кухня с чёрным фартуком","Светлые нижние ящики и тёмный фартук создают чёткую горизонталь. Короткую сторону можно использовать для завтрака.","graphite","Lisa Anna","https://unsplash.com/photos/a-kitchen-with-a-wooden-floor-and-white-cabinets-4dl-F9W_Ehk"],
  ["minimal-2","Прямая кухня с матовыми чёрными фасадами","Тёмные шкафы собраны в одну линию. Светлый фартук и тонкая столешница отделяют рабочую зону.","graphite","Lisa Anna","https://unsplash.com/photos/a-kitchen-with-black-cabinets-and-white-walls-eBuQBpPJbhg"],
  ["country-1","Кухня с деревянным столом и плетёным светильником","Открытая полка для посуды и деревянный стол в центре делают кухню местом для долгих семейных завтраков.","oak","Sosey Interiors","https://unsplash.com/photos/rustic-kitchen-with-wooden-island-and-stools-YABErdnJPGc"],
  ["country-2","Деревянная кухня с рамочными фасадами","Выраженный рисунок дерева, стеклянные дверцы и светлая столешница. Высокие шкафы вмещают запасы и посуду.","oak","Alex Tyson","https://unsplash.com/photos/a-kitchen-with-wooden-cabinets-and-white-counter-tops-EoT9i3b_F3I"],
  ["classic-1","Кухня с островом и рамочными фасадами","Тонкие рамки на фасадах повторяются на острове. Столешница с выступом оставляет место для барных стульев.","milk","Clay Banks","https://unsplash.com/photos/modern-kitchen-with-island-and-pendant-lights-i6SOaGYmNOA"],
  ["classic-2","Светлая кухня у окна с тёмным островом","Светлая рабочая зона у окна и контрастный остров в центре. Шкафы с филёнками обрамляют вытяжку.","milk","Franco Debartolo","https://unsplash.com/photos/bright-kitchen-interior-with-island-wooden-beam-and-green-view-p9yu5Hc2FtA"],
  ["scandi-ai","Кухня с дубовыми фасадами и бумажными светильниками","Светлый дуб на острове и фасадах, керамика на открытой полке и мягкий свет над столешницей.","oak"],
  ["minimal-ai","Графитовая кухня с каменным островом","Высокие шкафы без ручек, столешница с прожилками и встроенная подсветка рабочей поверхности.","graphite"],
  ["country-ai","Шалфейная кухня с деревянным островом","Приглушённый зелёный, тёплая дубовая столешница и плетёные светильники. Над островом оставляем открытые балки.","oak"],
  ["classic-ai","Кремовая кухня с латунными ручками","Молочные фасады с тонкой рамкой, латунная фурнитура и камень со светлыми прожилками объединяют остров и кухню.","milk"],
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
