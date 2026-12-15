# DEFENSE — Lab 5, Track 2: Profiling та оптимізація

> **Примітка щодо академічної доброчесності:** цей документ містить фактичні перевірені вимірювання, посилання на сирі артефакти та Git SHA. Поля `[TODO: описати власними словами]` призначені для особистого пояснення студента перед фінальною здачею.

## 1. Ідентифікація версій (фактичні дані)

- **Автор (Track 2):** Anton Korenyako
- **Гілка:** `feat/lab-5-track-2-profiling`
- **Baseline commit (`before`, до винесення `@node-project/registration` і до оптимізацій Track 2):** `be0497ebe1104939fa1802627ecfbf8be2eefbc8`
  - `/version` SHA (фактично запущений контейнер `before`): `be0497e`
  - `sourceDigest`: `b511b04a7ad5`
- **Optimized commit (`after`, після Track 3 `79bbe38` та Track 2 `5258951`):** `b1d43ebecbe53fe7cd29e85b4ea0016d0e6fc7d0`
  - `/version` SHA (фактично запущений контейнер `after`): `b1d43eb`
  - `sourceDigest`: `4ec57fdad4f2`
- **Staging `/version` SHA (після merge PR #29):** `437ae8b`
- **Повний звіт експерименту:** `reports/profile/TRACK2_REPORT.md`
- **Сирі артефакти в Git:** `reports/profile/before/`, `reports/profile/after/`, `reports/load/profile-before-be0497e.{json,md}`, `reports/load/profile-after-b1d43eb.{json,md}`.

---

## 2. Пояснення експерименту (заповнити власними словами)

### 2.1. Чому обрано саме ці сценарії профілювання
- **Фактична основа:** 4 сценарії Track 1 (`scripts/load-test.ts`) на детермінованому наборі `91 300` рядків (`scripts/seed-load.ts`): `tournaments-list`, `bracket-read`, `user-stats`, `mixed-workload` (`3 × 10s @ 20 connections`, `3s warmup`, Docker `0.75 CPU / 512 MiB` app, `0.25 CPU / 512 MiB` PostgreSQL).
- **Особисте пояснення:** `[TODO: описати власними словами, чому команда погодила саме ці сценарії та ліміти]`

### 2.2. Що показало перше вимірювання (`before`, `be0497e`)
- **Фактичні вимірювання (`reports/profile/before/`, зовнішній буферизований колектор, `0` помилок / `0` таймаутів):**
  - `user-stats`: `p95 = 1973.56 ms`, `RPS = 14.70`, два `Seq Scan` по `matches` (`3.112 ms` + `59.961 ms`, `1334` shared hits).
  - `bracket-read`: `p95 = 936.31 ms`, `RPS = 31.20`, `Seq Scan` по `matches` (`4.634 ms` у теплому кеші / `42.279 ms` у ранньому холодному кеші `12-05-15`, `732` shared hits).
  - `tournaments-list`: `p95 = 929.16 ms`, `RPS = 36.40`, `Seq Scan` по `12 500` рядках `registrations` + `HashAggregate` (`33.631 ms`, `233` shared hits).
  - `mixed-workload`: `p95 = 1684.86 ms`, `RPS = 18.61`, `0` errors / `0` timeouts.
  - Runtime (`before/runtime-metrics.jsonl`, `129` семплів): ELU avg/peak `0.7367 / 1.0`, `eventLoopDelayP95PeakMs = 417.86 ms`, peak RSS `121.53 MiB`.
  - CPU-профіль (`before/cpu-analysis.md`): `59.42%` idle, `9.96%` GC, логування `pino`/`SonicBoom` (без HTTP-сокетів) = `7154.55 ms` (`5.46%` загального / `13.46%` активного CPU), HTTP socket I/O = `10870.98 ms` (`20.46%` активного CPU).
- **Особисте пояснення:** `[TODO: описати власними словами головні висновки з першого вимірювання]`

### 2.3. Чому було обрано відповідний модуль для екстракції та як пояснюється розбіжність
- **Фактична основа:**
  - На необмеженому хості Track 1 (`reports/load/baseline-703a4f3.md`) `tournaments-list` (`registration`) мав найвищий `p95` (`90.86 ms`, `340.50 RPS`), а `POST /tournaments/:id/register` (`FOR UPDATE`) розхитував `mixed-workload` (`p99 = 117.78 ms`). На цій підставі Track 3 виніс `registration` у `@node-project/registration` (`79bbe38`).
  - Під лімітом `0.25 CPU` PostgreSQL у Docker Track 2 виявив, що `Seq Scan` на `25 500` рядках `matches` робить `user-stats` і `bracket-read` критичнішими за HTTP-латентністю.
- **Особисте пояснення:** `[TODO: описати власними словами рішення команди щодо модуля registration та зв'язок із оптимізаціями matches]`

### 2.4. Які зміни було реалізовано в Track 2
- **Фактичний перелік змін:**
  - Міграція `prisma/migrations/20261215123000_add_match_lookup_indexes/migration.sql` (3 індекси: `matches(tournament_id, round, id)`, `matches(player1_id, status)`, `matches(player2_id, status)`).
  - `src/registration/postgres.repository.ts`: усунення `_count.registrations` у `findAll()`, читання `tournaments.current_players`.
  - `src/bracket/*` та `src/users/*`: переведення внутрішніх read-трас з `logger.info` на `logger.debug`.
  - `src/profiling/runtimeMetrics.ts`, `src/profiling/cpuProfileAnalyzer.ts`, `scripts/profile.ts`, `docker-compose.profile.yml`, ціль `make profile`.
- **Особисте пояснення:** `[TODO: описати власними словами логіку внесених змін і чому саме вони були безпечними]`

### 2.5. Що показало повторне вимірювання (`after`, `b1d43eb`)
- **Фактичні результати (`reports/profile/after/`, `0` errors / `0` timeouts):**
  - SQL (`EXPLAIN ANALYZE`): `tournaments-list` `33.631 → 0.173 ms` (-99.5%), `bracket-read` `4.634 → 1.575 ms` (-66.0%, `matches` scan `0.050 ms`), `user-stats` `3.112/59.961 → 0.089/0.063 ms` (-97.1% / -99.9%).
  - HTTP: `tournaments-list` `p95 929.16 → 606.97 ms` (-34.7%), `RPS 36.40 → 55.30` (+51.9%); `bracket-read` `p95 936.31 → 890.61 ms` (-4.9%), `RPS 31.20 → 42.10` (+34.9%); `user-stats` `p95 1973.56 → 834.20 ms` (-57.7%), `RPS 14.70 → 48.50` (+229.9%); `mixed-workload` `p50 974.65 → 421.76 ms` (-56.7%), `RPS 18.61 → 35.10` (+88.6%), **але хвостовий `p95` погіршився `1684.86 → 3224.87 ms` (+91.4%, розкид `960–3358 ms`) через GC та `FOR UPDATE` під `0.75 CPU`**.
  - Runtime (`after/runtime-metrics.jsonl`, `123` семпли): ELU avg/peak `0.7422 / 1.0`, `eventLoopDelayP95PeakMs = 2667.58 ms`, peak RSS `120.96 MiB`.
  - CPU (`after/cpu-analysis.md`): логування `pino`/`SonicBoom` (без HTTP-сокетів) знизилося з `7154.55` до `4809.45 ms` (-32.8%, частка активного CPU `13.46% → 6.65%`); активний CPU зріс з `40.58%` до `54.84%` (GC `14.28%`, `serialize` `5.05%`), що підтверджує перехід вузького місця з БД на Node.js CPU/GC при `0.75 CPU`.
- **Особисте пояснення:** `[TODO: описати власними словами підсумкову оцінку результату та обмежень]`

---

## 3. Frontend-аудит (атрибуція)

- Звіти `reports/lighthouse/before.html` (`Performance: 92`, `CLS: 0.174`) та `reports/lighthouse/after.html` (`Performance: 100`, `Accessibility: 100`, `SEO: 92`, `CLS: 0.001`) створені в межах **Track 1** (`2f940a4`).
- Track 2 автоматично верифікує та відображає ці артефакти в `scripts/profile.ts` без заявлення повторного власного прогону Chrome Lighthouse.

## 4. Аудит авторства комітів

- Коміт `5258951` (`feat(track-2): implement profiling and database optimization`) не містив trailer `Co-Authored-By:` і вже був змерджений у `main` через PR #29 (`437ae8b`). Історія Git не переписувалася; для наступного коміту виправлень необхідно додати відповідний `Co-Authored-By:` trailer.
