Реалізуй Етап 1 Лабораторної роботи №3 за специфікацією `@specs/lab3-testing-users-bracket-spec.md` (FR-01 та FR-02), спираючись на існуючі конфіги `@vitest.config.ts`, `@vitest.integration.config.ts`, `@package.json`, `@Makefile` та `@docker-compose.yml`.

Що потрібно зробити:

1. Конфігурація Playwright — `playwright.config.ts`:
   - Створи `playwright.config.ts` для API E2E-тестів (без браузерів).
   - Налаштування:
     - `testDir: "./e2e"`, `testMatch: "**/*.e2e.spec.ts"`, `fullyParallel: false`, `workers: 1`, `reporter: [["list"], ["html", { open: "never", outputFolder: "reports/playwright" }]]`.
     - `use: { baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:3000" }`.
     - `webServer`: піднімає скомпільований сервер `node dist/index.js` з env `STORAGE_MODE: "prisma"`, `PORT: "3000"` (передаючи поточний `process.env`, щоб `DATABASE_URL` підтягнувся), `url: "http://127.0.0.1:3000/health"`, `reuseExistingServer: !process.env.CI`, `timeout: 30_000`.
   - Додай в `e2e/health.e2e.spec.ts` мінімальний smoke E2E-тест на `GET /health` (200 + `{ status: "ok" }`), щоб `npm run test:e2e` одразу працював і перевіряв підняття сервера.
   - Перевір `.gitignore`: додай туди `reports/`, `coverage/`, `test-results/`, `.stryker-tmp/`, якщо їх там ще немає.

2. Оновлення `package.json` та `Makefile`:
   - У `package.json`:
     - Додай скрипт `"test:e2e": "playwright test"`.
     - Онови `"test"` на `"vitest run"` (щоб Husky pre-commit і `npm test` запускали швидкі Vitest unit-тести).
   - У `Makefile`:
     - Додай усі цілі в `.PHONY`: `install up down db-migrate build lint format test test-unit test-integration test-e2e coverage mutation`.
     - Поверни ціль `build` (`npm run build`), додай `db-migrate` (`npx prisma migrate deploy`), `test-integration` (`npm run test:integration`), `test-e2e` (`npm run test:e2e`).
     - Реалізуй єдину команду `test`:
       1. `docker compose up -d`
       2. Очікування готовності PostgreSQL у циклі через `docker compose exec -T <сервіс із docker-compose.yml> pg_isready -U ...` (до ~30 секунд, POSIX-сумісний shell без PowerShell-синтаксису).
       3. `npx prisma migrate deploy`
       4. `npm run build`
       5. `npm run test:unit`
       6. `npm run test:integration`
       7. `npm run test:e2e`

3. Міграція наявних `node:test`-файлів на Vitest:
   - Знайди всі `src/**/*.test.ts` у проєкті (`smoke.test.ts`, `globalErrorHandler.test.ts`, `withRetry.test.ts`, `user.routes.test.ts`, `bracket.routes.test.ts`, `prismaBracket.integration.test.ts`).
   - Перепиши їх на `vitest` (`describe`, `it`, `expect`, `beforeAll`, `afterAll`, `beforeEach`, `afterEach`) і перейменуй за командною конвенцією:
     - юніт / in-memory тести → `*.unit.spec.ts`
     - `prismaBracket.integration.test.ts` → `src/bracket/prismaBracket.integration.spec.ts` (прибери умовний `skip` по `RUN_DB_TESTS`, бо тепер інтеграційні тести ізольовані в окремому `vitest.integration.config.ts` і запускаються окремою командою `npm run test:integration`).
   - Видали старі `*.test.ts` файли.
   - Перевір `eslint.config.mjs` і `tsconfig.json`, щоб `playwright.config.ts` та `e2e/**/*.ts` не викликали помилок лінтера чи `tsc`.

Не запускай тести сам і не роби `git commit` — просто створи та онови файли, я перевірю все локально.