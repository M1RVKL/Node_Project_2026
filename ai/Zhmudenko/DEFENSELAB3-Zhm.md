# DEFENSE — Завдання 3: Тестування

**Що я реалізував (1–2 речення):**
Налаштував E2E-інфраструктуру на `Playwright` (`playwright.config.ts` із `webServer`), єдину команду `make test` (Docker → `pg_isready` → Prisma migrate → build → unit → integration → E2E) та мігрував попередні `node:test`-файли на `Vitest` поверх базової конфігурації `Vitest`/`StrykerJS` від Владислава Бєлова (`99de374`). Для вертикалі Users & Bracket Management реалізував unit-тести зі 100% branch coverage для `src/bracket/bracket.service.ts`, провів мутаційний аудит `StrykerJS` із підсиленням топ-3 прогалин, додав інтеграційні тести PostgreSQL (включно з Race Condition на паралельну генерацію сітки) та E2E-сценарій `e2e/bracket-flow.e2e.spec.ts`.

**Топ-3, де я «зрізав кути» / знайшов і виправив (проти spec):**
- **Знайшов і виправив (100% branch coverage пропускав реальні баги):** базові unit-тести (`2639f76`) мали 100% покриття гілок, але `StrykerJS` показав лише **65.85%** Mutation Score (14 вижилих мутантів). Окремим комітом (`05cdea1`) закрив топ-3 реальні прогалини: додав тест на 0 гравців (`ConditionalExpression: length < 2 → false`), граничний кейс на рівно 2 гравців (`EqualityOperator: < 2 → <= 2`) та перевірку точних текстів `NotFoundError` / `ConflictError` / `ValidationError` (`StringLiteral → ""`).
- **Свідомий компроміс проти AC-03 (`>= 85%` Mutation Score):** після підсилення загальний Mutation Score виріс до **80.49%** (33/41 killed), оскільки всі 8 залишкових вижилих мутантів належать виключно `logger.info` (4× `ObjectLiteral` + 4× `StringLiteral`, класифіковані як *прийнятні*; *еквівалентних* — 0). По всій бізнес-логіці досягнуто **100% (33/33)** без крихкої прив'язки unit-тестів до текстів логів.
- **Свідомий компроміс щодо запуску на Windows та спільної БД:** ціль `make test` написана на стандартному POSIX-шелі (для Linux / CI / Git Bash), тому на Windows потребує Git Bash або WSL (у PowerShell `cmd`-обгортка `make` не виконує цикл `pg_isready`); до впровадження окремої БД `tournament_test` інтеграційні й E2E-тести ізолюються унікальними UUID та очищенням у `afterAll`.

**Ключове рішення — які альтернативи зважив і чому обрав цю (ADR):**
Обрав `@playwright/test` (`APIRequestContext` + `webServer`) для API E2E-тестів замість `Vitest + fetch` із ручним запуском сервера в `Makefile` та замість `Supertest` (детальніше в [`standards/adr/zhmudenko002.md`](../../standards/adr/zhmudenko002.md)). `Supertest` дублює `app.inject()` і не перевіряє реальний запуск `dist/index.js`, а самописний shell-раннер крихкий при падінні тестів; натомість Playwright детерміновано піднімає й зупиняє сервер, зараз працює без завантаження браузерів і без переробки масштабується на React UI-тести в Завданні 4.

**Перевірка (на реально запущеній системі):**
`make test` (Git Bash + Docker PostgreSQL) → **43 unit passed** (`bracket.service.ts`: 100% Stmts/Branch/Funcs/Lines), **6 integration passed** (`prismaUser`, `prismaBracket` включно з Race Condition `201` + `409`), **2 E2E passed** (`GET /health`, повний `bracket-flow`); `npx stryker run --mutate "src/bracket/bracket.service.ts"` → **80.49%** (33 killed, 8 survived `logger.info`, 0 no cov); версія `/version`: `f85d996`.

**Здача:**
- (а) посилання на GitHub PR: [посилання на PR](https://github.com/M1RVKL/Node_Project_2026/pull/16)
- (б) цей заповнений DEFENSE (`ai/Zhmudenko/DEFENSELAB3-Zhm.md`, специфікація `specs/lab3-testing-users-bracket-spec.md`, логи AI в `ai/Zhmudenko/07..10-*.md`).