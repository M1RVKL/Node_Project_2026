# Лог промптів та взаємодії з AI — Лабораторна робота 4 (Трек 1)

* **Автор:** Бєлов Владислав, група ІМ-43
* **Трек:** Трек 1 — CI-гейт у GitHub Actions, Branch Protection (Rulesets) та аудит блокування
* **Інструменти:**
  * **Gemini** — аналіз альтернатив стеку, виявлення прогалин у вимогах, допомога в оформленні `speclab4.md`.
  * **Antigravity** — реалізація файлів конфігурації суворо за затвердженою специфікацією `ai/Bielov/speclab4.md`.

---

## Крок 1. Етап 0 — Вибір платформи стейджу, контракт команди та поділ треків

**Промпт:**
Порівняти два варіанти реалізації CD із урахуванням стеку Лаб 1 (`Docker Compose + Nginx`, `Fastify`, `PostgreSQL`, `Prisma`, `Playwright`, `Autocannon`) та обмежень Лаб 4 (без SSH, Blue-Green, без власного VPS):
1. Self-hosted VPS + `Docker Compose` + `Nginx`.
2. Managed PaaS (`Render` vs `Koyeb`) + `Neon` PostgreSQL.

Також запропонувати поділ роботи між трьома учасниками (Владислав, Даніїл, Антон) із мінімальною взаємною залежністю.

**Прийняті мною рішення за результатами аналізу:**
* Обрано **Render + Neon** замість Koyeb.
* Зафіксовано 5-пунктовий контракт Етапу 0:
  1. Стейдж: `Render` (Web Service) + `Neon` (PostgreSQL).
  2. Образ GHCR: `ghcr.io/m1rvkl/node_project_2026` (`Public`, теги `sha-<short>` та `latest`).
  3. Контейнер: Node.js 22 (`node:22-alpine`), `0.0.0.0:${PORT:-3000}`, graceful shutdown на `SIGTERM`, `ARG GIT_SHA` → `ENV GIT_SHA`, runtime env лише в Render.
  4. Ендпойнти: `GET /health` → `200`, `GET /version` → `{"sha": "<GIT_SHA>"}`.
  5. CI-джоби для `main` (політика `Merge commit`): `commitlint`, `lint-and-style`, `build-and-test`.
* Закріплено за собою **Трек 1** (CI-гейт, Branch Protection, аудит) як власником репозиторію.

---

## Крок 2. Пошук прогалин і формування специфікації (`speclab4.md`)

**Промпт:**
> В цей раз для більш корректного потоку роботи буду використовувати antigravity, а з тобою хочу уточнити та порівняти деякі альтернативи для точнішої спеки. 

**Отриманий аналіз (затверджено мною після розгляду декількох варіантів):**
1. Тригер workflow — лише `pull_request` у `main`.
2. `concurrency` з `cancel-in-progress: true`.
3. Область `format:check` — така сама, як у `Makefile` (`"src/**/*.ts" "e2e/**/*.ts"`).
4. Branch Protection — жорстке блокування включно для Owner, без `Require branches to be up to date`, `0 approvals`, заборона force-push і видалення гілки. *(Початкову ідею дозволити прямий пуш у `main` студент змінив після виявлення технічної суперечності з Ruleset без bypass: обрано компроміс — заборона прямого пушу + швидкий PR із 0 review).*
5. Збереження `reports/playwright` як артефакту лише при падінні (`if: failure()`); `make mutation` (`StrykerJS`) залишається ручним.
6. Межі дозволених/заборонених файлів для агента чітко зафіксовані відповідно до Треку 1.
7. Сценарій аудиту — навмисне порушення ESLint із обходом локального Husky через `git commit --no-verify`.
8. Додано обов'язковий крок `npx prisma generate` у CI (через відсутність `postinstall` у `package.json`).

**Результат:** сформовано та збережено файл `ai/Bielov/speclab4.md`.

---

## Крок 3. Реалізація Треку 1 через Antigravity

**Промпт для Antigravity (на гілці `feat/lab4-ci-bielov`):**
> [speclab4.md](file;file:///home/vlad/Desktop/Nechai/Node_Project_2026/ai/Bielov/speclab4.md) реалізуй вимоги з ai/Bielov/speclab4.md суворо притримуючись allowed/out of scope. Після змін перевір npm run format:check, npm run lint та npx tsc --noEmit і покажи git diff усіх змінених файлів.

**Ручне рев'ю результату агента:**
* Підтверджено, що змінено рівно 3 дозволені файли (`.github/workflows/ci.yml`, `package.json`, `Makefile`), Out of Scope не порушено.
* **Ручне доопрацювання після рев'ю:** замінено загальний `--health-cmd pg_isready` у `services.postgres.options` на явну перевірку TCP та бази `--health-cmd "pg_isready -h 127.0.0.1 -U postgres -d tournament"`, щоб уникнути гонки під час первинного `initdb` у `postgres:16-alpine`.
* Відкрито PR `feat/lab4-ci-bielov` → `main`; усі 3 компоненти (`commitlint`, `lint-and-style`, `build-and-test`) пройшли зеленими; PR вмержено в `main`.

---

## Крок 4. Налаштування Branch Ruleset та проведення аудиту CI

**Промпт:** як і обговорювали, тепер нам треба налагодити Ruleset так навмисно зробити коміт який не пройде лінт.

**Виконані дії:**
* Створено активний Ruleset `protect-main` на `main` із порожнім Bypass list, 3 обов'язковими status checks (`commitlint`, `lint-and-style`, `build-and-test`), `0 approvals`, забороною прямих пушів, force-push та видалення гілки; залишено лише `Merge commit`.
* Створено тестову гілку `test/ci-audit-eslint`, додано порушення ESLint у `src/index.ts` (невикористана змінна з типом `any`), закомічено через `git commit --no-verify -m "chore: verify CI blocks ESLint violation"` і відкрито PR у `main`.
* Зафіксовано падіння джоби `lint-and-style` на кроці `npm run lint` та фізичне блокування кнопки **Merge pull request** навіть під акаунтом Owner. Збережено посилання та логи для `DEFENSELAB4.md`.
