Реалізуй Етап 3 Лабораторної роботи №3 за специфікацією `@specs/lab3-testing-users-bracket-spec.md` (FR-05, FR-06, AC-04).

Перед написанням коду перевір точні HTTP-контракти (шляхи, тіла запитів, заголовки на кшталт `x-user-id`, формати відповідей) у `@src/users/user.routes.ts`, `@src/bracket/bracket.routes.ts`, `@src/registration/routes.ts` та `@prisma/schema.prisma`.

Що потрібно зробити:

1. Інтеграційні тести Users на реальному PostgreSQL — `src/users/prismaUser.integration.spec.ts`:
   - Використовуй `vitest`, `buildApp` (режим `prisma` + реальний `prisma` клієнт) та `app.inject()`.
   - Сценарії:
     - `POST /users` створює користувача в БД (`201`), а повторний запит із тим самим email повертає `409` (`CONFLICT`).
     - `GET /users/:id/stats` коректно агрегує реальні дані з PostgreSQL: рахує кількість реєстрацій у турнірах, завершені матчі (перемоги/поразки як `player1` і як `player2`), ігнорує незавершені матчі (`scheduled`/`in_progress`), і повертає `404` (`NOT_FOUND`) для неіснуючого UUID.
   - Унікальні email (через `randomUUID()`) та обов'язкове очищення створених записів (матчі, реєстрації, турніри, користувачі) у `afterEach`/`afterAll`.

2. Доповнення інтеграційних тестів Bracket — `@src/bracket/prismaBracket.integration.spec.ts`:
   - Збережи всі наявні тести (генерація сітки, перегляд, відкат транзакції при порушенні FK).
   - Додай тест на конкурентну генерацію сітки (Race Condition): 2 паралельні запити `Promise.all([app.inject(POST /tournaments/:id/bracket), app.inject(POST /tournaments/:id/bracket)])` на один `pending`-турнір із 4 зареєстрованими гравцями мають завершитися рівно одним `201` та одним `409`, у БД має бути рівно 2 матчі (без дублікатів) і статус турніру `"in_progress"`.
   - Переконайся, що всі тестові дані прибираються після прогону.

3. E2E-сценарій на Playwright — `e2e/bracket-flow.e2e.spec.ts`:
   - Використовуй `@playwright/test` (`test`, `expect`, фікстура `request` — `APIRequestContext`) проти живого сервера, який піднімає `playwright.config.ts`.
   - Повний наскрізний сценарій:
     1. Створення 4 користувачів через `POST /users` (унікальні email).
     2. Створення турніру через HTTP-ендпоінт модуля `registration` (`maxPlayers: 4`).
     3. Реєстрація всіх 4 користувачів на турнір через HTTP.
     4. Генерація сітки `POST /tournaments/:id/bracket` → `201`, створено 2 матчі раунду 1.
     5. Перегляд сітки `GET /tournaments/:id/bracket` → `200`, статус `"in_progress"`, 2 матчі з заповненими об'єктами `player1` та `player2`.
     6. Повторна генерація `POST /tournaments/:id/bracket` → `409` (`CONFLICT`).
   - У `afterAll` (або `finally`) прибери створені в БД сутності (через `PrismaClient`), щоб прогін не засмічував БД.

Не використовуй `any`, не змінюй продакшн-код, не запускай команди і не роби `git commit`.