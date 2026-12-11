# Specification: Модуль Tournaments & Registration (Lab 2)

## 1. Загальна інформація
- **Система:** Tournament Platform — модуль `src/registration`
- **Версія / Статус:** 1.1 / Active (2026-12-10)
- **Автор:** Бєлов Владислав (група ІМ-43)

## 2. Мета та призначення
Модуль забезпечує створення турнірів та управління реєстрацією гравців. Вирішує дві ключові технічні задачі Lab 2:
1. **Захист від Race Conditions:** атомарна реєстрація з блокуванням рядка (`SELECT ... FOR UPDATE`), щоб при конкурентних запитах не перевищувався ліміт `max_players`.
2. **Відсутність проблеми `N+1`:** отримання списку турнірів із кількістю учасників одним агрегованим запитом.

## 3. Межі системи
- **Входить у межі:** CRUD-операції турнірів (`POST/GET /tournaments`, `GET /tournaments/:id`), реєстрація та її скасування (`POST/DELETE /tournaments/:id/register`), двоетапна реалізація (`InMemoryTournamentRepository` → `PostgresTournamentRepository`), наскрізне трасування за `businessProcessId` (`AsyncLocalStorage` + Pino).
- **Поза межами:** JWT-автентифікація (використовується заголовок `x-user-id`), користувачі та генерація сітки (`bracket`/`users`), матчі й рахунок (`match`).

## 4. Функціональні вимоги
- **FR-01 (`POST /tournaments`):** Створення турніру з `title` (3–120 символів) та `maxPlayers` (ціле 2–256). Повертає `201 Created` у статусі `pending` із `currentPlayers: 0`.
- **FR-02 (`GET /tournaments`):** Список турнірів із поточною кількістю учасників та опціональною фільтрацією `?status=pending|active|completed|cancelled` за 1 SQL-запит (`200 OK`).
- **FR-03 (`GET /tournaments/:id`):** Деталі турніру та масив його реєстрацій (`200 OK` або `404 Not Found`).
- **FR-04 (`POST /tournaments/:id/register`):** Атомарна реєстрація гравця (за `x-user-id`) на турнір у статусі `pending` за наявності вільних місць і відсутності дубліката (`201 Created`).
- **FR-05 (`DELETE /tournaments/:id/register`):** Скасування власної реєстрації гравця на турнір у статусі `pending` (`204 No Content`).

## 5. Архітектура та модулі
Layered Architecture у `src/registration/` з інверсією залежностей:
`routes.ts` (Fastify + Zod-парсинг) → `service.ts` (бізнес-правила, `requestContext`, логи) → `repository.interface.ts` ← `inMemory.repository.ts` (Етап 1) / `postgres.repository.ts` (Етап 2).

- Збірка залежностей та перемикання `STORAGE_MODE` (`memory` / `postgres`) відбуваються лише в Composition Root (`src/index.ts`).
- Спільна інфраструктура з `src/shared/`: `context.ts`, `contextHook.ts`, `logger.ts`, `errors/AppError.ts`, `errors/errorMapper.ts`, `http/globalErrorHandler.ts`.

## 6. Модель даних (узгоджено з `prisma/schema.prisma`)
- **`tournaments`:** `id` (UUID, PK), `title` (TEXT), `max_players` (INT), `current_players` (INT, default `0`), `status` (TEXT, default `'pending'`), `created_at` (TIMESTAMP).
- **`registrations`:** `id` (UUID, PK), `tournament_id` (UUID, FK → `tournaments.id`), `user_id` (UUID, FK → `users.id`), `registered_at` (TIMESTAMP).
- **Обмеження:** `UNIQUE (tournament_id, user_id)` — захист від повторної реєстрації на рівні БД.

## 7. Бізнес-правила та обробка помилок
- Реєстрація та скасування дозволені лише при `status === "pending"`; один `userId` реєструється на турнір не більше одного разу; `currentPlayers < maxPlayers`.
- **Транзакція реєстрації (Етап 2):** у межах транзакції блокується рядок `tournaments` (`FOR UPDATE`), перевіряються бізнес-правила, вставляється запис у `registrations` і оновлюється `current_players`.
- **Єдиний обробник помилок (`registerGlobalErrorHandler`):** роути й сервіс не містять суцільних `try/catch`; помилки нормалізуються через `mapToAppError`:
  - `400 VALIDATION_ERROR` (`ZodError`, невалідний JSON/UUID);
  - `401 UNAUTHORIZED` (відсутній заголовок `x-user-id`);
  - `404 NOT_FOUND` (турнір/реєстрація не знайдені, Prisma `P2025`);
  - `409 CONFLICT` (ліміт вичерпано, дублікат `P2002`/`23505`, порушення FK `P2003`/`23503`, турнір не `pending`);
  - `503 DATABASE_UNAVAILABLE` (збій БД: `P1001`, `P1002`, `P2024`, `ECONNREFUSED`, `ETIMEDOUT`).

## 8. Нефункціональні вимоги
- **Продуктивність:** `GET /tournaments` виконує 1 SQL-запит незалежно від кількості записів.
- **Спостережуваність:** кожен лог (HTTP, сервіс, SQL, помилки) і заголовки `x-request-id` / `x-business-process-id` містять єдиний `businessProcessId`.
- **Надійність і безпека:** валідація Zod, параметризовані запити Prisma, відсутність стек-трейсів у відповідях клієнту, коректне повернення `503` при зупинці БД.

## 9. API-контракт

| Метод і шлях | Вхідні дані | Успішна відповідь | Основні помилки |
|---|---|---|---|
| `POST /tournaments` | Body: `{ title, maxPlayers }` | `201` об'єкт турніру | `400`, `503` |
| `GET /tournaments` | Query: `?status=` (опц.) | `200` `{ items: [...] }` | `400`, `503` |
| `GET /tournaments/:id` | Params: `id` (UUID) | `200` турнір + `registrations` | `400`, `404`, `503` |
| `POST /tournaments/:id/register` | Header: `x-user-id` (UUID) | `201` об'єкт реєстрації | `400`, `401`, `404`, `409`, `503` |
| `DELETE /tournaments/:id/register` | Header: `x-user-id` (UUID) | `204` (порожнє тіло) | `400`, `401`, `404`, `409`, `503` |

## 10. Критерії прийняття (Acceptance Criteria)
- **AC-01:** Усі 5 ендпойнтів працюють на `InMemoryTournamentRepository` (Етап 1) і зафіксовані окремим комітом.
- **AC-02:** Після переходу на PostgreSQL (Етап 2) у `routes.ts` та `service.ts` немає SQL чи прямих імпортів Prisma.
- **AC-03:** 10 паралельних реєстрацій на турнір із `maxPlayers: 2` дають рівно два `201` і вісім `409`.
- **AC-04:** `GET /tournaments` генерує в логах із `businessProcessId` рівно 1 SQL-запит (підтвердження відсутності `N+1`).
- **AC-05:** Після `docker compose stop db` API повертає `503 DATABASE_UNAVAILABLE` із `businessProcessId` без падіння процесу.

## 11. Обмеження, припущення та ADR
- **Припущення:** PostgreSQL у `docker-compose.yml` працює на порту `5439`; для тестування реєстрації на Етапі 2 потрібні записи в `users` через обмеження `FK (user_id → users.id)`.
- **ADR:** `001.md` (Modular Monolith), `bielov001.md` (Fastify), `bielov004.md` (DI та `AsyncLocalStorage`), `korenyako-db-orm.md` (PostgreSQL + Prisma), `zhmudenko001.md` (глобальна обробка помилок).

## 12. Історія змін
- **1.0 (2026-12-09):** Початкова специфікація модуля.
- **1.1 (2026-12-10):** Синхронізовано з `prisma/schema.prisma`, `AppError.ts` та скорочено до фінального формату.