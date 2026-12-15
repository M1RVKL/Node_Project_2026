# Spec: Lab 5 — Track 3 (Library Extraction, Clean DI & Boundary Audit)

## 1. Намір (Intent)
Винести найвразливіший модуль системи (обраний за результатами базового навантажувального тесту Треку 1 та додатково верифікований профайлінгом Треку 2 після появи профайлера в PR #29) в окрему локальну TypeScript-бібліотеку через `npm workspaces` (`packages/<target-module>/`) із чистим Dependency Injection (DI), типізованим публічним контрактом та автоматизованим контролем архітектурних меж.

## 2. Область робіт (Scope)
### Хвиля 1 — Інфраструктура (до точки синхронізації)
- Налаштувати `npm workspaces` у кореневому `package.json` (`"workspaces": ["packages/*"]`).
- Налаштувати спільну/пакетну конфігурацію `tsconfig`, сумісну з `tsc`, Vitest, Stryker/Playwright та multi-stage `Dockerfile`.
- Додати правило ESLint (`no-restricted-imports`), яке забороняє винесеному пакету імпортувати `prisma`, `@prisma/client`, `fastify`, `process.env` або внутрішні файли `src/`.
- Підготувати ADR-004 (`standards/adr/zhmudenko004.md`) за форматом MADR щодо меж модуля та дизайну DI.

### Хвиля 2 — Винесення модуля (після точки синхронізації)
- **Цільовий модуль:** `registration`.
  - **Первинне обґрунтування (Track 1 baseline `703a4f3`, `reports/load/baseline-703a4f3.md`):** у PR #28 модуль обрано за навантажувальним baseline — `GET /tournaments` (`tournaments-list`) був найповільнішим ізольованим сценарієм (`p95 med = 90.86 ms`, `p99 med = 106.81 ms`, `340.50 RPS`). У `mixed-workload` спостерігався розкид між повторами (`p95 = 65.86–93.15 ms`, `stdev = 14.80 ms`, `p99 med = 117.78 ms`, повтор 2 `127.90 ms`), що відображає міжповторну варіативність, а не окремо ізольований ефект записів.
  - **Підтвердження профайлінгом (`make profile` на `main` `437ae8b`, `reports/profile/2026-12-15T16-29-33-163Z/report.md`, `database/tournaments-list.txt`, `reports/load/profile-2026-12-15T16-29-33-163Z-437ae8b.md`):**
    - **CPU vs I/O wait (ліміт контейнера `0.75 CPU / 512 MiB` app, `0.25 CPU / 512 MiB` PostgreSQL, 125 семплів за 139.47 s):** середній Event Loop Utilization (ELU) `0.8218` (пік `1.0`), середній Event Loop Idle Proxy `0.1782` (контекстний проксі простою; Node.js напряму не експонує OS I/O wait), піковий p95 затримки event loop за 1-секундне вікно (`eventLoopDelayP95PeakMs`) `595.59 ms`. Основний ресурс навантаження — CPU процесу Node.js, а не простій в очікуванні БД.
    - **RAM:** піковий `RSS = 126.99 MiB` (старт `104.02 MiB` → фініш `124.07 MiB`, середній `121.90 MiB`), піковий `heapUsed = 26.78 MiB` (середній `21.73 MiB`, фініш `21.83 MiB`), піковий `heapTotal = 32.45 MiB`, `external = 2.70 MiB` — пам’ять стабільна, без витоків, із великим запасом до ліміту `512 MiB`.
    - **`EXPLAIN ANALYZE` для `GET /tournaments` (`database/tournaments-list.txt`):** `Seq Scan on tournaments` (`actual time=0.017..0.085 ms`, `rows=300`, `Buffers: shared hit=5`) → `Sort (created_at DESC, quicksort Memory: 59kB, actual time=0.289..0.310 ms, rows=300)`, `Planning Time = 0.973 ms`, `Execution Time = 0.417 ms`. Попри швидке виконання у PostgreSQL після усунення `_count` (PR #29), запит повертає всі `300` рядків без `LIMIT`/`OFFSET`, створюючи зайве CPU-навантаження в Node.js на мапінг і серіалізацію (`tournaments-list` під `0.75 CPU`: `p95 med = 710.53 ms`, `35.40 RPS`). Це обґрунтовує введення пагінації (`limit`/`offset`, дефолт `50`, максимум `100`) на рівні публічного контракту `TournamentRepository.findAll`.
- Ім’я локального workspace-пакета: `@node-project/registration` (`packages/registration/`).
- Усунути 3 приховані залежності `TournamentService` від кореневого `src/shared/`: `requestContext` → порт `RegistrationUserContext`, глобальний `logger` → порт `RegistrationLogger`, `AppError` → власні доменні помилки бібліотеки з мапінгом у HTTP-адаптері.
- Перенести доменну логіку та сервіс у `packages/registration/src/`, експортувати публічний контракт виключно через `packages/registration/src/index.ts`, включно з контрактом пагінації `ListTournamentsFilter`, `DEFAULT_TOURNAMENTS_LIMIT = 50`, `MAX_TOURNAMENTS_LIMIT = 100`.
- Усі зовнішні залежності (репозиторії БД, логер, годинник/ID-генератор, конфіг) передавати через конструктор / фабрику на основі TypeScript-інтерфейсів.
- Реалізувати адаптери у `src/registration/` (Prisma-репозиторій із `take`/`skip` без `_count`, Fastify-роути зі збереженням формату відповіді `{ items }`), які підключають пакет через DI.

## 3. Критерії прийняття (Acceptance Criteria)
1. **Ізоляція (Zero Infrastructure Leakage):** у `packages/<target-module>/` відсутні імпорти Prisma, Fastify, `process.env` та відносні імпорти з кореневого `src/`; це автоматично перевіряється ESLint.
2. **Публічний контракт:** основний застосунок імпортує модуль виключно за назвою workspace-пакета (через `index.ts`), без глибоких імпортів внутрішніх файлів.
3. **Чистий DI:** модуль тестується ізольованими unit-тестами з in-memory/mock-реалізаціями залежностей без підняття PostgreSQL чи Fastify.
4. **Повна сумісність із CI та Docker:** проходять без помилок `npm run format:check`, `npm run lint`, `npm run build`, `npm run test:unit`, integration/e2e тести та `docker build`.
5. **Документація:** оформлено `standards/adr/zhmudenko004.md` (MADR) та зафіксовано слід промптів у `ai/Zhmudenko/12-lab5-library-di-extraction.md` та `13-lab5-extract-registration.md`.

## 4. Поза обсягом (Out of Scope)
- Навантажувальні скрипти `autocannon` та seed-генератор (зона Треку 1).
- Профайлінг CPU/RAM, `EXPLAIN ANALYZE` та індекси PostgreSQL (зона Треку 2).
- Публікація пакета у зовнішній npm-реєстр (використовується локальний `npm workspaces`).
- Фронтенд / Lighthouse / `web-vitals` (реалізується окремим ізольованим кроком у `web/`, не входить у межі Треку 3).