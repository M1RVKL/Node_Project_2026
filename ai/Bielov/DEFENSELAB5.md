# DEFENSE — Завдання 5: Навантажувальне тестування, аудит боттлнеків та оптимізація SPA (Трек 1)

**1. Що я просив у AI.** Реалізувати детермінований сидер БД на ~90 000 рядків і навантажувальні сценарії на `autocannon` з фіксацією перцентилів і розкиду, а далі створити мінімальний React SPA у `web/` та оптимізувати його за результатами базового аудиту Lighthouse і `web-vitals`. Після мерджу PR #28 (бібліотека з DI) і PR #29 (`make profile` + індекси БД) додав у спеку й виконав фікс точного `p95`, профілювання, плани `EXPLAIN (ANALYZE, BUFFERS)` та контрольний замір «Після». Промпти: `ai/Bielov/lab5prompts.md`, специфікація: `ai/Bielov/speclab5.md`.

**2. Топ-3 розбіжності, які я знайшов і виправив** (`speclab5.md` ↔ вихід AI):

| # | Що було не так (проти якого пункту spec) | Мій слід (промпт / фідбек / дод. spec) | Виправлення (коміт) | (Цей раз таблиця стосується лише частини виправлень)
| - | ---------------------------------------- | -------------------------------------- | ------------------- |
| 1 | У `scripts/load-test.ts` за відсутності сирих затримок відповідей у поле `p95` тихо записувався `result.latency.p97_5` (проти Частини A п. 2 та Частини C п. 1 `speclab5.md` — звіт має містити точний `p95`). | `ai/Bielov/speclab5.md` (`d8b8fff`) · `ai/Bielov/lab5prompts.md` (Ітерація 4) | `78cd7bd` |
| 2 | Попередні висновки про потрібні індекси робилися за `prisma/schema.prisma`, а `make profile` знімав лише 4 плани без таблиці `registrations` (проти Частини C п. 3 `speclab5.md`). Дозняті `EXPLAIN (ANALYZE, BUFFERS)` підтвердили потребу в індексі `registrations(user_id)` (`Seq Scan`, `12 613` відкинутих рядків, `2.204 ms`) і спростували потребу в окремому індексі `registrations(tournament_id)` (вже працює `Index Scan`, `0.231 ms`). | `ai/Bielov/speclab5.md` (`d8b8fff`) · `reports/profile/2026-12-15T15-49-01-506Z/database/*.txt` | `a9059b7` |
| 3 | У першій версії захисту розкид `mixed-workload` (`65.86–93.15 ms`, `stdev 14.80 ms`) було помилково пояснено «10% записів», хоча всі 3 повтори мали однаковий мікс запитів (проти Частини C п. 2 і 4 `speclab5.md`). Профіль і повторний прогін на `78cd7bd` показали реальні причини (паузи GC `8.69%`, затримка event loop до `474.74 ms`, неіндексовані скани й синхронне логування); після PR #29 `p95 stdev` впав у 7 разів — до `2.06 ms`. | `ai/Bielov/lab5prompts.md` (Ітерація 4) · `reports/load/after-78cd7bd.md` · `reports/profile/2026-12-15T15-49-01-506Z/report.md` | `a9059b7` |

**3. Ключове рішення:** визначити модуль **`registration`** головним боттлнеком і кандидатом №1 для винесення в окрему бібліотеку з DI (Трек 3) та оптимізації БД (Трек 2), а фронтенд `web/` ізолювати в окремому Vite-пакеті з proxy `/api` — чому: на базовій лінії (`reports/load/baseline-703a4f3.md`) і навіть після заміни `_count` на `current_players` у PR #29 (`reports/load/after-78cd7bd.md`) саме `GET /tournaments` залишається найповільнішим ізольованим роутом на хості (`p95 = 90.86 → 85.81 ms`, `340.50 → 380.60 RPS`), хоча його SQL виконується за `0.403 ms`. Профіль `.cpuprofile` підтверджує: `59.71%` часу Node чекає I/O, а з `40.29%` активного V8 CPU левову частку займають парсинг Prisma (`14.72%`), GC (`8.69%`) і JSON-серіалізація Fastify (`6.55%`) на непагінованих 300 записах (код застосунку `app` — лише `0.73%`). Окремо `EXPLAIN ANALYZE` виявив не закритий індекс `registrations(user_id)` у `GET /users/:id/stats` (`Seq Scan`, просадка `user-stats` до `1014.34 ms` при ліміті `0.25 CPU` Postgres). Ізоляція `web/` через proxy та `eslint.config.mjs` дозволила провести реальний Lighthouse-аудит без змін у `src/` і без зламу бекенд-CI (`ai/Bielov/speclab5.md`).

**4. Перевірка:**

- **Відтворюваний навантажувальний прогін (`STORAGE_MODE=prisma node dist/index.js` + `make seed-load` + `make load`):**
  - зафіксована версія: **`703a4f3`** (`git-fallback`, оскільки ендпойнт `/version` із Лаб 4 ще не змерджений у `main`);
  - обсяг детермінованих даних: **91 300 рядків** (`2 000` users, `300` tournaments, `~12 000` registrations, `~25 000` matches, `~50 000` match_sets);
  - режим: прогрів `3s`, далі `3 × 10s` при `20` з'єднаннях; на всіх 12 прогонах `0` помилок, `0` таймаутів, `0` відповідей поза `2xx`;
  - результати базової лінії (`reports/load/baseline-703a4f3.md`):

| Сценарій | Медіана `p50` (ms) | Медіана `p95` (ms) | Медіана `p99` (ms) | Медіана `RPS` | Розкид `p95` (min–max, ms) |
| --- | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 55.53 | **90.86** | 106.81 | **340.50** | 89.39–91.31 |
| `mixed-workload` | 48.09 | **89.42** | **117.78** | **384.10** | 65.86–93.15 |
| `bracket-read` | 44.49 | 63.39 | 75.93 | 430.60 | 63.27–66.44 |
| `user-stats` | 37.73 | 49.84 | 58.89 | 518.50 | 47.38–51.32 |

- **Профайлінг під навантаженням (`make profile` на чистому SHA `78cd7bd`, `/version` → `78cd7bd`):**
  - сирі артефакти збережено в `reports/profile/2026-12-15T15-49-01-506Z/` (`report.md`, `report.json`, `runtime-metrics.jsonl`, `node/*.cpuprofile`, `node/*.heapprofile`, `database/*.txt`) та `reports/load/profile-2026-12-15T15-49-01-506Z-78cd7bd.md`;
  - **CPU vs очікування (PID 1 Fastify, `CPU.20261215.155103.1.0.001.cpuprofile`, 63 398 семплів):** `59.71%` (`idle`, очікування БД/I/O та query engine) vs `40.29%` активного V8 CPU (`@prisma/client` `14.72%`, GC `8.69%`, Node core/native `8.58%`, Fastify `6.55%`, інші ліби `1.02%`, код застосунку `0.73%`);
  - **Event Loop і RAM (`runtime-metrics.jsonl`, 123 семпли, 131.78 с, ліміт `0.75 CPU` app / `0.25 CPU` Postgres):** `ELU avg = 0.8139`, `ELU peak = 0.9999`, піковий 1s `eventLoopDelayP95 = 474.74 ms`; RAM стабільна без витоків — пік `rss = 126.89 MiB`, `heapUsed = 26.63 MiB`, `heapTotal = 32.20 MiB`, `external = 2.73 MiB`.

- **Плани `EXPLAIN (ANALYZE, BUFFERS)` (`reports/profile/2026-12-15T15-49-01-506Z/database/`):**

| План | Основні вузли | Рядки | `Buffers` | `Execution Time` | Висновок |
| --- | --- | ---: | --- | ---: | --- |
| `tournaments-list.txt` | `Seq Scan on tournaments` + `Sort (created_at DESC)` | 300 | `shared hit=5` | `0.403 ms` | Після заміни `_count` → `current_players` SQL швидкий; гальмо — відсутність пагінації й серіалізація 300 рядків. |
| `bracket-read.txt` | `Index Scan (matches_tournament_id_round_id_idx)` + 2× `Hash Join (users)` + `Sort` | 102 | `shared hit=82` | `2.881 ms` | Індекс на `matches` працює (`0.080 ms`); основний час — два `Hash Join` по 2 000 юзерів. |
| `user-stats-player1/2-matches.txt` | `Bitmap Index Scan (matches_player1/2_id_status_idx)` | 15 / 13 | `shared hit=17 / 15` | `0.207 / 0.107 ms` | Індекси з PR #29 прибрали `Seq Scan` по `matches`. |
| `user-stats-registrations-count.txt` | **`Seq Scan on registrations`** (`Rows Removed: 12 613`) | 58 → 1 | `shared hit=245` | `2.204 ms` | **Індекс `registrations(user_id)` справді потрібен** (під `0.25 CPU` Postgres дає `p95 = 1014.34 ms`). |
| `register-player-registrations.txt` | `Index Scan (registrations_tournament_id_user_id_key)` + `Sort` | 50 | `shared hit=7` | `0.231 ms` | Окремий індекс на `registrations(tournament_id)` **не потрібен**. |

- **Замір «До / Після» на хості (`make seed-load && LOAD_LABEL=after make load`, `703a4f3` → `78cd7bd`, `/version` → `78cd7bd`, `0` помилок, точний `p95` без фолбеку на `p97_5`, `reports/load/after-78cd7bd.md`):**

| Сценарій | `p95` До (ms) | `p95` Після (ms) | Зміна `p95` | `p95` min–max Після (stdev) | `RPS` До | `RPS` Після | Зміна `RPS` |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: |
| `tournaments-list` | 90.86 | **85.81** | `-5.6%` | `85.02–87.10` (`1.05`) | 340.50 | **380.60** | `+11.8%` |
| `bracket-read` | 63.39 | **60.77** | `-4.1%` | `60.53–61.97` (`0.77`) | 430.60 | **471.30** | `+9.5%` |
| `user-stats` | 49.84 | **16.94** | **`-66.0%`** | `16.74–17.79` (`0.56`) | 518.50 | **1556.10** | **`+200.1%`** |
| `mixed-workload` | 89.42 | **58.57** | **`-34.5%`** | `58.49–62.10` (`2.06`) | 384.10 | **562.55** | **`+46.5%`** |
(не дивлячись на промпт у спеці, цю таблицю звів не antigravity)

- **Відтворюваний аудит фронтенду (`cd web && npm run build && npm run preview` → Chrome Incognito DevTools Lighthouse + `web-vitals`):**

| Метрика | До (`before`) | Після (`after`) |
| --- | ---: | ---: |
| Performance | 92 | **100** |
| Accessibility | 87 | **100** |
| Best Practices | 100 | **100** |
| SEO | 83 | **92** |
| `web-vitals` CLS | 0.1745 | **0.0006** |
| DOM-вузлів (Lighthouse JSON) | `5 089` | **`352`** |

- **Узгодженість із бекенд-CI:** `npm run format:check`, `npm run lint`, `npx tsc --noEmit`, `cd web && npm run build` і набір тестів CI проходять без помилок (гілки `Bielov-lab5` → `4be0929`, `feat/lab5-web-bielov` → `2f940a4`).