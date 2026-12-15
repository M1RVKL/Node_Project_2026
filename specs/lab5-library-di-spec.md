# Spec: Lab 5 — Track 3 (Library Extraction, Clean DI & Boundary Audit)

## 1. Намір (Intent)
Винести найвразливіший модуль системи (визначений за результатами базового навантажувального тесту та профайлінгу Треків 1–2) в окрему локальну TypeScript-бібліотеку через `npm workspaces` (`packages/<target-module>/`) із чистим Dependency Injection (DI), типізованим публічним контрактом та автоматизованим контролем архітектурних меж.

## 2. Область робіт (Scope)
### Хвиля 1 — Інфраструктура (до точки синхронізації)
- Налаштувати `npm workspaces` у кореневому `package.json` (`"workspaces": ["packages/*"]`).
- Налаштувати спільну/пакетну конфігурацію `tsconfig`, сумісну з `tsc`, Vitest, Stryker/Playwright та multi-stage `Dockerfile`.
- Додати правило ESLint (`no-restricted-imports`), яке забороняє винесеному пакету імпортувати `prisma`, `@prisma/client`, `fastify`, `process.env` або внутрішні файли `src/`.
- Підготувати ADR-004 (`standards/adr/zhmudenko004.md`) за форматом MADR щодо меж модуля та дизайну DI.

### Хвиля 2 — Винесення модуля (після точки синхронізації)
- **Цільовий модуль:** `registration` (обрано за результатами baseline `703a4f3`: `GET /tournaments` — найповільніший ізольований сценарій `p95 = 90.86 ms`, `340.50 RPS`; `POST /tournaments/:id/register` у `mixed-workload` — розкид `p95 = 65.86–93.15 ms`, `p99 = 127.90 ms`).
- Ім’я локального workspace-пакета: `@node-project/registration` (`packages/registration/`).
- Усунути 3 приховані залежності `TournamentService` від кореневого `src/shared/`: `requestContext` → порт `RegistrationUserContext`, глобальний `logger` → порт `RegistrationLogger`, `AppError` → власні доменні помилки бібліотеки з мапінгом у HTTP-адаптері.
- Перенести доменну логіку та сервіс у `packages/registration/src/`, експортувати публічний контракт виключно через `packages/registration/src/index.ts`.
- Усі зовнішні залежності (репозиторії БД, логер, годинник/ID-генератор, конфіг) передавати через конструктор / фабрику на основі TypeScript-інтерфейсів.
- Реалізувати адаптери у `src/registration/` (Prisma-репозиторій, Fastify-роути), які підключають пакет через DI.

## 3. Критерії прийняття (Acceptance Criteria)
1. **Ізоляція (Zero Infrastructure Leakage):** у `packages/<target-module>/` відсутні імпорти Prisma, Fastify, `process.env` та відносні імпорти з кореневого `src/`; це автоматично перевіряється ESLint.
2. **Публічний контракт:** основний застосунок імпортує модуль виключно за назвою workspace-пакета (через `index.ts`), без глибоких імпортів внутрішніх файлів.
3. **Чистий DI:** модуль тестується ізольованими unit-тестами з in-memory/mock-реалізаціями залежностей без підняття PostgreSQL чи Fastify.
4. **Повна сумісність із CI та Docker:** проходять без помилок `npm run format:check`, `npm run lint`, `npm run build`, `npm run test:unit`, integration/e2e тести та `docker build`.
5. **Документація:** оформлено `standards/adr/zhmudenko004.md` (MADR) та зафіксовано слід промптів у `ai/Zhmudenko/12-lab5-library-di-extraction.md` та `13-lab5-extract-registration.md`.

## 4. Поза обсягом (Out of Scope)
- Навантажувальні скрипти `autocannon` та seed-генератор (зона Треку 1).
- Профайлінг CPU/RAM, `EXPLAIN ANALYZE` та індекси PostgreSQL (зона Треку 2).
- Публікація пакета у зовнішній npm-реєстр (використовується локальний `npm workspaces`).
- Фронтенд / Lighthouse / `web-vitals` (реалізується окремим ізольованим кроком у `web/`, не входить у межі Треку 3).