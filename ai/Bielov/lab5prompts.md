# Лог промптів Лабораторної роботи №5 (Трек 1 — Load Testing + React/Lighthouse)

* **Автор:** Бєлов Владислав Дмитрович, група ІМ-43
* **Агент:** Antigravity (VS Code)
* **Базова специфікація:** `ai/Bielov/speclab5.md`

## Ітерація 0. Формування специфікації (абзац наміру та уточнення)

### Мій вхідний абзац наміру
 Беру на себе Трек 1 по 5-й лабі: навантажувальне тестування нашого бекенду та мінімальний фронт на React для Lighthouse. Хочу мати детермінований сидер і скрипти на `autocannon`, щоб зняти baseline, знайти боттлнек для колег (Трек 2 — БД, Трек 3 — DI) і потім змогти повторити той самий тест після їхніх фіксів. Важливо не чіпати `src/`, `prisma/` та CI бекенду, бо колеги паралельно мержать Лаб 4 і свої треки Лаб 5.

### Уточнення вимог (питання AI → мої відповіді)
1. **Де ганяти навантаження — локально чи проти деплою?**
   Локально проти зібраного `dist/index.js` (`STORAGE_MODE=prisma`) і Docker PostgreSQL, бо на free-tier хмари результати будуть плавати через тротлінг, а мені потрібні відтворювані цифри для порівняння «До / Після».
2. **Який обсяг даних і які сценарії перевіряти?**
   Близько 90 тис. рядків детерміновано (2 000 юзерів, 300 турнірів, 25 тис. матчів, 50 тис. сетів). Сценарії — 3 основні read-ендпойнти (`GET /tournaments`, `GET /tournaments/:id/bracket`, `GET /users/:id/stats`) плюс змішаний сценарій із 10% записів `POST /tournaments/:id/register`, по 3 повтори на 10с при 20 з'єднаннях, щоб бачити розкид.
3. **Як фіксувати версію сервісу, якщо `/version` із Лаб 4 ще не в `main`?**
   Скрипт пробує `GET /version`, а якщо ендпойнт не відповідає — бере короткий хеш коміту з `git rev-parse --short HEAD`.
4. **Як підключити міні-фронт `web/` без правок у бекенді?**
   Окремий Vite + React проєкт у `web/`, додати його в `ignores` у `eslint.config.mjs`, а запити на API пустити через Vite proxy `/api` → `127.0.0.1:3000` (для `dev` і `preview`). Спочатку робимо неоптимізовану версію під перший Lighthouse, потім виправляємо знайдені проблеми.

*Результат:* на основі цих відповідей оформлено `ai/Bielov/speclab5.md`.

## Ітерація 1. Детермінований сидер БД та навантажувальний прогін (`autocannon`)

* **Гілка:** `Bielov-lab5`
* **Контекст:** після аналізу `prisma/schema.prisma`, роутів у `src/` та `tsconfig.json` підготовлено специфікацію `ai/Bielov/speclab5.md` (Частина A — 91 300 рядків, 4 реалістичні сценарії, повтори/розкид, фіксація `/version`).

### Промпт
Реалізуй лише Частину A специфікації `ai/Bielov/speclab5.md` (`scripts/seed-load.ts`, `scripts/load-test.ts`, скрипти в `package.json` та цілі `seed-load` / `load` у `Makefile`).
Перед написанням `scripts/load-test.ts` обов'язково прочитай `src/registration/routes.ts`, `src/bracket/bracket.routes.ts` та `src/users/user.routes.ts`, щоб точно відповідати формату запитів і відповідей API.
Не чіпай `prisma/schema.prisma`, файли в `src/` та `.github/workflows/ci.yml`.

### Результат і ручна верифікація
* Створено `scripts/seed-load.ts` і `scripts/load-test.ts`, додано `autocannon` та `@types/autocannon` у `devDependencies`, скрипти `seed:load` / `load:test` у `package.json` і цілі `seed-load` / `load` у `Makefile`.
* Прогнано локальний сервер (`STORAGE_MODE=prisma node dist/index.js`), виконано `make seed-load` (91 300 рядків) та `make load` — отримано `reports/load/baseline-703a4f3.md` і `.json` (`0` помилок, `0` non-2xx).
* **Ручний фікс під час коміту:** Husky pre-commit хук (`vitest run`) впав із `EACCES` на кеші `node_modules/.vitest-cache.tmp-*` (власник `root` після попереднього запуску тестів). Виправлено через `sudo chown -R $USER:$USER . && rm -rf node_modules/.vitest*`, звіти з ігнорованої папки `reports/` додано точково через `git add -f`. PR змерджено в `main` (`4be0929`).

---

## Ітерація 2. Базовий React SPA (`web/`) для первинного аудиту Lighthouse та `web-vitals`

* **Гілка:** `feat/lab5-web-bielov`
* **Контекст:** відповідно до вимог Лаб 1 і Лаб 5 потрібно створити ізольований мінімальний React-інтерфейс для реального заміру Lighthouse та `web-vitals` без впливу на бекенд-CI.

### Промпт
 Реалізуй перший етап Частини B специфікації `ai/Bielov/speclab5.md` — базову версію React SPA у папці `web/` для первинного аудиту Lighthouse та `web-vitals`.

 Вимоги:
 1. Ініціалізуй `web/` як окремий Vite + React + TypeScript проєкт зі своїм `package.json`, додай `web/` до `ignores` у кореневому `eslint.config.*`, щоб бекенд-CI (`npm run lint`, `npm run format:check`, `npx tsc --noEmit`) не ламався.
 2. Налаштуй у `web/vite.config.ts` proxy `/api` → `http://127.0.0.1:3000` (із rewrite `/api` → `""`) як для `server`, так і для `preview` (щоб `vite preview` під Lighthouse ходив у живий локальний Fastify API без змін у `src/`).
 3. Реалізуй 1 сторінку на реальних даних API (`GET /api/tournaments`, `GET /api/tournaments/:id/bracket`, `POST /api/tournaments/:id/register`):
    * шапка з локальним SVG/PNG банером турніру (у базовій версії спеціально без атрибутів `width`/`height` і без `<meta name="description">`, щоб Lighthouse зафіксував реальні проблеми CLS/SEO/Best Practices);
    * список усіх 300 засіданих турнірів без пагінації (рендер усього DOM одразу);
    * перегляд матчів обраного турніру та проста форма реєстрації гравця;
    * підключи пакет `web-vitals` (`onCLS`, `onINP`, `onLCP`, `onFCP`, `onTTFB`) і виводь зібрані метрики в консоль та в компактний блок у футері.
 4. Перевір, що `cd web && npm install && npm run build` проходить успішно, а в корені репозиторію зелені `npm run format:check`, `npm run lint` та `npx tsc --noEmit`.

### Результат і ручна верифікація
* Створено `web/` (`Vite + React + TS`, `api.ts`, `App.tsx`, `AnalyticsPanel.tsx`, `WebVitalsFooter.tsx`, локальний PNG-банер) і додано `web/` до `eslint.config.mjs`.
* Під час ручної перевірки `http://localhost:4173` (Chrome Incognito, `npm run build && npm run preview`) виявлено:
  * дефолтний `userId` у формі не існував у БД (`409 Foreign key constraint failed`), а перший засіданий юзер уже був зареєстрований після прогону `mixed-workload` (`409 User is already registered`);
  * базовий Lighthouse зафіксував `Performance 92`, `Accessibility 87`, `Best Practices 100`, `SEO 83`, а `web-vitals` у консолі — `CLS = 0.1745 (needs-improvement)`.

---

## Ітерація 3. Оптимізація `web/` за даними Lighthouse та `web-vitals` («Після»)

* **Гілка:** `feat/lab5-web-bielov`
* **Контекст:** усунення конкретних проблем, виявлених під час базового аудиту в Ітерації 2.

### Промпт
 Оптимізуй React SPA у папці `web/` на основі результатів базового аудиту Lighthouse (`Performance 92`, `Accessibility 87`, `Best Practices 100`, `SEO 83`) та `web-vitals` (`CLS: 0.1745 — needs-improvement`).

 Внеси точкові оптимізації:
 1. Виправити `CLS` (`0.1745` → `< 0.01`) і прискорити `LCP`:
    * задати явні атрибути `width`, `height`, CSS `aspect-ratio` та `fetchPriority="high"` для банера в шапці; за можливості замінити важкий PNG на оптимізований легкий SVG/WebP;
    * зарезервувати `min-height` для контейнера списку турнірів і сітки під час завантаження, щоб контент не стрибав після відповіді API.
 2. Оптимізувати `Performance` (DOM size і бандл):
    * додати пагінацію (наприклад, по 12 турнірів на сторінку) та пагінацію/ліміт відображення матчів сітки замість рендеру всіх 300 турнірів одразу в DOM;
    * винести другорядну панель (`AnalyticsPanel.tsx`) у ліниве завантаження через `React.lazy` + `Suspense`.
 3. Підняти `Accessibility`:
    * підвищити контрастність тексту (метадані карток, UUID, email гравців, статус-бейджі `pending`/`completed`, підписи) мінімум до WCAG AA (`>= 4.5:1`);
   * перевірити зв'язку `<label htmlFor>` з полями форми, коректну ієрархію заголовків (`h1` → `h2` → `h3`), `alt` для зображень і `aria-label` для елементів керування.
 4. Підняти `SEO`:
   * додати `<html lang="en">` та `<meta name="description" content="...">` у `web/index.html`.
 5. Дрібний фікс форми реєстрації: підставити за замовчуванням інший валідний `userId` із кінця засіданого діапазону, щоб не впиратися одразу у вже зареєстрованого після `make load` юзера.
Не чіпай файли поза `web/`. Після змін перевір `cd web && npm run build`, а також у корені `npm run format:check`, `npm run lint` і `npx tsc --noEmit`.

---

## Ітерація 4. Допрацювання за відгуком: фікс `p95`, профілювання (`make profile`), `EXPLAIN ANALYZE` та замір «Після»

- **Гілка:** `perf/lab5-profile-after-bielov`
- **Контекст:** після злиття PR #28 (бібліотека `@node-project/registration` із DI) і PR #29 (`make profile` + оптимізації БД) потрібно доповнити спеку, прибрати фолбек `p95 → p97_5`, зняти CPU/RAM-профіль, плани `EXPLAIN (ANALYZE, BUFFERS)` і контрольний замір «Після».

### 1. Оновлення специфікації до змін коду
- Додано Частину C у `ai/Bielov/speclab5.md` (точний `p95`, `make profile`, `EXPLAIN ANALYZE` із перевіркою всіх гіпотез про індекси, хостовий замір `LOAD_LABEL=after make load`). Зафіксовано окремим комітом `d8b8fff`.

### 2. Промпт на виправлення `scripts/load-test.ts`
> Онови `scripts/load-test.ts` відповідно до Частини C п. 1 `ai/Bielov/speclab5.md`:
> 1. У `extractRepeatMetrics` прибери підміну `p95 = round2(result.latency.p97_5)`. Якщо `responseTimesMs.length === 0` при `result.requests.total > 0`, кидай явну помилку замість запису `p97_5` як `p95` (якщо запитів 0 — став `0`).
> 2. Додай у `RepeatMetrics` поле `latencySamples: number` і явно зазнач у шапці Markdown-звіту (`renderMarkdownReport`), що `p50/p95/p99` обчислено точно з сирих затримок відповідей (`response` events), без фолбеку на `p97_5`.
> 3. Прожени `npm run format:check && npm run lint && npx tsc --noEmit`.

### Результат і ручна верифікація
- Правку зафіксовано на чистому дереві комітом `78cd7bd` (всі тести пройшлись).
- Виконано `make profile` на `78cd7bd` (`reports/profile/2026-12-15T15-49-01-506Z/`): зафіксовано CPU-профіль (`59.71% idle` vs `40.29%` V8 CPU: Prisma `14.72%`, GC `8.69%`, Fastify `6.55%`, app `0.73%`), RAM (`rss peak 126.89 MiB`, `heapUsed 26.63 MiB`), `ELU avg/peak = 0.8139 / 0.9999` і 4 плани `EXPLAIN`.
- Додатково знято 2 плани `EXPLAIN (ANALYZE, BUFFERS)` для таблиці `registrations`: підтверджено `Seq Scan` за `user_id` (`12 613` відкинутих рядків, `2.204 ms`) і спростовано потребу в окремому індексі за `tournament_id` (`Index Scan`, `0.231 ms`).
- Виконано хостовий замір `make seed-load && LOAD_LABEL=after make load` на `78cd7bd` (`reports/load/after-78cd7bd.md`, `GET /version` → `78cd7bd`, `0` помилок): `user-stats` прискорився в 3× (`p95 49.84 → 16.94 ms`), `mixed-workload` `-34.5%` (`p95 stdev 14.80 → 2.06 ms`), `tournaments-list` лишився найповільнішим (`85.81 ms`) через відсутність пагінації.

### Результат і ручна верифікація
* PNG-банер замінено на векторний SVG із фіксованими розмірами, додано пагінацію каталогу та матчів (`Page 1 of 9`), фільтри статусів, `React.lazy` для `AnalyticsPanel`, WCAG-контраст, `<meta name="description">`, дефолтного гравця `#2000` і кнопку `Next Player`.
* Повторний замір Lighthouse на `vite preview` (Incognito) підтвердив покращення: **`Performance 100`**, **`Accessibility 100`**, **`Best Practices 100`**, **`SEO 92`**, **`web-vitals` `CLS = 0.0006 (good)`**.
* Кореневі перевірки `format:check`, `lint`, `tsc --noEmit` залишилися зеленими.