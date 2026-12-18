# AI-промпти — ЛР №2 (`fix/lab2-followup`)

PR #8 / PR #15 (`dba5065`, `70ac9f8`, `f3ea43b`, `c31a368`, злито в `c667b68`): старі чати не збереглися.

## До Antigravity (короткий зміст задачі)

На гілці `fix/lab2-followup` за `ai/koreniako/spec-matches.md` (`5bb145a`) перероби `src/match/` у два окремі коміти з `Co-Authored-By`:
1. `IMatchRepository`, `MatchService`, `InMemoryMatchRepository`, тонкі роути, спільні `AppError` і логер, видалити невикористаний `src/request-context.ts`, перевірити мапінг `503` в `errorMapper.ts` і додати unit-тести.
2. `PrismaMatchRepository` (`withDbRetry`, `FOR UPDATE`), підключити в `buildApp` для `prisma`-режиму без змін у `match.service.ts` і `routes.ts`, оновити інтеграційні тести (`404` і перевірку N+1 для `GET /tournaments/:id/matches`) і прогнати перевірки.

`docker-compose.yml`, `.env*`, `prisma/`, `stryker.config.mjs`, `src/rules-engine/index.ts` і історію `main` не чіпати.

## Від Antigravity

Зроблено два коміти на `fix/lab2-followup`:
- `4471675` — `feat(match): add in-memory repository, service, and thin routes` (додано шари, `InMemoryMatchRepository`, `AppError`, unit-тести, видалено `src/request-context.ts`, у `errorMapper.ts` додано обробку `PrismaClientInitializationError` → `503`).
- `02015f5` — `feat(match): add PrismaMatchRepository with transactional scoring` (змінено лише `src/app.ts`, `src/match/README.md`, `src/match/prismaMatch.repository.ts`, `src/match/routes.integration.spec.ts`; `match.service.ts` і `routes.ts` не чіпалися).

Перевірки: `format:check`, `lint`, `tsc --noEmit`, `build` — PASS; unit `146` (`16` файлів), integration `25` (`4` файли), E2E `5`. `GET /tournaments/:id/matches`: 3 сталі SQL-запити як для 2, так і для 6 матчів.