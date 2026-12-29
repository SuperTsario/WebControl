# Разрешения WebControl

WebControl использует разрешения Manifest V3 исключительно для управления поведением веб-страниц по настройкам пользователя. Ниже приведены обоснования для публикации в каталоге расширений.

## Назначение расширения / Single purpose

**RU:** Управление поведением веб-страниц по выбору пользователя: восстановление стандартных действий браузера, ограничение навязчивых механизмов сайтов и блокировка нежелательных элементов.

**EN:** Give users control over website behavior by restoring native browser interactions, limiting intrusive page behavior, and blocking unwanted page elements and advertising resources according to user preferences.

## Разрешения API

| Разрешение | Обоснование (RU) | Permission justification (EN) |
| --- | --- | --- |
| `storage` | Сохраняет глобальные и доменные настройки, выбранные пользователем CSS-селекторы, пользовательские стили и дополнительные рекламные домены в локальном хранилище браузера. | Stores user preferences, per-domain profiles, user-selected CSS selectors, custom styles and additional advertising domains locally in the browser. |
| `scripting` | Позволяет применять и удалять CSS-правила пользовательского уровня в соответствующем документе. Необходимо для восстановления выделения текста, стандартного курсора и прокрутки, а также отключения анимаций и скрытия элементов по настройкам. | Applies and removes user-origin CSS in the relevant document to restore selection, cursor and scrolling behavior, disable animations, and hide elements according to user settings. |
| `declarativeNetRequest` | Обеспечивает локальную сетевую блокировку запросов к рекламным доменам с помощью правил браузера, привязанных к вкладкам. Блокировщик управляется пользователем и не отправляет сведения о запросах разработчику. | Uses the browser's session-scoped declarative blocking rules to block requests to advertising domains when enabled by the user. Request information is not sent to the developer. |

## Доступ к сайтам / Host permissions

`http://*/*` и `https://*/*`

**RU:** Основные функции расширения автоматически действуют на сайтах, разрешённых пользователем. Доступ необходим для раннего внедрения скриптов, взаимодействия с DOM и событиями страницы, применения пользовательских CSS-правил и определения доменного профиля. Расширение обрабатывает также доступные вложенные документы. Разрешение не используется для ведения журнала посещений или передачи содержимого страниц разработчику.

**EN:** The core controls must operate automatically on websites allowed by the user, including accessible embedded documents. Host access enables early content script execution, interaction with page DOM and events, application of user CSS, and domain-profile selection. It is not used to record a browsing history or transmit page content to the developer.

## Удалённый код / Remote code

**RU:** Нет. JavaScript расширения включён в пакет. Расширение не загружает удалённый исполняемый код. Пользовательские CSS-стили применяются как стили, а не как JavaScript.

**EN:** No. All extension JavaScript is bundled with the package. The extension does not download or execute remotely hosted code. User-provided CSS is applied as styling, not JavaScript.

## Данные / Data usage

Обработка адреса открытого документа, доменных профилей и DOM происходит локально для реализации функций. Доменные имена и выбранные правила могут сохраняться локально в браузере. Расширение не ведёт историю посещений, проверяет типы данных для текстовой вставки, но не считывает содержимое буфера обмена через Clipboard API и не отправляет обработанные данные или телеметрию разработчику.

Local processing of the current document URL, domain profiles and DOM supports the extension's functionality. Domain names and selected rules can be stored locally. The extension does not maintain a browsing history, read clipboard contents through the Clipboard API (only MIME types and file-presence indicators are checked), or send processed data or telemetry to the developer.

Подробности: [PRIVACY.md](PRIVACY.md).
