Реалізуй базовий набір ізольованих unit-тестів для `@src/bracket/bracket.service.ts` згідно зі специфікацією `@specs/lab3-testing-users-bracket-spec.md` (FR-03, AC-02).

Вимоги:
1. Створи файл `src/bracket/bracket.service.unit.spec.ts` на `vitest` (`describe`, `it`, `expect`, `vi`).
2. Замокай `IBracketRepository` повністю в пам'яті через `vi.fn()` (без БД, без Fastify, без `InMemoryBracketRepository`), щоб тести були максимально швидкими та ізольованими.
3. Покрий 100% гілок (branch coverage) у `src/bracket/bracket.service.ts`:
   - `generateBracket`:
     - турнір не знайдено (`NotFoundError`);
     - турнір уже не в статусі `"pending"` (`ConflictError`);
     - у турнірі вже є створені матчі при статусі `"pending"` (`ConflictError`);
     - менше 2 зареєстрованих гравців (`ValidationError`);
     - непарна кількість зареєстрованих гравців (`ValidationError`);
     - успішна генерація сітки для парної кількості гравців (`>= 2`).
   - `getBracket`:
     - турнір не знайдено (`NotFoundError`);
     - успішне повернення `BracketView`.
4. У файлі `stryker.config.mjs` розкоментуй рядок `"src/bracket/bracket.service.ts"` у масиві `mutate`.
5. Не змінюй сам `src/bracket/bracket.service.ts`, не використовуй `any`, не запускай команди і не роби `git commit`.