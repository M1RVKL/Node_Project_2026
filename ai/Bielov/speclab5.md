# Специфікація — Лабораторна робота №5 (Трек 1)

## Намір

Я беру Трек 1 по 5-й лабораторній: навантажувальне тестування нашого бекенду (`Fastify + Prisma + PostgreSQL`) та мінімальний фронтенд на React для аудиту продуктивності. Потрібно підготувати відтворювані скрипти, які знімуть baseline і дадуть команді конкретні цифри, який саме модуль гальмує і що виносити в бібліотеку з DI у Треку 3. Оскільки колеги паралельно закінчують Лаб 4 і працюють над Треками 2 і 3, я не маю чіпати код у `src/`, схему Prisma чи налаштування бекенд-CI, щоб не створювати конфліктів у `main`.

---

## Частина A. Сидер БД та навантажувальний тест (`autocannon`)

### 1. Детермінований сидер (`scripts/seed-load.ts`, `make seed-load`)
* Засіває локальний PostgreSQL фіксованим обсягом ~91 300 рядків без `Math.random()`, щоб повторні прогони давали порівнювані цифри:
  * `users` — 2 000;
  * `tournaments` — 300 (250 активних/завершених для читання + 50 відкритих у статусі `pending` із `maxPlayers = 5000` для перевірки записів);
  * `registrations` — ~12 000;
  * `matches` — ~25 000;
  * `match_sets` — ~50 000.
* Зберігає згенеровані ID у службовий `reports/load/seed-meta.json` (поза Git), щоб скрипт навантаження брав реальні існуючі сутності.

### 2. Навантажувальний прогін (`scripts/load-test.ts`, `make load`)
* **Середовище:** локальний production-білд (`npm run build && STORAGE_MODE=prisma node dist/index.js`) і Docker PostgreSQL — локально, щоб хмарний free-tier не спотворював затримки.
* **Інструмент та режим:** `autocannon`, прогрів 3 секунди поза статистикою, далі **3 повтори по 10 секунд при 20 з'єднаннях** на кожен сценарій.
* **Сценарії (4 шт.):**
  1. `tournaments-list` — `GET /tournaments`;
  2. `bracket-read` — `GET /tournaments/:id/bracket`;
  3. `user-stats` — `GET /users/:id/stats`;
  4. `mixed-workload` — змішане навантаження (40% bracket, 30% users, 20% tournaments, 10% `POST /tournaments/:id/register`).
* **Фіксація версії:** опитувати `GET /version`, а якщо ендпойнт із Лаб 4 ще не в `main` — робити фолбек на `git rev-parse --short HEAD`.
* **Звіти:** генерувати `reports/load/<label>-<sha>.md` та `.json` (за замовчуванням `label=baseline`, для повторного заміру після оптимізацій — `LOAD_LABEL=after`) із `p50`, `p95`, `p99`, `RPS`, лічильниками помилок і розкидом між повторами.

---

## Частина B. Мінімальний React SPA та аудит Lighthouse (`web/`)

### 1. Ізоляція від бекенду
* Окремий Vite + React + TypeScript проєкт у папці `web/` зі своїм `package.json`.
* Додати `web/` до `ignores` у кореневому `eslint.config.mjs`, щоб не ламати перевірки бекенду.
* Налаштувати в `web/vite.config.ts` proxy `/api` → `http://127.0.0.1:3000` (із rewrite `/api` → `""`) і для `server`, і для `preview`, щоб не додавати CORS у `src/`.

### 2. Функціонал та методика заміру («До → Після»)
* Одна робоча сторінка на реальних даних API: банер у шапці, каталог турнірів, таблиця матчів обраного турніру, форма реєстрації гравця (`x-user-id`) і збір `web-vitals` (`CLS`, `INP`, `LCP`, `FCP`, `TTFB`) у консоль та футер.
* **Етап 1 (базовий):** навмисно залишити типові проблеми (PNG-банер без `width`/`height`, рендер усіх 300 турнірів одразу в DOM, без `<meta name="description">`), зібрати `npm run build && npm run preview` і зняти чесний базовий Lighthouse у Chrome Incognito.
* **Етап 2 (оптимізація):** точково виправити просідання за даними першого звіту (оптимізація банера й `CLS`, пагінація DOM, `React.lazy`, контрастність, SEO-теги) і провести контрольний прогін Lighthouse у тому самому режимі.

---

## Частина C. Профайлінг, `EXPLAIN ANALYZE` та замір «Після» (Вирправлення)

### 1. Точний розрахунок `p95` (`scripts/load-test.ts`)
- Прибрати тиху підміну `p95` значенням `result.latency.p97_5` у `extractRepeatMetrics`: рахувати точний `p95` із сирих затримок відповідей (`responseTimesMs`), явно фіксувати метод розрахунку й кількість семплів у звіті та не видавати `p97_5` за `p95` за відсутності сирих вимірів.

### 2. Профайлер під навантаженням (`make profile`)
- На чистому закоміченому SHA (після мерджу PR #28 із бібліотекою `@node-project/registration` та PR #29 із оптимізаціями БД) виконати `make profile` на засіяній базі (`91 300` рядків).
- Закомітити сирі результати профілю (`report.md`, `report.json`, `runtime-metrics.jsonl`, `node/*.cpuprofile`, `node/*.heapprofile`, `database/*.txt`) через `git add -f`.
- За даними профілю (`cpuprofile` + Event Loop Utilization + `memoryBytes` + `EXPLAIN`) показати співвідношення CPU процесу Node проти очікування БД, поведінку RAM, пояснити розкид у `mixed-workload` і підтвердити (або переглянути) вибір `registration` як цілі для бібліотеки.

### 3. `EXPLAIN (ANALYZE, BUFFERS)` повільних запитів
- Зафіксувати реальні плани виконання (тип сканування, кількість рядків, `Buffers`, `Execution Time`) для:
  1. `GET /tournaments` (`findAll` після заміни `_count` на `current_players`, перевірка відсутності пагінації);
  2. `GET /tournaments/:id/bracket` і `GET /users/:id/stats` (перевірка ефекту доданих індексів `matches` та перевірка `_count.registrations` за `user_id`);
  3. `POST /tournaments/:id/register` (`SELECT ... FOR UPDATE` + вибірка всіх реєстрацій турніру в транзакції).
- Висновки щодо індексів робити виключно за реальними планами, а не за читанням `schema.prisma`.

### 4. Контрольний замір «Після» (`LOAD_LABEL=after make load`)
- На тому самому закоміченому SHA і на тому самому хостовому оточенні, що й `baseline-703a4f3` (`STORAGE_MODE=prisma node dist/index.js` + локальний PostgreSQL), виконати `make seed-load && LOAD_LABEL=after make load`.
- Закомітити `reports/load/after-<sha>.{md,json}` і звести таблицю «До / Після» в `DEFENSELAB5.md`.

## Обмеження та критерії готовності

* Файли `src/`, `prisma/schema.prisma` та `.github/workflows/ci.yml` залишаються без змін.
* Після кожної частини зелені `npm run format:check`, `npm run lint`, `npx tsc --noEmit`, а після Частини B також `cd web && npm run build`.
* На основі цифр `baseline` зафіксувати головний боттлнек і передати висновки команді для Треку 2 (БД/індекси) та Треку 3 (бібліотека з DI).