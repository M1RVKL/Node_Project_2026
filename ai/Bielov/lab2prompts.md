# Промпти для Лабораторної роботи №2 (Бєлов Владислав)

## Етап 0: Поділ роботи, спільна інфраструктура та ADR

### 1.
"Нам потрібно розподілити Лаб 2 між трьома учасниками так, щоб кожен пройшов повний цикл від специфікації до БД, транзакцій та аудиту, і ми не блокували один одного. Як краще розділити завдання?"

### TLDR відповіді:
"Замість горизонтального поділу за шарами обрано вертикальний поділ за доменами + по одному спільному інфраструктурному блоку на Етапі 0. Моя зона відповідальності: інфраструктура трасування (`AsyncLocalStorage` + Pino з `businessProcessId`, включно з логуванням SQL, та ADR про керування залежностями) і доменна вертикаль `Tournaments & Registration` (захист від Race Conditions через `SELECT ... FOR UPDATE` та усунення `N+1`)."

### 2.
"Потрібно реалізувати наскрізний контекст запиту через `AsyncLocalStorage`, структурований Pino-логер з автоматичним додаванням `businessProcessId`/`userId`, хуки Fastify (`onRequest` та `onResponse`) і оформити ADR (`bielov004.md`) щодо керування залежностями."

### TLDR відповіді:
"Спроєктовано ізольований контекст у `src/shared/context.ts`, Pino-логер із `mixin()` у `src/shared/logger.ts`, який автоматично підтягує `businessProcessId` та `userId` у кожен рядок логу без явної передачі через аргументи функцій, а також хук `registerContextHook` у `src/shared/contextHook.ts`. Зафіксовано `standards/adr/bielov004.md` про явний Composition Root (`src/index.ts`) та інверсію залежностей."

---

## Етап 1: Специфікація та статичний HTTP-прототип (`src/registration`)

### 3.
"На всяк випадок ще раз проаналізуй наш поділ команди, і тепер переходимо до виконання етапу 1 — статичного прототипу без БД. Ось актуальна `prisma/schema.prisma` та файли глобальної обробки помилок команди (`AppError.ts`, `errorMapper.ts`, `globalErrorHandler.ts`)."

### TLDR відповіді:
"Звірка зі спільною `schema.prisma` дозволила одразу синхронізувати доменну модель (`title`, `maxPlayers`, `currentPlayers`, статус `pending`) та уникнути переписування коду на Етапі 2. Реалізовано всі 5 шарів модуля `src/registration/`: `schemas.ts` (Zod), `repository.interface.ts` (із колбеком `TournamentRuleCheck`, щоб бізнес-логіка лишалася в сервісі, але могла виконуватися атомарно під `FOR UPDATE` у БД), `inMemory.repository.ts`, `service.ts` і `routes.ts` без локальних `try/catch`."

### 4.
"Як правильно зв'язати `registerContextHook`, `registerGlobalErrorHandler` та роути турнірів у `src/index.ts`, щоб на Етапі 1 сервер працював без БД і всі логи помилок мали спільний `businessProcessId`?"

### TLDR відповіді:
"У `src/index.ts` налаштовано Composition Root із перемикачем `STORAGE_MODE` (`memory` за замовчуванням для Етапу 1 пропускає `checkDatabaseConnection()`). Передано Pino як `loggerInstance` у Fastify та єдиний `genReqId` (UUID із заголовка `x-business-process-id`/`x-request-id` або новий UUID), завдяки чому `AsyncLocalStorage`, заголовки відповіді, JSON-помилки та серверні логи містять ідентичний `businessProcessId`. Проведено ручну перевірку всіх 5 ендпойнтів і сценаріїв `200`, `201`, `204`, `400`, `401`, `404`, `409` через `curl`."

### 5.
"Давай оновимо `speclab2.md` під реальну `schema.prisma` та `AppError`, і скоротимо його приблизно до однієї сторінки тексту за нашим темплейтом."

### TLDR відповіді:
"Специфікацію `ai/Bielov/speclab2.md` оновлено до версії 1.1: синхронізовано назви полів (`maxPlayers`, `currentPlayers`, нижній регістр статусів), мапінг кодів помилок (`mapToAppError`), посилання на командні ADR (`korenyako-db-orm.md`, `zhmudenko001.md`) та оптимізовано обсяг до ~1 сторінки."s