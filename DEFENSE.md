# Lab 3 — Anton

## Rules Engine

`src/rules-engine/index.unit.spec.ts` tests legal and illegal set scores (including deuce and the two point margin), malformed scores, match validation, and Best of 3 winners at 2–0 and 2–1. The targeted run completed: **27 tests passed**. Targeted V8 coverage was **100% statements, branches, functions, and lines**.

The recorded Stryker run for `src/rules-engine/index.ts` scored **98.65%** (73 killed, 1 survived, 13 errors). The survivor is the equality mutation changing `set.player1 > set.player2` to `>=` in winner counting. It is equivalent: tied sets are rejected by validation before winner counting. No artificial test was added. The 13 errors remain unclassified; the available report has no actionable diagnostic for them, so they were not treated as game rule defects.

## Test strategy and remaining weak spots

1. The surviving equality mutation is unreachable for valid scores because ties are invalid; it remains equivalent.
2. Match integration tests use real PostgreSQL, but could not be run in this environment because PostgreSQL at `localhost:5439` was unavailable and the Docker daemon was not running. The full integration suite therefore still needs a successful run on a machine with the test database available.
3. The E2E flow exercises a four player bracket and final, but has not been executed for the same database availability reason. Concurrent duplicate score submissions are also not covered by the sequential idempotency integration cases.

## Test database isolation

`.env.test` points Prisma at `tournament_test`. `test:integration`, `test:e2e`, and the migration step in `make test` load `.env.test`; E2E starts its own server and does not reuse an already running server. `make test` waits for `tournament_test`, migrates that database, then runs build, unit, integration, and E2E steps. It does not run migrations against `.env`'s development database.

## Match coverage

Match score submission checks that the reported sets produce a Best of 3 winner. Saving the result, sets, idempotency response, winner advancement, and tournament completion are done transactionally. Pair completion creates the next round match once; completion of the final leaves no pending matches and marks the tournament completed. Integration cases cover score persistence, replay/conflict behavior, disputes, advancement, and tournament completion. `e2e/match-flow.e2e.spec.ts` covers user and tournament setup, bracket creation, both opening matches, advancement, and the final.

## Reproduction

```sh
npx vitest run --coverage --coverage.include=src/rules-engine/index.ts src/rules-engine/index.unit.spec.ts
npm run test:integration -- src/match/routes.integration.spec.ts
npm run test:e2e
make test
```
