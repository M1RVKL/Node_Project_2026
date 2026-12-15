# DEFENSE — Завдання 5: Перформанс і винесення бібліотеки

**Автор:** Даніїл Жмуденко (ІМ-42)  
**Трек:** Трек 3 — Бібліотека + чистий DI + аудит архітектурних меж  
**PR:** [M1RVKL/Node_Project_2026#28](https://github.com/M1RVKL/Node_Project_2026/pull/28)

---

## Що я реалізував (1–2 речення)

Реалізував **Трек 3** (винесення бібліотеки + чистий DI + аудит архітектурних меж): на основі базового навантажувального заміру (`SHA 703a4f3`) визначив найвразливіший модуль `registration` та виніс його в окремий локальний TypeScript-пакет `@node-project/registration` (`packages/registration/`) через `npm workspaces` із чистим Dependency Injection, незалежними доменними помилками, адаптерами в `src/registration/` та автоматичним контролем меж в ESLint, `Dockerfile` і CI.  
Специфікація та слід промптів: `specs/lab5-library-di-spec.md`, `ai/Zhmudenko/12-lab5-library-di-extraction.md`, `ai/Zhmudenko/13-lab5-extract-registration.md`, `ai/Zhmudenko/14-lab5-ci-workspace-fix.md`. *(Пункт Lighthouse / `web-vitals` винесено за межі Треку 3 — реалізується окремо в ізольованому каталозі `web/`.)*

---

## Топ-3, де я «зрізав кути» / знайшов і виправив (проти spec)

- **`ENOWORKSPACES` при порожній папці `packages/` у Хвилі 1 (`3491449`):** за початковою специфікацією очікувалося викликати напряму `npm run build --workspaces --if-present`, але на етапі Хвилі 1 (до вибору цільового модуля) ця команда завершувалася з помилкою `ENOWORKSPACES`. Виправлено через скрипт `build:workspaces` (коректно пропускає порожню `packages/` і автоматично збирає пакети після їх появи) та додано прапор `--no-error-on-unmatched-pattern` у `format:check`.
- **3 приховані інфраструктурні залежності в `TournamentService` (`79bbe38`):** аудит `src/registration/service.ts` показав, що сервіс напряму залежав від `AsyncLocalStorage` (`src/shared/context.ts`), глобального `pino`-логера (`src/shared/logger.ts`) і кореневого `AppError`. Замість поверхневого переносу файлів усі залежності переведено на DI-порти (`RegistrationUserContext`, `RegistrationLogger` з no-op дефолтом, опціональні `IdGenerator`/`Clock`) та власну ієрархію доменних помилок `RegistrationDomainError` із мапінгом у `src/shared/errors/errorMapper.ts`, що зберегло 100% сумісність HTTP-контрактів (`401`/`404`/`409`).
- **Падіння `tsc --noEmit` у CI на чистому checkout (`56ab5f6`):** у `.github/workflows/ci.yml` джоб `lint-and-style` запускав `npx tsc --noEmit` без попередньої збірки `packages/registration/dist/index.d.ts`, через що typecheck падав би на чистому середовищі. Додано крок `npm run build:workspaces` перед `Typecheck`, а також адаптовано multi-stage `Dockerfile` (`3491449`) із копіюванням `packages/` до `npm ci` та у `production`-стейдж для збереження workspace-симлінків у `node_modules/`.

---

## Ключове рішення — які альтернативи зважив і чому обрав цю (ADR)

Зафіксовано в `standards/adr/zhmudenko004.md` (**ADR-Zhmudenko-004**, статус `Accepted`): для винесення модуля `registration` обрано локальний пакет `npm workspaces` (`packages/registration/`, `@node-project/registration`) із чистим DI через конструктор/інтерфейси та guardrails в `eslint.config.mjs`.

- **Альтернатива 1 — залишити внутрішньою папкою в `src/`:** відкинуто, бо немає окремого `package.json`, ізольованого графа залежностей і механізму публічного контракту `exports`.
- **Альтернатива 2 — публікація у зовнішній npm-реєстр / GitHub Packages:** відкинуто через надмірний операційний overhead із токенами, версіонуванням і релізами для монорепозиторію.
- **Наслідок:** пакет має єдину залежність `zod`, не знає про `Prisma`/`Fastify`/`pino`/`process.env`, а будь-який витік інфраструктури автоматично блокується ESLint у CI.

---

## Перевірка (на реально запущеній системі)

### Базова лінія (`make load`, `/version`: `703a4f3`), за якою обрано модуль `registration`
- **`tournaments-list` (`GET /tournaments`):** медіана `p50 = 55.53 ms`, `p95 = 90.86 ms`, `p99 = 106.81 ms`, `340.50 RPS` (найповільніший ізольований сценарій).
- **`mixed-workload` (10% `POST /tournaments/:id/register` + читання):** медіана `p50 = 48.09 ms`, `p95 = 89.42 ms` (розкид `65.86–93.15 ms`), `p99 = 117.78 ms` (до `127.90 ms`), `384.10 RPS`.

### Перевірка після винесення `@node-project/registration` (PR #28, `SHA 56ab5f6`)
- **Локально:** `npm run build`, `npm run format:check`, `npm run lint`, `npm run test:unit` (`10 test files`, `76 tests passed`, включно з `30` ізольованими unit-тестами пакета без БД і Fastify) та `docker build --build-arg GIT_SHA=lab5-check` → `EXIT=0`.
- **Аудит меж ESLint** (`eslint --stdin --stdin-filename packages/registration/src/boundary-check.ts`): `4` із `4` заборонених залежностей (`@prisma/client`, `fastify`, `../../src/shared/logger.js`, `process.env`) заблоковано з `EXIT=1`.
- **GitHub Actions CI на PR #28:** усі 3 джоби (`commitlint`, `lint-and-style`, `build-and-test` із PostgreSQL integration та Playwright E2E тестами) пройшли зеленим.
- **Хвиля 3 (Baseline vs After):** фінальний контрольний прогін `make load` / `make profile` виконується на гілці `main` після мерджу всіх трьох треків (Трек 1 + Трек 2 + Трек 3).

---

## Здача

- **(а) GitHub PR (Трек 3):** https://github.com/M1RVKL/Node_Project_2026/pull/28
- **(б) Заповнений DEFENSE:** цей файл (`DEFENSELAB5-Zhm.md`) та копія в Google Classroom.