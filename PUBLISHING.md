# Публикация WebControl

## Microsoft Edge Add-ons

Microsoft Edge Add-ons — официальный каталог расширений Microsoft Edge. Регистрация разработчика в программе Edge и подача расширений не требуют регистрационного взноса. Публикация проходит через Microsoft Partner Center.

### 1. Регистрация

1. Откройте [Microsoft Partner Center](https://partner.microsoft.com/dashboard).
2. Войдите с личной учётной записью Microsoft (MSA).
3. В настройках аккаунта откройте Programs и подключите Microsoft Edge.
4. Укажите фактическую страну/регион и тип аккаунта: Individual для частного разработчика или незарегистрированной команды, Company для зарегистрированной компании.
5. Заполните данные издателя, контакт поддержки, примите условия и завершите необходимую проверку аккаунта. Используйте STFG Team как отображаемое имя, если оно доступно и соответствует требованиям программы.

### 2. Подготовка пакета

В корне ZIP должен находиться `manifest.json`, а не дополнительная папка. В архив включаются только файлы, необходимые расширению.

Из каталога, содержащего `manifest.json`, выполните в PowerShell:

```powershell
$files = @(
    'manifest.json', 'background.js', 'bridge.js',
    'main.js', 'settings.js',
    'popup.html', 'popup.css', 'popup.js',
    'options.html', 'options.css', 'options.js',
    'icons'
)
Compress-Archive -Path $files -DestinationPath WebControl-1.0.3.zip -Force
```

Этот же архив можно прикрепить к релизу GitHub. Не включайте в него каталог .git, тестовые страницы и служебные файлы разработки.

### 3. Создание расширения

1. В Partner Center откройте рабочее пространство Edge.
2. Создайте новое расширение и загрузите ZIP-пакет.
3. В Availability установите видимость Public и выберите нужные рынки.
4. В Properties заполните категорию и возрастные сведения в соответствии с содержанием расширения. Для WebControl подходит категория инструментов повышения продуктивности, если она доступна.
5. Заполните поля Privacy: назначение, обоснование всех запрашиваемых разрешений, использование удалённого кода и данные. Готовые русские и английские формулировки содержатся в [PERMISSIONS.md](PERMISSIONS.md). Укажите отсутствие удалённого исполняемого кода. При заполнении Data usage учитывайте локальную обработку доменов, содержимого страниц и действий пользователя; указывайте только достоверные сведения согласно определениям формы.
6. В поле Privacy policy URL укажите публичную ссылку на [PRIVACY.md](PRIVACY.md) в вашем GitHub-репозитории, например `https://github.com/OWNER/REPOSITORY/blob/main/PRIVACY.md`, заменив OWNER и REPOSITORY на фактические значения.
7. В Store listings заполните карточку на русском языке; англоязычное описание допустимо добавить отдельно, явно указав язык интерфейса. Название и краткое описание берутся из манифеста. Используйте описание ниже, логотип `icons/icon128.png` либо его увеличенную качественную версию (предпочтительно 300 × 300) и при желании снимки интерфейса 640 × 480 или 1280 × 800.
8. В Notes for certification можно описать действия для проверки основных функций: открыть обычный HTTP/HTTPS-сайт, включить нужные переключатели, скрыть элемент и восстановить его, открыть доменные настройки. Отметьте, что учётная запись внутри расширения не требуется.
9. Отправьте заявку на сертификацию. После её одобрения скопируйте публичную ссылку на карточку расширения и добавьте её в README и описание GitHub-релиза.

### Описание для магазина (RU)

WebControl возвращает пользователю контроль над поведением веб-страниц. Расширение восстанавливает контекстное меню, выделение, копирование и вставку, позволяет ограничивать автопрокрутку, автофокус, анимации, автовоспроизведение и другие навязчивые действия сайтов. Встроенный базовый блокировщик рекламы использует локальные правила, а пользователь может скрывать элементы вручную и сохранять собственные CSS-правила. Настройки доступны глобально и для отдельных доменов; поддерживаются импорт и экспорт. Интерфейс на русском языке. Регистрация внутри расширения не требуется, настройки хранятся локально. Разработано STFG Team.

### Store description (EN)

WebControl gives users control over website behavior. It restores native context menus, text selection, copying and pasting, and provides controls for unwanted scrolling, autofocus, animations, autoplay and other intrusive behavior. Basic ad blocking uses local rules, while a manual element picker and custom CSS allow site-specific customization. Preferences can be configured globally or per domain, and imported or exported. The extension interface is in Russian. No account is required to use the extension; preferences are stored locally. Developed by STFG Team.

### 4. GitHub Releases

После применения патча и добавления лицензии закоммитьте изменения и создайте тег версии:

```bash
git add .
git commit -m "Release WebControl 1.0.3"
git tag v1.0.3
git push origin main
git push origin v1.0.3
```

В GitHub откройте Releases, оформите релиз по тегу v1.0.3, добавьте описание из CHANGELOG.md, приложите ZIP-пакет и опубликуйте релиз.

### 5. Обновления в магазине

При очередном обновлении увеличьте версию в manifest.json, соберите новый ZIP и загрузите его в существующую карточку расширения в Partner Center. После одобрения обновление станет доступно пользователям Microsoft Edge через каталог.

Публикация в Edge Add-ons не публикует расширение автоматически в Chrome Web Store или других каталогах.

## Официальная документация

- [Регистрация разработчика Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/create-dev-account)
- [Публикация расширения Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension)
