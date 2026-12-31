export const directions = {
  all: "Все решения",
  kitchen: "Кухни",
  storage: "Хранение",
  work: "Рабочие зоны",
};

export const solutions = {
  "compact-kitchen": {
    direction: "kitchen", product: "kitchen", layout: "straight",
    problem: "Мало места для готовки",
    title: "Компактная кухня",
    description: "Собираем технику и рабочую зону вдоль стены. Сравним с угловой схемой, если она оставляет удобный проход.",
    prep: "Длина свободной стены и список техники, которую хотите встроить.",
    proof: ["#case-kitchen", "Смотреть реальную кухню"],
  },
  "kitchen-window": {
    direction: "kitchen", product: "kitchen", layout: "u",
    problem: "Под окном пропадает место",
    title: "Кухня с зоной у окна",
    description: "Рассмотрим продолжение столешницы к окну. Подберём высоту рабочей зоны и проверим, как открывается створка.",
    prep: "Высота подоконника и фото окна с радиатором.",
    proof: ["https://t.me/Woodlife164/212", "Смотреть монтаж в Telegram"],
  },
  "wardrobe-niche": {
    direction: "storage", product: "wardrobe", layout: "straight",
    problem: "Готовый шкаф не входит в нишу",
    title: "Встроенный шкаф",
    description: "Используем высоту ниши, а полки, штанги и ящики распределим под ваши вещи.",
    prep: "Примерные ширина, высота и глубина ниши. Укажите, если есть розетки или выступы.",
    proof: ["#case-wardrobe", "Смотреть реальные шкафы"],
  },
  "narrow-hallway": {
    direction: "storage", product: "built-in", layout: "straight",
    problem: "В прихожей тесно",
    title: "Хранение в узкой прихожей",
    description: "Убираем обувь и верхнюю одежду в секции разной глубины и оставляем место для прохода.",
    prep: "Ширина свободной стены, глубина до прохода и фото открытой входной двери.",
  },
  "bathroom-storage": {
    direction: "storage", product: "built-in", layout: "custom",
    problem: "Трубы и бытовые вещи на виду",
    title: "Шкаф для санузла",
    description: "Прячем бытовые вещи и коммуникации. Предусмотрим доступ к счётчикам и кранам.",
    prep: "Фото ниши, расположение счётчиков и примерная глубина.",
  },
  "window-workspace": {
    direction: "work", product: "built-in", layout: "straight",
    problem: "Негде поставить письменный стол",
    title: "Рабочая зона у окна",
    description: "Объединяем стол и хранение под размеры комнаты, учитываем розетки, открывание окна и радиатор.",
    prep: "Ширина стены с окном, высота подоконника и расположение розеток.",
    proof: ["https://t.me/Woodlife164/195", "Смотреть проект в Telegram"],
  },
};
