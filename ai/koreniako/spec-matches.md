# Специфікація: Matches & Score Reporting

**Автор:** Антон Кореняко  
**Модуль:** Match & Score Reporting (`src/match`)  
**Статус:** Затверджено для доопрацювання ЛР №2

## 1. Мета та архітектурні межі

Реалізувати API для отримання матчів, подання результатів і реєстрації спорів із розділенням на шари: тонкі HTTP-роути → `MatchService` (бізнес-правила, логування з `businessProcessId`, `AppError`) → інтерфейс репозиторію (`IMatchRepository`) із двома реалізаціями (`InMemoryMatchRepository`, `PrismaMatchRepository`), підключеними через composition root `buildApp` (`src/app.ts`) за `STORAGE_MODE`.

## 2. API та контракти

- **`GET /matches/:id`** — повертає матч із сетами (відсортованими за `setNumber`) та спорами; `404`, якщо матч не знайдено.
- **`POST /matches/:id/score`** — вимагає заголовки `X-Idempotency-Key` та `X-User-Id` (`400`, якщо відсутні або порожні) і тіло `{ sets: Array<{ player1: number; player2: number }> }`.
  - Валідація через `RulesEngine` (`validateMatchScore`, `getMatchWinner`).
  - Атомарно: блокування турніру (`FOR UPDATE` у PostgreSQL / серіалізація в memory), переведення `pending → completed`, збереження сетів і ключа ідемпотентності, просування переможця в наступний раунд, завершення турніру після фіналу.
  - Повтор із тим самим ключем і тим самим нормалізованим payload повертає `200` (`"Request already processed"`); інший payload або вже не `pending` матч повертає `409`.
- **`POST /matches/:id/dispute`** — приймає `{ reason: string }` (непорожній після `.trim()`), атомарно створює `MatchDispute` і переводить матч у статус `disputed` (`201`); `404`, якщо матч не знайдено; `400`, якщо причина порожня.
- **`GET /tournaments/:id/matches`** — повертає масив матчів турніру із сетами без N+1 (фіксована кількість запитів через `include`). Якщо турнір не знайдено — `404`.

## 3. Закриті доменні правила

- **Формат сетів:** `{ sets: Array<{ player1: number; player2: number }> }`, де очки — невід'ємні цілі числа без нічиїх.
- **Правила сету і матчу:** сет до 11 очок із перевагою щонайменше 2; після 10:10 — різниця рівно 2. Формат матчу — **Best of 3** (до 2 виграних сетів; 2 або 3 сети, зайві сети після визначення переможця відхиляються).
- **Статуси матчу:** `pending`, `completed`, `disputed`.
- **Дані спору:** поле `reason` (непорожній рядок після `.trim()`).

## 4. Критерії прийняття (Acceptance Criteria)

1. У `src/match/routes.ts` немає імпортів `prisma` / `PrismaClient`, SQL-запитів і `$transaction`; у `MatchService` немає залежності від Prisma чи Fastify.
2. У режимі `STORAGE_MODE=memory` роути матчів працюють через `InMemoryMatchRepository` і не звертаються до PostgreSQL; у режимі `STORAGE_MODE=prisma`/`postgres` — через `PrismaMatchRepository` без змін у сервісі й роутах.
3. Помилки (`400`, `404`, `409`, `503`, `500`) повертаються через спільний `globalErrorHandler` (`ValidationError`, `NotFoundError`, `ConflictError`, `DatabaseUnavailableError`) у форматі `{ error: { code, message, businessProcessId, details } }`.
4. `MatchService` використовує спільний Pino `logger` (`src/shared/logger.ts`), що автоматично додає `businessProcessId` (і `userId`) із `AsyncLocalStorage`. Невикористаний `src/request-context.ts` видалено.
5. `GET /tournaments/:id/matches` повертає `404` для відсутнього турніру і завантажує сети без N+1 (фіксована кількість запитів).
6. Збережено всі виправлення гонок ЛР №3 (ідемпотентність усередині транзакції, `SELECT ... FOR UPDATE`, унікальний слот `(tournament_id, round, bracket_position)`), unit-тести `rules-engine` і `match` (memory-режим), інтеграційні та E2E-тести проходять.

## 5. Поза обсягом (Out of Scope)

- Повноцінна автентифікація замість заголовка `X-User-Id`.
- Окремий workflow розв'язання спорів (`disputed → resolved`).
- Зміна порту PostgreSQL `5439` у спільному `docker-compose.yml` (обмеження зафіксовано в `DEFENSE`, бо на `5439` зав'язані спільне середовище команди та скрипти ЛР №3/№5).