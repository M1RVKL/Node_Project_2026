1) Реалізуй Етап 0 спільного фундаменту для нашого модульного моноліту на Fastify + TypeScript: ієрархію кастомних помилок, мапер помилок БД/валідації та глобальний обробник помилок.

Вимоги до реалізації:
1. Створи `src/shared/errors/AppError.ts`:
   - Базовий клас `AppError extends Error` з полями `readonly statusCode: number`, `readonly code: string`, `readonly isOperational: boolean` та `readonly details?: unknown`.
   - Класи-нащадки:
     - `ValidationError` (400, код `'VALIDATION_ERROR'`, `isOperational: true`)
     - `NotFoundError` (404, код `'NOT_FOUND'`, `isOperational: true`)
     - `ConflictError` (409, код `'CONFLICT'`, `isOperational: true`)
     - `DatabaseUnavailableError` (503, код `'DATABASE_UNAVAILABLE'`, `isOperational: true`)

2. Створи `src/shared/errors/errorMapper.ts`:
   - Експортуй чисту функцію `mapToAppError(error: unknown): AppError`.
   - Не використовуй `any` — перевіряй `unknown` через безпечні type guards.
   - Якщо `error instanceof AppError` — повертай його без змін.
   - Помилки валідації Zod (`name === 'ZodError'` або наявність масиву `issues`) мап у `ValidationError` (400) з передачею списку проблем у `details`.
   - Помилки Prisma / PostgreSQL мап за полем `.code`:
     - `'P2002'` або `'23505'` -> `ConflictError` (409, `'Resource already exists'`)
     - `'P2025'` -> `NotFoundError` (404, `'Resource not found'`)
     - `'P2003'` або `'23503'` -> `ConflictError` (409, `'Foreign key constraint failed'`)
     - `'P1001'`, `'P1002'`, `'P2024'`, `'ECONNREFUSED'`, `'ETIMEDOUT'` -> `DatabaseUnavailableError` (503, `'Database is temporarily unavailable'`)
   - Усі інші невідомі помилки перетворюй на `new AppError('Internal server error', 500, 'INTERNAL_ERROR', false)`, щоб не світити клієнту стектрейс чи внутрішні повідомлення.

3. Створи `src/shared/http/globalErrorHandler.ts`:
   - Експортуй `registerGlobalErrorHandler(app: FastifyInstance): void` через `app.setErrorHandler`.
   - Перетворюй вхідну помилку через `mapToAppError(error)`.
   - Діставай `businessProcessId` із заголовка `request.headers['x-business-process-id']` (якщо це рядок) або бери fallback `request.id` (щоб потім легко підключити `AsyncLocalStorage`).
   - Логуй через `app.log`: рівень `error`, якщо `statusCode >= 500`, і рівень `warn`, якщо `statusCode < 500`, обов'язково додаючи `businessProcessId` та оригінальну помилку.
   - Віддавай JSON зі статусом `appError.statusCode`:
     {
       "error": {
         "code": "<appError.code>",
         "message": "<appError.message>",
         "businessProcessId": "<businessProcessId>",
         "details": "<appError.details ?? null>"
       }
     }

4. Напиши unit-тести у `src/shared/errors/errorMapper.test.ts` на вбудованому `node:test` та `node:assert/strict` для всіх сценаріїв: існуючий `AppError`, `ZodError`, `P2002`, `P2025`, `P1001` / `ECONNREFUSED` та невідома `Error` (500).

5. Запусти `npm run build`, `npm run test` та `npm run lint`, щоб переконатися, що все компілюється і проходить перевірки. Поки не коміть зміни — я спершу перегляну код.


2) Так, переглянув, є невеличке зауваження. Додай будь-ласка в errorMapper.ts мапінг клієнтських FastifyError (statusCode 400–499, наприклад, невалідний JSON у тілі запиту) у ValidationError (400), щоб вони не падали в 500. Й додай тести на цей випадок у errorMapper.test.ts