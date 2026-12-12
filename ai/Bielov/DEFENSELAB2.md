# DEFENSE — Завдання 2: Backend, БД, транзакції та наскрізне трасування (`Tournaments & Registration`)

**Автор:** Бєлов Владислав, група ІМ-43  
**Зона відповідальності:** інфраструктура трасування (`AsyncLocalStorage` + Pino + DB-логер у `src/db.ts`, ADR `bielov004.md`) та доменна вертикаль `src/registration/` (5 HTTP-ендпойнтів, статичний прототип → PostgreSQL, `SELECT ... FOR UPDATE`, усунення `N+1`).

---

**1. Що я просив у AI.** Спочатку поділили роботу між всією командою. Потім для своєї частини гармонійно поділити роботу по етапам. Так реалізовувалось (`InMemory` → `PostgreSQL`) вертикаль `Tournaments & Registration` з інверсією залежностей, наскрізним `businessProcessId` у HTTP/DB-логах, захистом від Race Conditions (`SELECT ... FOR UPDATE`) і відсутністю `N+1`. Промпти: `ai/Bielov/lab2prompts.md`.

---

**2. Топ-3 розбіжності, які я знайшов і виправив** (`spec` ↔ вихід AI):

| # | Що було не так (проти якого пункту spec) | Мій слід (промпт / фідбек / дод. spec) | Виправлення (коміт) |
| - | ---------------------------------------- | -------------------------------------- | ------------------- |
| 1 | Початкова специфікація й контракти модуля не були звірені зі спільною `prisma/schema.prisma` (він почав писати файл не звіривши зі схемою яка була написана Антоном). | `ai/Bielov/lab2prompts.md` (п. 3–5) · `ai/Bielov/speclab2.md` (v1.1) | `cecc930` |
| 2 | Стандартне логування `prisma.$on("query")` втрачало контекст `AsyncLocalStorage` (порушувало вимогу наскрізного `businessProcessId` у DB-логах), а перехід на `basePrisma.$extends` спричинив конфлікт типів `DynamicClientExtensionThis` vs `PrismaClient` (`TS2345`) у тестах інших учасників команди. | `ai/Bielov/lab2prompts.md` (п. 6) · `src/db.ts` | `ccf2ea9` · `80c31db` |
| 3 | У початковому `src/shared/contextHook.ts` `businessProcessId` брався напряму з `request.id` замість пріоритету заголовків `x-request-id` → `x-business-process-id` → `request.id`, через що при інтеграції впав `globalErrorHandler.test.ts` (`"req-1"` замість `"ctx-bp-999"`). | `src/shared/contextHook.ts` · `src/app.ts` · `globalErrorHandler.test.ts` | `80c31db` |

---

**3. Ключове рішення:** явний Composition Root (`src/app.ts` / `src/index.ts`) з інверсією залежностей (`TournamentRepository`) і колбеком `TournamentRuleCheck`, а також наскрізний контекст `AsyncLocalStorage` + Pino `mixin()` — чому (`standards/adr/bielov004.md`):
- дозволило перемкнути модуль із `InMemoryTournamentRepository` (`STORAGE_MODE=memory`) на `PostgresTournamentRepository` (`STORAGE_MODE=prisma`) без змін в `routes.ts` та `service.ts`;
- бізнес-перевірки залишилися в `service.ts` (без SQL та імпортів Prisma), але виконуються атомарно всередині `prisma.$transaction` одразу після `SELECT ... FOR UPDATE`;
- `businessProcessId` і `userId` автоматично потрапляють у всі логи HTTP, сервісу, `globalErrorHandler` та запитів до БД без прокидання параметрами через усі шари.

---

**4. Перевірка:**

- **Узгодженість, компіляція та тести (версія: `80c31db`):**
  - `npx tsc --noEmit && make lint && npm run test` → **0 помилок**, **33/33 тестів пройдено** (включно з `globalErrorHandler.test.ts` та інтеграцією `src/app.ts`).
  - Контракти в `ai/Bielov/speclab2.md` узгоджені з `prisma/schema.prisma`, `src/registration/schemas.ts` та глобальним обробником помилок `src/shared/http/globalErrorHandler.ts`.

- **Перехід «Статика → БД»:**
  - Етап 1 (`cecc930`): перевірено всі 5 ендпойнтів через `curl` у режимі `STORAGE_MODE=memory` без запущеного PostgreSQL.
  - Етап 2 (`ccf2ea9`): той самий набір ендпойнтів перевірено проти реального Docker PostgreSQL.

- **Аудит Race Conditions (`SELECT ... FOR UPDATE`):**
  - Турнір `"Race Condition Cup"` (`maxPlayers: 2`, ID `21a688d5-22bf-4448-bb34-e1472078688d`), запущено **10 паралельних** `POST /tournaments/:id/register`.
  - Результат: рівно **2 × `201 Created`** (гравці `06` і `03`), **8 × `409 Conflict`**, у БД `currentPlayers: 2` і 2 рядки в `registrations`. У логах видно чергу очікування на рядковому блокуванні:

  | Гравець | `businessProcessId` | `$queryRaw (FOR UPDATE)` | Загальний час | Результат |
  |---|---|---|---|---|
  | Player 06 | `6caacca8-4918-459b-81af-c3ddcf59742a` | `3.68 ms` | `42 ms` | `201 Created` |
  | Player 03 | `14685ed3-795a-425a-9c58-3bfec8337e2c` | `28.3 ms` | `54 ms` | `201 Created` |
  | Player 01 | `4439f410-a394-412a-8080-e2ce51268409` | `38.61 ms` | — | `409 Conflict` (`maximum capacity`) |

- **Аудит продуктивності `N+1` (`GET /tournaments` на 6 турнірах у БД):**

  | Метрика (`N = 6`) | ДО (`audit-n-plus-1-before`) | ПІСЛЯ (`audit-n-plus-1-after`) | Ефект |
  |---|---|---|---|
  | Запитів до БД | **7** (`1 findMany` + `6 count`) | **1** (`1 findMany` із `_count`) | **-85.7%** (`O(N)` → `O(1)`) |
  | Час у БД | `18.48 ms` | `8.77 ms` | **-52.5%** |
  | HTTP `durationMs` | `28 ms` | `14 ms` | **2× швидше** |

  *Фрагмент логу ДО (7 DB-запитів під одним ID):*
  ```json
  {"businessProcessId":"audit-n-plus-1-before","dbModel":"Tournament","dbOperation":"findMany","durationMs":9.67,"msg":"DB query executed"}
  {"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":5.17,"msg":"DB query executed"}
  {"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":1.42,"msg":"DB query executed"}
  {"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":0.7,"msg":"DB query executed"}
  {"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":0.52,"msg":"DB query executed"}
  {"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":0.39,"msg":"DB query executed"}
  {"businessProcessId":"audit-n-plus-1-before","dbModel":"Registration","dbOperation":"count","durationMs":0.61,"msg":"DB query executed"}
  {"businessProcessId":"audit-n-plus-1-before","method":"GET","url":"/tournaments","statusCode":200,"durationMs":28,"msg":"HTTP request completed"}
  ```

  *Фрагмент логу ПІСЛЯ (1 DB-запит під одним ID):*
  ```json
  {"businessProcessId":"audit-n-plus-1-after","dbModel":"Tournament","dbOperation":"findMany","durationMs":8.77,"msg":"DB query executed"}
  {"businessProcessId":"audit-n-plus-1-after","method":"GET","url":"/tournaments","statusCode":200,"durationMs":14,"msg":"HTTP request completed"}
  ```

- **Стійкість до збою БД та відновлення (`docker compose stop/start postgres`):**
  - При зупиненій БД `GET /tournaments` не поклав сервер і повернув `HTTP/1.1 503 Service Unavailable` з однаковим `businessProcessId` (`53cacabe-6749-4137-8716-f1189f7a36ed`) у заголовках `x-request-id` / `x-business-process-id`, логах і тілі відповіді:
    ```json
    {"error":{"code":"DATABASE_UNAVAILABLE","message":"Database is temporarily unavailable","businessProcessId":"53cacabe-6749-4137-8716-f1189f7a36ed","details":null}}
    ```
  - Після `docker compose start postgres` наступний `GET /tournaments` (`6d69d340-3e09-47df-8aa8-ebb79d67fb44`) одразу повернув `200 OK`.