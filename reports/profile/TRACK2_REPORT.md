# Lab 5 — Track 2: Profiling та оптимізація (Підсумковий звіт експерименту)

## 1. Ідентифікація версій та умови експерименту

| Параметр | Baseline (`before`) | Після екстракції та оптимізації (`after`) |
| --- | --- | --- |
| **Git SHA (повний)** | `be0497ebe1104939fa1802627ecfbf8be2eefbc8` | `b1d43ebecbe53fe7cd29e85b4ea0016d0e6fc7d0` |
| **`GET /version` (фактичний у контейнері)** | `be0497e` | `b1d43eb` |
| **Source digest (SHA-256 `src/` + `prisma/`)** | `b511b04a7ad5` | `4ec57fdad4f2` |
| **Стан робочого дерева** | Clean (`detached@be0497e`, ізольований git worktree) | Clean (`detached@b1d43eb`, ізольований git worktree) |
| **Стан кодової бази** | Останній коміт до винесення `registration` (`79bbe38`) і до оптимізацій Track 2 (`5258951`); 4 міграції БД | Містить `@node-project/registration` (Track 3 `79bbe38`) + індекси й оптимізації Track 2 (`5258951`); 5 міграцій БД |
| **Збір runtime-метрик (ELU/RAM/Delay)** | Зовнішній буферизований `--require` preload (`scripts/externalRuntimeMetrics.cjs`, **0 змін у коді `be0497e`**), `129` семплів | Вбудований `src/profiling/runtimeMetrics.ts`, `123` семпли |
| **Docker / PostgreSQL** | `node:22-alpine`, `postgres:16-alpine` (ізольований volume, порт `5440`) | Ідентично |
| **Ліміти ресурсів** | `0.75 CPU / 512 MiB` (app), `0.25 CPU / 512 MiB` (PostgreSQL) | Ідентично |
| **Тестові дані (Track 1 `seed-load.ts`)** | `91 300` рядків (`2000` users, `300` tournaments, `12500` registrations, `25500` matches, `51000` matchSets) | Ідентично |
| **Навантаження (Track 1 `load-test.ts`)** | Warmup `3s`, `3 × 10s @ 20 connections` (4 сценарії) | Ідентично |
| **Помилки / таймаути / non-2xx** | **`0` / `0` / `0`** | **`0` / `0` / `0`** |

---

## 2. Runtime-метрики Node.js (ELU, Event Loop Delay, RAM)

| Метрика (`runtime-metrics.jsonl`) | `before` (`be0497e`, зовнішній колектор) | `after` (`b1d43eb`, вбудований колектор) |
| --- | ---: | ---: |
| Тривалість / кількість семплів | `141.95 s` / `129` | `141.18 s` / `123` |
| Event Loop Utilization (avg / peak) | `0.7367` / `1.0000` | `0.7422` / `1.0000` |
| Event Loop Idle Proxy (`1 - ELU`, контекст, не I/O wait) | `0.2633` | `0.2578` |
| `eventLoopDelayP95PeakMs` *(макс. `p95` серед 1-сек. бакетів, не загальний `p95`)* | `417.86 ms` | `2667.58 ms` |
| Peak RSS / heapUsed / heapTotal / external (MiB) | `121.53` / `25.53` / `31.70` / `2.64` | `120.96` / `26.43` / `31.70` / `2.70` |

> **Пояснення різниці `eventLoopDelayP95PeakMs` (`417.86 ms` → `2667.58 ms`):** у `after` через вищий RPS (`+34.9%` до `+229.9%`) зросли паузи GC (`14.28%` vs `9.96%` CPU) та додались файлові операції `runtimeMetrics.ts` (`mkdir` + `openFileHandle` ~`2.04%` CPU на Windows bind-mount), що створило короткі 1-секундні спайки затримки Event Loop у піку навантаження `mixed-workload`.

---

## 3. Аналіз CPU-профілів (`--cpu-prof`) та методологія підрахунку

Повні таблиці збережено в [before/cpu-analysis.md](before/cpu-analysis.md) та [after/cpu-analysis.md](after/cpu-analysis.md) (серверний процес `PID 1`).

### Методологія підрахунку (`src/profiling/cpuProfileAnalyzer.ts`)
- Кожному семплу `samples[i]` зіставляється інтервал `timeDeltas[i]` у мікросекундах (`totalSampledTimeMs = sum(timeDeltas) / 1000`).
- **Idle / Active CPU:** `idleTime` — сума `timeDeltas` для семплів із листком `(idle)`; `activeTime = totalSampledTime - idleTime`.
- **Self time** функції — сума `timeDeltas` лише для семплів, де ця функція є листком стека.
- **Total (inclusive) time** функції — сума `timeDeltas` для всіх семплів, у яких функція присутня в ланцюжку предків (із дедуплікацією в межах одного семпла проти подвійного підрахунку рекурсії).
- **Суворе розмежування логування та HTTP-сокетів:**
  - `loggingCost` рахує **лише** не-idle семпли, у стеку яких присутні фрейми `pino`, `sonic-boom` або `shared/logger` (підтверджено: `100%` `writeString` належить `pino`/`SonicBoom`, `0 ms` сторонніх викликів).
  - `httpSocketCost` рахує **окремо** не-idle семпли, у стеку яких присутні `node:_http_*`, `node:net` або `Socket._write*` без логування (підтверджено: `100%` `writev` належить `Socket._writev`, а не логуванню).

| Метрика CPU-профілю (`PID 1`) | `before` (`be0497e`) | `after` (`b1d43eb`) | Інтерпретація |
| --- | ---: | ---: | --- |
| Файл профілю | `before/cpu/CPU.20261215.174309.1.0.001.cpuprofile` | `after/cpu/CPU.20261215.171453.1.0.001.cpuprofile` | — |
| Тривалість / семпли | `130 943.96 ms` / `55 024` | `131 976.93 ms` / `38 538` | Співставна тривалість |
| Idle CPU | `77 807.85 ms` (`59.42%`) | `59 601.19 ms` (`45.16%`) | Після індексації БД сервер менше простоює в очікуванні SQL |
| Active (non-idle) CPU | `53 135.64 ms` (`40.58%`) | `72 375.55 ms` (`54.84%`) | Навантаження змістилося на Node.js CPU через вищий RPS |
| Garbage Collector | `13 041.17 ms` (`9.96%`) | `18 851.33 ms` (`14.28%`) | Більше алокацій при зростанні RPS |
| Application code (`/app/dist/*`) | `869.33 ms` (`0.66%`) | `1 342.66 ms` (`1.02%`) | Власна бізнес-логіка займає ~1% CPU |
| Fastify `serialize` (`reply.js:1085`) | `5 484.90 ms` (`4.19%`) | `6 661.65 ms` (`5.05%`) | Серіалізація великих JSON-відповідей |
| **Logging (`pino`/`sonic-boom`/`shared/logger`, без HTTP)** | **`7 154.55 ms` (`5.46%` total / `13.46%` active)** | **`4 809.45 ms` (`3.64%` total / `6.65%` active)** | **`-32.8%` за абсолютним часом і вдвічі менша частка активного CPU** |
| **HTTP Socket I/O (`node:_http_*`/`node:net`, без логування)** | **`10 870.98 ms` (`8.30%` total / `20.46%` active)** | **`16 869.07 ms` (`12.78%` total / `23.31%` active)** | Зростає пропорційно до зростання HTTP RPS |

---

## 4. Плани виконання PostgreSQL (`EXPLAIN (ANALYZE, BUFFERS)`)

Повні плани збережено в [before/database/](before/database/README.md) та [after/database/](after/database/README.md):

| Запит | `before` (`be0497e`, без індексів, з `_count`) | `after` (`b1d43eb`, з індексами та `current_players`) | Зміна часу / буферів |
| --- | --- | --- | --- |
| `tournaments-list` | `33.631 ms` (plan `1.705 ms`), `Seq Scan on registrations` (12 500 рядків) + `HashAggregate`, `shared hit=233` | `0.173 ms` (plan `0.340 ms`), `Seq Scan on tournaments` (300 рядків), `shared hit=10` | **-99.5%**, буфери `233 → 10` |
| `bracket-read` | `4.634 ms` (plan `1.098 ms`), `Seq Scan on matches` (25 398 відкинуто) + 2 `Hash Join`, `shared hit=732` *(холодний кеш `12-05-15`: `42.279 ms`)* | `1.575 ms` (plan `1.450 ms`), `Index Scan using matches_tournament_id_round_id_idx` (`0.050 ms` на `matches`) + 2 `Hash Join`, `shared hit=144` | **-66.0%**, буфери `732 → 144` |
| `user-stats` (player1) | `3.112 ms` (plan `0.075 ms`), `Seq Scan on matches` (25 485 відкинуто), `shared hit=667` | `0.089 ms` (plan `0.087 ms`), `Bitmap Index Scan on matches_player1_id_status_idx`, `shared hit=17` | **-97.1%**, буфери `667 → 17` |
| `user-stats` (player2) | `59.961 ms` (plan `0.056 ms`), `Seq Scan on matches` (25 487 відкинуто), `shared hit=667` | `0.063 ms` (plan `0.059 ms`), `Bitmap Index Scan on matches_player2_id_status_idx`, `shared hit=15` | **-99.9%**, буфери `667 → 15` |

---

## 5. Навантажувальне тестування Track 1 (До / Після) та чесний аналіз `mixed-workload`

Обидва прогони виконано на ідентичних умовах із **`0` помилок, `0` таймаутів і `0` non-2xx**:

| Сценарій | `before` (`be0497e`) медіана `p50` / `p95` (розмах `p95`) | `after` (`b1d43eb`) медіана `p50` / `p95` (розмах `p95`) | Зміна `p95` | `before` → `after` медіана `RPS` | Зміна `RPS` | Errors / Timeouts |
| --- | --- | --- | ---: | --- | ---: | --- |
| `tournaments-list` | `499.19` / `929.16 ms` (`777.63–1795.03`) | `297.75` / `606.97 ms` (`550.91–658.08`) | **`-34.7%`** | `36.40` → `55.30` | **`+51.9%`** | `0 → 0` |
| `bracket-read` | `610.11` / `936.31 ms` (`915.77–1226.94`) | `363.93` / `890.61 ms` (`883.66–1051.48`) | **`-4.9%`** | `31.20` → `42.10` | **`+34.9%`** | `0 → 0` |
| `user-stats` | `1298.22` / `1973.56 ms` (`1683.42–2231.11`) | `338.80` / `834.20 ms` (`716.47–1177.39`) | **`-57.7%`** | `14.70` → `48.50` | **`+229.9%`** | `0 → 0` |
| `mixed-workload` | `974.65` / `1684.86 ms` (`1319.59–1934.00`) | `421.76` / `3224.87 ms` (`960.32–3357.79`) | **`+91.4%` (регрес)** | `18.61` → `35.10` | **`+88.6%`** | `0 → 0` |

### Чесна оцінка регресу `p95` у `mixed-workload`
- **Факт:** у трьох ізольованих read-сценаріях (`tournaments-list`, `bracket-read`, `user-stats`) досягнуто одночасного покращення і `p50`, і `p95`, і `RPS`. Проте у `mixed-workload` спостерігається **розбіжність метрик**: медіанна затримка `p50` покращилася на `-56.7%` (`974.65 → 421.76 ms`), а пропускна здатність зросла на `+88.6%` (`18.61 → 35.10 RPS`), **але хвостова затримка `p95` погіршилася на `+91.4%`** (`1684.86 → 3224.87 ms`, із великим розкидом між повторами: `3357.79 ms`, `3224.87 ms`, `960.32 ms`).
- **Ймовірні причини (гіпотези, узгоджені з CPU/runtime профілем):** при майже вдвічі вищому RPS у `mixed-workload` зростає конкуренція записів `POST /tournaments/:id/register` (`SELECT ... FOR UPDATE` на одному відкритому турнірі), а також збільшуються паузи V8 GC (`14.28%` CPU проти `9.96%` у `before`) та файлові операції `runtimeMetrics.ts` на `0.75 CPU` контейнері (`eventLoopDelayP95PeakMs = 2667.58 ms`).
- **Висновок:** для `mixed-workload` **не можна заявляти безумовне покращення за всіма метриками** — покращилися пропускна здатність та типова (`p50`) затримка, але хвостова затримка (`p95`) погіршилася та потребує подальшої оптимізації (зокрема пагінації `GET /tournaments` і зниження тиску на GC/блокування).

---

## 6. Рейтинг вузьких місць та зв'язок із вибором `registration` для Track 3

1. **`users` (`GET /users/:id/stats`)** — №1 за HTTP-латентністю у `before` (`p95 = 1973.56 ms`, `14.70 RPS`, два `Seq Scan` по `matches`).
2. **`bracket` (`GET /tournaments/:id/bracket`)** — №2 (`p95 = 936.31 ms`, `31.20 RPS`, `Seq Scan` по `matches` + 2 `Hash Join`).
3. **`registration` (`GET /tournaments` + `POST /tournaments/:id/register`)** — `p95 = 929.16 ms`, `36.40 RPS`, `Seq Scan` по `registrations` (`33.631 ms` SQL) і транзакційні блокування `FOR UPDATE`.
4. **Зв'язок із Track 3:** на необмеженому хості Track 1 (`reports/load/baseline-703a4f3.md`) саме `tournaments-list` (`registration`) мав найгірший `p95` (`90.86 ms`, `340.50 RPS`), а `register` розхитував `mixed-workload`, тому команда винесла `registration` у `@node-project/registration` (`79bbe38`). У Docker із `0.25 CPU` для PostgreSQL сканування `matches` вийшло на перше місце, тож Track 2 оптимізував усі три модулі без порушення меж пакету Track 3.

---

## 7. Frontend (атрибуція) та обмеження

- Lighthouse-звіти [before.html](../lighthouse/before.html) (`Performance: 92`, `CLS: 0.174`) та [after.html](../lighthouse/after.html) (`Performance: 100`, `Accessibility: 100`, `SEO: 92`, `CLS: 0.001`) створено **Track 1** (`2f940a4`); Track 2 лише верифікує та підключає ці артефакти без заявлення самостійного запуску Chrome Lighthouse.
- Node.js не надає прямого лічильника системного `iowait`; `eventLoopIdleProxy` є лише контекстним показником.
- `eventLoopDelayP95PeakMs` — це максимум `p95` серед окремих 1-секундних інтервалів, а не загальний `p95` тесту.
