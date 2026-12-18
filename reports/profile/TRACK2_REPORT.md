# Lab 5 — Track 2: Profiling та оптимізація (Підсумковий звіт експерименту)

## 1. Ідентифікація версій та умови експерименту

| Параметр | Baseline (`before`) | Після екстракції та оптимізації (`after`) |
| --- | --- | --- |
| **Git SHA (повний)** | `be0497ebe1104939fa1802627ecfbf8be2eefbc8` | `b1d43ebecbe53fe7cd29e85b4ea0016d0e6fc7d0` |
| **`GET /version` (фактичний у контейнері)** | `be0497e` | `b1d43eb` |
| **Source digest (SHA-256 `src/` + `prisma/`)** | `b511b04a7ad5` | `4ec57fdad4f2` |
| **Стан робочого дерева** | Clean (`detached@be0497e`, ізольований git worktree) | Clean (`detached@b1d43eb`, ізольований git worktree) |
| **Стан кодової бази** | Останній коміт до винесення `registration` (`79bbe38`) і до оптимізацій Track 2 (`5258951`); 4 міграції БД | Містить `@node-project/registration` (Track 3 `79bbe38`) + індекси й оптимізації Track 2 (`5258951`); 5 міграцій БД |
| **Збір runtime-метрик (ELU/RAM/Delay)** | Зовнішній буферизований `--require` preload (`scripts/externalRuntimeMetrics.cjs`, `buffered flush on exit`, `PROFILE_METRICS_PATH=""`), `127` семплів | Ідентичний зовнішній буферизований `--require` preload (`scripts/externalRuntimeMetrics.cjs`, `buffered flush on exit`, `PROFILE_METRICS_PATH=""`), `125` семплів |
| **Docker / PostgreSQL** | `node:22-alpine`, `postgres:16-alpine` (ізольований volume, порт `5440`, Docker Engine `29.4.3`, Host Node `v24.21.0`) | Ідентично |
| **Ліміти ресурсів** | `0.75 CPU / 512 MiB` (app), `0.25 CPU / 512 MiB` (PostgreSQL) | Ідентично |
| **Тестові дані (Track 1 `seed-load.ts`)** | `91 300` рядків (`2000` users, `300` tournaments, `12500` registrations, `25500` matches, `51000` matchSets) | Ідентично |
| **Навантаження (Track 1 `load-test.ts`)** | Warmup `3s`, `3 × 10s @ 20 connections` (4 сценарії) | Ідентично |
| **Помилки / таймаути / non-2xx** | **`0` / `0` / `0`** | **`0` / `0` / `0`** |

Обидва прогони (`before` та `after`) використовували **один і той самий** зовнішній буферизований колектор `scripts/externalRuntimeMetrics.cjs` (`external-preload (scripts/externalRuntimeMetrics.cjs, buffered flush on exit)`), а порожній `PROFILE_METRICS_PATH` гарантував, що вбудований колектор у `b1d43eb` не активувався (підтверджено відсутністю його фреймів у `after/cpu-analysis.md` та сирому `.cpuprofile`).

---

## 2. Runtime-метрики Node.js (ELU, Event Loop Delay, RAM)

| Метрика (`runtime-metrics.jsonl`) | `before` (`be0497e`, `external-preload`) | `after` (`b1d43eb`, `external-preload`) |
| --- | ---: | ---: |
| Колектор | `scripts/externalRuntimeMetrics.cjs` (buffered) | `scripts/externalRuntimeMetrics.cjs` (buffered) |
| Тривалість / кількість семплів | `140.95 s` / `127` | `132.70 s` / `125` |
| Event Loop Utilization (avg / peak) | `0.7598` / `0.9746` | `0.8038` / `0.9985` |
| Event Loop Idle Proxy (`1 - ELU`, контекст, не I/O wait) | `0.2402` | `0.1962` |
| `eventLoopDelayP95PeakMs` *(макс. `p95` серед 1-сек. бакетів, не загальний `p95`)* | `368.84 ms` | `305.14 ms` (`-17.3%`) |
| Peak RSS / heapUsed / heapTotal / external (MiB) | `127.00` / `26.71` / `34.70` / `2.65` | `124.25` / `26.87` / `32.20` / `2.71` |

> **Пояснення змін runtime-метрик:** за уніфікованого буферизованого колектора піковий 1-секундний бакет затримки Event Loop `eventLoopDelayP95PeakMs` зменшився на `-17.3%` (`368.84 ms → 305.14 ms`), а пікові `RSS` і `heapTotal` дещо знизилися (`127.00 → 124.25 MiB` та `34.70 → 32.20 MiB`). Водночас середній та піковий ELU зросли (`0.7598 → 0.8038` і `0.9746 → 0.9985`), а `eventLoopIdleProxy` знизився (`0.2402 → 0.1962`), оскільки після усунення вузьких місць PostgreSQL сервер обробив у `2.30×` більше запитів (`10 091` проти `4 387` 2xx-відповідей) і вперся в ліміт `0.75 CPU` контейнера (вищі витрати на серіалізацію JSON, клієнт Prisma та V8 GC).

---

## 3. Аналіз CPU-профілів (`--cpu-prof`) та методологія підрахунку

Повні таблиці збережено в [before/cpu-analysis.md](before/cpu-analysis.md) та [after/cpu-analysis.md](after/cpu-analysis.md) (серверний процес `PID 1`).

### Методологія підрахунку (`src/profiling/cpuProfileAnalyzer.ts`)
- Кожному семплу `samples[i]` зіставляється інтервал `timeDeltas[i]` у мікросекундах (`totalSampledTimeMs = sum(timeDeltas) / 1000`).
- **Idle / Active CPU:** `idleTime` — сума `timeDeltas` для семплів із листком `(idle)`; `activeTime = totalSampledTime - idleTime`.
- **Self time** функції — сума `timeDeltas` лише для семплів, де ця функція є листком стека.
- **Total (inclusive) time** функції — сума `timeDeltas` для всіх семплів, у яких функція присутня в ланцюжку предків (із дедуплікацією в межах одного семпла проти подвійного підрахунку рекурсії).
- **Суворе розмежування логування та HTTP-сокетів:**
  - `loggingCost` рахує **лише** не-idle семпли, у стеку яких присутні фрейми `pino`, `sonic-boom` або `shared/logger` (підтверджено на обох нових профілях: `100%` `writeString` — `320.51 ms` у `before` і `698.73 ms` у `after` — належить `pino`/`SonicBoom`, `0 ms` сторонніх викликів).
  - `httpSocketCost` рахує **окремо** не-idle семпли, у стеку яких присутні `node:_http_*`, `node:net` або `Socket._write*` без логування (підтверджено на обох нових профілях: `100%` `writev` — `566.29 ms` у `before` і `2133.29 ms` у `after` — належить HTTP-сокетам `Socket._writev`, `0 ms` логування).

| Метрика CPU-профілю (`PID 1`) | `before` (`be0497e`) | `after` (`b1d43eb`) | Інтерпретація |
| --- | ---: | ---: | --- |
| Файл профілю | `before/cpu/CPU.20261217.234204.1.0.001.cpuprofile` | `after/cpu/CPU.20261217.234644.1.0.001.cpuprofile` | — |
| Тривалість / семпли | `126 727.39 ms` (`126 727.23 ms` sampled) / `110 663` | `126 396.87 ms` (`126 396.42 ms` sampled) / `65 202` | Співставна тривалість |
| Idle CPU | `106 277.57 ms` (`83.86%`) | `56 082.87 ms` (`44.37%`) | Після індексації БД сервер майже вдвічі менше простоює в очікуванні SQL |
| Active (non-idle) CPU | `20 449.66 ms` (`16.14%`) | `70 313.55 ms` (`55.63%`) | Навантаження змістилося з БД на Node.js CPU через `2.30×` вищий потік запитів |
| Garbage Collector | `5 222.72 ms` (`4.12%`) | `24 131.94 ms` (`19.09%`) | Зростання алокацій і пауз GC пропорційно до зростання RPS та обробки відповідей |
| Application code (`/app/dist/*`) | `344.80 ms` (`0.27%`) | `1 592.28 ms` (`1.26%`) | Власна бізнес-логіка займає лише `1.26%` загального часу |
| Fastify `serialize` (`reply.js:1085`) | `2 533.09 ms` self / `2 535.28 ms` total (`2.00%`) | `6 979.60 ms` self / `6 980.68 ms` total (`5.52%`) | Серіалізація JSON-відповідей зросла разом із кількістю оброблених запитів |
| **Logging (`pino`/`sonic-boom`/`shared/logger`, без HTTP)** | **`1 014.94 ms` (`0.80%` total / `4.96%` active)** | **`2 541.67 ms` (`2.01%` total / `3.61%` active)** | **Частка в активному CPU знизилася з `4.96%` до `3.61%` (`-27.2%` відносно); абсолютний час виріс через `2.30×` більше HTTP access-логів** |
| **HTTP Socket I/O (`node:_http_*`/`node:net`, без логування)** | **`2 593.79 ms` (`2.05%` total / `12.68%` active)** | **`8 190.04 ms` (`6.48%` total / `11.65%` active)** | Абсолютний час зростає пропорційно до зростання HTTP RPS (`4 387 → 10 091` запитів) |

---

## 4. Плани виконання PostgreSQL (`EXPLAIN (ANALYZE, BUFFERS)`)

Повні плани збережено в [before/database/](before/database/README.md) та [after/database/](after/database/README.md):

| Запит | `before` (`be0497e`, без індексів, з `_count`) | `after` (`b1d43eb`, з індексами та `current_players`) | Зміна часу / буферів |
| --- | --- | --- | --- |
| `tournaments-list` | `7.457 ms` (plan `1.321 ms`), `Seq Scan on registrations` (12 500 рядків) + `HashAggregate`, `shared hit=465` | `0.206 ms` (plan `0.417 ms`), `Seq Scan on tournaments` (300 рядків), `shared hit=10` | **`-97.2%`**, буфери `465 → 10` |
| `bracket-read` | `71.944 ms` (plan `1.305 ms`), `Seq Scan on matches` (25 398 відкинуто) + 2 `Hash Join`, `shared hit=1461` | `2.376 ms` (plan `1.749 ms`), `Index Scan using matches_tournament_id_round_id_idx` (`0.053 ms` на `matches`) + 2 `Hash Join`, `shared hit=144` | **`-96.7%`**, буфери `1461 → 144` |
| `user-stats` (player1) | `5.255 ms` (plan `0.175 ms`), `Seq Scan on matches` (25 485 відкинуто), `shared hit=1334` | `0.105 ms` (plan `0.106 ms`), `Bitmap Index Scan on matches_player1_id_status_idx`, `shared hit=32` | **`-98.0%`**, буфери `1334 → 32` |
| `user-stats` (player2) | `5.206 ms` (plan `0.083 ms`), `Seq Scan on matches` (25 487 відкинуто), `shared hit=1334` | `0.080 ms` (plan `0.073 ms`), `Bitmap Index Scan on matches_player2_id_status_idx`, `shared hit=28` | **`-98.5%`**, буфери `1334 → 28` |

---

## 5. Навантажувальне тестування Track 1 (До / Після)

Обидва прогони виконано на ідентичних умовах із **`0` помилок, `0` таймаутів і `0` non-2xx** ([profile-before-be0497e.json](../load/profile-before-be0497e.json), [profile-after-b1d43eb.json](../load/profile-after-b1d43eb.json)):

| Сценарій | `before` (`be0497e`) медіана `p50` / `p95` (`p95` по 3 повторах, ms) | `after` (`b1d43eb`) медіана `p50` / `p95` (`p95` по 3 повторах, ms) | Зміна `p95` | `before` → `after` медіана `RPS` | Зміна `RPS` | Errors / Timeouts |
| --- | --- | --- | ---: | --- | ---: | --- |
| `tournaments-list` | `327.05` / `589.30 ms` (`589.30`, `586.29`, `592.62`) | `224.26` / `335.42 ms` (`297.47`, `335.42`, `372.86`) | **`-43.1%`** | `57.00` → `80.41` | **`+41.1%`** | `0 → 0` |
| `bracket-read` | `405.66` / `695.11 ms` (`695.70`, `635.99`, `695.11`) | `304.04` / `425.06 ms` (`494.84`, `425.06`, `372.30`) | **`-38.9%`** | `45.60` → `61.80` | **`+35.5%`** | `0 → 0` |
| `user-stats` | `1201.74` / `1887.36 ms` (`1698.44`, `2079.83`, `1887.36`) | `198.81` / `308.55 ms` (`301.30`, `308.55`, `310.77`) | **`-83.7%`** | `14.40` → `96.80` | **`+572.2%`** | `0 → 0` |
| `mixed-workload` | `602.54` / `1194.15 ms` (`1200.82`, `1194.15`, `1103.19`) | `200.85` / `377.67 ms` (`377.67`, `392.96`, `366.82`) | **`-68.4%`** | `29.10` → `94.30` | **`+224.1%`** | `0 → 0` |

### Аналіз результатів load-тесту та поведінки `mixed-workload`
- **Покращення в усіх 4 сценаріях:** після уніфікації колектора (`scripts/externalRuntimeMetrics.cjs` для обох прогонів) в усіх чотирьох сценаріях — включно з `mixed-workload` — одночасно покращилися `p50`, `p95` і `RPS` без жодної помилки, таймауту або non-2xx.
- **Стійкість `mixed-workload`:** медіанна затримка `p50` знизилася на `-66.7%` (`602.54 → 200.85 ms`), хвостова `p95` — на `-68.4%` (`1194.15 → 377.67 ms`, низький розкид між повторами: `377.67`, `392.96`, `366.82 ms`, `stdev = 13.13 ms`), а `RPS` виріс на `+224.1%` (`29.10 → 94.30`).
- **Поточне обмеження після оптимізацій БД:** у `after` основна частка активного CPU змістилася на V8 Garbage Collector (`19.09%` загального часу), клієнт Prisma (`Te` `6.65%`, `parseEngineResponse` `2.42%`) та Fastify JSON `serialize` (`5.52%`) при `0.75 CPU` контейнера (піковий `ELU = 0.9985`). Через це у `tournaments-list` і `bracket-read` зберігається помірна варіативність `p95` між повторами (`297.47–372.86 ms` та `372.30–494.84 ms`); подальший резерв — пагінація `GET /tournaments` та зниження обсягу алокацій у JSON-серіалізації.

---

## 6. Рейтинг вузьких місць та зв'язок із вибором `registration` для Track 3

За результатами чистого baseline-прогону `before` (`be0497e`) у Docker (`0.75 CPU` app / `0.25 CPU` PostgreSQL) 3 найслабші модулі:

1. **`users` (`GET /users/:id/stats`)** — №1 за HTTP-латентністю у `before` (`p95 = 1887.36 ms`, `p50 = 1201.74 ms`, `14.40 RPS`; два `Seq Scan` по `matches`, по `1334` буферів кожен). Після додавання індексів: `p95 = 308.55 ms` (`-83.7%`), `96.80 RPS` (`+572.2%`).
2. **`bracket` (`GET /tournaments/:id/bracket`)** — №2 (`p95 = 695.11 ms`, `p50 = 405.66 ms`, `45.60 RPS`; `Seq Scan` по `matches` + 2 `Hash Join`, `shared hit=1461`, `71.944 ms` SQL). Після індексу `matches(tournament_id, round, id)`: `p95 = 425.06 ms` (`-38.9%`), `61.80 RPS` (`+35.5%`), залишається найбільш ресурсоємним read-ендпоінтом за `p95` у `after`.
3. **`registration` (`GET /tournaments` + `POST /tournaments/:id/register`)** — №3 (`p95 = 589.30 ms`, `p50 = 327.05 ms`, `57.00 RPS`; `Seq Scan` по `registrations` + `HashAggregate`, `shared hit=465`, `7.457 ms` SQL). Після читання `current_players`: `p95 = 335.42 ms` (`-43.1%`), `80.41 RPS` (`+41.1%`).
4. **Зв'язок із Track 3:** на необмеженому хості Track 1 (`reports/load/baseline-703a4f3.md`) саме `tournaments-list` (`registration`) мав найгірший `p95` (`90.86 ms`, `340.50 RPS`), а за перевіркою команди 15.12 розкид `65.86–93.15 ms` у `mixed-workload` на хості був варіативністю між повторами, а не наслідком операцій запису (`register`). На основі цих даних і меж домену команда винесла `registration` у `@node-project/registration` (`79bbe38`). У Docker із `0.25 CPU` для PostgreSQL сканування `matches` вийшло на перше місце, тож Track 2 оптимізував усі три модулі без порушення меж пакету Track 3.

---

## 7. Frontend (атрибуція) та обмеження

- Lighthouse-звіти [before.html](../lighthouse/before.html) (`Performance: 92`, `Accessibility: 87`, `Best Practices: 100`, `SEO: 83`, `CLS: 0.174`) та [after.html](../lighthouse/after.html) (`Performance: 100`, `Accessibility: 100`, `Best Practices: 100`, `SEO: 92`, `CLS: 0.001`) створено **Track 1** (`2f940a4`); Track 2 лише верифікує та підключає ці артефакти без заявлення самостійного запуску Chrome Lighthouse.
- Node.js не надає прямого лічильника системного `iowait`; `eventLoopIdleProxy` є лише контекстним показником.
- `eventLoopDelayP95PeakMs` — це максимум `p95` серед окремих 1-секундних інтервалів, а не загальний `p95` тесту.
