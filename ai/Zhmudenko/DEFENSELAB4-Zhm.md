# DEFENSE — Завдання 4: CI/CD і розгортання

**Що я реалізував (1–2 речення):**
Реалізував Трек 3 (CD-пайплайн та staging-інфраструктуру): налаштував GitHub Actions workflow `.github/workflows/cd.yml` для збірки та публікації Docker-образу в GHCR (`sha-<7>` та `latest`), розгорнув staging-сервіс у Render із підключенням до хмарної БД Neon PostgreSQL і налаштував Blue-Green деплой через Render Deploy Hook із автоматичною перевіркою `/version` та `/health`. Слід промптів і спека: `specs/lab4-cd-staging-spec.md`, `ai/Zhmudenko/11-lab4-cd-staging-pipeline.md`.

**Топ-3, де я «зрізав кути» / знайшов і виправив (проти spec):**
* **Контракт `/version` (7 vs 40 символів `GIT_SHA`):** за початковою специфікацією `specs/lab4-cd-staging-spec.md` очікувалося порівняння `/version` із повним 40-символьним `${{ github.sha }}`, однак аудит `src/app.ts` (Трек 2) показав, що ендпойнт навмисно обрізає SHA до 7 символів (`slice(0, 7)`). Щоб не ламати контракт і юніт-тести Треку 2 (`src/app.version.unit.spec.ts`), у `.github/workflows/cd.yml` (PR #26, слід у `ai/Zhmudenko/11-lab4-cd-staging-pipeline.md`) реалізовано перевірку точного збігу з `EXPECTED_SHA` або `EXPECTED_SHORT_SHA`.
* **Neon Connection Pooling vs Direct URL:** за замовчуванням Neon видав pooled-рядок із `-pooler` у хості, на якому `prisma migrate deploy` у `docker-entrypoint.sh` може зависати. Відповідно до вимог `specs/lab4-cd-staging-spec.md`, у runtime-змінних Render (`DATABASE_URL`) використано Direct URL без `-pooler` (`?sslmode=require`), без передачі `DATABASE_URL` у GitHub Actions.
* **Bootstrap GHCR та дебаг `DEPLOY_HOOK_URL`:** Render не дозволяв підключити `Existing Image` до першої публікації образу й переведення пакета `node_project_2026` у `Public`; додавання тригера `workflow_dispatch` у `cd.yml` дозволило провести bootstrap-збірку та перезапустити CD без фіктивних комітів. Під час ручного запуску виявлено й виправлено `curl: (3) bad range in URL position 2` (зайва `[` у секреті `DEPLOY_HOOK_URL`), після чого пайплайн пройшов успішно (run `#49476081758`).

**Ключове рішення — які альтернативи зважив і чому обрав цю (ADR):**
Детально зафіксовано у `standards/adr/zhmudenko003.md` (ADR-003): для CD на staging обрано зв’язку **GHCR + Render Web Service (Existing Image) + Deploy Hook + Neon PostgreSQL**. Альтернативи — деплой по SSH на VPS (відкинуто через ризики керування SSH-ключами, ручну підтримку ОС та відсутність вбудованого Blue-Green) і вбудована збірка Render із Git-репо (відкинуто, бо порушує принцип «build once, deploy anywhere» і не використовує артефакт із GHCR). Наслідок: у GitHub Actions немає SSH та `DATABASE_URL` (лише `DEPLOY_HOOK_URL` і `STAGING_URL`), а перемикання трафіку на Render відбувається без простою лише після `200 OK` від `/health`.

**Перевірка (на реально запущеній системі):**
* Локальна перевірка (замість `Makefile` використовуються штатні npm-скрипти проєкту): `npm run build && npm run lint && npm run test:unit` → успішно (10 test files, 74 tests passed).
* Успішний прогін `CD Staging` (build → push GHCR → Render Deploy Hook → Blue-Green перевірка `/version` і `/health`): https://github.com/M1RVKL/Node_Project_2026/actions/runs/49476081758
* Живий staging: `https://node-project-2026-staging.onrender.com`
  * `GET /health` → `200 OK` (`{"status":"ok"}`)
  * `GET /version` → `200 OK` (`{"sha":"6d1b04d"}`)
  * `POST /users` (`staging-check@example.com`) → створено запис `id: 990abef8-4c75-4596-a321-5e5eed517e58`, фізично підтверджено в таблиці `users` у Neon PostgreSQL (разом із застосованими `_prisma_migrations`).

**Здача:**
* GitHub PR (Трек 3): https://github.com/M1RVKL/Node_Project_2026/pull/26
* Зелений прогін CD Staging: https://github.com/M1RVKL/Node_Project_2026/actions/runs/49476081758
* Заповнений DEFENSE: прикріплений у Google Classroom + файл `DEFENSELAB4-Zhm.md` у репозиторії.