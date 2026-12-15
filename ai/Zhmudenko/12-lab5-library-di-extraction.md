Виконуємо Лабораторну роботу №5, Трек 3 (Хвиля 1 — підготовка інфраструктури npm workspaces, контролю архітектурних меж та сумісності з CI/Docker) згідно зі специфікацією `specs/lab5-library-di-spec.md`.

ВАЖЛИВО: цільовий модуль із `src/` (`bracket`, `match`, `registration`, `rules-engine`, `users`) буде визначено після baseline-замірів Треків 1–2. На цьому етапі НЕ перенось бізнес-логіку з `src/` і НЕ чіпай файли `scripts/`, `prisma/`, `web/`.

Зроби наступне:
1. `package.json`:
   - Додай `"workspaces": ["packages/*"]`.
   - Онови скрипт `build` так, щоб спочатку збиралися workspace-пакети, а потім кореневий проєкт: `"build": "npm run build --workspaces --if-present && tsc"`.
   - Онови `format:check` та `lint-staged`, щоб вони також охоплювали `"packages/**/*.ts"` (якщо папка існує або без падіння на порожній `packages/`).
   - Створи порожню директорію `packages/` (із `packages/.gitkeep`, щоб структура вже була в Git).

2. `eslint.config.mjs`:
   - Додай `"packages/*/dist/**"` у блок `ignores`.
   - Додай окремий блок конфігурації для `files: ["packages/**/*.ts"]`, який жорстко блокує витік інфраструктури:
     - `no-restricted-imports`: заборонити імпорти `@prisma/client`, `prisma`, `fastify`, `pino`, а також відносні імпорти, що виходять у кореневий `src/` (наприклад, `**/src/**`, `../../src/**`, `../../../src/**`).
     - `no-restricted-properties`: заборонити звернення до `process.env` (конфіг у бібліотеку має передаватися лише через DI).

3. `Dockerfile`:
   - Адаптуй multi-stage `Dockerfile` під `npm workspaces` так, щоб збірка працювала зараз (поки `packages/` ще без пакетів) і після появи `packages/<target-module>/`:
     - у стадії `build` копіюй `packages` до `RUN npm ci --no-audit --no-fund` (або забезпеч коректну роботу `npm ci` з workspaces);
     - у стадії `production` копіюй `--from=build --chown=node:node /app/packages ./packages`, щоб workspace-симлінки в `node_modules/` не ламалися в runtime.

4. `standards/adr/zhmudenko004.md`:
   - Створи чернетку ADR-004 у форматі MADR (`Status: Proposed`, `Context`, `Decision`, `Considered Options` з плюсами/мінусами для локального `npm workspaces` vs внутрішня папка `src/` vs публікація у зовнішній npm-реєстр, `Decision Drivers`, `Consequences`) щодо вибору меж бібліотеки, дизайну чистого DI та автоматизованого контролю меж через ESLint. Цільовий модуль познач як `TBD (після baseline Треків 1–2)`.

5. Перевірка:
   - Переконайся, що проєкт залишається сумісним із CommonJS/`NodeNext` (не додавай `"type": "module"` у кореневий `package.json`).
   - Прожени і покажи результат: `npm run format:check`, `npm run lint`, `npm run build`, `npm run test:unit`.