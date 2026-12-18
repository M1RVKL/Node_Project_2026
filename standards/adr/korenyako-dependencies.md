# ADR: Впровадження залежностей (DI) та передача контексту запиту

- **Status:** Accepted
- **Author:** Антон Кореняко
- **Project:** Node_Project_2026 (замінює попередній ADR про npm/Yarn/pnpm)

## Context

Модулям `users`, `bracket`, `registration` та `match` потрібні доступ до сховища даних (in-memory або PostgreSQL/Prisma), ідентифікатор користувача (`X-User-Id`) і наскрізний `businessProcessId` для логів HTTP, сервісів і Prisma-запитів та єдиного формату помилок `AppError`.

Раніше модуль `src/match` імпортував глобальний `prisma`, через що роути зверталися до PostgreSQL навіть за `STORAGE_MODE=memory`, а також дублювався окремий `src/request-context.ts`.

## Decision Drivers

- Можливість перемикати `STORAGE_MODE=memory` ↔ `STORAGE_MODE=prisma` без змін у сервісах і роутах.
- Простота й узгодженість із поточним підходом модулів `users` і `bracket` (невеликий моноліт на 4 модулі, обмежений час команди).
- Автоматична кореляція `businessProcessId` і `userId` у Pino-логах, глобальному обробнику помилок і Prisma-розширенні без прокидання параметрів у кожен метод.

## Considered Options

### 1. Ручний DI через конструктор у composition root (`buildApp`) + `AsyncLocalStorage` (обрано)
- **Плюси:** нуль додаткових DI-бібліотек; явні залежності сервісів через інтерфейси репозиторіїв (`IMatchRepository`, `IUserRepository`, `IBracketRepository`); `buildApp` легко підіймає повністю ізольований `memory`-режим для unit-тестів; `AsyncLocalStorage` (`src/shared/context.ts`) автоматично підставляє `businessProcessId` і `userId` у `logger` (`mixin`), `globalErrorHandler` та Prisma `queryLogger`.
- **Мінуси:** при зростанні кількості модулів `buildApp` доведеться вручну розширювати; контекст `AsyncLocalStorage` неявний (у доменній логіці на кшталт `X-User-Id` для ключа ідемпотентності краще передавати `userId` явно аргументом).

### 2. Прямий імпорт глобальних сінглтонів (`import { prisma }` у роутах)
- **Плюси:** мінімум шаблонного коду на старті.
- **Мінуси:** порушує межі шарів; ламає `STORAGE_MODE=memory` (як сталося в `src/match/routes.ts`); ускладнює тестування без запущеної PostgreSQL. Відхилено.

### 3. DI-контейнер (`InversifyJS` / `tsyringe` / `Awilix`)
- **Плюси:** автоматичний wiring графа залежностей на великій кількості сервісів.
- **Мінуси:** зайва складність, додаткові пакети й декоратори/конфігурація для проєкту з 4 доменних модулів; гірша читабельність стеку для невеликої команди. Відхилено.

### 4. Явна передача `ctx` (`businessProcessId`, `userId`) аргументом у кожну функцію
- **Плюси:** усі залежності видно в сигнатурах методів.
- **Мінуси:** громіздкі сигнатури в усіх сервісах і репозиторіях; Prisma-розширення `$allOperations` у `src/db.ts` не має прямого доступу до HTTP-контексту без додаткової передачі даних. Відхилено для лог-кореляції (для бізнес-семантики `userId` у `submitScore` передається явно).

## Decision

1. Залежності сховища створюються в composition root `buildApp` (`src/app.ts`) відповідно до `STORAGE_MODE` і передаються в сервіси через конструктор (інтерфейси репозиторіїв), а сервіси — в реєстрацію роутів.
2. Наскрізний контекст запиту (`businessProcessId`, `userId`) зберігається в `AsyncLocalStorage` (`src/shared/context.ts`), ініціалізується в `registerContextHook` (`src/shared/contextHook.ts`) і автоматично зчитується спільним Pino-логером (`src/shared/logger.ts`) та `globalErrorHandler` (`src/shared/http/globalErrorHandler.ts`). Дублікат `src/request-context.ts` видаляється.

## Consequences

- **Позитивні:** однаковий патерн DI у всіх вертикалях (`users`, `bracket`, `registration`, `match`); `match` працює в `STORAGE_MODE=memory` без PostgreSQL; єдина кореляція логів і помилок через `businessProcessId`.
- **Негативні / компроміси:** при подальшому зростанні моноліту може знадобитися розбити `buildApp` на окремі фабрики модулів; під час роботи з `AsyncLocalStorage` потрібно не втрачати контекст у фонових задачах чи окремих чергах поза HTTP-запитом.