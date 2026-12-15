# DEFENSE — Завдання 5: Перформанс і винесення бібліотеки

**Автор:** Даніїл Жмуденко (ІМ-42)  
**Трек:** Трек 3 — Бібліотека + чистий DI + аудит архітектурних меж (+ профіль, пагінація контракту та контрольний замір «Після»)  
**PR:** [PR #28 (винесення бібліотеки)](https://github.com/M1RVKL/Node_Project_2026/pull/28) · [PR (профіль + пагінація + замір «Після»)](https://github.com/M1RVKL/Node_Project_2026/pull/31)

---

## Що я реалізував (1–2 речення)

Виніс найвразливіший модуль `registration` у локальний TypeScript-пакет `@node-project/registration` (`packages/registration/`) через `npm workspaces` із чистим Dependency Injection, ізольованими доменними помилками, адаптерами в `src/registration/` та автоматичним контролем меж в ESLint, `Dockerfile` і CI (PR #28, `dd1763d`). Після появи `make profile` (PR #29, `437ae8b`) провів повне профілювання (`CPU` vs `I/O`, `RAM`, `EXPLAIN ANALYZE`), підтвердив вибір модуля `registration`, обмежив необмежену вибірку 300 турнірів пагінацією на рівні публічного контракту `findAll` (`limit` дефолт `50`, max `100`, `offset` дефолт `0`; коміт `95cd37f`) та виконав контрольний замір `LOAD_LABEL=after make load` на закоміченому SHA `95cd37f`.  
Специфікація, ADR та слід AI (із промптами та відповіддю агента): `specs/lab5-library-di-spec.md`, `standards/adr/zhmudenko004.md`, `ai/Zhmudenko/12-lab5-library-di-extraction.md`, `ai/Zhmudenko/13-lab5-extract-registration.md`, `ai/Zhmudenko/14-lab5-ci-workspace-fix.md`, `ai/Zhmudenko/15-lab5-profile-pagination.md`.

---

## Топ-3, де я «зрізав кути» / знайшов і виправив (проти spec)

- **Необмежена вибірка в публічному контракті `findAll` і пробіл із профілюванням (`95cd37f`):** у PR #28 вибір `registration` робився лише за baseline Треку 1 (`703a4f3`), а порт `findAll(status?)` закріплював повернення всіх 300 турнірів без `LIMIT`/`OFFSET`. Після зняття `make profile` на `437ae8b` з’ясувалося, що PostgreSQL виконує запит за `0.417 ms`, але Node.js задихається по CPU (`ELU` 82.18%, пік 100%) на обробці й JSON-серіалізації всього каталогу. Додано `ListTournamentsFilter` (`limit` 1..100, дефолт `50`; `offset >= 0`, дефолт `0`) у `@node-project/registration` + `take`/`skip` у `PostgresTournamentRepository` зі збереженням формату `{ items }`, а також виправлено хронологію в ADR-004 та прибрано помилкове пояснення розкиду `65.86–93.15 ms` (`stdev = 14.80 ms`) зі spec.
- **3 приховані інфраструктурні залежності в `TournamentService` (`79bbe38`):** аудит `src/registration/service.ts` виявив пряму залежність від `AsyncLocalStorage` (`src/shared/context.ts`), глобального `pino`-логера (`src/shared/logger.ts`) та кореневого `AppError`. Усе переведено на DI-порти (`RegistrationUserContext`, `RegistrationLogger` із no-op дефолтом, `IdGenerator`/`Clock`) та власну ієрархію `RegistrationDomainError` із мапінгом у `src/shared/errors/errorMapper.ts` (100% сумісність HTTP `401`/`404`/`409`).
- **Падіння `tsc --noEmit` у CI на чистому checkout (`56ab5f6`) та `ENOWORKSPACES` (`3491449`):** у `.github/workflows/ci.yml` джоб `lint-and-style` запускав `npx tsc --noEmit` до збірки `packages/registration/dist/index.d.ts`, що ламало typecheck на чистому checkout. Додано крок `npm run build:workspaces` перед Typecheck, скрипт `build:workspaces` для безпечної роботи з `packages/` та адаптовано multi-stage `Dockerfile` із копіюванням `packages/` до `npm ci` і в `production`-стейдж.

---

## Ключове рішення — які альтернативи зважив і чому обрав цю (ADR)

Зафіксовано в `standards/adr/zhmudenko004.md` (**ADR-Zhmudenko-004**, статус `Accepted`, із посиланнями на `reports/profile/2026-12-15T16-29-33-163Z/report.md` та `database/tournaments-list.txt`): обрано локальний пакет `npm workspaces` (`packages/registration/`, `@node-project/registration`) із чистим DI, пагінацією на рівні контракту `findAll(filter?: ListTournamentsFilter)` та guardrails в `eslint.config.mjs`.

- **Альтернатива 1 — внутрішня папка в `src/`:** відкинуто, бо немає окремого `package.json`, ізольованого графа залежностей і публічного контракту `exports`.
- **Альтернатива 2 — публікація у зовнішній npm-реєстр / GitHub Packages:** відкинуто через зайвий операційний overhead із токенами, версіонуванням і релізами для монорепозиторію.
- **Наслідок:** пакет залежить лише від `zod`, не знає про `Prisma`/`Fastify`/`pino`/`process.env`, будь-який витік інфраструктури блокується ESLint у CI, а пагінація на рівні контракту усуває необмежену вибірку в будь-якій реалізації репозиторію.

---

## Перевірка (на реально запущеній системі)

### 1. Профіль (`make profile` на `437ae8b`, 91 300 рядків)
Артефакти: `reports/profile/2026-12-15T16-29-33-163Z/report.md`, `report.json`, `runtime-metrics.jsonl`, `database/tournaments-list.txt`.
- **CPU процесу vs очікування БД (`0.75 CPU / 512 MiB` app, `0.25 CPU / 512 MiB` PostgreSQL, 139.47 s, 125 семплів):**
  - Event Loop Utilization (ELU): середній **`82.18%`** (`0.8218`), пік **`100%`** (`1.0`), `eventLoopDelayP95PeakMs = 595.59 ms`.
  - Event Loop Idle Proxy (контекстний проксі простою / очікування I/O): середній **`17.82%`** (`0.1782`).
  - Висновок: процес обмежений CPU event loop Node.js, а не очікуванням БД.
- **RAM:** `RSS` пік **`126.99 MiB`** (старт `104.02 MiB` → фініш `124.07 MiB`), `heapUsed` пік **`26.78 MiB`** (сер. `21.73 MiB`), `heapTotal` пік **`32.45 MiB`**, `external` пік `2.70 MiB` — стабільно, без витоків пам’яті.
- **`EXPLAIN ANALYZE` для `GET /tournaments` (`database/tournaments-list.txt`):**
  - `Seq Scan on tournaments`: `actual time=0.017..0.085 ms`, **`actual rows=300`**, `Buffers: shared hit=5`.
  - `Sort (Sort Key: created_at DESC, quicksort Memory: 59kB)`: `actual time=0.289..0.310 ms`, **`actual rows=300`**.
  - `Planning Time: 0.973 ms`, **`Execution Time: 0.417 ms`**.
  - Підтвердження вибору `registration`: запит у БД швидкий (`0.417 ms`), але повернення всіх 300 рядків без `LIMIT` перевантажувало CPU Node.js на мапінг і JSON-серіалізацію.

### 2. Навантажувальний замір «До» (`703a4f3`) vs «Після» (`95cd37f`)
Виконано `LOAD_LABEL=after npm run load:test` на закоміченому SHA (`GET /version` → **`95cd37f`**, `GET /tournaments` повертає `50` елементів за замовчуванням). Звіти: `reports/load/baseline-703a4f3.md` та `reports/load/after-95cd37f.md` / `after-95cd37f.json`.

| Сценарій | Метрика (медіана з 3 повторів) | До (`703a4f3`) | Після (`95cd37f`) | Зміна |
| --- | --- | ---: | ---: | ---: |
| **`tournaments-list`** (`GET /tournaments`) | p50 | 55.53 ms | **21.03 ms** | **-62.1%** |
| **`tournaments-list`** (`GET /tournaments`) | p95 | 90.86 ms | **28.99 ms** | **-68.1% (3.1×)** |
| **`tournaments-list`** (`GET /tournaments`) | p99 | 106.81 ms | **41.09 ms** | **-61.5%** |
| **`tournaments-list`** (`GET /tournaments`) | RPS | 340.50 | **901.10** | **+164.6% (2.65×)** |
| **`mixed-workload`** (читання + 10% `POST register`) | p50 | 48.09 ms | **44.21 ms** | **-8.1%** |
| **`mixed-workload`** (читання + 10% `POST register`) | p95 | 89.42 ms | **98.34 ms** | +10.0% |
| **`mixed-workload`** (читання + 10% `POST register`) | p99 | 117.78 ms | **122.87 ms** | +4.3% |
| **`mixed-workload`** (читання + 10% `POST register`) | RPS | 384.10 | **412.50** | **+7.4%** |

Додаткові сценарії на `95cd37f` (`0` помилок, `0` таймаутів у всіх прогонах): `bracket-read` — `p50 = 60.28 ms`, `p95 = 87.23 ms`, `p99 = 105.12 ms`, `315.80 RPS`; `user-stats` — `p50 = 30.69 ms`, `p95 = 46.58 ms`, `p99 = 61.29 ms`, `623.00 RPS`.

### 3. Автоматичні перевірки та аудит меж
- `npm run build`, `npm run format:check`, `npm run lint`, `npm run test:unit` (`12` файлів, **`108/108`** тестів, із них `34` ізольовані unit-тести `@node-project/registration`: 14 у `schemas.unit.spec.ts` + 20 у `service.unit.spec.ts`) → `EXIT=0`.
- Аудит меж ESLint (`packages/registration/src/`): `4/4` заборонених залежностей (`@prisma/client`, `fastify`, кореневий логер, `process.env`) блокуються з `EXIT=1`.

---

## Здача

- **(а) GitHub PR:** https://github.com/M1RVKL/Node_Project_2026/pull/28 (винесення бібліотеки) та https://github.com/M1RVKL/Node_Project_2026/pull/31 (профіль, пагінація контракту, замір «Після», оновлення ADR-004 і DEFENSE).
- **(б) Заповнений DEFENSE:** цей файл (`ai/Zhmudenko/DEFENSELAB5-Zhm.md`) та оновлена копія в Google Classroom.