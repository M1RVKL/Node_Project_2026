# DEFENSE — Завдання 3 (Тестування та мутаційний аудит: Users & Bracket Management)

- **Студент:** Даніїл Жмуденко (ІМ-42)
- **Pull Request:** **PR #<НОМЕР_PR>** (гілка `feat/lab3-testing-zhmudenko`)
- **Вхідна специфікація:** `specs/lab3-testing-users-bracket-spec.md` (v1.0, коміт `71f68b6`)
- **ADR:** [`standards/adr/zhmudenko002.md`](../../standards/adr/zhmudenko002.md) — вибір Playwright (`APIRequestContext` + `webServer`) для E2E-тестування
- **Логи промптів AI (Antigravity):**
  - `ai/Zhmudenko/07-lab3-playwright-makefile-migration.md`
  - `ai/Zhmudenko/08-lab3-bracket-unit-tests.md`
  - `ai/Zhmudenko/09-lab3-harden-bracket-unit-tests.md`
  - `ai/Zhmudenko/10-lab3-integration-and-e2e.md`
- **Розмежування командного внеску (DoD §7):**
  - **Бєлов Владислав (`99de374`):** базова конфігурація `Vitest` (`vitest.config.ts`, `vitest.integration.config.ts`), `@vitest/coverage-v8`, `StrykerJS` (`stryker.config.mjs`) та ціль `make mutation`.
  - **Даніїл Жмуденко (`71f68b6`..`f85d996`):** конфігурація `Playwright` (`playwright.config.ts` + `webServer`), єдина команда `make test` у `Makefile`, міграція попередніх `node:test`-файлів на `Vitest`, unit-тести зі 100% branch coverage та мутаційний аудит `src/bracket/bracket.service.ts`, інтеграційні тести `users` та `bracket` на PostgreSQL, E2E-сценарій `e2e/bracket-flow.e2e.spec.ts`.

---

## 1. Поетапна реалізація (Git-історія)
1. **`71f68b6` — Специфікація:** зафіксовано вимоги, конвенцію суфіксів і критерії прийняття у `specs/lab3-testing-users-bracket-spec.md`.
2. **`901ec93` — Інфраструктура E2E, `make test` та міграція на Vitest:** додано `@playwright/test`, `playwright.config.ts` (автозапуск `node dist/index.js` у `STORAGE_MODE=prisma`), smoke-тест `e2e/health.e2e.spec.ts`, оновлено `Makefile` (`make test` піднімає Docker, чекає `pg_isready`, накочує міграції Prisma, компілює проєкт і запускає unit → integration → e2e), усі старі `*.test.ts` мігровано на `Vitest` (`*.unit.spec.ts` / `*.integration.spec.ts`).
3. **`2639f76` — Базові unit-тести («ДО»):** створено `src/bracket/bracket.service.unit.spec.ts` на ізольованих моках `IBracketRepository` зі **100% branch coverage**; розкоментовано `src/bracket/bracket.service.ts` у `stryker.config.mjs`.
4. **`05cdea1` — Підсилення тестів («ПІСЛЯ»):** закрито топ-3 реальні прогалини, виявлені мутаційним аудитом StrykerJS.
5. **`f85d996` — Інтеграційні та E2E тести:** додано `src/users/prismaUser.integration.spec.ts`, тест на конкурентну генерацію сітки (Race Condition `Promise.all` → `201` + `409`) у `src/bracket/prismaBracket.integration.spec.ts` та наскрізний E2E-сценарій `e2e/bracket-flow.e2e.spec.ts`.

---

## 2. Покриття та результати прогону (`make test`)
- **Branch Coverage (`npm run test:coverage` / `make coverage`):**
  - `src/bracket/bracket.service.ts`: **100% Stmts | 100% Branch | 100% Funcs | 100% Lines** (без запуску Docker/БД).
- **Повний прогін однією командою (`make test`, POSIX shell / Git Bash / Linux):**
  - **Unit (`npm run test:unit`):** 7 файлів, **43 passed** (~2.2 s).
  - **Integration (`npm run test:integration`, PostgreSQL):** 2 файли (`prismaUser`, `prismaBracket`), **6 passed** (~4.2 s) — включно з агрегацією статистики, `409` на дублікат email, відкатом транзакції при порушенні FK та Race Condition на паралельну генерацію сітки.
  - **E2E (`npm run test:e2e`, Playwright `APIRequestContext` + живий Fastify + PostgreSQL):** **2 passed** (~3.6 s) — `GET /health` та повний цикл `4× POST /users → POST /tournaments → 4× POST /registrations → POST /bracket (201) → GET /bracket (200) → повторний POST /bracket (409)` з очищенням тестових даних у `afterAll`.

---

## 3. Мутаційний аудит (`StrykerJS`) — аналіз ефективності тестів

### Команди для відтворення
- Точковий прогін по моєму модулю:
  ```bash
  npx stryker run --mutate "src/bracket/bracket.service.ts"