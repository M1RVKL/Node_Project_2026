# Specification: Lab 4 — Track 3 (CD Pipeline, Staging Environment & Blue-Green Deployment)

**Author:** Даніїл Жмуденко  
**Date:** 2026-12-15  
**Branch:** `feat/lab4-cd-staging-zhmudenko`  
**Scope:** Continuous Delivery (`GHCR → Render + Neon`), Zero-Downtime Blue-Green rollout, post-deploy verification, and CI gate audit.

---

## 1. Мета та контекст

Забезпечити автоматичну доставку (CD) кожного змердженого коміту з гілки `main` на публічно доступне staging-середовище без простою (Blue-Green) та без використання SSH або доступу CI/CD-раннерів до бази даних стейджу.

Репозиторій працює в межах спільного командного контракту Лабораторної роботи №4:

- **Трек 1 (CI-гейт):** `.github/workflows/ci.yml` (`commitlint`, `lint-and-style`, `build-and-test`), Branch Protection / Ruleset на `main`, політика мерджу — **Merge commit**.
- **Трек 2 (Контейнеризація):** multi-stage `Dockerfile` (`node:22-alpine`), `docker-entrypoint.sh` (виконує лише швидкі структурні `prisma migrate deploy` перед `exec node dist/index.js`), системні ендпойнти `GET /health` та `GET /version`.
- **Трек 3 (Ця специфікація):** CD-пайплайн `.github/workflows/cd.yml`, хмарна інфраструктура стейджу (**Render** + **Neon**), Blue-Green перемикання трафіку та автоматична перевірка релізу.

---

## 2. Архітектура стейджу та межі доступу

### 2.1. Платформа

- **Compute (PaaS):** Render Web Service (режим _Deploy an existing image_).
- **Database:** Neon (Managed PostgreSQL).
- **Container Registry:** GitHub Container Registry (`ghcr.io/m1rvkl/node_project_2026`, видимість **Public**, нижній регістр).

### 2.2. Межі безпеки (Security Boundaries)

- **Жодного SSH:** GitHub Actions не має SSH-ключів і не підключається до серверів для перезапуску контейнерів; оновлення ініціюється виключно через HTTP POST на Render Deploy Hook.
- **Ізоляція БД від CI/CD:** `DATABASE_URL` стейджу зберігається виключно в Render Dashboard. У GitHub Actions відсутні будь-які облікові дані staging/prod БД.
- **Єдиний механізм міграцій:** `prisma migrate deploy` запускається всередині контейнера скриптом `docker-entrypoint.sh` під час старту нового екземпляра на Render.
- **Neon Direct Connection:** для `DATABASE_URL` у Render використовується **Direct connection string** (без `-pooler` у хості, із `?sslmode=require`), щоб уникнути зависання PostgreSQL advisory locks під час `prisma migrate deploy`.

---

## 3. Контракт контейнера та змінних середовища

| Параметр          | Значення / Опис                                                           | Де задається                          |
| ----------------- | ------------------------------------------------------------------------- | ------------------------------------- |
| Базовий образ     | `node:22-alpine`                                                          | `Dockerfile`                          |
| Порт і хост       | `0.0.0.0:${PORT:-3000}`, graceful shutdown на `SIGTERM`                   | `src/index.ts`                        |
| `GIT_SHA`         | Повний 40-символьний SHA коміту (`--build-arg GIT_SHA=${{ github.sha }}`) | Build-time (`cd.yml`) → `ENV GIT_SHA` |
| `DATABASE_URL`    | Neon Direct PostgreSQL URL (`?sslmode=require`)                           | Runtime (лише Render Dashboard)       |
| `STORAGE_MODE`    | `prisma`                                                                  | Runtime (лише Render Dashboard)       |
| `NODE_ENV`        | `production`                                                              | Runtime (лише Render Dashboard)       |
| `DEPLOY_HOOK_URL` | Render Deploy Hook URL для тригеру редеплою                               | GitHub Actions Secret                 |
| `STAGING_URL`     | Публічний HTTPS URL сервісу на Render                                     | GitHub Actions Repository Variable    |

---

## 4. Специфікація CD-пайплайну (`.github/workflows/cd.yml`)

### 4.1. Тригери та паралелізм

- **Тригери:** `push` у гілку `main` та `workflow_dispatch` (для ручного перезапуску без порожнього коміту).
- **Concurrency:** `group: cd-staging`, `cancel-in-progress: false` — послідовне виконання деплоїв, щоб паралельні мерджі не перетирали тег `latest` у довільному порядку.
- **Permissions:** `contents: read`, `packages: write`.

### 4.2. Етапи джобу `build-and-deploy`

1. **Checkout & Short SHA:** отримання коду та обчислення 7-символьного префіксу (`sha-<7>`).
2. **Build & Push у GHCR:**
   - Логін у `ghcr.io` через `GITHUB_TOKEN`.
   - Збірка Docker-образу під `linux/amd64` з аргументом `GIT_SHA=${{ github.sha }}` та кешуванням `type=gha`.
   - Пуш двох тегів:
     - `ghcr.io/m1rvkl/node_project_2026:sha-<7>` — незмінний тег конкретного релізу;
     - `ghcr.io/m1rvkl/node_project_2026:latest` — актуальний тег стейджу, який підтягує Render.
3. **Trigger Deploy (без SSH):**
   - HTTP `POST` на `${{ secrets.DEPLOY_HOOK_URL }}` через `curl -fsS`. - Явна перевірка наявності секрету перед викликом. 4. **Post-deploy Blue-Green Verification (автоочікування):** - Цикл опитування (до 30 спроб із паузою 15 секунд, сумарно до 7.5 хв) ендпойнту `GET ${STAGING_URL}/version`.
   - Успішне завершення лише тоді, коли JSON-поле `.sha` точно збігається з `${{ github.sha }}`, після чого виконується контрольний запит `GET ${STAGING_URL}/health` (очікується HTTP `200 OK`).
   - Якщо за відведений час новий SHA не з’явився — джоб падає з ненульовим кодом виходу.

---

## 5. Blue-Green стратегія на Render

- **Health Check Path:** `/health`.
- **Поведінка при редеплої:**
  1. Render стягує оновлений образ `ghcr.io/m1rvkl/node_project_2026:latest` і запускає новий контейнер паралельно зі старим.
  2. Старий контейнер продовжує обслуговувати вхідний трафік.
  3. У новому контейнері виконується `docker-entrypoint.sh` (`prisma migrate deploy` → запуск Fastify).
  4. Render опитує `GET /health`; лише після отримання `200 OK` трафік перемикається на новий контейнер, а старий отримує `SIGTERM` (graceful shutdown).
  5. Якщо міграція або старт нового контейнера падає — перемикання не відбувається, і стара версія залишається активною.

---

## 6. Критерії приймання (Acceptance Criteria) та Аудит

1. **Автоматичний CD:** після мерджу PR у `main` автоматично запускається `CD Staging`, пушить теги `sha-<7>` та `latest` у GHCR, тригерить Render і завершується зеленим статусом після підтвердження `/version == HEAD`.
2. **Публічна доступність стейджу:**
   - `GET <STAGING_URL>/health` повертає `200 OK`.
   - `GET <STAGING_URL>/version` повертає `200 OK` і `{"sha": "<HEAD_MAIN_SHA>"}`.
   - Працює реальний запис і читання в PostgreSQL на Neon (наприклад, створення користувача / перевірка API).
3. **Доказ Blue-Green без простою:** під час повторного редеплою запити до `/health` не повертають `5xx`, а `/version` плавно перемикається зі старого SHA на новий.
4. **Власний аудит CI-гейту:** відкрито тестовий PR із навмисно зламаним unit-тестом; підтверджено, що джоб `build-and-test` падає, а Branch Protection блокує кнопку Merge (збережено скріншот/посилання для `DEFENSELAB4-Zhm.md`).
