# Шаурма №1 — сайт + админка HOWON

- `index.html` — сайт для клиентов: меню, корзина, заказ, чат, вкладки
- `admin.html` — админка **HOWON**: заказы, чаты, товары (цены, фото, наличие), вкладки, настройки
- `store.js`, `firebase-config.js` — общие данные
- `firestore.rules` — правила защиты базы

## Сейчас: демо-режим
Без Firebase всё работает только в вашем браузере. Пароль админки: `howon2026`.
Откройте `index.html` и `admin.html` в двух вкладках — изменения видны сразу.

## Подключить Firebase (бесплатно, ~10 минут)
1. https://console.firebase.google.com → **Add project** → любое имя.
2. **Build → Authentication → Get started**:
   - включите **Email/Password** и **Anonymous**;
   - вкладка **Users → Add user** — ваш email и надёжный пароль (это вход в HOWON).
   - **Settings → Authorized domains** → добавьте `ВАШ-НИК.github.io`.
3. **Build → Firestore Database → Create database** (production mode).
   Вкладка **Rules** → вставьте содержимое `firestore.rules`, замените
   `admin@example.com` на свой email → **Publish**.
4. **Project settings (⚙️) → Your apps → `</>` Web** → скопируйте `apiKey`,
   `authDomain`, `projectId`, `appId` в `firebase-config.js`,
   а в `adminEmail` впишите email админа из шага 2. В HOWON вход только по паролю.
5. Готово: меню при первом запуске пустое — добавьте товары в HOWON.

## Залить на GitHub Pages
Загрузите все файлы (не папку!) в репозиторий → Settings → Pages → main / root.
- Сайт: `https://ВАШ-НИК.github.io/РЕПО/`
- Админка: `https://ВАШ-НИК.github.io/РЕПО/admin.html`

## Защита
- HTTPS от GitHub Pages
- Вход в админку через Firebase Auth; правила базы не дают никому, кроме вашего email, менять меню и видеть заказы — даже если кто-то найдёт адрес admin.html
- Клиент видит только свой чат
- Весь текст экранируется (нет XSS), CSP, админка скрыта от поисковиков

`apiKey` Firebase не секрет — его можно держать в открытом репозитории, защищают правила базы.
