/* Shared settings, no browsing data is persisted. */
const FEATURES = Object.freeze([
  {key:"context", label:"Контекстное меню", desc:"Возвращает стандартное меню ПКМ.", group:"Основные", def:true},
  {key:"selection", label:"Выделение текста", desc:"Отменяет запреты на выделение.", group:"Основные", def:true},
  {key:"copy", label:"Копирование и буфер обмена", desc:"Возвращает Ctrl+C и Ctrl+X, убирает подмену текста при копировании.", group:"Основные", def:true},
  {key:"paste", label:"Вставка текста", desc:"Возвращает стандартную вставку содержимого буфера.", group:"Основные", def:true},
  {key:"cursor", label:"Стандартный курсор", desc:"Убирает пользовательские изображения и скрытие курсора.", group:"Поведение", def:false},
  {key:"scroll", label:"Запрет автопрокрутки", desc:"Блокирует программную прокрутку без недавнего действия пользователя.", group:"Поведение", def:false},
  {key:"overflow", label:"Разблокировка прокрутки", desc:"Возвращает прокрутку html и body; может менять вёрстку.", group:"Поведение", def:false},
  {key:"shortcuts", label:"Защита горячих клавиш", desc:"Возвращает стандартное Ctrl+A, Ctrl+Z и Ctrl+Y.", group:"Поведение", def:false},
  {key:"focus", label:"Запрет автофокуса", desc:"Блокирует программный фокус и атрибут autofocus.", group:"Поведение", def:false},
  {key:"motion", label:"Отключение анимаций", desc:"Отключает CSS-анимации, переходы и плавную прокрутку.", group:"Комфорт", def:false},
  {key:"media", label:"Запрет автовоспроизведения", desc:"Останавливает HTML-видео и аудио, запущенные без действия пользователя.", group:"Комфорт", def:false},
  {key:"unload", label:"Без предупреждений при выходе", desc:"Убирает beforeunload. Возможна потеря несохранённых данных.", group:"Комфорт", def:false},
  {key:"pointer", label:"Запрет захвата мыши", desc:"Блокирует Pointer Lock API; игры могут перестать работать.", group:"Комфорт", def:false},
  {"key": "popups", "label": "Запрет новых окон", "desc": "Блокирует window.open без действия пользователя.", "group": "Поведение", "def": false},
  {"key": "fullscreen", "label": "Запрет полноэкранного режима", "desc": "Блокирует запросы полноэкранного режима.", "group": "Поведение", "def": false},
  {"key": "scrollbars", "label": "Видимые полосы прокрутки", "desc": "Возвращает стандартные полосы прокрутки.", "group": "Комфорт", "def": false},
  {"key": "zoom", "label": "Разрешить масштабирование", "desc": "Убирает ограничения viewport и touch-action.", "group": "Комфорт", "def": false},
  {"key": "overlays", "label": "Скрывать типовые всплывающие окна", "desc": "Скрывает известные классы рекламных и подписных окон.", "group": "Комфорт", "def": false},
  {"key": "ads", "label": "Блокировка рекламы", "desc": "Блокирует запросы к известным рекламным сетям и типовые баннеры.", "group": "Реклама", "def": false}
]);
const DEFAULTS = Object.freeze(Object.fromEntries(FEATURES.map(x => [x.key, x.def])));
function normalize(raw) {
  const values = {...DEFAULTS};
  for (const {key} of FEATURES) if (typeof raw?.[key] === "boolean") values[key] = raw[key];
  return values;
}
function getProfile(data, host) {
  const site = host && Object.hasOwn(data.sites || {}, host) ? data.sites[host] : null;
  const global = normalize(data.global);
  const values = normalize({...global, ...site?.values});
  return {enabled: data.enabled !== false && site?.enabled !== false, values, site, global};
}
function hostOf(url) {
  try {const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname : null;} catch {return null;}
}
