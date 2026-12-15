Виконуємо Лабораторну роботу №5, Трек 3 — Хвиля 2: винесення цільового модуля `registration` (обраного за baseline `703a4f3`: `GET /tournaments` p95=90.86 ms, 340.50 RPS; `mixed-workload` з 10% `POST /tournaments/:id/register` p99=127.90 ms) в окрему локальну TypeScript-бібліотеку `@node-project/registration` у `packages/registration/` згідно з `specs/lab5-library-di-spec.md` та `standards/adr/zhmudenko004.md`.

ВАЖЛИВО:
- НЕ чіпай файли інших треків (`scripts/`, `prisma/`, `web/`, `src/bracket/`, `src/match/`, `src/users/`, `src/rules-engine/`).
- Збережи 100% сумісність HTTP-контрактів (`POST /tournaments`, `GET /tournaments`, `GET /tournaments/:id`, `POST /tournaments/:id/register`, `DELETE /tournaments/:id/register`), статус-кодів (`201`, `200`, `204`, `400`, `401`, `404`, `409`) та формату JSON-відповідей помилок.
- Дотримуйся CommonJS / `NodeNext` (без `"type": "module"`).

Зроби наступне:

1. Створи workspace-пакет `packages/registration/`:
   - `packages/registration/package.json`:
     - `"name": "@node-project/registration"`, `"version": "1.0.0"`, `"private": true`, `"main": "dist/index.js"`, `"types": "dist/index.d.ts"`, `"exports": { ".": { "types": "./dist/index.d.ts", "default": "./dist/index.js" } }`, `"scripts": { "build": "tsc" }`.
     - Залежності: лише `"zod": "^4.6.7"` (жодних `prisma`, `@prisma/client`, `fastify`, `pino`).
   - `packages/registration/tsconfig.json`: `target: "ES2022"`, `module: "NodeNext"`, `moduleResolution: "NodeNext"`, `declaration: true`, `rootDir: "./src"`, `outDir: "./dist"`, `strict: true`, `esModuleInterop: true`, `skipLibCheck: true`.
   - `packages/registration/src/`:
     - `errors.ts`: власні доменні класи помилок без залежності від `src/shared/errors/AppError.ts` (`RegistrationDomainError` зі `statusCode`, `code`, `details` та підкласи `RegistrationUnauthorizedError`, `RegistrationNotFoundError`, `RegistrationConflictError`).
     - `ports.ts`: усі інтерфейси DI — `TournamentRepository`, `Tournament`, `Registration`, `TournamentDetails`, `CreateTournamentData`, `TournamentStatus`, `TournamentRuleCheck`, `RegistrationLogger` (`info(bindings: Record<string, unknown>, message: string): void`), `RegistrationUserContext` (`getCurrentUserId(): string | undefined`), опціонально `IdGenerator` / `Clock`.
     - `schemas.ts`: перенесені Zod-схеми та типи (`tournamentStatusSchema`, `createTournamentBodySchema`, `listTournamentsQuerySchema`, `tournamentIdParamsSchema`, `userIdSchema`, `CreateTournamentInput`, `ListTournamentsQuery`).
     - `service.ts`: `TournamentService`, який приймає всі залежності виключно через DI (конструктор із `TournamentServiceDeps`: `{ repository, userContext, logger? }`, де `logger` має безпечний no-op дефолт). Усередині НЕ має бути жодних імпортів із `src/shared/`, `pino`, `fastify`, `prisma` або `process.env`.
     - `inMemory.repository.ts`: перенесений `InMemoryTournamentRepository` (використовує `RegistrationNotFoundError` та опціональні `idGenerator`/`clock` через DI).
     - `index.ts`: єдина публічна точка входу, яка експортує `TournamentService`, `InMemoryTournamentRepository`, схеми, доменні помилки та всі публічні типи/інтерфейси.
   - `packages/registration/src/*.unit.spec.ts`: перенесені й розширені ізольовані unit-тести (`schemas.unit.spec.ts`, `service.unit.spec.ts`), які тестують `TournamentService` через чистий DI (in-memory/mock `repository`, `userContext`, `logger`) без PostgreSQL, Fastify та `requestContext`.

2. Підключи пакет у кореневому застосунку (`src/`):
   - Додай `"@node-project/registration": "1.0.0"` у `dependencies` кореневого `package.json` і виконай `npm install`, щоб оновити `package-lock.json` та створити workspace-симлінк.
   - Онови `src/registration/`:
     - `postgres.repository.ts` та `routes.ts` залишаються інфраструктурними адаптерами в `src/registration/` і імпортують типи, схеми, помилки та `TournamentService` виключно з `"@node-project/registration"` (без глибоких шляхів).
     - Перевір обробку помилок у `src/app.ts` (та `src/shared/errors/AppError.ts`): забезпеч коректний мапінг `RegistrationDomainError` у `AppError` (або в HTTP-відповідь з тим самим `statusCode`, `code`, `message`, `details`), щоб існуючі інтеграційні та e2e-тести працювали без змін.
     - У `src/app.ts` (composition root) підключи `TournamentService` і `InMemoryTournamentRepository` із `"@node-project/registration"`, передавши через DI `{ repository, logger, userContext: { getCurrentUserId: () => requestContext.getStore()?.userId } }`.
     - Видали дублікати файлів із `src/registration/`, які переїхали в `packages/registration/` (`service.ts`, `schemas.ts`, `repository.interface.ts`, `inMemory.repository.ts`, старі unit-тести), залишивши в `src/registration/` лише адаптери (`postgres.repository.ts`, `routes.ts`), `registration.integration.spec.ts` і `README.md` (онови `README.md` за потреби).

3. Онови конфігурацію тестів і документацію:
   - Перевір `vitest.config.ts` (і `vitest.integration.config.ts`, якщо потрібно), щоб `npm run test:unit` автоматично підхоплював і проганяв `packages/registration/src/*.unit.spec.ts`.
   - Онови `standards/adr/zhmudenko004.md`: переведи `Status` із `Proposed` у `Accepted`, заміни `TBD` на `registration` із зафіксованими метриками baseline (`703a4f3`), і перелічи фінальні DI-порти та ім’я пакета `@node-project/registration`.

4. Перевірка:
   - Прожени і покажи результати всіх команд:
     - `npm run format:check`
     - `npm run lint` (переконайся, що `packages/registration/**/*.ts` проходить без жодного порушення правил меж)
     - `npm run build`
     - `npm run test:unit`
   - Окремо перевір (через `eslint --stdin --stdin-filename packages/registration/src/boundary-check.ts`), що спроба імпортувати `@prisma/client`, `fastify` або `../../src/shared/logger.js` у пакеті блокується лінтером.