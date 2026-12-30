/* Shared settings; domain profiles are stored locally. */
const FEATURES = Object.freeze([
  {"key":"context","label":"Разблокировка ПКМ","desc":"Возвращает стандартное контекстное меню вместо меню сайта.","group":"Основные","def":true},
  {"key":"selection","label":"Разблокировка выделения","desc":"Снимает CSS-запреты и блокировку события выделения текста.","group":"Основные","def":true},
  {"key":"copy","label":"Защита копирования текста","desc":"Возвращает обычное копирование выделенного текста; не вмешивается в сложные редакторы.","group":"Основные","def":true},
  {"key":"paste","label":"Разблокировка вставки текста","desc":"Снимает запрет вставки текста в обычные поля; сохраняет вставку картинок, файлов и работу редакторов.","group":"Основные","def":true},
  {"key":"cursor","label":"Системный курсор","desc":"Убирает пользовательские курсоры и скрытие указателя.","group":"Поведение","def":false},
  {"key":"scroll","label":"Запрет самопроизвольной прокрутки","desc":"Ограничивает программную прокрутку без недавнего действия пользователя.","group":"Поведение","def":false},
  {"key":"overflow","label":"Разблокировка прокрутки страницы","desc":"Снимает ограничения overflow у страницы. Может изменить вёрстку.","group":"Поведение","def":false},
  {"key":"shortcuts","label":"Стандартные Ctrl+A, Ctrl+Z и Ctrl+Y","desc":"Не даёт сайту перехватывать эти сочетания вне сложных редакторов.","group":"Поведение","def":false},
  {"key":"focus","label":"Запрет автоматического фокуса","desc":"Убирает autofocus и ограничивает программный перенос фокуса без действия пользователя.","group":"Поведение","def":false},
  {"key":"popups","label":"Запрет автоматических вкладок и окон","desc":"Ограничивает window.open без активного действия пользователя.","group":"Поведение","def":false},
  {"key":"fullscreen","label":"Запрет полноэкранного режима сайта","desc":"Блокирует запросы сайта на полноэкранный режим. F11 работает.","group":"Поведение","def":false},
  {"key":"motion","label":"Отключение CSS-анимаций","desc":"Убирает CSS-анимации, переходы и плавную прокрутку.","group":"Комфорт","def":false},
  {"key":"media","label":"Запрет автозапуска аудио и видео","desc":"Ограничивает автоматическое воспроизведение HTML-медиа; ручной запуск разрешён.","group":"Комфорт","def":false},
  {"key":"unload","label":"Отключение предупреждений при выходе","desc":"Скрывает предупреждения сайта при уходе со страницы. Возможна потеря несохранённых данных.","group":"Комфорт","def":false},
  {"key":"pointer","label":"Запрет захвата указателя","desc":"Ограничивает Pointer Lock API. Может мешать браузерным играм.","group":"Комфорт","def":false},
  {"key":"scrollbars","label":"Восстановление полос прокрутки","desc":"Отменяет CSS-скрытие и нестандартную ширину полос; учитываются настройки ОС.","group":"Комфорт","def":false},
  {"key":"zoom","label":"Разрешение жестов масштабирования","desc":"Снимает типовые ограничения viewport и touch-action.","group":"Комфорт","def":false},
  {"key":"overlays","label":"Скрытие типовых всплывающих панелей","desc":"Скрывает известные классы рекламных окон и предложений подписки.","group":"Комфорт","def":false},
  {"key":"ads","label":"Базовая блокировка рекламы","desc":"Блокирует известные рекламные сети, баннеры и пустые рекламные контейнеры; не всю рекламу.","group":"Реклама","def":false}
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

function validDomain(value) {
  return typeof value === "string" && value.length <= 253 && value.split(".").every(label =>
    /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label));
}
