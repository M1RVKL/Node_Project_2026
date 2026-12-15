# ADR-Zhmudenko-004: Винесення модуля `registration` у локальну бібліотеку `@node-project/registration` (`npm workspaces`), чистий DI та контроль архітектурних меж

- **Status:** Accepted
- **Date:** 2026-12-15
- **Author:** Даніїл Жмуденко
- **Target Module:** `registration` → пакет `@node-project/registration` (`packages/registration/`)
- **Baseline Reference:** комміт `703a4f3` (`reports/load/baseline-703a4f3.md` — Track 1 baseline: `GET /tournaments` `p95 med = 90.86 ms`, `340.50 RPS`; `mixed-workload` `p95 med = 89.42 ms`, `65.86–93.15 ms`, `stdev = 14.80 ms`, `p99 med = 117.78 ms`)
- **Profiling Reference:** комміт `437ae8b` (`reports/profile/2026-12-15T16-29-33-163Z/report.md`, `reports/profile/2026-12-15T16-29-33-163Z/database/tournaments-list.txt`, `reports/load/profile-2026-12-15T16-29-33-163Z-437ae8b.md`)
- **Related Documents:** `specs/lab5-library-di-spec.md`, `standards/adr/zhmudenko002.md`, `standards/adr/zhmudenko003.md`

---

## Context

У початковій архітектурі **Tournament Platform** (`Node.js` + `TypeScript` (`NodeNext`/CommonJS) + `Fastify` + `Prisma` + `PostgreSQL`) усі доменні модулі (`bracket`, `match`, `registration`, `rules-engine`, `users`) розташовувалися поруч із транспортним і інфраструктурним кодом у кореневій директорії `src/`.

Хронологія вибору та подальшої верифікації модуля **`registration`**:
1. **Вибір цільового модуля у PR #28 (`dd1763d`)** виконувався виключно за результатами базового навантажувального тестування Треку 1 (комміт `703a4f3`, `reports/load/baseline-703a4f3.md`), оскільки профайлер Треку 2 на той момент ще не існував (був доданий пізніше у PR #29, комміт `437ae8b`):
   - `GET /tournaments` (`tournaments-list`) був найповільнішим ізольованим сценарієм: `p95 med = 90.86 ms` (`89.39–91.31 ms`), `p99 med = 106.81 ms`, `340.50 RPS`;
   - `mixed-workload` (40% `bracket-read`, 30% `user-stats`, 20% `tournaments-list`, 10% `POST /tournaments/:id/register`): `p95 med = 89.42 ms` (`65.86–93.15 ms`, `stdev = 14.80 ms` між повторами), `p99 med = 117.78 ms` (повтор 2: `127.90 ms`).
2. **Верифікація профайлінгом після мерджу PR #29** (`make profile` на `main` `437ae8b`, артефакти [`reports/profile/2026-12-15T16-29-33-163Z/report.md`](../../reports/profile/2026-12-15T16-29-33-163Z/report.md) та [`reports/profile/2026-12-15T16-29-33-163Z/database/tournaments-list.txt`](../../reports/profile/2026-12-15T16-29-33-163Z/database/tournaments-list.txt)) підтвердила вибір модуля і виявила архітектурну проблему на рівні контракту `findAll`:
   - **CPU vs I/O:** під лімітом `0.75 CPU / 512 MiB` для застосунку (`0.25 CPU / 512 MiB` для PostgreSQL) середній Event Loop Utilization склав `0.8218` (пік `1.0`), а середній Event Loop Idle Proxy — `0.1782` (контекстний показник простою, оскільки Node.js не експонує OS I/O wait), при `eventLoopDelayP95PeakMs = 595.59 ms`. Основним обмежувачем є CPU event loop процесу Node.js.
   - **RAM:** пікові значення `RSS = 126.99 MiB`, `heapUsed = 26.78 MiB`, `heapTotal = 32.45 MiB`, `external = 2.70 MiB` — без витоків пам’яті в межах ліміту `512 MiB`.
   - **`EXPLAIN ANALYZE` (`tournaments-list.txt`):** `Seq Scan on tournaments` (`rows=300`, `actual time=0.017..0.085 ms`) → `Sort (created_at DESC, quicksort Memory: 59kB, rows=300)`, `Planning Time = 0.973 ms`, `Execution Time = 0.417 ms`. Попри швидке виконання запиту в БД після прибирання `_count` у PR #29, контракт `TournamentRepository.findAll` повертав усі `300` турнірів без `LIMIT`/`OFFSET`, створюючи зайве CPU-навантаження в Node.js на обробку й серіалізацію всього каталогу (`tournaments-list`: `p95 med = 710.53 ms`, `35.40 RPS` під `0.75 CPU`).

Модуль `registration` було винесено у незалежну локальну TypeScript-бібліотеку `@node-project/registration` (`packages/registration/`) із чистим Dependency Injection (DI), типізованим публічним контрактом (розширеним пагінацією `findAll(filter?: ListTournamentsFilter)`) та автоматизованим контролем відсутності інфраструктурних витоків.

---

## Decision Drivers

1. **Zero Infrastructure Leakage:** винесений пакет `@node-project/registration` не повинен залежати від `Prisma` (`@prisma/client`, `prisma`), `Fastify`, `pino`, змінних середовища `process.env` або внутрішніх файлів кореневого `src/`.
2. **Чистий Dependency Injection та тестованість:** `TournamentService` та доменні правила реєстрації мають запускатися й тестуватися ізольованими unit-тестами на in-memory/mock-реалізаціях без PostgreSQL, HTTP-сервера або `AsyncLocalStorage` (`requestContext`).
3. **Явний публічний контракт:** основний застосунок у `src/` (зокрема адаптери `src/registration/postgres.repository.ts`, `src/registration/routes.ts`, композиційний корінь `src/app.ts` та `src/shared/errors/errorMapper.ts`) має імпортувати модуль виключно з `"@node-project/registration"`, без глибоких імпортів внутрішніх файлів.
4. **Автоматичний контроль меж у CI:** порушення архітектурної ізоляції має блокуватися автоматично на рівні `eslint` (локально, у `lint-staged` та в GitHub Actions), а не лише під час ручного code review.
5. **100% сумісність HTTP-контрактів і поточного стеку:** збереження CommonJS/`NodeNext` (без додавання `"type": "module"` у кореневий або пакетний `package.json`), незмінні маршрути (`/tournaments`, `/tournaments/:id`, `/tournaments/:id/register`), статус-коди (`201`, `200`, `204`, `400`, `401`, `404`, `409`) та формат JSON-помилок; повна сумісність із `tsc`, `Vitest`, `Playwright`, `Stryker` та multi-stage `Dockerfile`.
6. **Швидкість ітерацій без зайвого overhead релізів:** можливість змінювати бібліотеку та адаптери в межах одного PR без публікації проміжних версій у зовнішній реєстр.

---

## Considered Options

### Варіант 1: Локальний `npm workspaces` (`packages/registration/` → `@node-project/registration`) — **обраний**

Винесення цільового модуля в окремий workspace-пакет у директорії `packages/registration/` із власним `package.json`, `tsconfig.json`, єдиною публічною точкою входу `src/index.ts` та збіркою у `dist/`.

- **Плюси:**
  - Фізичне розділення залежностей: `packages/registration/package.json` декларує лише `zod` (жодних `@prisma/client`, `prisma`, `fastify`, `pino`).
  - Природний публічний контракт через `main`/`types`/`exports` у `package.json` — застосунок імпортує пакет виключно за іменем `"@node-project/registration"`.
  - Вбудована підтримка у `npm` без сторонніх інструментів (Turborepo/Lerna/Nx не потрібні на поточному масштабі).
  - Атомарні зміни бібліотеки та адаптерів у межах одного репозиторію та одного PR.
  - Прозоре підключення ESLint-правил для області `packages/**/*.ts` та сумісність із multi-stage `Dockerfile`.
- **Мінуси:**
  - Потребує адаптації `package.json` (`workspaces`, послідовна збірка `build`, `format:check`, `lint-staged`), `vitest.config.ts` та `Dockerfile` (копіювання `packages/` до `npm ci` та у `production`-стейдж для збереження workspace-симлінків у `node_modules/`).
  - Потребує синхронізації `package-lock.json` та узгодження налаштувань `tsconfig` (`NodeNext`/CommonJS) між коренем і пакетом.

### Варіант 2: Внутрішня папка у `src/` (логічний модуль у межах кореневого пакета)

Залишити модуль у `src/registration/` і обмежити імпорти лише правилами ESLint та конвенціями структури.

- **Плюси:**
  - Нульові зміни у `package.json`, `Dockerfile` та конвеєрі збірки `tsc`.
  - Найпростіший рефакторинг на старті.
- **Мінуси:**
  - Відсутній окремий `package.json` та ізольований граф залежностей — модуль технічно ділить усі залежності кореня (`fastify`, `@prisma/client`, `pino`).
  - Немає справжнього механізму публічного контракту пакета (`exports`/`main`/`types`) — легко обійти межу відносним імпортом внутрішніх файлів.
  - Не демонструє пакування та підключення окремої бібліотеки (не відповідає наміру `specs/lab5-library-di-spec.md`).

### Варіант 3: Публікація у зовнішній npm-реєстр (npm / GitHub Packages)

Винесення модуля в окремий репозиторій або окремий релізний цикл із публікацією версіонованих пакетів у зовнішній реєстр.

- **Плюси:**
  - Повна незалежність життєвого циклу, семантичне версіонування та можливість перевикористання іншими командами/репозиторіями.
  - Жорстка ізоляція на рівні інстальованого артефакту.
- **Мінуси:**
  - Надмірна операційна складність для монорепозиторію навчального проєкту: потрібні токени публікації, окремий CI/CD-пайплайн релізів, управління версіями та `.npmrc` у Docker і GitHub Actions.
  - Сповільнює цикл розробки та оптимізації під час Лабораторної роботи №5 (кожне виправлення потребує публікації нової версії та оновлення lockfile).
  - Прямо винесено за межі scope у `specs/lab5-library-di-spec.md`.

---

## Decision

Обрано **Варіант 1 — локальний `npm workspaces` (`packages/registration/` → `@node-project/registration`)** у поєднанні з **чистим Dependency Injection** та **автоматизованим контролем архітектурних меж через ESLint**.

### 1. Межі бібліотеки та публічний контракт (`@node-project/registration`)

- Кореневий `package.json` декларує `"workspaces": ["packages/*"]` і залежність `"@node-project/registration": "1.0.0"` без додавання `"type": "module"` (зберігається CommonJS/`NodeNext`).
- Пакет `packages/registration/` експортує єдиний публічний контракт через `packages/registration/src/index.ts` (`exports["."] → dist/index.js` + `dist/index.d.ts`):
  - сервіс: `TournamentService` (включно з `listTournaments(query?: Partial<ListTournamentsQuery>)`, що нормалізує дефолти `limit = DEFAULT_TOURNAMENTS_LIMIT`, `offset = 0`);
  - in-memory сховище: `InMemoryTournamentRepository` (підтримує фільтрацію за `status` і пагінацію `.slice(offset, offset + limit)` після сортування за `createdAt DESC`);
  - константи та типи пагінації: `DEFAULT_TOURNAMENTS_LIMIT = 50`, `MAX_TOURNAMENTS_LIMIT = 100`, `ListTournamentsFilter`;
  - Zod-схеми та типи валідації: `tournamentStatusSchema`, `createTournamentBodySchema`, `listTournamentsQuerySchema` (`status?`, `limit` `1..100` за замовчуванням `50`, `offset` `>= 0` за замовчуванням `0`), `tournamentIdParamsSchema`, `userIdSchema`, `CreateTournamentInput`, `ListTournamentsQuery`;
  - власну ієрархію доменних помилок (без залежності від `AppError`): `RegistrationDomainError`, `RegistrationUnauthorizedError` (401 / `UNAUTHORIZED`), `RegistrationNotFoundError` (404 / `NOT_FOUND`), `RegistrationConflictError` (409 / `CONFLICT`);
  - усі публічні типи та DI-порти.
- У `src/registration/` залишено виключно інфраструктурні адаптери: `postgres.repository.ts` (Prisma + `SELECT ... FOR UPDATE`; `findAll` передає `take: limit` і `skip: offset` та використовує `select` без `_count`), `routes.ts` (Fastify; `GET /tournaments` передає `query` у `service.listTournaments(query)` та зберігає формат відповіді `{ items }` для 100% зворотної сумісності з E2E та `web/`), інтеграційні тести `registration.integration.spec.ts` та `README.md`.
- У `src/shared/errors/errorMapper.ts` реалізовано мапінг `RegistrationDomainError` у відповідний `AppError` (`NotFoundError`, `ConflictError`, `AppError` 401/інші), що гарантує 100% збереження HTTP статус-кодів і формату JSON-відповідей.

### 2. Фінальний дизайн чистого Dependency Injection (DI-порти)

Уся доменна логіка залежить виключно від TypeScript-інтерфейсів, описаних у `packages/registration/src/ports.ts`:

- `TournamentRepository` — порт персистенції турнірів (`findAll(filter?: ListTournamentsFilter): Promise<Tournament[]>` із підтримкою `status`, `limit` default `50` / max `100`, `offset` default `0`) і транзакційної реєстрації/скасування з передачею колбеку бізнес-правил `TournamentRuleCheck`.
- `RegistrationUserContext` (`getCurrentUserId(): string | undefined`) — порт отримання поточного користувача без прив’язки до `AsyncLocalStorage` / HTTP-заголовків.
- `RegistrationLogger` (`info(bindings: Record<string, unknown>, message: string): void`) — опціональний порт структурованого логування з безпечним no-op дефолтом.
- `IdGenerator` (`nextId(): string`) та `Clock` (`now(): Date`) — опціональні порти детермінованої генерації ідентифікаторів та часу для `InMemoryTournamentRepository` (`InMemoryTournamentRepositoryDeps`).
- `TournamentServiceDeps` (`{ repository, userContext, logger? }`) — єдиний об’єкт залежностей конструктора `TournamentService`.

У композиційному корені `src/app.ts` залежності зв’язуються явно: передається `InMemoryTournamentRepository` або `PostgresTournamentRepository`, адаптер `logger` поверх `pino` та `userContext: { getCurrentUserId: () => requestContext.getStore()?.userId }`.

### 3. Автоматизований контроль меж через ESLint

- У `eslint.config.mjs` додано `"packages/*/dist/**"` до `ignores` та окремий блок правил для `files: ["packages/**/*.ts"]`:
  - `no-restricted-imports`: забороняє імпорти `@prisma/client`, `prisma`, `fastify`, `pino`, їхніх підмодулів (`@prisma/client/*`, `prisma/*`, `fastify/*`, `pino/*`), а також відносних шляхів, що виходять у кореневий `src/` (`^(\.\./){2,}src(/|$)`).
  - `no-restricted-properties`: забороняє пряме звернення до `process.env`.
- `format:check`, `lint-staged` та `vitest.config.ts` охоплюють `packages/**/*.ts` та `packages/*/src/**/*.unit.spec.ts`.

### 4. Сумісність із Docker та CI

- У multi-stage `Dockerfile`:
  - на стадії `build` директорія `packages/` копіюється до `RUN npm ci --no-audit --no-fund`, щоб `npm ci` коректно створював workspace-симлінки;
  - `npm run build` спочатку компілює workspace-пакети (`packages/registration/dist`), а потім кореневий `src/` (`dist`);
  - на стадії `production` виконується `COPY --from=build --chown=node:node /app/packages ./packages`, щоб workspace-симлінки в `/app/node_modules/@node-project/registration` коректно резолвилися під час runtime.

---

## Consequences

### Позитивні

- **Гарантована ізоляція домену:** спроба імпортувати Prisma, Fastify, pino, вийти у `src/` або прочитати `process.env` усередині `packages/registration/` миттєво блокується ESLint локально та в CI.
- **Швидкі й детерміновані unit-тести:** `packages/registration/src/*.unit.spec.ts` перевіряють схеми, бізнес-правила та повний життєвий цикл `TournamentService` + `InMemoryTournamentRepository` (з ін’єкцією `IdGenerator`/`Clock`) без PostgreSQL, Fastify та `requestContext`.
- **Чистий композиційний корінь:** `src/app.ts` явно збирає інфраструктурні адаптери та ін’єктує їх у бібліотеку; HTTP-контракти та формат помилок залишилися на 100% сумісними з існуючими інтеграційними й E2E-тестами.
- **Готовність до масштабування:** за потреби `@node-project/registration` можна винести в окремий репозиторій або опублікувати у реєстр без зміни коду бібліотеки чи її DI-інтерфейсів.

### Негативні та ризики

- **Додатковий шар мапінгу помилок:** відокремлення `RegistrationDomainError` від `AppError` вимагає явного мапінгу в `src/shared/errors/errorMapper.ts` (покрито unit-тестами у `errorMapper.unit.spec.ts`).
- **Двокрокова збірка (`build:workspaces` → `tsc`):** кореневий `tsc` покладається на згенеровані типи `packages/registration/dist/index.d.ts`, тому перед кореневою перевіркою типів (`tsc --noEmit`) у чистому середовищі має виконуватися збірка workspace-пакета (`npm run build:workspaces` або `npm run build`).
- **Синхронізація lockfile:** будь-які зміни залежностей у `packages/registration/package.json` потребують оновлення кореневого `package-lock.json` (`npm install`) для коректної роботи `npm ci` у CI та `Dockerfile`.
