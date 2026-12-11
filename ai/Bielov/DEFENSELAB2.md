# DEFENSE — Лабораторна робота №2 (Бєлов Владислав, ІМ-43)

## 1. Зона відповідальності у командному проєкті

Проєкт реалізовано за вертикальним поділом (Modular Monolith + Layered Architecture): кожен учасник створив один спільний інфраструктурний блок (Етап 0) і повну доменну вертикаль від HTTP API до PostgreSQL.

- **Спільний фундамент (Етап 0):**
  - `src/shared/context.ts`, `src/shared/contextHook.ts`, `src/shared/logger.ts` — наскрізний контекст запиту через `AsyncLocalStorage` + структурований Pino-логер з автоматичною ін'єкцією `businessProcessId` та `userId` через `mixin()`.
  - `src/db.ts` — логування всіх операцій БД із `businessProcessId` та тривалістю (`durationMs`) через Prisma Client Extension (`$extends`).
  - `standards/adr/bielov004.md` — ADR щодо керування залежностями (явний Composition Root у `src/index.ts`) та трасування.
- **Доменна вертикаль `Tournaments & Registration` (`src/registration/`):**
  - 5 ендпойнтів: `POST /tournaments`, `GET /tournaments`, `GET /tournaments/:id`, `POST /tournaments/:id/register`, `DELETE /tournaments/:id/register`.
  - Специфікація: `ai/Bielov/speclab2.md`.
  - Технічні виклики у БД: захист від Race Conditions (`SELECT ... FOR UPDATE`) та усунення проблеми `N+1`.

---

## 2. Архітектура та перехід «Статика → БД»

Модуль суворо розділено за шарами з інверсією залежностей:

`routes.ts` (Fastify + Zod) → `service.ts` (бізнес-правила, контекст, логи) → `repository.interface.ts` ← `inMemory.repository.ts` / `postgres.repository.ts`

- **Етап 1 (Статичний прототип):** реалізовано повний HTTP API на `InMemoryTournamentRepository` (`Map` у пам'яті) з перемикачем `STORAGE_MODE=memory`, без залежності від PostgreSQL. Зафіксовано окремим комітом.
- **Етап 2 (Інтеграція БД):** додано `PostgresTournamentRepository` під той самий інтерфейс `TournamentRepository` і перемкнуто залежність у `src/index.ts`.
- **Ізоляція шарів:** файли `routes.ts` та `service.ts` не містять SQL-запитів, імпортів Prisma або локальних `try/catch`. Щоб бізнес-перевірки залишалися в `service.ts`, але виконувалися атомарно всередині транзакції БД, використано колбек `TournamentRuleCheck`, який репозиторій викликає вже після накладання блокування `FOR UPDATE`.

---

## 3. Наскрізне трасування (`businessProcessId`) та логування БД

- На початку запиту Fastify (`genReqId`) бере ID із заголовка `x-business-process-id` / `x-request-id` або генерує UUIDv4.
- `registerContextHook` відкриває `AsyncLocalStorage` (`requestContext.run({ businessProcessId, userId })`) і повертає цей самий ID у заголовках відповіді `x-request-id` та `x-business-process-id`.
- Pino передано у Fastify як `loggerInstance`, тому логи HTTP, бізнес-сервісу, глобального обробника помилок Даніїла (`globalErrorHandler.ts`) і запитів до БД мають **єдиний `businessProcessId`**.
- **Чому Prisma `$extends`, а не `$on("query")`:** колбек подій `prisma.$on("query")` виконується в окремому контексті, де `AsyncLocalStorage.getStore()` втрачається. Перехоплення через `basePrisma.$extends({ query: { $allOperations } })` зберігає активний async-контекст і гарантує наявність `businessProcessId` та `userId` у кожному записі `"DB query executed"` / `"DB query failed"`.

---

## 4. Аудит Race Conditions (`SELECT ... FOR UPDATE`)

**Проблема:** при одночасній реєстрації кількох гравців на останні місця в турнірі без блокування паралельні транзакції читають старе значення лічильника й перевищують `max_players`.

**Рішення:** у `PostgresTournamentRepository.registerPlayer()` транзакція `prisma.$transaction` виконує параметризований запит `SELECT ... FROM tournaments WHERE id = ${tournamentId} FOR UPDATE`, блокуючи рядок конкретного турніру до `COMMIT`.

**Перевірка:** створено турнір `"Race Condition Cup"` (`maxPlayers: 2`, ID `21a688d5-22bf-4448-bb34-e1472078688d`) та запущено **10 паралельних** `POST /tournaments/:id/register` від гравців `player1`–`player10`.

**Результат:** рівно **2 відповіді `201 Created`** (гравці `06` і `03`), **8 відповідей `409 Conflict`**; у БД `currentPlayers: 2` і рівно 2 записи в `registrations`. У логах чітко видно чергу очікування на рядковому блокуванні:

| Гравець | `businessProcessId` | Час `$queryRaw (FOR UPDATE)` | Загальний час | Результат |
|---|---|---|---|---|
| Player 06 | `6caacca8-4918-459b-81af-c3ddcf59742a` | `3.68 ms` (першим взяв lock) | `42 ms` | `201 Created` |
| Player 03 | `14685ed3-795a-425a-9c58-3bfec8337e2c` | `28.3 ms` (чекав lock 06) | `54 ms` | `201 Created` |
| Player 01 | `4439f410-a394-412a-8080-e2ce51268409` | `38.61 ms` (чекав lock 06 і 03) | — | `409 Conflict` (`Tournament has reached maximum capacity`) |

---

## 5. Аудит продуктивності: усунення проблеми `N+1`

**Сценарій:** запит `GET /tournaments` при **6 турнірах** у PostgreSQL.

- **ДО (наївний цикл):** 1 запит `tournament.findMany()` + 6 окремих запитів `registration.count({ where: { tournamentId } })` у циклі.
- **ПІСЛЯ (оптимізація):** єдиний агрегований запит `tournament.findMany({ include: { _count: { select: { registrations: true } } } })`.

| Метрика (`GET /tournaments`, N = 6) | ДО (`audit-n-plus-1-before`) | ПІСЛЯ (`audit-n-plus-1-after`) | Ефект |
|---|---|---|---|
| Кількість запитів до БД | **7** (`1 findMany` + `6 count`) | **1** (`1 findMany` із `_count`) | **-85.7% запитів** (`O(N)` → `O(1)`) |
| Сумарний час DB-операцій | `9.67 + 5.17 + 1.42 + 0.7 + 0.52 + 0.39 + 0.61 = 18.48 ms` | `8.77 ms` | **-52.5% часу в БД** |
| Час HTTP-відповіді (`durationMs`) | `28 ms` | `14 ms` | **2× швидше** |

**Фрагмент логу ДО (`audit-n-plus-1-before` — 7 запитів під одним ID):**
```json
{"businessProcessId":"audit-n-plus-1-before","dbModel":"Tournament","dbOperation":"findMany","durationMs":9.67,"msg":"DB query executed"}
{"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":5.17,"msg":"DB query executed"}
{"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":1.42,"msg":"DB query executed"}
{"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":0.7,"msg":"DB query executed"}
{"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":0.52,"msg":"DB query executed"}
{"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":0.39,"msg":"DB query executed"}
{"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":0.61,"msg":"DB query executed"}
{"businessProcessId":"audit-n-plus-1-before","method":"GET","url":"/tournaments","statusCode":200,"durationMs":28,"msg":"HTTP request completed"}

**Фрагмент логу ПІСЛЯ (`audit-n-plus-1-after`) - 1 запит під одним ID):**
```json
{"businessProcessId":"audit-n-plus-1-after","dbModel":"Tournament","dbOperation":"findMany","durationMs":8.77,"msg":"DB query executed"}
{"businessProcessId":"audit-n-plus-1-after","method":"GET","url":"/tournaments","statusCode":200,"durationMs":14,"msg":"HTTP request completed"}

## 6. Стійкість до збою БД та валідація

- **Вхідна валідація:** усі `body`, `query`, `params` та заголовок `x-user-id` валідуються через Zod (`src/registration/schemas.ts`). Помилки автоматично мапляться в `400 VALIDATION_ERROR` глобальним обробником.
- **Відтворення збою БД:** виконано `docker compose stop postgres` при працюючому сервері, після чого надіслано `GET /tournaments`:
  - Сервер **не впав** і повернув `HTTP/1.1 503 Service Unavailable`:
    ```json
    {"error":{"code":"DATABASE_UNAVAILABLE","message":"Database is temporarily unavailable","businessProcessId":"53cacabe-6749-4137-8716-f1189f7a36ed","details":null}}
    ```
  - Той самий `businessProcessId` (`53cacabe-6749-4137-8716-f1189f7a36ed`) повернувся в заголовках `x-request-id` і `x-business-process-id` та зафіксувався у логах сервера.
  - Після `docker compose start postgres` наступний запит `GET /tournaments` (`6d69d340-3e09-47df-8aa8-ebb79d67fb44`) одразу повернув `200 OK`.
  