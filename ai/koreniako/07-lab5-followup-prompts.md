# AI session log — Lab 5 Track 2 follow-up (`fix/lab5-track2-followup`)

- **Інструмент / модель:** Antigravity
- **Коміт із технічними змінами:** `<4b25bd8>` (`Co-Authored-By: Antigravity <noreply@google.com>`)

## Промпт для Antigravity

<Ти працюєш у репозиторії `M1RVKL/Node_Project_2026` (локальний шлях `C:\Users\antoh\Node_Project_2026`, оболонка PowerShell). Потрібно виконати технічні доопрацювання для follow-up PR по Лабораторній роботі 5 (Track 2) після другого відгуку викладача.

### Жорсткі обмеження (не порушувати)
- **НЕ редагуй і НЕ коміть** `ai/koreniako/DEFENSELAB5.md` — його я переписую повністю власноруч.
- **НЕ змінюй** код у `src/` (бізнес-логіку та `src/profiling/runtimeMetrics.ts` залишаємо незмінними, щоб зберегти коректне порівняння саме між `be0497e` і `b1d43eb`).
- **НЕ переписуй історію `main`** (жодних rebase/amend/force-push для `5a5ba39`, `0d964d3`, `c36956e`).
- **НЕ вигадуй** AI-промпти, цифри чи результати тестів.
- **НЕ роби `git commit`, `git push` і не створюй PR** — зупинись після перевірок і покажи `git status`, `git diff --stat` та готові команди для коміту (з `Co-Authored-By:` трейлером).
- **НЕ видаляй** і не стейджи старі сторонні таймстемпні папки в `reports/` — оновлюй лише цільові артефакти `before/`, `after/`, `profile-before-be0497e.*`, `profile-after-b1d43eb.*` і `TRACK2_REPORT.md`.

### Крок 1. Гілка й перевірка стартового стану
1. Перевір `git status` і `git branch -a`. Переконайся, що ми на актуальному `main`, і створи нову гілку `fix/lab5-track2-followup` (якщо її ще немає).
2. Якщо в корені лишився тимчасовий файл `lab5-bundle.txt`, видали його.
3. Перевір `git show be0497e:src/index.ts` і `git show b1d43eb:src/index.ts`: підтвердь, що `b1d43eb` викликає `startRuntimeMetrics(process.env.PROFILE_METRICS_PATH)`, а при порожньому `PROFILE_METRICS_PATH` вбудований колектор не запускається (у `src/profiling/runtimeMetrics.ts` є `if (!outputPath) return async () => {};`). Якщо на `b1d43eb` щось відрізняється — зупинись і повідом.
4. Перевір доступність Docker Engine (`docker info`).

### Крок 2. Уніфікація колектора runtime-метрик (3 файли + 1 дрібна правка spec)
Обидва прогони (`be0497e` і `b1d43eb`) мають збирати runtime-метрики **одним і тим самим** зовнішнім буферизованим колектором `scripts/externalRuntimeMetrics.cjs`, без щосекундного запису на диск через `runtimeMetrics.ts`.

1. **`docker-compose.profile.yml`** — у `services.app.environment` заміни змінні так, щоб:
   - `PROFILE_METRICS_PATH: ${PROFILE_INTERNAL_METRICS_PATH:-}`
   - `PROFILE_EXTERNAL_METRICS_PATH: /app/reports/profile/runtime-metrics.jsonl`
   - `PROFILE_EXTERNAL_METRICS: ${PROFILE_EXTERNAL_METRICS:-1}`
   - `NODE_OPTIONS` залиш із `${PROFILE_NODE_PRELOAD:-} --cpu-prof --cpu-prof-dir=/app/reports/profile/node --heap-prof --heap-prof-dir=/app/reports/profile/node`.
2. **`scripts/externalRuntimeMetrics.cjs`** — зміни отримання `outputPath` на:
   ```js
   const outputPath =
     process.env.PROFILE_EXTERNAL_METRICS_PATH ||
     process.env.PROFILE_METRICS_PATH;
scripts/profile.ts — внеси 4 точкові зміни:

Додай collector?: string; в інтерфейс ProfileReport["runtime"].

Прибери гілку const useExternalMetrics = !existsSync(...) і завжди передавай у composeEnv:

TypeScript
PROFILE_INTERNAL_METRICS_PATH: "",
PROFILE_EXTERNAL_METRICS: "1",
PROFILE_NODE_PRELOAD:
  "--require /app/profiling-preload/externalRuntimeMetrics.cjs",
Після читання runtime-metrics.jsonl прочитай поле collector із runtime-metrics.jsonl.meta.json і збережи в report.runtime.collector. В attachComparison() відхиляй порівняння, якщо (prior.runtime.collector ?? "unknown") !== (report.runtime.collector ?? "unknown"). У renderReport() у розділ ## Runtime summary додай рядок - Collector: ${report.runtime.collector ?? "not recorded"}..

У report.database.optimizations виправ неточність: заміни stdout writev overhead на stdout writeString overhead (оскільки writev у CPU-профілі належить HTTP Socket._writev, а не pino/SonicBoom).

specs/lab-5-track-2-profile-spec.md — лише одна дрібна правка в §3.1: заміни I/O wait на Event Loop idle proxy (прямий I/O wait у Node.js недоступний). Збережи кодування UTF-8 без BOM і не змінюй решту документа.

Перевір docker compose -p node_project_2026_profile -f docker-compose.yml -f docker-compose.profile.yml config (з порожнім PROFILE_INTERNAL_METRICS_PATH), щоб упевнитись, що PROFILE_METRICS_PATH резолвиться як порожній рядок.

Крок 3. Повторні чисті заміри before (be0497e) та after (b1d43eb)
Прибери старі файли в reports/profile/before і reports/profile/after (щоб не перемішалися старі .cpuprofile/.heapprofile).

Перевір git worktree list, за потреби створи ізольовані чисті worktree:

git worktree add ../wt-before be0497e

git worktree add ../wt-after b1d43eb

Запусти спочатку before, потім after (у хронологічному порядку):

$env:PROFILE_LABEL = "before"; $env:PROFILE_TARGET_DIR = (Resolve-Path ../wt-before).Path; node --experimental-strip-types scripts/profile.ts

$env:PROFILE_LABEL = "after"; $env:PROFILE_TARGET_DIR = (Resolve-Path ../wt-after).Path; node --experimental-strip-types scripts/profile.ts

Обов'язкові перевірки після завершення обох прогонів:

В обох report.json: workingTreeClean: true, GET /version збігається (be0497e і b1d43eb), 0 помилок, 0 таймаутів, 0 non-2xx.

В обох report.json і runtime-metrics.jsonl.meta.json: однаковий collector (external-preload (scripts/externalRuntimeMetrics.cjs, buffered flush on exit)).

У reports/profile/after/cpu-analysis.md переконайся, що немає фреймів runtimeMetrics.ts / щосекундного запису appendFile (вбудований колектор реально не запускався).

У reports/profile/after/report.md сформувалася таблиця порівняння before vs after.

Видали тимчасові worktree (git worktree remove ../wt-before, git worktree remove ../wt-after).

Перевір, чи не залишилися зайві/перейменовані .cpuprofile у reports/profile/before/cpu чи after/cpu (має бути лише один свіжий комплект на кожен прогін).

Крок 4. Оновлення reports/profile/TRACK2_REPORT.md
Онови reports/profile/TRACK2_REPORT.md суворо за новими сирими артефактами:

Онови всі числа, назви файлів .cpuprofile, кількість семплів і пояснення в §1, §2, §3, §4, §5 і §6 так, щоб кожне число на 100% збігалося з новими before/report.json, after/report.json, cpu-analysis.md, database/*.txt і reports/load/profile-before-be0497e.json, profile-after-b1d43eb.json.

У §1 і §2 чітко вкажи, що обидва прогони тепер використовували однаковий зовнішній буферизований колектор scripts/externalRuntimeMetrics.cjs.

У §2 та §5 прибери згадки про runtimeMetrics.ts / mkdir / openFileHandle (~2.04% CPU) — пояснюй нову поведінку eventLoopDelayP95PeakMs і mixed-workload лише тим, що реально видно в нових CPU/runtime-профілях та повторах load-тесту. Чесно вказуй, якщо якась метрика (зокрема p95 у mixed-workload чи eventLoopDelayP95PeakMs) погіршилась, і наведи значення p95 по всіх 3 повторах.

У §6, пункт 4 обов'язково виправ помилкове твердження, що register «розхитував mixed-workload» на хостовій базовій лінії (reports/load/baseline-703a4f3.md). Сформулюй коректно: за перевіркою команди 15.12 розкид 65.86–93.15 ms у mixed-workload на хості був варіативністю між повторами, а не наслідком операцій запису (register).

Збережи атрибуцію Lighthouse (reports/lighthouse/before.html, after.html — Track 1, 2f940a4) і застереження щодо eventLoopIdleProxy та eventLoopDelayP95PeakMs.

Крок 5. Прогін усіх перевірок і тестів
Запусти та зафіксуй точні результати й кількість тестів:

npm run format:check (якщо форматування впаде лише на змінених файлах — виправ через Prettier на цих файлах і повтори format:check)

npm run lint

npx tsc --noEmit

npm run build

npm run test:unit

npm run test:integration

npm run test:e2e

Якщо для test:integration або test:e2e потрібна локальна тестова БД / env — перевір і запусти коректно; якщо щось не запуститься, не вигадуй результат, а чесно напиши причину.

Крок 6. Підготовка до коміту й фінальний звіт
Перевір git status, git diff --stat і переконайся, що ai/koreniako/DEFENSELAB5.md не змінювався, секретів або .env немає, тимчасових файлів (lab5-bundle.txt, worktree) не залишилось.

Перелічи точні файли доказової бази під reports/ (які в .gitignore і потребують git add -f).

Видай наприкінці компактну зведену картку з усіма новими цифрами (щоб я використав її у власноруч написаному DEFENSELAB5.md):

SHA, sourceDigest, collector, кількість runtime-семплів для before і after;

ELU (avg/peak), idle proxy, eventLoopDelayP95PeakMs, peak RSS/heapUsed/heapTotal/external;

CPU-профіль (PID 1): тривалість, семпли, idle/active, GC, app code, Fastify serialize, logging (pino/sonic-boom/shared/logger), HTTP socket I/O (без логування);

EXPLAIN (tournaments-list, bracket-read, user-stats p1/p2) — час і shared hit до/після;

Load-test (tournaments-list, bracket-read, user-stats, mixed-workload): медіани p50, p95, розмах/значення p95 по всіх 3 повторах, RPS, відсотки змін, errors/timeouts/non-2xx;

Актуальний рейтинг 3 найслабших модулів у Docker;

Точні результати й кількість тестів (unit, integration, e2e) і статус усіх перевірок.

Дай готову команду git add (+ git add -f для потрібних артефактів reports/) та приклад Conventional Commit повідомлення з трейлером Co-Authored-By: для цих змін.>

## Відповідь Antigravity

<Ran audit git status, diff stat, and report files
Analyzed .gitignore:L1-152
Ran verify full git diff stat and untouched constraints

Усі технічні доопрацювання для follow-up PR (Lab 5, Track 2) виконано на новій гілці `fix/lab5-track2-followup`. Жодні коміти, `git push` або PR не створювалися; [DEFENSELAB5.md](file:///C:/Users/antoh/Node_Project_2026/ai/koreniako/DEFENSELAB5.md) і код у `src/` залишилися без змін.

---

### Що виконано

1. **Гілка та стартові перевірки:**
   - Видалено тимчасовий `lab5-bundle.txt`, створено гілку `fix/lab5-track2-followup` від `main`.
   - Підтверджено: `be0497e:src/index.ts` не викликає `startRuntimeMetrics`, `b1d43eb:src/index.ts` передає `process.env.PROFILE_METRICS_PATH`, а `b1d43eb:src/profiling/runtimeMetrics.ts` повертає no-op за порожнього `outputPath`.
   - Docker Engine `29.4.3` (Docker Compose `v5.1.3`) доступний.
2. **Уніфікація колектора та правка специфікації:**
   - [docker-compose.profile.yml](file:///C:/Users/antoh/Node_Project_2026/docker-compose.profile.yml): додано `PROFILE_METRICS_PATH: ${PROFILE_INTERNAL_METRICS_PATH:-}`, `PROFILE_EXTERNAL_METRICS_PATH: /app/reports/profile/runtime-metrics.jsonl`, `PROFILE_EXTERNAL_METRICS: ${PROFILE_EXTERNAL_METRICS:-1}`; перевірено через `docker compose ... config`, що `PROFILE_METRICS_PATH` резолвиться як `""`.
   - [externalRuntimeMetrics.cjs](file:///C:/Users/antoh/Node_Project_2026/scripts/externalRuntimeMetrics.cjs): `outputPath` береться з `PROFILE_EXTERNAL_METRICS_PATH || PROFILE_METRICS_PATH`.
   - [profile.ts](file:///C:/Users/antoh/Node_Project_2026/scripts/profile.ts): додано `collector?: string`, прибрано гілку `useExternalMetrics`, додано зчитування `collector` із `runtime-metrics.jsonl.meta.json`, перевірку збігу колектора в `attachComparison()`, рядок `- Collector: ...` у `renderReport()`, виправлено `stdout writev overhead` → `stdout writeString overhead`.
   - [lab-5-track-2-profile-spec.md](file:///C:/Users/antoh/Node_Project_2026/specs/lab-5-track-2-profile-spec.md#L19): у §3.1 замінено `I/O wait` на `Event Loop idle proxy (прямий I/O wait у Node.js недоступний)` (UTF-8 без BOM).
3. **Повторні чисті заміри (`before` `be0497e` → `after` `b1d43eb`):**
   - Виконано на ізольованих чистих git worktree (`git -c core.autocrlf=false worktree add` для коректного LF у `docker-entrypoint.sh`), після завершення worktree видалено.
   - Обидва прогони мають `workingTreeClean: true`, збіг `GET /version`, однаковий колектор `external-preload (scripts/externalRuntimeMetrics.cjs, buffered flush on exit)`, `0` помилок / таймаутів / non-2xx.
   - У [after/cpu-analysis.md](file:///C:/Users/antoh/Node_Project_2026/reports/profile/after/cpu-analysis.md) і сирому `.cpuprofile` `PID 1` немає жодного фрейму `src/profiling/runtimeMetrics.ts` або `appendFile`.
   - У [after/report.md](file:///C:/Users/antoh/Node_Project_2026/reports/profile/after/report.md) автоматично сформовано таблицю порівняння `before` vs `after`.
4. **Оновлення звіту:**
   - [TRACK2_REPORT.md](file:///C:/Users/antoh/Node_Project_2026/reports/profile/TRACK2_REPORT.md) повністю оновлено за новими артефактами (включно з коректним формулюванням §6 п. 4 щодо хостової варіативності `mixed-workload` у `baseline-703a4f3.md`).

---

### Зведена картка нових верифікованих метрик (для `DEFENSELAB5.md`)

#### 1. Ідентифікація та runtime-колектор
| Параметр | `before` | `after` |
| --- | --- | --- |
| Git SHA (повний / `GET /version`) | `be0497ebe1104939fa1802627ecfbf8be2eefbc8` / `be0497e` | `b1d43ebecbe53fe7cd29e85b4ea0016d0e6fc7d0` / `b1d43eb` |
| `sourceDigest` | `b511b04a7ad5` | `4ec57fdad4f2` |
| `collector` | `external-preload (scripts/externalRuntimeMetrics.cjs, buffered flush on exit)` | `external-preload (scripts/externalRuntimeMetrics.cjs, buffered flush on exit)` |
| Тривалість / runtime-семпли | `140.95 s` / `127` | `132.70 s` / `125` |

#### 2. Runtime-метрики Node.js ([before/report.json](file:///C:/Users/antoh/Node_Project_2026/reports/profile/before/report.json), [after/report.json](file:///C:/Users/antoh/Node_Project_2026/reports/profile/after/report.json))
| Метрика | `before` (`be0497e`) | `after` (`b1d43eb`) | Зміна |
| --- | ---: | ---: | ---: |
| ELU (avg / peak) | `0.7598` / `0.9746` | `0.8038` / `0.9985` | `+0.0440` / `+0.0239` |
| Event Loop Idle Proxy (`1 - ELU`) | `0.2402` | `0.1962` | `-0.0440` |
| `eventLoopDelayP95PeakMs` *(макс. 1с-бакет)* | `368.84 ms` | `305.14 ms` | **`-17.3%`** |
| Peak RSS / heapUsed / heapTotal / external (MiB) | `127.00` / `26.71` / `34.70` / `2.65` | `124.25` / `26.87` / `32.20` / `2.71` | RSS `-2.75 MiB`, heapTotal `-2.50 MiB` |

#### 3. CPU-профіль (`PID 1`: [before/cpu-analysis.md](file:///C:/Users/antoh/Node_Project_2026/reports/profile/before/cpu-analysis.md), [after/cpu-analysis.md](file:///C:/Users/antoh/Node_Project_2026/reports/profile/after/cpu-analysis.md))
| Метрика | `before` (`CPU.20261217.234204.1.0.001.cpuprofile`) | `after` (`CPU.20261217.234644.1.0.001.cpuprofile`) |
| --- | ---: | ---: |
| Тривалість / семпли | `126 727.39 ms` (`126 727.23 ms` sampled) / `110 663` | `126 396.87 ms` (`126 396.42 ms` sampled) / `65 202` |
| Idle / Active CPU | `106 277.57 ms` (`83.86%`) / `20 449.66 ms` (`16.14%`) | `56 082.87 ms` (`44.37%`) / `70 313.55 ms` (`55.63%`) |
| GC | `5 222.72 ms` (`4.12%`) | `24 131.94 ms` (`19.09%`) |
| Application code (`/app/dist/*`) | `344.80 ms` (`0.27%`) | `1 592.28 ms` (`1.26%`) |
| Fastify `serialize` (`reply.js:1085`) | `2 533.09 ms` self / `2 535.28 ms` total (`2.00%`) | `6 979.60 ms` self / `6 980.68 ms` total (`5.52%`) |
| Logging (`pino`/`sonic-boom`/`shared/logger`) | `1 014.94 ms` (`0.80%` total / `4.96%` active) | `2 541.67 ms` (`2.01%` total / `3.61%` active; `-27.2%` частки active) |
| HTTP Socket I/O (без логування) | `2 593.79 ms` (`2.05%` total / `12.68%` active) | `8 190.04 ms` (`6.48%` total / `11.65%` active) |

*(Верифіковано по сирих стеках: `100%` `writeString` = `pino`/`SonicBoom` (`320.51 ms` before / `698.73 ms` after); `100%` `writev` = HTTP sockets (`566.29 ms` before / `2 133.29 ms` after), `0 ms` логування.)*

#### 4. PostgreSQL `EXPLAIN (ANALYZE, BUFFERS)`
| Запит | `before` (Execution / Planning / `shared hit`) | `after` (Execution / Planning / `shared hit`) | Зміна часу |
| --- | --- | --- | ---: |
| `tournaments-list` | `7.457 ms` / `1.321 ms` / `465` (`Seq Scan on registrations`) | `0.206 ms` / `0.417 ms` / `10` (`Seq Scan on tournaments`) | **`-97.2%`** |
| `bracket-read` | `71.944 ms` / `1.305 ms` / `1461` (`Seq Scan on matches`) | `2.376 ms` / `1.749 ms` / `144` (`Index Scan matches_tournament_id_round_id_idx`) | **`-96.7%`** |
| `user-stats` (player1) | `5.255 ms` / `0.175 ms` / `1334` (`Seq Scan on matches`) | `0.105 ms` / `0.106 ms` / `32` (`Bitmap Index Scan matches_player1_id_status_idx`) | **`-98.0%`** |
| `user-stats` (player2) | `5.206 ms` / `0.083 ms` / `1334` (`Seq Scan on matches`) | `0.080 ms` / `0.073 ms` / `28` (`Bitmap Index Scan matches_player2_id_status_idx`) | **`-98.5%`** |

#### 5. Load-test Track 1 ([profile-before-be0497e.json](file:///C:/Users/antoh/Node_Project_2026/reports/load/profile-before-be0497e.json), [profile-after-b1d43eb.json](file:///C:/Users/antoh/Node_Project_2026/reports/load/profile-after-b1d43eb.json))
Усі 4 сценарії: **`0` errors / `0` timeouts / `0` non-2xx** (усього 2xx: `4 387` → `10 091`, **`2.30×`**).

| Сценарій | `before` медіана `p50` / `p95` (`p95` 3 повтори, ms) | `after` медіана `p50` / `p95` (`p95` 3 повтори, ms) | Зміна `p50` / `p95` | `RPS` `before → after` (зміна) |
| --- | --- | --- | ---: | ---: |
| `tournaments-list` | `327.05` / `589.30` (`589.30`, `586.29`, `592.62`) | `224.26` / `335.42` (`297.47`, `335.42`, `372.86`) | `-31.4%` / **`-43.1%`** | `57.00 → 80.41` (**`+41.1%`**) |
| `bracket-read` | `405.66` / `695.11` (`695.70`, `635.99`, `695.11`) | `304.04` / `425.06` (`494.84`, `425.06`, `372.30`) | `-25.1%` / **`-38.9%`** | `45.60 → 61.80` (**`+35.5%`**) |
| `user-stats` | `1201.74` / `1887.36` (`1698.44`, `2079.83`, `1887.36`) | `198.81` / `308.55` (`301.30`, `308.55`, `310.77`) | `-83.5%` / **`-83.7%`** | `14.40 → 96.80` (**`+572.2%`**) |
| `mixed-workload` | `602.54` / `1194.15` (`1200.82`, `1194.15`, `1103.19`) | `200.85` / `377.67` (`377.67`, `392.96`, `366.82`) | `-66.7%` / **`-68.4%`** | `29.10 → 94.30` (**`+224.1%`**) |

#### 6. Актуальний рейтинг 3 найслабших модулів у Docker (`before` `be0497e`)
1. **`users` (`GET /users/:id/stats`)** — `p95 = 1887.36 ms`, `14.40 RPS` (після оптимізації: `308.55 ms`, `96.80 RPS`).
2. **`bracket` (`GET /tournaments/:id/bracket`)** — `p95 = 695.11 ms`, `45.60 RPS` (після оптимізації: `425.06 ms`, `61.80 RPS` — №1 за `p95` у `after`).
3. **`registration` (`GET /tournaments` + `POST /tournaments/:id/register`)** — `p95 = 589.30 ms`, `57.00 RPS` (після оптимізації: `335.42 ms`, `80.41 RPS`).

#### 7. Результати перевірок і тестів (усі `PASS`)
- `npm run format:check` — **PASS** (`0`)
- `npm run lint` — **PASS** (`0`)
- `npx tsc --noEmit` — **PASS** (`0`)
- `npm run build` — **PASS** (`0`)
- `npm run test:unit` — **PASS** (**14** файлів, **123** тести)
- `npm run test:integration` *(через `npm run db:test:prepare` на ізольованій БД `tournament_test`)* — **PASS** (**4** файли, **23** тести)
- `npm run test:e2e` *(Playwright)* — **PASS** (**5** тестів)

---

### `git status` та `git diff --stat`

- **Гілка:** `fix/lab5-track2-followup`
- **Секрети / `.env` / `.env.test` / `lab5-bundle.txt` / worktree:** відсутні (`False`, єдиний worktree — основний).
- **Не змінювались:** `src/`, `ai/koreniako/DEFENSELAB5.md`, сторонні таймстемпні папки в `reports/`.

```text
 docker-compose.profile.yml                         |   5 +-
 reports/load/profile-after-b1d43eb.json            | 303 +++++++++++----------
 reports/load/profile-after-b1d43eb.md              |  51 ++--
 reports/load/profile-before-be0497e.json           | 301 ++++++++++----------
 reports/load/profile-before-be0497e.md             |  51 ++--
 reports/profile/TRACK2_REPORT.md                   |  85 +++---
 reports/profile/after/cpu-analysis.md              | 270 +++++++++---------
 .../cpu/CPU.20261215.171449.8.0.001.cpuprofile     |   1 -
 .../cpu/CPU.20261215.171452.28.0.001.cpuprofile    |   1 -
 .../cpu/CPU.20261215.171453.1.0.001.cpuprofile     |   1 -
 .../profile/after/database/bracket-read-after.txt  |  34 +--
 .../after/database/tournaments-list-after.txt      |  10 +-
 .../profile/after/database/user-stats-after.txt    |  24 +-
 .../heap/Heap.20261215.171450.8.0.002.heapprofile  |   1 -
 .../heap/Heap.20261215.171452.28.0.002.heapprofile |   1 -
 .../heap/Heap.20261215.171453.1.0.002.heapprofile  |   1 -
 reports/profile/after/report.json                  |  83 +++---
 reports/profile/after/report.md                    |  27 +-
 reports/profile/after/runtime-metrics.jsonl        | 248 ++++++++---------
 .../profile/after/runtime-metrics.jsonl.meta.json  |   1 +
 reports/profile/before/cpu-analysis.md             | 276 +++++++++----------
 .../cpu/CPU.20261215.174304.7.0.001.cpuprofile     |   1 -
 .../cpu/CPU.20261215.174309.1.0.001.cpuprofile     |   1 -
 .../cpu/CPU.20261215.174309.28.0.001.cpuprofile    |   1 -
 .../before/database/bracket-read-before.txt        |  46 ++--
 .../before/database/tournaments-list-before.txt    |  30 +-
 .../profile/before/database/user-stats-before.txt  |  16 +-
 .../heap/Heap.20261215.174304.7.0.002.heapprofile  |   1 -
 .../heap/Heap.20261215.174309.1.0.002.heapprofile  |   1 -
 .../heap/Heap.20261215.174309.28.0.002.heapprofile |   1 -
 reports/profile/before/report.json                 |  31 ++-
 reports/profile/before/report.md                   |  17 +-
 reports/profile/before/runtime-metrics.jsonl       | 256 +++++++++--------
 scripts/externalRuntimeMetrics.cjs                 |   3 +-
 scripts/profile.ts                                 |  30 +-
 specs/lab-5-track-2-profile-spec.md                |   2 +-
 36 files changed, 1127 insertions(+), 1085 deletions(-)
```

#### Нові файли доказової бази під `reports/` (ігноруються `.gitignore`, потребують `git add -f`)
- `reports/profile/before/cpu/CPU.20261217.234200.7.0.001.cpuprofile`
- `reports/profile/before/cpu/CPU.20261217.234203.27.0.001.cpuprofile`
- `reports/profile/before/cpu/CPU.20261217.234204.1.0.001.cpuprofile`
- `reports/profile/before/heap/Heap.20261217.234200.7.0.002.heapprofile`
- `reports/profile/before/heap/Heap.20261217.234203.27.0.002.heapprofile`
- `reports/profile/before/heap/Heap.20261217.234204.1.0.002.heapprofile`
- `reports/profile/after/cpu/CPU.20261217.234641.7.0.001.cpuprofile`
- `reports/profile/after/cpu/CPU.20261217.234643.27.0.001.cpuprofile`
- `reports/profile/after/cpu/CPU.20261217.234644.1.0.001.cpuprofile`
- `reports/profile/after/heap/Heap.20261217.234641.7.0.002.heapprofile`
- `reports/profile/after/heap/Heap.20261217.234643.27.0.002.heapprofile`
- `reports/profile/after/heap/Heap.20261217.234644.1.0.002.heapprofile`

---

### Готові команди для коміту (PowerShell)

```powershell
git add docker-compose.profile.yml scripts/externalRuntimeMetrics.cjs scripts/profile.ts specs/lab-5-track-2-profile-spec.md

git add -u reports/profile/TRACK2_REPORT.md reports/profile/before reports/profile/after reports/load/profile-before-be0497e.json reports/load/profile-before-be0497e.md reports/load/profile-after-b1d43eb.json reports/load/profile-after-b1d43eb.md

git add -f `
  reports/profile/before/cpu/CPU.20261217.234200.7.0.001.cpuprofile `
  reports/profile/before/cpu/CPU.20261217.234203.27.0.001.cpuprofile `
  reports/profile/before/cpu/CPU.20261217.234204.1.0.001.cpuprofile `
  reports/profile/before/heap/Heap.20261217.234200.7.0.002.heapprofile `
  reports/profile/before/heap/Heap.20261217.234203.27.0.002.heapprofile `
  reports/profile/before/heap/Heap.20261217.234204.1.0.002.heapprofile `
  reports/profile/after/cpu/CPU.20261217.234641.7.0.001.cpuprofile `
  reports/profile/after/cpu/CPU.20261217.234643.27.0.001.cpuprofile `
  reports/profile/after/cpu/CPU.20261217.234644.1.0.001.cpuprofile `
  reports/profile/after/heap/Heap.20261217.234641.7.0.002.heapprofile `
  reports/profile/after/heap/Heap.20261217.234643.27.0.002.heapprofile `
  reports/profile/after/heap/Heap.20261217.234644.1.0.002.heapprofile

git commit -m "perf(profile): unify runtime metrics collector and refresh Track 2 evidence" -m "Use the buffered external preload collector (scripts/externalRuntimeMetrics.cjs) for both be0497e and b1d43eb runs with collector parity enforcement, fix writeString/spec wording, and regenerate clean before/after CPU, heap, EXPLAIN, and load-test artifacts." -m "Co-Authored-By: Antigravity <noreply@google.com>"
```>

## Додаткова перевірка

- Окремо перевірено `git diff`, `TRACK2_REPORT.md`, `EXPLAIN`-плани, `runtime-metrics.jsonl.meta.json`, статистику `ELU` та блок `PID 1` у `cpu-analysis.md`.
- Перша спроба коміту впала на `commitlint` (`body-max-line-length`); рядки тіла коміту перенесено до ≤ 100 символів.