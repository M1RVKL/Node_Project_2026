# DEFENSE — Завдання 2 (Модульний моноліт: Users & Bracket Management)

- **Студент:** Даніїл Жмуденко (IM-42)
- **Зона відповідальності:** Глобальна обробка помилок (`AppError`, `errorMapper`, `globalErrorHandler`), утиліта ретраїв БД (`withDbRetry`), DI-композиція (`src/app.ts`) та доменна вертикаль **Users & Bracket Management** (`POST /users`, `GET /users/:id/stats`, `POST /tournaments/:id/bracket`, `GET /tournaments/:id/bracket`).
- **Розмежування внеску в команді:** Спільний контекст `AsyncLocalStorage` та Pino-логер (`src/shared/context.ts`, `contextHook.ts`, `logger.ts`) реалізував Бєлов; схему БД `prisma/schema.prisma`, міграції та `src/db.ts` — Кореняко. Мій внесок — глобальний обробник помилок і його інтеграція з логером, механізм ретраїв та повна вертикаль `src/users/` і `src/bracket/`.
- **Pull Requests:**
  - Інфраструктурний фундамент (Етап 0): **PR #6** (змерджено в `main`, коміт `60a1c7b`).
  - Основна вертикаль (Етапи 1–3): **[PR #12](https://github.com/M1RVKL/Node_Project_2026/pull/12)** (гілка `feat/lab2-users-and-bracket`).
- **Вхідна специфікація:** `specs/users-bracket-spec.md` (v1.0 `29c8ae4` → v1.1 `1603eaf`, перенесено зі `standards/` у `specs/`).
- **Логи промптів AI (Antigravity):** `ai/Zhmudenko/03-lab2-error-handler.md`, `ai/Zhmudenko/04-lab2-static-prototype.md`, `ai/Zhmudenko/05-lab2-db-integration.md`, `ai/Zhmudenko/06-lab2-fix-n-plus-1.md`.

---

## 1. Поетапна реалізація (Git-історія)
1. **Етап 0 (`60a1c7b`, PR #6):** Ієрархія `AppError` (`400`/`404`/`409`/`503`), чистий мапер `mapToAppError` (Zod + Prisma/PostgreSQL + клієнтські помилки Fastify) та `registerGlobalErrorHandler`.
2. **Етап 1 (`29c8ae4` → `f39f1bc`):** Затверджено специфікацію (`specs/users-bracket-spec.md`), реалізовано повний HTTP API на in-memory сховищі (`STORAGE_MODE=memory`, `buildApp` із DI, `createSeededInMemoryStore()`), інтегровано `globalErrorHandler` зі спільним Pino-логером та `AsyncLocalStorage` (`businessProcessId`).
3. **Етап 2 (`f5ec6b4`):** Реалізовано `PrismaUserRepository`, `PrismaBracketRepository`, утиліту ретраїв `withDbRetry` (`40001`, `40P01`, `P2034`) та атомарну транзакцію генерації сітки (`updateMany` із захистом від гонки + вставка матчів). Перемикання на БД виконано виключно через DI у `src/app.ts` без змін у `*.routes.ts` та `*.service.ts` (**AC-02**).
4. **Етап 3 (`1603eaf` → `1d6125f`):** Аудит продуктивності (виявлено й усунено N+1 на запис через оновлення специфікації), винесено специфікацію у `specs/` та проведено ручну перевірку поведінки при падінні БД.

---

## 2. Топ-3 розбіжності, виявлені під час рев'ю AI-коду
1. **N+1 послідовних `INSERT` у транзакції генерації сітки (`f5ec6b4` → `1603eaf` → `1d6125f`):**
   - *Проблема:* У `PrismaBracketRepository.createBracketAndStartTournament` агент згенерував цикл `for (const match of matches) { await tx.match.create(...) }`, що створювало N окремих SQL-запитів під блокуванням транзакції.
   - *Виправлення через вхід:* Спочатку доповнено розділ 8 специфікації `specs/users-bracket-spec.md` (`1603eaf`), після чого цикл замінено на один пакетний запит `tx.match.createManyAndReturn` (`1d6125f`).
2. **Мовчазне логування помилок при `Fastify({ logger: false })` (`f39f1bc`):**
   - *Проблема:* Після злиття `index.ts` із `Fastify({ logger: false })` початковий `globalErrorHandler.ts` писав у вимкнений `app.log` і не брав `businessProcessId` з `AsyncLocalStorage`.
   - *Виправлення:* Переведено обробник на спільний Pino `logger` (`src/shared/logger.ts`) із пріоритетним читанням `getContext()?.businessProcessId`.
3. **Мапінг клієнтських помилок Fastify у `500` (PR #6):**
   - *Проблема:* Перша версія `errorMapper.ts` пропускала вбудовані 4xx-помилки Fastify (наприклад, битий JSON у тілі запиту) у fallback `500 INTERNAL_ERROR`.
   - *Виправлення:* Додано мапінг клієнтських `FastifyError` (`400–499`) у `ValidationError` та відповідний unit-тест.

---

## 3. Перевірка збою БД, кореляції логів і тестів
- **Падіння PostgreSQL під час роботи сервера (`STORAGE_MODE=prisma`):**
  1. `docker compose stop` зупинив `tournament_db`.
  2. Запит `GET /users/11111111-1111-4111-8111-111111111111/stats` із `x-request-id: test-db-down-01` повернув **`503 Service Unavailable`** (`"code": "DATABASE_UNAVAILABLE"`, `"businessProcessId": "test-db-down-01"`), а в консолі сервера зафіксовано JSON-лог рівня `error` (`level: 50`) із тим самим `businessProcessId`.
  3. Після `docker compose start` той самий запит повернув очікуваний **`404 Not Found`** (`"code": "NOT_FOUND"`).
- **Автоматизовані перевірки (усі зелені):**
  - `npm run build` — `tsc` без помилок.
  - `npm run lint` — 0 помилок ESLint.
  - `npm test` — unit + in-memory інтеграційні тести (`node:test` + `app.inject`).
  - `$env:RUN_DB_TESTS="1"; npm test` — повний інтеграційний цикл на PostgreSQL (порт `5439`), включно з перевіркою відкату транзакції (rollback при порушенні FK залишає 0 матчів і статус `"pending"`).

---

## 4. Свідомі компроміси (Trade-offs)
- **Прямий доступ до таблиці `registrations` у `PrismaBracketRepository`:** У цільовій архітектурі (`src/bracket/README.md`) модуль `bracket` має отримувати реєстрації через публічний інтерфейс `RegistrationModule`. Оскільки вертикалі розробляються паралельно, для ітерації Завдання 2 залишено читання через спільну Prisma-схему з ізоляцією за інтерфейсом `IBracketRepository`.
- **Поза обсягом (Out of Scope):** JWT-авторизація, bye-слоти для непарної кількості гравців, Double Elimination та посів (seeding) — явно зафіксовані в розділі 3.2 `specs/users-bracket-spec.md`.