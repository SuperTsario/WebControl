# Политика конфиденциальности WebControl

**Редакция для версии 1.0.4**
**Разработчик:** STFG Team

WebControl — расширение для Chromium, предназначенное для управления поведением веб-страниц. Расширение работает локально в браузере, не требует регистрации и не использует серверную часть STFG Team.

## 1. Обрабатываемые данные

При работе расширение использует:

- адрес активной вкладки и адреса документов для определения домена и применения соответствующего профиля;
- DOM, CSS и события веб-страниц для управления выделением, контекстным меню, прокруткой, фокусом и другими функциями;
- пользовательские настройки, исключения для доменов, CSS-селекторы выбранных элементов, пользовательские CSS-правила и список дополнительно блокируемых рекламных доменов.

Для применения профилей достаточно имени домена. Расширение не ведёт журнал посещённых страниц, не записывает содержимое буфера обмена, пароли, вводимые в формы данные или содержимое страниц для аналитики. Обработчики событий копирования и вставки восстанавливают стандартное поведение браузера и не считывают содержимое буфера обмена через Clipboard API. Для определения обычной текстовой вставки используются только MIME-типы и признаки наличия файлов; содержимое файлов не читается. Правила сетевой блокировки учитывают идентификатор вкладки и её доменный профиль.

## 2. Хранение данных

Настройки, доменные профили и правила сохраняются в локальном хранилище расширения (`chrome.storage.local`). Также локально сохраняется последний выбранный домен при открытии страницы настроек. Правила сетевой блокировки управляются средствами самого браузера.

Данные сохраняются до сброса или удаления соответствующих настроек либо удаления расширения. Временное скрытие элементов действует до перезагрузки документа. При экспорте настроек создаётся локальный JSON-файл, который пользователь сохраняет самостоятельно; он может содержать имена доменов и пользовательские правила.

## 3. Передача данных

WebControl не отправляет обработанные данные или телеметрию разработчику либо рекламным и аналитическим сервисам. Расширение не продаёт пользовательские данные и не использует их для персонализированной рекламы. Сетевой блокировщик применяет встроенные и пользовательские списки правил локально.

Пользовательские CSS-правила могут содержать ссылки на внешние ресурсы (например, `url(...)`). В этом случае браузер может обратиться к указанным пользователем адресам при применении стилей. Данные, которые пользователь самостоятельно передаёт при экспорте настроек или обращении в поддержку, не являются автоматической передачей данных расширением.

## 4. Управление данными и разрешениями

Пользователь может изменять или удалять доменные профили и правила, сбрасывать общие настройки, отключать расширение для отдельных сайтов или полностью, экспортировать и импортировать настройки. Для удаления всех локальных данных можно удалить расширение; ранее сохранённые экспортированные файлы удаляются самим пользователем.

Доступ к HTTP- и HTTPS-страницам необходим для применения выбранных функций на сайтах. Описание каждого разрешения приведено в [PERMISSIONS.md](PERMISSIONS.md).

## 5. Изменения политики и связь с разработчиком

Актуальная политика публикуется в репозитории WebControl. Вопросы о конфиденциальности можно направлять разработчику через раздел Issues этого репозитория либо через контакт поддержки, указанный на странице расширения в магазине. Не размещайте персональные данные в публичных issues.

---

# WebControl Privacy Policy

**Version:** 1.0.4
**Developer:** STFG Team

WebControl is a Chromium extension that lets users control website behavior. It operates locally, requires no account and does not use a developer-operated backend.

## Data processing

The extension uses the current tab and document URLs to determine the applicable domain profile. It interacts with web page DOM, CSS and events to implement its controls. User-selected preferences, domain exceptions, element selectors, custom CSS and manually added advertising domains are processed to provide the requested functionality.

WebControl does not maintain a browsing log, record clipboard contents, passwords, form input or page content for analytics. Clipboard-related event handling restores native browser behavior without reading clipboard contents through the Clipboard API. Only clipboard MIME types and file-presence indicators are inspected to distinguish ordinary text pastes; file contents are not read. Network blocking uses the tab identifier and its domain profile.

## Storage and retention

Preferences, domain profiles, rules and the most recently selected settings domain are stored in the browser's local extension storage. Network blocking rules are maintained by the browser. Data remains until the relevant settings are removed or reset, or the extension is uninstalled. Temporary element hiding ends when the document is reloaded. User-initiated exports create local JSON files that can contain domain names and custom rules.

## Data sharing

WebControl does not transmit processed user data or telemetry to the developer, advertising services or analytics providers. It does not sell personal data or use it for personalized advertising. Network blocking is performed locally.

If users add custom CSS referring to external resources, the browser may contact those resources when applying the styles. Files voluntarily exported or information submitted to support are handled by the user and are not automatic extension telemetry.

## User controls

Users may modify, reset or delete settings and domain rules, disable the extension for a site or globally, and export or import their preferences. Uninstalling the extension removes its local extension storage; exported files must be deleted separately by the user. See [PERMISSIONS.md](PERMISSIONS.md) for the purpose of each permission.

## Contact and updates

The current policy is published in the WebControl repository. Privacy questions may be sent via its Issues section or the support contact shown on the store listing. Do not post personal data in public issues.
