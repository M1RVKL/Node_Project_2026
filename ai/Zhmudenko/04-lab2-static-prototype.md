Реалізуй Етап 1 (статичний прототип без БД) для вертикалі Users & Bracket Management строго за специфікацією `@standards/users-bracket-spec.md`, узгодивши типи та поля з `@prisma/schema.prisma`.

Вимоги до архітектури та змін:

1. Інтеграція глобального обробника помилок із Pino-логером та AsyncLocalStorage:
   - Онови `src/shared/http/globalErrorHandler.ts`:
     - Замість `app.log` використовуй спільний `logger` із `src/shared/logger.ts` (бо в `Fastify({ logger: false })` вбудований логер вимкнено).
     - У `resolveBusinessProcessId` спочатку бери `getContext()?.businessProcessId` із `src/shared/context.ts`, а вже потім fallback на заголовок `x-business-process-id` або `request.id`.
   - Онови `src/shared/http/globalErrorHandler.test.ts`, щоб тести відповідали новій інтеграції.

2. Фабрика застосунку `src/app.ts` та оновлення `src/index.ts`:
   - Винеси створення Fastify-інстансу у функцію `buildApp(options?: { storageMode?: "memory" | "prisma" })` у `src/app.ts`.
   - Зареєструй у `buildApp`: `registerContextHook(app)`, `registerGlobalErrorHandler(app)`, `/health`, а також нові роути `users` та `bracket` через DI (передаючи відповідні сервіси з in-memory репозиторіями, коли `storageMode === "memory"`).
   - У `src/index.ts` зчитуй `STORAGE_MODE` (за замовчуванням `"memory"` на цьому етапі, або `"prisma"` якщо явно вказано). Якщо `STORAGE_MODE !== "memory"`, викликай `await checkDatabaseConnection()`, а для `"memory"` запускай сервер без підключення до PostgreSQL (щоб прототип працював автономно без БД).

3. Шарова структура (суворе дотримання меж — жодного HTTP в сервісах, жодної бізнес-логіки в роутах, жодних локальних try/catch у роутах):
   - **Модуль Users (`src/users/`):**
     - `user.types.ts` — доменні типи (`UserRecord`, `UserStats`, `CreateUserInput`) та інтерфейс `IUserRepository`.
     - `inMemoryUser.repository.ts` — реалізація `IUserRepository` на `Map` (із логуванням кожної операції через `logger.info`/`logger.debug` — щоб `businessProcessId` був у логах репозиторію).
     - `user.service.ts` — бізнес-логіка створення користувача (перевірка дублікату email -> `ConflictError`) та підрахунку статистики (`NotFoundError` якщо юзера немає; `matchesPlayed`, `wins`, `losses`, `winRate` тільки по матчах зі `status === "completed"` та не-null рахунками).
     - `user.routes.ts` — Fastify-роути `POST /users` та `GET /users/:id/stats` із валідацією входу через Zod.
   - **Модуль Bracket (`src/bracket/`):**
     - `bracket.types.ts` — доменні типи (`TournamentRecord`, `RegistrationRecord`, `MatchRecord`, `BracketView`) та інтерфейс `IBracketRepository`.
     - `inMemoryBracket.repository.ts` — реалізація `IBracketRepository` на `Map` (з логуванням операцій через спільний `logger`).
     - `bracket.service.ts` — бізнес-логіка `generateBracket(tournamentId)` (перевірки: турнір існує -> `404`, статус `"pending"` і матчів ще немає -> `409`, кількість зареєстрованих учасників >= 2 і парна -> `400`, створення пар `round: 1` та переведення турніру в `"in_progress"`) та `getBracket(tournamentId)` (повертає турнір і матчі з деталями `player1` та `player2`, відсортовані за `round`).
     - `bracket.routes.ts` — Fastify-роути `POST /tournaments/:id/bracket` та `GET /tournaments/:id/bracket` із валідацією параметрів через Zod.
   - **Спільне in-memory сховище (`src/shared/inMemoryStore.ts`):**
     - Єдиний in-memory store (users, tournaments, registrations, matches), який передається в обидва in-memory репозиторії через DI, щоб `GET /users/:id/stats` бачив матчі та реєстрації з `bracket`.
     - Додай функцію `createSeededInMemoryStore()` з валідними UUID (2–4 юзери, 1 турнір зі статусом `"pending"` і 4 реєстраціями для генерації сітки, 1 завершений турнір із завершеними матчами для перевірки статистики), щоб прототип можна було одразу тестувати вручну через HTTP.

4. Тести на `node:test` + `app.inject`:
   - Напиши інтеграційні тести `src/users/user.routes.test.ts` та `src/bracket/bracket.routes.test.ts`, які тестують `buildApp({ storageMode: "memory" })` для всіх 4 ендпоінтів:
     - `POST /users`: 201 успіх, 400 невалідний email, 409 дублікат email.
     - `GET /users/:id/stats`: 200 коректний підрахунок wins/losses/winRate, 400 невалідний UUID, 404 неіснуючий юзер.
     - `POST /tournaments/:id/bracket`: 201 генерація пар + зміна статусу на `"in_progress"`, 409 повторна генерація, 400 непарна або <2 кількість гравців, 404 неіснуючий турнір.
     - `GET /tournaments/:id/bracket`: 200 список матчів із даними гравців, 404 неіснуючий турнір.
   - Також перевір, що відповіді помилок повертаються у єдиному форматі з `businessProcessId`.

5. Запусти `npm run build`, `npm test` і `npm run lint`, виправ усі помилки компіляції чи лінтера (не використовуй `any`). Не роби `git commit` — я спочатку перегляну дифи.