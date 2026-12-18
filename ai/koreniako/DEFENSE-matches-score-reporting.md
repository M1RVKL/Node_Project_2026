# DEFENSE — Завдання 2: Робочий застосунок (прототип → інтеграція з БД)

**Автор:** Антон Кореняко (`src/match`, інфраструктура БД)  
**Репозиторій:** https://github.com/M1RVKL/Node_Project_2026  
**Базові PR / коміти:** PR #8 / PR #15 (`dba5065`, `70ac9f8`, `f3ea43b`, `c31a368`, злито як `c667b68`); follow-up гілка `fix/lab2-followup`

## 1. Що я просив у AI

Попросив Antigravity розбити `src/match/` на чисті шари (`IMatchRepository` → `MatchService` → тонкі роути) за оновленою `ai/koreniako/spec-matches.md` (`5bb145a`) у два окремі коміти: спершу in-memory прототип із `AppError`, логером і видаленням `src/request-context.ts`, потім `PrismaMatchRepository` без змін у сервісі й роутах. Промпти та нотатка про незбережені старі чати PR #8/#15: `ai/koreniako/08-lab2-followup-prompts.md`.

## 2. Топ-3 розбіжності, які я знайшов і виправив

| # | Що було не так (проти якого пункту spec) | Мій слід (промпт / фідбек / дод. spec) | Виправлення (коміт) |
| - | ---------------------------------------- | -------------------------------------- | ------------------- |
| 1 | SQL, `$transaction`, глобальний `prisma` і власний формат `{ error: "..." }` прямо в `src/match/routes.ts`; у `STORAGE_MODE=memory` роути зверталися до PostgreSQL; дублювався `src/request-context.ts` (проти `spec-matches.md` §1, §4, AC #1–#4). | `ai/koreniako/spec-matches.md` (`5bb145a`) · `ai/koreniako/08-lab2-followup-prompts.md` · рев'ю PR #15 | `4471675` (in-memory, `MatchService`, тонкі роути, `AppError`, логер, видалення `src/request-context.ts`) · `02015f5` (`PrismaMatchRepository` без змін у `match.service.ts`/`routes.ts`) |
| 2 | `GET /tournaments/:id/matches` не перевіряв існування турніру (`200 []` замість `404`), не було перевірки відсутності N+1 і unit-тестів модуля матчів (проти `spec-matches.md` §2, AC #5–#6). | `ai/koreniako/spec-matches.md` (`5bb145a`) · `ai/koreniako/08-lab2-followup-prompts.md` | `4471675` (404 у `MatchService` + unit-тести) · `02015f5` (інтеграційний тест 404 і N+1: 3 сталі SQL-запити) |
| 3 | `src/shared/errors/errorMapper.ts` не перевіряв `PrismaClientInitializationError` (`errorCode`/`name`) для повернення HTTP `503 DATABASE_UNAVAILABLE` (проти `spec-matches.md` §4, AC #3); також у `spec-matches.md` лишалися відкриті питання. | `ai/koreniako/spec-matches.md` (`5bb145a`) · `ai/koreniako/08-lab2-followup-prompts.md` | `5bb145a` (закриті питання spec) · `4471675` (`errorMapper.ts` + тести в `errorMapper.unit.spec.ts` і `match.service.unit.spec.ts`) |

## 3. Ключове рішення (ADR)

Обрано **ручний DI через конструктор у `buildApp` (`src/app.ts`) і наскрізний контекст в `AsyncLocalStorage` (`src/shared/context.ts`)** замість прямого імпорту глобального `prisma`, DI-контейнера чи ручного прокидання `ctx` у кожен метод — це уніфікувало `match` з `users`/`bracket`, дозволило чистий `STORAGE_MODE=memory` без PostgreSQL і забезпечило `businessProcessId` у логах і `AppError` (`standards/adr/korenyako-dependencies.md`). Вибір БД/ORM зафіксовано в `standards/adr/korenyako-db-orm.md`.

## 4. Перевірка, N+1 та поведінка при збої БД

- **Локальний прогін (`fix/lab2-followup`, `02015f5`):** `npm run format:check`, `npm run lint`, `npx tsc --noEmit`, `npm run build` — PASS; `npm run test:unit` — `16` файлів / `146` тестів (включно з `rules-engine` і `match` у `memory`-режимі); `npm run test:integration` — `4` файли / `25` тестів; `npm run test:e2e` — `5` тестів (Playwright).
- **Етап 1 → Етап 2:** `git diff --name-only 4471675..02015f5` не містить `src/match/match.service.ts` і `src/match/routes.ts`.
- **Аналіз N+1 (`GET /tournaments/:id/matches`):** `3` сталі SQL-запити як для 2, так і для 6 матчів (`SELECT id FROM tournaments`, `SELECT ... FROM matches WHERE tournament_id = $1`, батчований `SELECT ... FROM match_sets WHERE match_id IN (...) ORDER BY set_number ASC`).
- **Поведінка при збої БД:** на старті `checkDatabaseConnection()` (`SELECT now()`, `c31a368`) завершує процес із ненульовим кодом; тимчасові збої транзакцій (`40001`, `40P01`, `P2034`) повторює `withDbRetry` (до 3 спроб у `PrismaMatchRepository`); помилки недоступності БД (`PrismaClientInitializationError`, `P1001`, `P1002`, `P2024`, `ECONNREFUSED`, `ETIMEDOUT`) мапляться через `errorMapper.ts` (`4471675`) у HTTP `503 DATABASE_UNAVAILABLE` з `businessProcessId`.
- **Виправлена одруківка та чесні обмеження:** у `ai/koreniako/DEFENSE.md` §8 виправлено `f3e43b` → `f3ea43b` (`f3ea43b800b81387448d5c9e359a0818bfd8858e`). Порт PostgreSQL `5439` у спільному `docker-compose.yml` свідомо залишено без змін (уся команда, `.env.example`, `.env.test.example` і скрипти ЛР №3/№5 зав'язані на нього; згадка є в `spec-matches.md` §5 Out of Scope). Первинний коміт `dba5065` датовано `10.12` (після дедлайну `24.10`); історію `main` не переписували.

## 5. Здача

- **Follow-up PR (`fix/lab2-followup` → `main`):** [(https://github.com/M1RVKL/Node_Project_2026/pull/36)]
- **Слід AI:** `ai/koreniako/08-lab2-followup-prompts.md` (історія PR #8/#15 не збереглася, зафіксовано чесно).
- **DEFENSE** цей файл.