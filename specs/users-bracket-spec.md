# Специфікація: Вертикаль Users & Bracket Management та глобальна обробка помилок

## 1. Загальна інформація
- **Назва системи:** Table Tennis Tournament Platform — модуль Users & Bracket Management
- **Версія документа:** 1.1
- **Статус:** Approved
- **Дата створення:** 2026-12-10
- **Автори:** Даніїл Жмуденко

## 2. Мета та призначення
Забезпечити управління профілями гравців, розрахунок їхньої турнірної статистики, генерацію та перегляд турнірної сітки першого раунду, а також єдину глобальну обробку помилок для всієї платформи. Реалізація виконується поетапно: спочатку працюючий HTTP API на статичних (in-memory) даних, потім заміна рівня доступу до даних на PostgreSQL/Prisma без змін у роутах та сервісах.

## 3. Межі системи

### 3.1. Входить у межі системи
- HTTP API для 4 сценаріїв: `POST /users`, `GET /users/:id/stats`, `POST /tournaments/:id/bracket`, `GET /tournaments/:id/bracket`.
- Два взаємозамінні сховища за спільним інтерфейсом: in-memory (`STORAGE_MODE=memory`) та PostgreSQL/Prisma (`STORAGE_MODE=prisma`).
- Атомарна генерація сітки в транзакції з ретраями при тимчасових збоях БД.
- Інтеграція `globalErrorHandler` зі спільним Pino-логером та `AsyncLocalStorage` (`businessProcessId`).

### 3.2. Не входить у межі системи
- Автентифікація / JWT (ідентифікатор користувача береться з `contextHook`).
- Bye-слоти для непарної кількості учасників.
- Введення рахунків матчів та автопросування переможців у наступні раунди (зона модуля `match`).

## 4. Функціональні вимоги

| ID | Опис функціональності | Умови виконання | Очікуваний результат |
|---|---|---|---|
| **FR-01** | Реєстрація користувача (`POST /users`) | Валідний `email`, опціональне `name`; `email` унікальний | Створено запис `User`, статус `201` |
| **FR-02** | Статистика гравця (`GET /users/:id/stats`) | Валідний UUID існуючого користувача | Повернуто `tournamentsParticipated`, `matchesPlayed`, `wins`, `losses`, `winRate` (`200`) |
| **FR-03** | Генерація сітки (`POST /tournaments/:id/bracket`) | Турнір існує, статус `"pending"`, матчів ще немає, учасників ≥ 2 і парна кількість | Створено пари матчів `round: 1` (`status: "pending"`), турнір переведено в `"in_progress"` (`201`) |
| **FR-04** | Перегляд сітки (`GET /tournaments/:id/bracket`) | Валідний UUID існуючого турніру | Повернуто турнір і список матчів (відсортованих за `round`) з даними `player1` та `player2` (`200`) |

## 5. Архітектура та модулі
- **`src/users/`** (`user.routes.ts`, `user.service.ts`, `user.types.ts`, `inMemoryUser.repository.ts`, `prismaUser.repository.ts`) — реєстрація користувачів та підрахунок статистики.
- **`src/bracket/`** (`bracket.routes.ts`, `bracket.service.ts`, `bracket.types.ts`, `inMemoryBracket.repository.ts`, `prismaBracket.repository.ts`) — генерація та отримання сітки турніру.
- **`src/shared/errors/` & `src/shared/http/`** — ієрархія `AppError`, `mapToAppError`, `registerGlobalErrorHandler`.
- **`src/app.ts`** — фабрика `buildApp({ storageMode })`, DI-композиція репозиторіїв і сервісів.
- **Правила взаємодії та залежностей:** `Routes (HTTP + Zod)` → `Services (бізнес-логіка + logger)` → `Repository Interfaces` ← `InMemory / Prisma Implementations`. SQL і транзакції існують лише в репозиторіях; роути не містять бізнес-логіки та локальних `try/catch`.

## 6. Модель даних (узгоджено з `prisma/schema.prisma`)

| Сутність | Ключові поля та типи | PK / FK | Обмеження цілісності |
|---|---|---|---|
| **User** (`users`) | `id: UUID`, `email: String`, `name: String?`, `createdAt: DateTime` | PK: `id` | `UNIQUE(email)` |
| **Tournament** (`tournaments`) | `id: UUID`, `title: String`, `maxPlayers: Int`, `currentPlayers: Int`, `status: String` | PK: `id` | `status` за замовчуванням `"pending"` |
| **Registration** (`registrations`) | `id: UUID`, `tournamentId: UUID`, `userId: UUID`, `registeredAt: DateTime` | PK: `id`; FK: `tournamentId`, `userId` | `UNIQUE(tournamentId, userId)` |
| **Match** (`matches`) | `id: UUID`, `tournamentId: UUID`, `player1Id: UUID`, `player2Id: UUID`, `scorePlayer1: Int?`, `scorePlayer2: Int?`, `status: String`, `round: Int?` | PK: `id`; FK: `tournamentId`, `player1Id`, `player2Id` | `status` за замовчуванням `"pending"` |

## 7. Бізнес-правила
- Дублікат `email` при створенні користувача повертає `409 Conflict`.
- У `GET /users/:id/stats` враховуються лише матчі зі `status === "completed"` та не-null `scorePlayer1` і `scorePlayer2`; якщо `matchesPlayed === 0`, то `winRate = 0`.
- Повторна генерація сітки або генерація для турніру зі статусом `!== "pending"` повертає `409 Conflict`; непарна кількість гравців або `< 2` — `400 ValidationError`.
- У режимі БД генерація всіх матчів сітки та оновлення статусу турніру виконуються в **одній транзакції** (`prisma.$transaction`) з повним відкатом при збої та механізмом **ретраїв (до 3 спроб із затримкою)** при `40001` (serialization failure), `40P01` (deadlock) або `P2034`.
- Усі помилки централізовано обробляються `globalErrorHandler` із поверненням `{ error: { code, message, businessProcessId, details } }`.

## 8. Нефункціональні вимоги
- **Продуктивність:** Відсутність проблеми N+1 у `GET /tournaments/:id/bracket` (завантаження матчів із гравцями за 1 запит через `include`/`JOIN`) та у `GET /users/:id/stats`. Генерація матчів сітки в транзакції має виконуватися пакетною вставкою (`createManyAndReturn`), а не циклом окремих `INSERT`-запитів (усунення N+1 на запис).
- **Надійність:** У режимі `prisma` виконується fail-fast перевірка `SELECT now()` на старті; збої підключення/таймаути БД (`P1001`, `P1002`, `P2024`, `ECONNREFUSED`) мапляться у `503 DATABASE_UNAVAILABLE`.
- **Безпека:** Валідація всіх параметрів і тіл запитів через Zod; заборона витоку стектрейсів або сирих SQL-повідомлень у 500-відповідях.
- **Підтримуваність:** Кожен лог у роутах, сервісах, репозиторіях і глобальному обробнику помилок містить `businessProcessId` через `AsyncLocalStorage` (`src/shared/logger.ts`).

## 9. API та взаємодія

| Метод | URL | Запит | Відповідь | Можливі помилки |
|---|---|---|---|---|
| `POST` | `/users` | `{ email, name? }` | `201`: `{ id, email, name, createdAt }` | `400 VALIDATION_ERROR`, `409 CONFLICT` |
| `GET` | `/users/:id/stats` | param `id` (UUID) | `200`: `{ userId, email, name, tournamentsParticipated, matchesPlayed, wins, losses, winRate }` | `400 VALIDATION_ERROR`, `404 NOT_FOUND` |
| `POST` | `/tournaments/:id/bracket` | param `id` (UUID) | `201`: `{ tournamentId, status, matches }` | `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `409 CONFLICT`, `503 DATABASE_UNAVAILABLE` |
| `GET` | `/tournaments/:id/bracket` | param `id` (UUID) | `200`: `{ tournamentId, title, status, matches }` | `400 VALIDATION_ERROR`, `404 NOT_FOUND`, `503 DATABASE_UNAVAILABLE` |

## 10. Критерії прийняття (Acceptance Criteria)
- **AC-01:** Усі 4 ендпоінти працюють через HTTP API у режимі `STORAGE_MODE=memory` без запущеного PostgreSQL (із засіяними тестовими даними для перевірки сітки та статистики).
- **AC-02:** Перемикання на `STORAGE_MODE=prisma` відбувається виключно через DI в `src/app.ts` без змін у файлах `*.routes.ts` та `*.service.ts`.
- **AC-03:** Генерація сітки в БД атомарна (збій на середині відкочує всі зміни) і підтримує ретраї на `40001`/`40P01`/`P2034`; у `GET /tournaments/:id/bracket` та `GET /users/:id/stats` немає N+1 запитів.
- **AC-04:** Усі логи (сервіси, репозиторії, `globalErrorHandler`) містять однаковий `businessProcessId` у межах одного запиту; формат помилок єдиний.
- **AC-05:** Команди `npm run build`, `npm test` (інтеграційні тести на `node:test` + `app.inject` для всіх 4 ендпоінтів) та `npm run lint` завершуються з кодом `0`.

## 11. Обмеження та припущення
- PostgreSQL розгортається локально в Docker на ізольованому порту `5439`.
- Для Етапу 1 (прототип) використовується `createSeededInMemoryStore()` з валідними UUID для миттєвої перевірки всіх сценаріїв без попереднього виклику роутів інших учасників команди.

## 12. Зв'язок з архітектурними рішеннями
- `standards/adr/zhmudenko001.md` — контейнеризація PostgreSQL через Docker Compose.
- Командний ADR щодо вибору `AsyncLocalStorage` + Pino для `businessProcessId` та DI-контексту (Бєлов).
- Командний ADR щодо вибору PostgreSQL + Prisma ORM (Кореняко).

## 13. Історія змін

| Версія | Дата | Автор | Опис змін |
|---|---|---|---|
| 1.0 | 2026-12-10 | Даніїл Жмуденко | Початкова версія специфікації вертикалі Users & Bracket Management |
| 1.1 | 2026-12-10 | Даніїл Жмуденко | Додано вимогу пакетної вставки матчів (`createManyAndReturn`) у транзакції генерації сітки для усунення N+1 на запис (розділ 8) |