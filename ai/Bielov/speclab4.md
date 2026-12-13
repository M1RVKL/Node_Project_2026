# Специфікація Завдання 4 — Трек 1: Блокуючий CI-пайплайн, Branch Protection та Аудит

**Автор:** Бєлов Владислав, група ІМ-43 (Owner репозиторію)  
**Трек:** Трек 1 (CI-гейт на PR у `main`, політика мерджу, аудит падіння CI)  
**Базова гілка захисту:** `main`  
**Стек:** Node.js 22, TypeScript, Fastify, Prisma, PostgreSQL, Vitest, Playwright, ESLint, Prettier, Commitlint.

---

## 1. Мета та загальний контекст (Ціль CD і межі доступу)

Побудувати автоматичний блокуючий CI-пайплайн у GitHub Actions, який гарантує проходження перевірок стилю, лінту, конвенцій комітів, компіляції та всіх рівнів тестування до потрапляння коду в `main`.

### Загальний контракт команди (Етап 0 — довідково для узгодженості з Треками 2 і 3)
* **Ціль CD (Трек 3):** автоматичний деплой на публічний staging при мерджі в `main` — **Render** (Web Service) + **Neon** (PostgreSQL).
* **Доставка образу:** GitHub Container Registry (`ghcr.io/m1rvkl/node_project_2026`, `Public`, теги `sha-<short>` та `latest`), запуск деплою через **Render Deploy Hook без SSH**.
* **Zero-downtime та міграції (Треки 2–3):** Blue-Green перемикання трафіку на Render лише після `200 OK` від `GET /health` (+ graceful shutdown на `SIGTERM`); ендпойнт `GET /version` повертає `{"sha": "<GIT_SHA>"}`. Швидкі структурні міграції виконуються на старті контейнера однаковим механізмом для staging і prod; `seed`, міграції даних (backfill) і створення індексів (`CREATE INDEX CONCURRENTLY`) винесено в окремі кроки поза стартом контейнера.
* **Межі доступу CI (критичне обмеження безпеки):** раннер GitHub Actions **не має доступу** до staging/prod БД (Neon) і не використовує SSH. Усі тести з БД у CI запускаються виключно проти тимчасового (ephemeral) контейнера PostgreSQL, який знищується після завершення джоби.

---

## 2. Функціональні вимоги до CI (`.github/workflows/ci.yml`)

### FR-01: Тригери, права та керування запусками
* Workflow запускається **тільки на `pull_request`** у гілку `main` (без тригера `push` у `main`).
* Увімкнути `concurrency` на рівні workflow/PR із `cancel-in-progress: true`, щоб новий пуш у відкритий PR автоматично скасовував застарілий незавершений прогін.
* Задати мінімальні права токена: `permissions: { contents: read }`.
* Середовище виконання: `ubuntu-latest`, **Node.js 22** (`actions/setup-node@v4` із `cache: 'npm'`).

### FR-02: Джоба `commitlint` (перевірка Conventional Commits)
* Назва джоби (ID і відображуване ім'я для Branch Protection): `commitlint`.
* Використовує `actions/checkout@v4` з обов'язковим **`fetch-depth: 0`** (потрібно для перевірки всього діапазону комітів PR при політиці `Merge commit`).
* Встановлює залежності через `npm ci` і перевіряє всі коміти PR за діапазоном:
  ```bash
  npx commitlint --from "${{ github.event.pull_request.base.sha }}" --to "${{ github.event.pull_request.head.sha }}" --verbose
  ```

### FR-03: Джоба `lint-and-style` (стиль, лінт, перевірка типів)
* Назва джоби: `lint-and-style`.
* Кроки послідовно:
  1. `actions/checkout@v4`
  2. `actions/setup-node@v4` (Node.js 22, npm cache)
  3. `npm ci`
  4. `npx prisma generate` *(обов'язково: у `package.json` немає `postinstall`, без генерації Prisma Client впаде `tsc`)*
  5. `npm run format:check`
  6. `npm run lint`
  7. `npx tsc --noEmit`

### FR-04: Джоба `build-and-test` (білд, unit, integration, E2E)
* Назва джоби: `build-and-test`.
* Піднімає ізольований ephemeral-сервіс `postgres:16-alpine` через блок `services:`:
  * `POSTGRES_USER: postgres`
  * `POSTGRES_PASSWORD: postgres`
  * `POSTGRES_DB: tournament`
  * Порт: `5432:5432`
  * `options` із healthcheck (`--health-cmd pg_isready --health-interval 5s --health-timeout 5s --health-retries 10`).
* Змінні оточення джоби (виключно локальні CI-значення, без жодних GitHub Secrets):
  * `DATABASE_URL: postgresql://postgres:postgres@127.0.0.1:5432/tournament?schema=public`
  * `STORAGE_MODE: prisma`
  * `PORT: "3000"`
* Кроки послідовно:
  1. `actions/checkout@v4`
  2. `actions/setup-node@v4` (Node.js 22, npm cache)
  3. `npm ci`
  4. `npx prisma generate`
  5. `npx prisma migrate deploy`
  6. `npm run build`
  7. `npm run test:unit`
  8. `npm run test:integration`
  9. `npm run test:e2e` *(**не запускати** `npx playwright install` — усі E2E-тести працюють через `APIRequestContext` без браузерів; `playwright.config.ts` сам піднімає `node dist/index.js` при `CI=true`)*
  10. Завантаження HTML-звіту `reports/playwright` через `actions/upload-artifact@v4` **тільки при падінні** (`if: failure()`, `if-no-files-found: ignore`, `retention-days: 7`).
* Мутаційне тестування (`npm run mutation` / `StrykerJS`) **не включається** в блокуючий CI і залишається ручним запуском.

### FR-05: Скрипти перевірки форматування
* Додати в `package.json` скрипт (область точно відповідає `Makefile`):
  ```json
  "format:check": "prettier --check \"src/**/*.ts\" \"e2e/**/*.ts\""
  ```
* Додати в `Makefile` ціль `format-check` (і додати її в `.PHONY`), що викликає `npm run format:check`.

---

## 3. Політика мерджу та Branch Protection на `main` (налаштовується в GitHub UI)

* **Стратегія мерджу:** `Merge commit`.
* **Обов'язкові status checks для мерджу в `main`:**
  * `commitlint`
  * `lint-and-style`
  * `build-and-test`
* **Жорсткість правил:**
  * Блокування мерджу діє **включно для власника та адміністраторів** (`Do not allow bypassing` / порожній bypass list).
  * **Заборонено:** прямі пуші в `main`, force-push, видалення гілки `main`.
  * **Вимкнено (свідоме спрощення для темпу команди):** `Require branches to be up to date before merging` — вимкнено; `Require a pull request review before merging` — **0 approvals** (зеленого CI достатньо для швидкого мерджу).

---

## 4. План аудиту CI (доказ реального блокування)

Після мерджу `.github/workflows/ci.yml` у `main` та увімкнення Branch Protection:
1. Створити окрему тестову гілку (наприклад, `test/ci-audit-eslint`) і внести навмисне порушення правил ESLint у код (наприклад, невикористану змінну або заборонений `any`).
2. Закомітити порушення в обхід локального Husky через `git commit --no-verify -m "chore: verify CI blocks ESLint violation"` і запушити гілку.
3. Відкрити Pull Request у `main` і переконатися, що:
   * джоба `lint-and-style` падає саме на етапі `npm run lint` із чітким логом помилки;
   * кнопка **Merge pull request** заблокована навіть для власника репозиторію.
4. Зафіксувати докази (посилання на PR, скріншот заблокованої кнопки мерджу й логу падіння) для `ai/Bielov/DEFENSELAB4.md`, після чого закрити тестовий PR без мерджу.

---

## 5. Межі дозволених і заборонених змін (Scope для AI-агента)

### Дозволено створювати / редагувати
* `.github/workflows/ci.yml` — створення CI-пайплайну згідно з FR-01..FR-04.
* `package.json` — **виключно** додавання скрипта `"format:check"` (без змін версій залежностей та існуючих скриптів).
* `Makefile` — **виключно** додавання цілі `format-check` та оновлення `.PHONY`.

### Заборонено торкатися (Out of Scope)
* **Зона Треку 2:** `Dockerfile`, `.dockerignore`, `docker-entrypoint.sh`, `prisma/seed.ts`, ендпойнт `GET /version`.
* **Зона Треку 3:** `.github/workflows/cd.yml`, будь-які конфіги Render/Neon.
* **Існуючий код та конфіги:** уся папка `src/**`, `prisma/**`, `e2e/**`, `vitest.config.ts`, `vitest.integration.config.ts`, `playwright.config.ts`, `stryker.config.mjs`, `eslint.config.mjs`, `tsconfig.json`.

---

## 6. Критерії приймання (Acceptance Criteria)

* **AC-01:** Локально `npm run format:check`, `npm run lint` і `npx tsc --noEmit` проходять без помилок (код у `src/**/*.ts` та `e2e/**/*.ts` відповідає Prettier).
* **AC-02:** На PR у `main` запускаються всі три джоби (`commitlint`, `lint-and-style`, `build-and-test`) паралельно і завершуються зеленим статусом на чистому коді.
* **AC-03:** У `.github/workflows/ci.yml` відсутні звернення до секретів staging/prod БД або SSH; тести працюють виключно з ephemeral `postgres:16-alpine`.
* **AC-04:** Branch Protection / Ruleset на `main` фізично блокує мердж без проходження всіх 3 джоб навіть для Owner репозиторію, а також забороняє прямий пуш, force-push і видалення гілки.
* **AC-05:** Аудит-PR із навмисним порушенням ESLint (через `--no-verify`) реально провалює `lint-and-style` і блокує кнопку Merge.
* **AC-06:** Жоден файл зі списку Out of Scope не змінено.