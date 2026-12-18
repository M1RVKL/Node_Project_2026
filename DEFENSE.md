# DEFENSE — Завдання 3: Тестування

**Автор:** Anton Korenyako  
**Зона відповідальності:** `src/rules-engine`, `src/match`, ізольована тестова БД `tournament_test`  
**Репозиторій:** https://github.com/M1RVKL/Node_Project_2026

## Що я реалізував

Перевірив правила матчу, integration-тести та E2E-прохід матчу, включно з `e2e/match-flow.e2e.spec.ts`. Знайшов і виправив проблеми з повторним надсиланням результатів, одночасним завершенням півфіналів і перевіркою Best of 3. Також налаштував запуск `make test` на чистому клоні через окрему БД `tournament_test`, bootstrap `.env.test` та перевірку `assertTestDatabase`, щоб тести не могли випадково запуститися на робочій базі.

## Топ-3 прогалини, де «зелені» тести не ловили баги

1. **Одночасне надсилання рахунку того самого матчу.** Додав інтеграційні тести для паралельних запитів з однаковим і різним payload. Переніс перевірку ідемпотентності всередину транзакції, щоб результат залежав від актуального стану матчу, а не від попередньої перевірки.
2. **Одночасне завершення обох півфіналів.** Відтворив гонку через паралельне завершення півфіналів в інтеграційному тесті. Щоб не створювався дубль фіналу, додав блокування рядка турніру через `SELECT ... FOR UPDATE` та унікальне обмеження `(tournament_id, round, bracket_position)`.
3. **Рахунок проходить валідацію сетів, але матч ще без переможця.** Виправив логіку в `src/rules-engine/index.ts`, щоб перевірялися фактичні перемоги в сетах і коректний результат Best of 3. На старому коміті `cda7067` 7 із 37 нових тестів `rules-engine` падали, що показало прогалини в попередній реалізації.

## Коміти PR #33 (злито в `main` як `4d7ddad`)

- `677d0a21aadb088c799c34bdb6e86cd8b09a3976` — виправлення проблем аудиту та нові тести.
- `865714fead6c32233fcda80fcadcb45b78aed6cb` — ізоляція `tournament_test`, `.env.test.example`, підготовка тестової БД та `make test`.
- `21e24058c87da3ff2ffbe7624b3d790580ccf529` — ізоляція env-тесту через `vi.stubEnv` після помилки CI; зелений CI-прогін `49631216089`.

У PR #33 усі три виправлення аудиту були в одному коміті `677d0a2`. Надалі планую розділяти такі зміни: спочатку додавати тест, який відтворює проблему, а потім окремим комітом робити виправлення.

## Ключове рішення — які альтернативи зважив і чому обрав цю (ADR)

- **Захист від гонки фіналу:** можна було залишити лише перевірку в коді, але вона не захищає від паралельних запитів. Тому використав `SELECT ... FOR UPDATE`, щоб запити до турніру виконувалися послідовно, і додав унікальне обмеження в БД як додатковий захист від дубльованого фіналу.
- **Ізоляція тестової БД:** замість використання робочої `tournament` зробив окрему `tournament_test`. Додав `assertTestDatabase` і `--bootstrap-env`, щоб тестове середовище створювалося окремо, а запуск із небезпечним `DATABASE_URL` зупинявся. Fallback на `.env` не використовував, бо він міг призвести до випадкового запуску тестів на робочій базі.

## Перевірка (власний запуск)

Запускав локально у Git Bash із запущеним Docker Desktop (`tournament_db`, `postgres:16-alpine`, `healthy` на `127.0.0.1:5439`).

- **`make test`:**
  - `prepare-test-db.ts --bootstrap-env` — створено `.env.test` із `.env.test.example` (цільова БД `tournament_test`).
  - Prisma Client `v6.19.3`, знайдено 7 міграцій (незастосованих немає).
  - `npm run build` — PASS.
  - Unit-тести — `123/123`, `14` файлів (`src/rules-engine/index.unit.spec.ts`: `37` тестів).
  - Integration-тести — `23/23`, `4` файли.
  - E2E — `5/5`, Playwright, включно з `match-flow.e2e.spec.ts`.
- **`make coverage` (V8):**
  - Загальне покриття — `74.87%` statements, `70.42%` branches, `73.05%` functions, `74.74%` lines.
  - `src/rules-engine/index.ts` — `100%` за всіма показниками.
  - `src/match/routes.ts` має низьке пряме V8-покриття (`6.02%` statements / lines, `0%` branches, `16.66%` functions), бо перевіряється integration та E2E-тестами на PostgreSQL.
- **`make mutation` (Stryker, `55s`):**
  - Загальний score — `93.53%`: `130` killed, `9` survived, `0` timeout, `0` no coverage, `45` errors.
  - `src/rules-engine/index.ts` — `98.98%`: `97` killed, `1` survived, `32` errors.
  - `src/bracket/bracket.service.ts` — `80.49%`: `33` killed, `8` survived, `13` errors.
  - Єдиний вцілілий мутант у `src/rules-engine/index.ts` (рядок `84`, `>` → `>=`) еквівалентний: `validateMatchScore` відкидає нічиї раніше, ніж визначається переможець сету. Усі 8 вцілілих мутантів у `src/bracket/bracket.service.ts` — це виклики `logger.info` і `logger.debug`.
  - У консольному підсумку зафіксовано `45` errors (`32` і `13`); окремо тип кожної в `reports/mutation/mutation.html` не розбивав — ймовірно, це `CompileError` від TypeScript-чекера.

## Обмеження

- Stryker показав попередження, що не знайшов `src/registration/service.ts` і `src/registration/schemas.ts`. Ймовірно, пов’язано з перенесенням `registration` у `packages/registration/src/` у Track 3. Конфіг `stryker.config.mjs` у цій правці не змінював.
- Коміти PR #33 (`677d0a2`, `865714f`, `21e2405`) не містять трейлера `Co-Authored-By`. Історію `main` (`4d7ddad`) не переписував.

## Здача

- **Попередній PR #24 (`cda7067`, злито в `61b7c22`):** https://github.com/M1RVKL/Node_Project_2026/pull/24
- **PR #33 (`677d0a2`, `865714f`, `21e2405`, злито в `4d7ddad`):** https://github.com/M1RVKL/Node_Project_2026/pull/33
- **Follow-up PR (`fix/lab3-followup` → `main`):** https://github.com/M1RVKL/Node_Project_2026/pull/35
- **DEFENSE:** цей файл.