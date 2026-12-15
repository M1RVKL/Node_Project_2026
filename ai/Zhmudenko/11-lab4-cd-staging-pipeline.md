# Задача: Реалізація Лаб 4, Трек 3 — CD-пайплайн (GHCR → Render Staging + Blue-Green перевірка)

## Контекст і джерела правди
Перед внесенням будь-яких змін ознайомся з такими файлами в репозиторії:
- `specs/lab4-cd-staging-spec.md` (основна специфікація цієї задачі)
- `standards/adr/zhmudenko003.md` (ADR щодо вибору стеку стейджу)
- `Dockerfile`, `.dockerignore`, `docker-entrypoint.sh`
- `src/app.ts`, `src/index.ts`
- `.github/workflows/ci.yml`

Працюємо в гілці `feat/lab4-cd-staging-zhmudenko`. Трек 1 (CI-гейт) і Трек 2 (контейнеризація, `/version`, `docker-entrypoint.sh`) вже змерджені в `main`.

## Крок 1: Аудит контракту контейнера та ендпойнтів (спочатку лише перевірка)
Перевір, чи артефакти Треку 2 повністю відповідають контракту для CD:
1. `Dockerfile`: базується на `node:22-alpine`, приймає `ARG GIT_SHA=dev`, прокидає `ENV GIT_SHA=${GIT_SHA}`, запускається під non-root користувачем.
2. `docker-entrypoint.sh`: виконує `prisma migrate deploy` та `exec node dist/index.js`, і має переноси рядків **LF** (не CRLF), щоб контейнер не падав на Alpine Linux у Render.
3. `src/index.ts`: слухає `0.0.0.0:${PORT:-3000}` і коректно обробляє `SIGTERM` (graceful shutdown).
4. `src/app.ts`: має ендпойнти `GET /health` (200 OK) і `GET /version`, що повертає JSON `{ "sha": "<GIT_SHA>" }`.

Якщо все відповідає контракту — **не змінюй** ці файли. Виправляй лише реальний блокер, якщо він знайдеться (наприклад, CRLF у `docker-entrypoint.sh` або відсутній `ARG GIT_SHA`), і чітко зазнач це у звіті.

## Крок 2: Створити `.github/workflows/cd.yml`
Створи `.github/workflows/cd.yml` строго за `specs/lab4-cd-staging-spec.md`:

- **Назва workflow:** `CD Staging`
- **Тригери:**
  - `push` у гілку `main`
  - `workflow_dispatch`
- **Concurrency:**
  - `group: cd-staging`
  - `cancel-in-progress: false`
- **Permissions:**
  - `contents: read`
  - `packages: write`
- **Джоб:** `build-and-deploy` на `ubuntu-latest` із такими кроками:
  1. `actions/checkout@v4`
  2. Обчислення 7-символьного `short_sha` із `${{ github.sha }}` та експорт через `$GITHUB_OUTPUT`.
  3. `docker/setup-buildx-action@v3`
  4. `docker/login-action@v3` у `ghcr.io` (`username: ${{ github.actor }}`, `password: ${{ secrets.GITHUB_TOKEN }}`).
  5. `docker/build-push-action@v6`:
     - `context: .`
     - `push: true`
     - `platforms: linux/amd64`
     - `build-args`: `GIT_SHA=${{ github.sha }}` - `tags` (строго в нижньому регістрі): - `ghcr.io/m1rvkl/node_project_2026:sha-${{ steps.vars.outputs.short_sha }}`
       - `ghcr.io/m1rvkl/node_project_2026:latest`
     - Кешування шарів у GitHub Actions (`cache-from: type=gha`, `cache-to: type=gha,mode=max`).
  6. **Запуск редеплою через Render Deploy Hook (БЕЗ SSH):**
     - Передати `DEPLOY_HOOK_URL: ${{ secrets.DEPLOY_HOOK_URL }}` через `env:`. - Перевірити, що `$DEPLOY_HOOK_URL` не порожній (інакше завершити крок із зрозумілою помилкою).
     - Виконати `curl -fsS -X POST "$DEPLOY_HOOK_URL"`. 7. **Post-deploy перевірка Blue-Green (`/version` та `/health`):** - Передати `STAGING_URL: ${{ vars.STAGING_URL }}` та `EXPECTED_SHA: ${{ github.sha }}` через `env:`. - Перевірити, що `$STAGING_URL` не порожній.
     - Прибрати зайвий слеш `/` у кінці `STAGING_URL