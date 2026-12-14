# Специфікація Лаб 5 — Трек 1: Навантажувальне тестування (`autocannon`) та мінімальний React-фронт (`Lighthouse`)

* **Автор:** Бєлов Владислав, група ІМ-43
* **Мета:** створити відтворюваний детермінований сидер БД і навантажувальний прогін (`autocannon`) з базовою лінією, перцентилями (`p50/p95/p99`), повторами/розкидом і фіксацією `/version`; реалізувати мінімальний React SPA (`web/`) для аудиту Lighthouse / Web Vitals.

---

## Частина A. Детермінований сидер і навантажувальний тест (`make seed-load`, `make load`)

### 1. Детермінований сидер БД (`scripts/seed-load.ts`)
* Працює через Prisma Client із `DATABASE_URL` (PostgreSQL).
* Перед засівом очищує таблиці у безпечному порядку (`MatchDispute`, `MatchSet`, `IdempotencyKey`, `Match`, `Registration`, `Tournament`, `User`), щоб кожен запуск давав ідентичний стан БД.
* Використовує детерміновані значення (фіксований порядок/генератор без `Math.random()`) і батчеві вставки `createMany` (час виконання ~3–10 сек).
* **Цільові обсяги даних (мінімум ~90 000 рядків):**
  * `users`: **2 000** записів.
  * `tournaments`: **300** записів:
    * `250` турнірів у статусі `in_progress` / `completed` (з існуючими реєстраціями, матчами та сетами — для read-сценаріїв);
    * `50` відкритих турнірів у статусі `pending` із великим `maxPlayers` (наприклад, `5000`, `currentPlayers: 0`) — спеціально для write-навантаження без миттєвого `409 Conflict`.
  * `registrations`: **~12 000** записів у 250 активних турнірах.
  * `matches`: **~25 000** записів (розподілених по 250 турнірах між 2 000 юзерами).
  * `match_sets`: **~50 000** записів (по 2 сети на матч).
* Зберігає метадані для `load-test.ts` у файл `reports/load/seed-meta.json` (список `activeTournamentIds`, `openTournamentIds`, `userIds`, точні підсумкові кількості рядків по таблицях).

### 2. Сценарії навантаження (`scripts/load-test.ts` на базі `autocannon`)
* Програмний запуск `autocannon` (встановити `autocannon` та `@types/autocannon` у `devDependencies`, якщо відсутні).
* Підтримує змінні оточення:
  * `BASE_URL` (дефолт `http://127.0.0.1:3000`)
  * `LOAD_LABEL` (дефолт `baseline`, для фінального прогону — `after`)
  * `LOAD_REPEATS` (дефолт `3`)
  * `LOAD_DURATION` (дефолт `10` сек на прогін)
  * `LOAD_CONNECTIONS` (дефолт `20`)
* **Перед стартом:**
  1. Перевіряє `GET /health` (якщо сервіс недоступний — завершується з зрозумілою помилкою).
  2. Запитує `GET /version` для фіксації `GIT_SHA` у звіті; якщо `/version` ще не реалізовано (`404`), бере `git rev-parse --short HEAD` як фолбек і явно позначає джерело у звіті (`endpoint` vs `git-fallback`).
  3. Читає `reports/load/seed-meta.json` (перевіряє наявність).
  4. Виконує короткий прогрів (warmup, 3 сек, не йде у статистику).
* **Перевірити точні контракти запитів у `src/registration/routes.ts`, `src/bracket/bracket.routes.ts`, `src/users/user.routes.ts`** перед написанням сценаріїв!
* **4 сценарії навантаження (типова робота сервісу):**
  1. `tournaments-list`: `GET /tournaments` — читання каталогу турнірів.
  2. `bracket-read`: `GET /tournaments/:id/bracket` — читання сітки випадкового активного турніру з `activeTournamentIds`.
  3. `user-stats`: `GET /users/:id/stats` — статистика гравця з `userIds` (важкий запит по `matches` + `registrations`).
  4. `mixed-workload`: змішаний продакшн-трафік — ~40% `GET /tournaments/:id/bracket`, ~30% `GET /users/:id/stats`, ~20% `GET /tournaments`, ~10% `POST /tournaments/:id/register` (ротація унікальних пар `(openTournamentId, userId)` через лічильник у `setupRequest`, щоб уникати хибних `409 Conflict` і вимірювати реальні записи).
* **Статистика та артефакти:**
  * Для кожного сценарію виконує `LOAD_REPEATS` повторів, фіксуючи для кожного прогону: `p50`, `p95`, `p99`, `avg` (ms), `req/sec`, `2xx`, `non2xx`, `errors/timeouts`.
  * Рахує зведену статистику по повторах: **медіана**, **min–max** та **стандартне відхилення (stdev)** для `p95` і `RPS`.
  * Зберігає звіт у `reports/load/<LOAD_LABEL>-<sha>.json` та читабельну Markdown-таблицю в `reports/load/<LOAD_LABEL>-<sha>.md`.

### 3. Цілі `package.json` та `Makefile`
* У `package.json` додати скрипти:
  * `"seed:load": "tsx scripts/seed-load.ts"`
  * `"load:test": "tsx scripts/load-test.ts"`
* У `Makefile` додати цілі:
  * `seed-load` — запускає `npm run seed:load`
  * `load` — запускає `npm run load:test`
* Додати `reports/load/*.json` у `.gitignore` лише якщо файли завеликі; невеликі звіти `baseline` / `after` (`.md` та зведені `.json`) залишати доступними для коміту як докази.

---

## Частина B. Мінімальний React SPA (`web/`) для Lighthouse та `web-vitals`

*(Реалізується окремим кроком після отримання Baseline Частини A.)*

* Окремий проєкт у папці `web/` на `Vite + React + TypeScript` зі своїм `package.json` (повністю ізольований від бекенду; додати `web/` в ignores кореневого ESLint, щоб не ламати бекенд-CI).
* Підключається до локального Fastify API (через Vite proxy `/api` → `http://127.0.0.1:3000` або CORS).
* Мінімальний функціонал:
  1. Список турнірів і перегляд турнірної сітки (матчів) із реальних даних API.
  2. Форма реєстрації гравця на відкритий турнір (`POST /tournaments/:id/register`).
  3. Підключена бібліотека `web-vitals` (`onCLS`, `onINP`, `onLCP`, `onFCP`, `onTTFB`) із виводом метрик у консоль/індикатор для фіксації результатів.
* Проводиться два виміри **Lighthouse на production-збірці (`npm run build && npm run preview`)**:
  1. **До оптимізації:** рендер усіх турнірів/матчів без пагінації, банер без явних `width`/`height`, важкий синхронний чанк.
  2. **Після оптимізації:** пагінація/ліміт рендеру DOM, оптимізований банер із фіксованими розмірами, `React.lazy` для другорядного блоку, коректні `<meta name="description">`, `lang`, контраст та `aria`-атрибути.

---

## Обмеження та межі файлів (Out of Scope)

* **Дозволені файли (Частина A):** `scripts/seed-load.ts`, `scripts/load-test.ts`, `package.json`, `package-lock.json`, `Makefile`, `reports/load/*`.
* **Дозволені файли (Частина B):** `web/**`, корекція ignores у кореневому `eslint.config.*` (та мінімальний CORS у `src/app.ts` лише якщо не вистачить Vite proxy).
* **Заборонено змінювати (Out of Scope):** `prisma/schema.prisma`, `prisma/migrations/**`, існуючі модулі бізнес-логіки в `src/` (крім явного дозволу), `.github/workflows/ci.yml`.
* Увесь існуючий бекенд-CI (`npm run format:check`, `npm run lint`, `npx tsc --noEmit`, тести) має залишатися зеленим.