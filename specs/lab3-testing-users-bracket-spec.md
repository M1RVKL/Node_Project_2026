# Specification: Тестова інфраструктура (Playwright / make test) та тестування вертикалі Users & Bracket (Lab 3)

## 1. Загальна інформація
- **Система:** Tournament Platform — E2E-інфраструктура (`Playwright`), єдина команда `make test` та багаторівневе тестування модулів `src/users`, `src/bracket`, `src/shared`
- **Версія / Статус:** 1.0 / Active (2026-12-12)
- **Автор:** Даніїл Жмуденко (група ІМ-42)

## 2. Мета та призначення
Забезпечити відтворюваний запуск усіх рівнів тестування однією командою (`make test`), перевести наявні `node:test`-тести на єдиний раннер `Vitest` та підтвердити якість тестів вертикалі **Users & Bracket Management** через `branch coverage`, інтеграційні тести з реальним PostgreSQL, E2E-сценарій на `Playwright` і мутаційний аудит `StrykerJS`.

## 3. Межі системи
- **Входить у межі:**
  - Спільна інфраструктура: `playwright.config.ts` (`APIRequestContext` + `webServer`), скрипт `npm run test:e2e`, оновлення `Makefile` (єдина команда `make test`: Docker → `pg_isready` → `prisma migrate deploy` → `build` → `unit` → `integration` → `e2e`, а також `make build`).
  - Міграція існуючих `node:test`-файлів (`globalErrorHandler`, `withRetry`, `users`, `bracket`, `smoke`) на `Vitest` за командною конвенцією суфіксів (`*.unit.spec.ts`, `*.integration.spec.ts`).
  - Unit-тести зі 100% покриттям гілок для `src/bracket/bracket.service.ts` + мутаційний аудит `StrykerJS` (класифікація вижилих мутантів та підсилення **топ-3** слабких місць).
  - Інтеграційні тести `users` та `bracket` проти реального PostgreSQL (включно з відкатом транзакції та захистом від паралельної генерації сітки).
  - E2E-сценарій `e2e/bracket-flow.e2e.spec.ts` проти живого Fastify-сервера й PostgreSQL.
- **Поза межами:** конфігурація `Vitest` / `StrykerJS` та тести `src/registration` (зона Бєлова); ізоляція окремої тестової БД `tournament_test` та тести `src/rules-engine` / `src/match` (зона Антона); навантажувальне тестування та браузерний UI.

## 4. Функціональні вимоги
- **FR-01 (Playwright + `make test`):** Одна команда `make test` піднімає PostgreSQL у Docker, очікує готовності БД (`pg_isready`), накочує міграції Prisma, компілює проєкт і послідовно виконує unit, integration та E2E тести.
- **FR-02 (Міграція на Vitest):** Усі попередні тести `*.test.ts` перенесено на `Vitest` (`*.unit.spec.ts` / `*.integration.spec.ts`); команда `npm test` запускає швидкі unit-тести без БД (сумісно з Husky `pre-commit`).
- **FR-03 (Unit + Branch Coverage):** Повне покриття гілок (`branch coverage`) для `src/bracket/bracket.service.ts` на ізольованих моках `IBracketRepository`.
- **FR-04 (Мутаційний аудит):** Прогін `StrykerJS` по `src/bracket/bracket.service.ts`, класифікація кожного вижилого мутанта (`реальна прогалина` / `еквівалентний` / `прийнятний`), підсилення **топ-3** реальних прогалин окремим комітом.
- **FR-05 (Інтеграційні тести з БД):** Перевірка `users` та `bracket` на реальному PostgreSQL: створення/дублікат користувача (`201`/`409`), агрегована статистика `GET /users/:id/stats`, генерація/перегляд сітки, відкат транзакції при збої FK, конкурентний виклик `Promise.all` на `POST /tournaments/:id/bracket` (рівно один `201`, інший `409`).
- **FR-06 (E2E-сценарій):** `e2e/bracket-flow.e2e.spec.ts` через Playwright `APIRequestContext` перевіряє повний ланцюжок: створення 4 користувачів → створення турніру → реєстрація 4 гравців → генерація сітки (`201`) → перегляд сітки (`200`) → повторна генерація (`409`).

## 5. Критерії прийняття (Acceptance Criteria)
- **AC-01:** `make test` виконується з чистого стану (навіть якщо Docker зупинено) і завершується з кодом `0`, проганяючи unit, integration та E2E.
- **AC-02:** `make coverage` показує 100% branch coverage для `src/bracket/bracket.service.ts` без запущеного Docker.
- **AC-03:** `StrykerJS` по `src/bracket/bracket.service.ts` досягає високого Mutation Score (`>= 85%`) після підсилення топ-3 слабких місць, зафіксованих окремим комітом «до / після».
- **AC-04:** Інтеграційні та E2E тести детерміновані, використовують унікальні тестові дані й прибирають за собою створені записи.
- **AC-05:** `npm run build` та `npm run lint` проходять без помилок; в історії Git є чіткий поділ комітів по етапах.

## 6. Історія змін
- **1.0 (2026-12-12):** Початкова специфікація Лабораторної роботи №3 (зона Даніїла Жмуденка).