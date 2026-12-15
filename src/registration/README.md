# Registration Module (Infrastructure Adapters)

## Призначення

Директорія містить інфраструктурні адаптери для модуля реєстрації та управління турнірами. Доменна логіка, Zod-схеми, доменні помилки, DI-порти та `InMemoryTournamentRepository` винесені в окрему локальну бібліотеку `@node-project/registration` (`packages/registration/`).

## Структура

- `postgres.repository.ts` — Prisma/PostgreSQL-реалізація інтерфейсу `TournamentRepository` із блокуванням `SELECT ... FOR UPDATE`.
- `routes.ts` — Fastify HTTP-адаптер (`POST /tournaments`, `GET /tournaments`, `GET /tournaments/:id`, `POST /tournaments/:id/register`, `DELETE /tournaments/:id/register`).
- `registration.integration.spec.ts` — інтеграційні тести адаптерів проти PostgreSQL.

## Межі та DI

- Адаптери імпортують публічний контракт виключно з `@node-project/registration`.
- Композиція залежностей (`repository`, `logger`, `userContext`) виконується у `src/app.ts`.
- Доменні помилки `RegistrationDomainError` мапляться в `AppError` у `src/shared/errors/errorMapper.ts`.
