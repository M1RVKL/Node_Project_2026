Реалізуй Етап 2 (інтеграція з PostgreSQL/Prisma, атомарні транзакції та ретраї) для вертикалі Users & Bracket Management за специфікацією `@standards/users-bracket-spec.md` та схемою `@prisma/schema.prisma`.

Головне обмеження (AC-02): НЕ змінюй файли `*.routes.ts` та `*.service.ts` — перемикання на БД має відбутися виключно через DI у `src/app.ts` та нові реалізації інтерфейсів `IUserRepository` і `IBracketRepository`.

Що потрібно створити та оновити:

1. Утиліта ретраїв для тимчасових збоїв БД — `src/shared/db/withRetry.ts`:
   - Експортуй `withDbRetry<T>(operation: () => Promise<T>, options?: { maxAttempts?: number; baseDelayMs?: number }): Promise<T>` (за замовчуванням `maxAttempts = 3`, `baseDelayMs = 50`).
   - Повторюй операцію ТІЛЬКИ при тимчасових помилках БД: коди `'40001'` (serialization failure), `'40P01'` (deadlock detected) або `'P2034'` (Prisma write conflict / deadlock). Перевіряй код безпечно без `any` (зокрема в `error.code` та `error.meta?.code`).
   - На кожній повторній спробі логуй через спільний `logger.warn` (`src/shared/logger.ts`) номер спроби, код помилки та затримку (щоб у лозі був `businessProcessId`).
   - Усі інші помилки (`AppError`, `P2002` тощо) прокидай одразу без ретраїв.

2. Prisma-репозиторій користувачів — `src/users/prismaUser.repository.ts`:
   - Реалізуй `IUserRepository` (дивись `@src/users/user.types.ts`) через `PrismaClient`.
   - Логуй кожну операцію з БД та її результат через спільний `logger.info` / `logger.debug` (обов'язкова вимога прив'язки до `businessProcessId`).
   - У методі отримання даних для статистики уникай N+1 (роби агрегацію / вибірку без циклів SQL-запитів).

3. Prisma-репозиторій сітки — `src/bracket/prismaBracket.repository.ts`:
   - Реалізуй `IBracketRepository` (дивись `@src/bracket/bracket.types.ts`) через `PrismaClient`.
   - `createBracketAndStartTournament(tournamentId, matches)`:
     - Обгорни у `withDbRetry(() => this.prisma.$transaction(async (tx) => { ... }))`.
     - Всередині транзакції атомарно онови статус турніру з `"pending"` на `"in_progress"` через `tx.tournament.updateMany({ where: { id: tournamentId, status: "pending" }, data: { status: "in_progress" } })`. Якщо `count === 0` — кидай `ConflictError` (захист від паралельної генерації сітки).
     - Створи всі матчі першого раунду в межах тієї ж транзакції `tx` і поверни створені записи. При будь-якій помилці вся транзакція автоматично відкочується.
   - `findBracketViewByTournamentId(tournamentId)`:
     - Завантажуй турнір, матчі (відсортовані за `round: "asc"`) та дані гравців `player1` і `player2` (`id`, `name`, `email`) за один запит через Prisma `include`/`select` (без N+1).
   - Логуй кожну операцію з БД та її результат через спільний `logger`.

4. Підключення DI у `src/app.ts` та `src/index.ts`:
   - У `src/app.ts` в гілці `storageMode === "prisma"` передавай `new PrismaUserRepository(prisma)` та `new PrismaBracketRepository(prisma)` (з `src/db.ts`, або опціонально приймай `prisma` через `BuildAppOptions` для зручності тестів).
   - У `src/index.ts` переконайся, що при `STORAGE_MODE=prisma` перед стартом сервера виконується `await checkDatabaseConnection()` (fail-fast `SELECT now()`).

5. Тести (`node:test` + `node:assert/strict`):
   - `src/shared/db/withRetry.test.ts` — юніт-тести для `withDbRetry`: успіх після 1–2 збоїв `P2034` / `40001` / `40P01`, вичерпання ліміту спроб, миттєвий прокид не-ретрайної помилки (`ConflictError`, `P2002`).
   - `src/bracket/prismaBracket.integration.test.ts` — інтеграційний тест із реальним `buildApp({ storageMode: "prisma" })`, який перевіряє:
     - повний цикл `POST /users` -> створення турніру і реєстрацій -> `POST /tournaments/:id/bracket` -> `GET /tournaments/:id/bracket` -> `GET /users/:id/stats`;
     - відкат транзакції (rollback): якщо створення одного з матчів падає (наприклад, неіснуючий `player2Id` порушує FK), у БД залишається 0 матчів, а статус турніру лишається `"pending"`;
     - очищення створених тестових записів у `after` хуку (щоб тест був повторюваним).
   - Якщо `process.env.RUN_DB_TESTS !== "1"`, пропускай інтеграційний БД-тест через `{ skip: process.env.RUN_DB_TESTS !== "1" }`, щоб звичайний `npm test` не падав без піднятого Docker.

Не запускай термінальні команди в циклі і не роби `git commit` — просто створи/онови файли, я сам запущу збірку, лінтер і тести локально.