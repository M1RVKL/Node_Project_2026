Підсиль unit-тести у `@src/bracket/bracket.service.unit.spec.ts` за результатами мутаційного аудиту StrykerJS для `@src/bracket/bracket.service.ts` (топ-3 реальні прогалини):

1. Прогалина №1 (рядок 39, `ConditionalExpression: registrations.length < 2 -> false`):
   - Додай окремий тест на генерацію сітки з 0 зареєстрованих гравців (`[]`) — має кидати `ValidationError` і не викликати `createBracketAndStartTournament`.
2. Прогалина №2 (рядок 39, `EqualityOperator: registrations.length < 2 -> <= 2`):
   - Додай окремий граничний тест на успішну генерацію сітки для рівно 2 зареєстрованих гравців — має створювати рівно 1 матч раунду 1 із цими двома гравцями.
3. Прогалина №3 (рядки 23, 30, 41, 81, `StringLiteral` у повідомленнях помилок):
   - У всіх негативних тестах `generateBracket` та `getBracket` перевіряй не лише клас помилки (`NotFoundError`, `ConflictError`, `ValidationError`), а й точний текст `message`, щоб порожній рядок `""` гарантовано валив тест.

Не змінюй сам `@src/bracket/bracket.service.ts`, не додавай перевірок на `logger.info` (вони класифіковані як прийнятні мутанти), не запускай команди і не роби `git commit`.