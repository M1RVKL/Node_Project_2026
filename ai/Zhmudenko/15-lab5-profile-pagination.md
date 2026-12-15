Виправляємо зауваження AI-CHECK по Лабораторній роботі №5 (гілка `fix/lab5-profile-pagination-zhmudenko`).

У репозиторії щойно знято профіль на `main` (`437ae8b`):
- `reports/profile/2026-12-15T16-29-33-163Z/report.md`
- `reports/profile/2026-12-15T16-29-33-163Z/report.json`
- `reports/profile/2026-12-15T16-29-33-163Z/database/tournaments-list.txt`
- `reports/load/profile-2026-12-15T16-29-33-163Z-437ae8b.md`

Зроби наступне:

1. Прочитай `reports/profile/2026-12-15T16-29-33-163Z/report.md` і `database/tournaments-list.txt` (та інші плани в `database/`, якщо потрібно). Витягни точні факти:
   - розподіл CPU процесу (Event Loop Utilization) vs очікування БД / I/O (Event Loop Idle Proxy);
   - поведінку RAM (RSS, heapUsed, heapTotal);
   - повний план `EXPLAIN ANALYZE` для `GET /tournaments` із кількістю рядків (`actual rows`) та часом виконання.

2. Додай пагінацію на рівні публічного контракту бібліотеки `@node-project/registration` (усунення необмеженої вибірки всіх 300 турнірів):
   - У `packages/registration/src/ports.ts`:
     - додай інтерфейс `ListTournamentsFilter` (`status?: TournamentStatus`, `limit?: number`, `offset?: number`) та константи `DEFAULT_TOURNAMENTS_LIMIT = 50`, `MAX_TOURNAMENTS_LIMIT = 100`;
     - онови сигнатуру `TournamentRepository.findAll(filter?: ListTournamentsFilter): Promise<Tournament[]>` (або сумісний об’єкт параметрів).
   - У `packages/registration/src/schemas.ts`:
     - розшир `listTournamentsQuerySchema`: `status` (optional), `limit` (`z.coerce.number().int().min(1).max(100).default(50)`), `offset` (`z.coerce.number().int().min(0).default(0)`).
   - У `packages/registration/src/service.ts`:
     - онови `listTournaments(query?: ListTournamentsQuery): Promise<Tournament[]>`, передаючи нормалізовані `{ status, limit: query?.limit ?? DEFAULT_TOURNAMENTS_LIMIT, offset: query?.offset ?? 0 }` у `repository.findAll(...)`.
   - У `packages/registration/src/inMemory.repository.ts`:
     - підтримай `status`, `limit` (дефолт 50) та `offset` (дефолт 0) через `.slice(offset, offset + limit)` після сортування за `createdAt DESC`.
   - У `packages/registration/src/index.ts`:
     - експортуй `ListTournamentsFilter`, `DEFAULT_TOURNAMENTS_LIMIT`, `MAX_TOURNAMENTS_LIMIT`.
   - У `src/registration/postgres.repository.ts`:
     - передай `take: limit` та `skip: offset` у `this.prisma.tournament.findMany(...)`, зберігши `select` без `_count` (як у PR #29).
   - У `src/registration/routes.ts`:
     - передай `query` (`{ status, limit, offset }`) у `service.listTournaments(query)`. Формат відповіді `{ items }` залишається без змін для 100% зворотної сумісності з e2e та `web/`.
   - Додай/онови unit-тести в `packages/registration/src/schemas.unit.spec.ts` та `packages/registration/src/service.unit.spec.ts` (дефолтний ліміт 50, кастомні `limit`/`offset`, валідація невалідних `limit=0`, `limit=101`, `offset=-1`).

3. Онови документацію з урахуванням реальних фактів (перевір уважно, без вигаданих тверджень):
   - У `specs/lab5-library-di-spec.md`:
     - прибери помилкове твердження, що розкид `65.86–93.15 ms` у `mixed-workload` був спричинений записами (це був розкид між повторами 1 і 2, `stdev 14.8`);
     - зафіксуй реальні дані з `make profile` (`437ae8b`): CPU vs I/O wait, RAM, `EXPLAIN ANALYZE` для `GET /tournaments` (300 рядків без `LIMIT`), які підтверджують вибір `registration` і необхідність пагінації на рівні контракту `findAll`.
   - У `standards/adr/zhmudenko004.md`:
     - чесно виправ хронологію: прибери непідтверджене твердження, що вибір у PR #28 робився за профайлінгом Треку 2 (профайлер з’явився пізніше в PR #29);
     - додай посилання на закомічений профіль `reports/profile/2026-12-15T16-29-33-163Z/report.md` та `database/tournaments-list.txt`, і задокументуй оновлений контракт `findAll(filter?: ListTournamentsFilter)` із пагінацією (`limit`/`offset`, default `50`, max `100`).

4. Перевір і покажи в кінці звіту:
   - результати `npm run build`, `npm run format:check`, `npm run lint`, `npm run test:unit`;
   - розміри файлів у `reports/profile/2026-12-15T16-29-33-163Z/` (щоб вирішити, які текстові артефакти профілювання закомітити без величезних бінарників, якщо такі є);
   - коротке зведення цифр із `report.md` та `database/tournaments-list.txt` (CPU/ELU, I/O idle, RAM, `EXPLAIN ANALYZE`), щоб я міг вставити їх у `DEFENSE`.

ВІДПОВІДЬ Antigravity:
Analyzed report.md:L1-47
Analyzed tournaments-list.txt:L1-14
Analyzed profile-2026-12-15T16-29-33-163Z-437ae8b.md:L1-51
Ran check branch and profile report files
Analyzed report.json:L1-104
Analyzed README.md:L1-3
Ran list exact file sizes in profile report directory
Analyzed ports.ts:L1-73
Analyzed schemas.ts:L1-28
Analyzed service.ts:L1-140
Analyzed inMemory.repository.ts:L1-137
Analyzed index.ts:L1-32
Analyzed postgres.repository.ts:L1-193
Analyzed routes.ts:L1-41
Analyzed schemas.unit.spec.ts:L1-107
Analyzed service.unit.spec.ts:L1-502
Analyzed lab5-library-di-spec.md:L1-32
Analyzed zhmudenko004.md:L1-134
Ran search usages of listTournaments and findAll · Exited with code 1
Analyzed bracket-read.txt:L1-37
Analyzed user-stats-player1-matches.txt:L1-14
Analyzed user-stats-player2-matches.txt:L1-14
Ran list load reports directory
Ran summarize runtime-metrics.jsonl statistics
Analyzed baseline-703a4f3.md:L1-51
Canceled search listTournaments and findAll across repository
Ran analyze RAM behavior from runtime-metrics.jsonl
Killed task Search listTournaments and findAll across repository
Ran grep listTournaments and findAll in repo
Analyzed registration.integration.spec.ts:L1-327
Analyzed README.md:L1-17
Ran check recent git commit history
Analyzed tsconfig.json:L1-16
Analyzed tsconfig.json:L1-14
Analyzed package.json:L1-19
Edited ports.ts
Edited schemas.ts
Edited service.ts
Edited inMemory.repository.ts
Edited index.ts
Edited postgres.repository.ts
Edited routes.ts
Edited ports.ts
Edited schemas.unit.spec.ts
Edited service.unit.spec.ts
Edited lab5-library-di-spec.md
Edited zhmudenko004.md
Ran build workspace and root project
Ran check code formatting · Exited with code 1
Ran run ESLint checks
Ran run unit tests
Ran format schemas.unit.spec.ts with Prettier
Ran verify build after formatting
Ran verify Prettier formatting check
Ran verify ESLint checks
Ran verify unit tests
Ran check git status
Analyzed .gitignore:L1-151

Усі пункти виконано на гілці `fix/lab5-profile-pagination-zhmudenko`.

### 1. Реалізовані зміни (пагінація `@node-project/registration` + адаптери + тести)

- [ports.ts](file:///c:/projects/Node_Project_2026/packages/registration/src/ports.ts): додано `DEFAULT_TOURNAMENTS_LIMIT = 50`, `MAX_TOURNAMENTS_LIMIT = 100`, інтерфейс `ListTournamentsFilter` (`status?`, `limit?`, `offset?`), оновлено `TournamentRepository.findAll(filter?: ListTournamentsFilter): Promise<Tournament[]>`.
- [schemas.ts](file:///c:/projects/Node_Project_2026/packages/registration/src/schemas.ts): розширено `listTournamentsQuerySchema` полями `limit` (`z.coerce.number().int().min(1).max(MAX_TOURNAMENTS_LIMIT).default(DEFAULT_TOURNAMENTS_LIMIT)`) та `offset` (`z.coerce.number().int().min(0).default(0)`).
- [service.ts](file:///c:/projects/Node_Project_2026/packages/registration/src/service.ts): оновлено `listTournaments(query?: Partial<ListTournamentsQuery>)` — передає нормалізований об’єкт `{ status: query?.status, limit: query?.limit ?? DEFAULT_TOURNAMENTS_LIMIT, offset: query?.offset ?? 0 }` у `repository.findAll(...)`.
- [inMemory.repository.ts](file:///c:/projects/Node_Project_2026/packages/registration/src/inMemory.repository.ts): підтримано `status`, `limit` (дефолт `50`) та `offset` (дефолт `0`) через `.slice(offset, offset + limit)` після сортування `createdAt DESC`.
- [index.ts](file:///c:/projects/Node_Project_2026/packages/registration/src/index.ts): експортовано `ListTournamentsFilter`, `DEFAULT_TOURNAMENTS_LIMIT`, `MAX_TOURNAMENTS_LIMIT`.
- [postgres.repository.ts](file:///c:/projects/Node_Project_2026/src/registration/postgres.repository.ts): у `findAll` додано `take: limit` та `skip: offset` із збереженням `select` без `_count`.
- [routes.ts](file:///c:/projects/Node_Project_2026/src/registration/routes.ts): `GET /tournaments` передає `query` у `service.listTournaments(query)`, формат відповіді `{ items }` залишено без змін.
- [schemas.unit.spec.ts](file:///c:/projects/Node_Project_2026/packages/registration/src/schemas.unit.spec.ts) та [service.unit.spec.ts](file:///c:/projects/Node_Project_2026/packages/registration/src/service.unit.spec.ts): додано unit-тести на дефолтний `limit=50`, кастомні `limit`/`offset`, коерсію рядкових query-параметрів, граничні та невалідні значення (`limit=0`, `limit=101`, `limit=-1`, `limit=10.5`, `offset=-1`, `offset=1.5`) і пагінацію в `InMemoryTournamentRepository`.

### 2. Оновлена документація

- [lab5-library-di-spec.md](file:///c:/projects/Node_Project_2026/specs/lab5-library-di-spec.md): прибрано помилкове пояснення розкиду `65.86–93.15 ms` (`stdev = 14.80 ms` між повторами 1 і 2 у `mixed-workload`), зафіксовано реальні метрики `make profile` (`437ae8b`) та контракт пагінації.
- [zhmudenko004.md](file:///c:/projects/Node_Project_2026/standards/adr/zhmudenko004.md): виправлено хронологію (вибір у PR #28 базувався на Track 1 baseline `703a4f3`; профайлер Треку 2 з’явився пізніше в PR #29), додано посилання на [report.md](file:///c:/projects/Node_Project_2026/reports/profile/2026-12-15T16-29-33-163Z/report.md) та [tournaments-list.txt](file:///c:/projects/Node_Project_2026/reports/profile/2026-12-15T16-29-33-163Z/database/tournaments-list.txt), задокументовано контракт `findAll(filter?: ListTournamentsFilter)`.

### 3. Результати перевірок

| Команда | Результат |
| --- | --- |
| `npm run build` | Успішно (`@node-project/registration` + root `tsc`, exit 0) |
| `npm run format:check` | Успішно (`All matched files use Prettier code style!`, exit 0) |
| `npm run lint` | Успішно (`eslint .`, 0 помилок/попереджень, exit 0) |
| `npm run test:unit` | Успішно (`12 passed (12)` файлів, `108 passed (108)` тестів: зокрема `schemas.unit.spec.ts` — 14, `service.unit.spec.ts` — 20) |

### 4. Розміри файлів у `reports/profile/2026-12-15T16-29-33-163Z/`

> Примітка: у [.gitignore](file:///c:/projects/Node_Project_2026/.gitignore#L148) є рядок `reports/`, тому для коміту вибраних текстових артефактів знадобиться `git add -f`.

| Файл | Розмір | Рекомендація для коміту |
| --- | ---: | --- |
| `report.md` | 3 978 B (~3.9 KiB) | Закомітити |
| `report.json` | 3 958 B (~3.9 KiB) | Закомітити |
| `database/tournaments-list.txt` | 633 B | Закомітити |
| `database/bracket-read.txt` | 2 427 B (~2.4 KiB) | Закомітити |
| `database/user-stats-player1-matches.txt` | 880 B | Закомітити |
| `database/user-stats-player2-matches.txt` | 880 B | Закомітити |
| `database/README.md` | 364 B | Закомітити |
| `runtime-metrics.jsonl.meta.json` | 309 B | За потреби |
| `runtime-metrics.jsonl` | 36 599 B (~35.7 KiB) | За потреби (текстовий JSONL, 125 рядків) |
| `node/CPU.20261215.163335.1.0.001.cpuprofile` | 1 533 162 B (~1.46 MiB) | Не комітити (великий профіль) |
| `node/CPU.20261215.163329.7.0.001.cpuprofile` | 1 043 434 B (~1.00 MiB) | Не комітити (великий профіль) |
| `node/Heap.20261215.163329.7.0.002.heapprofile` | 115 520 B (~112.8 KiB) | Не комітити |
| `node/Heap.20261215.163335.1.0.002.heapprofile` | 77 446 B (~75.6 KiB) | Не комітити |
| `node/CPU.20261215.163334.27.0.001.cpuprofile` | 66 546 B (~65.0 KiB) | Не комітити |
| `node/Heap.20261215.163334.27.0.002.heapprofile` | 12 573 B (~12.3 KiB) | Не комітити |

Також поруч є текстовий load-звіт: [profile-2026-12-15T16-29-33-163Z-437ae8b.md](file:///c:/projects/Node_Project_2026/reports/load/profile-2026-12-15T16-29-33-163Z-437ae8b.md) (`3 071 B`).

### 5. Коротке зведення цифр для `DEFENSE` (`437ae8b`, `make profile`)

- **Середовище та дані:** Docker `0.75 CPU / 512 MiB` (app) + `0.25 CPU / 512 MiB` (PostgreSQL), `91 300` рядків (`2 000` users, `300` tournaments, `12 500` registrations, `25 500` matches, `51 000` matchSets), тривалість профілю `139.47 s`, `125` 1-секундних семплів.
- **CPU / ELU vs I/O (проксі простою):**
  - Event Loop Utilization (ELU): середній **`0.8218`** (`82.18%`), піковий **`1.0`** (`100%`), мінімум `0.5837`.
  - Event Loop Idle Proxy: середній **`0.1782`** (`17.82%`; контекстний проксі простою — Node.js напряму не експонує OS I/O wait).
  - Піковий p95 затримки event loop за 1-секундний інтервал (`eventLoopDelayP95PeakMs`): **`595.59 ms`**.
  - Висновок: під лімітом `0.75 CPU` процес переважно обмежений CPU event loop Node.js, а не очікуванням БД/I/O.
- **RAM:**
  - `RSS`: пік **`126.99 MiB`** (старт `104.02 MiB` → фініш `124.07 MiB`, середнє `121.90 MiB`).
  - `heapUsed`: пік **`26.78 MiB`** (мін `17.34 MiB`, середнє `21.73 MiB`, фініш `21.83 MiB`).
  - `heapTotal`: пік **`32.45 MiB`** (середнє `29.89 MiB`); `external`: пік **`2.70 MiB`**.
  - Висновок: стабільне споживання без витоків пам’яті та із великим запасом до ліміту `512 MiB`.
- **`EXPLAIN ANALYZE` для `GET /tournaments` ([tournaments-list.txt](file:///c:/projects/Node_Project_2026/reports/profile/2026-12-15T16-29-33-163Z/database/tournaments-list.txt)):**
  - `Seq Scan on tournaments`: `actual time=0.017..0.085 ms`, **`actual rows=300`**, `Buffers: shared hit=5`.
  - `Sort (Sort Key: created_at DESC, quicksort Memory: 59kB)`: `actual time=0.289..0.310 ms`, **`actual rows=300`**.
  - `Planning Time: 0.973 ms`, **`Execution Time: 0.417 ms`**.
  - У load-прогоні під `0.75 CPU`: `tournaments-list` мав `p50 med = 567.38 ms`, `p95 med = 710.53 ms`, `p99 med = 1068.11 ms`, `35.40 RPS` — БД віддає запит за `0.417 ms`, але необмежена вибірка всіх `300` турнірів навантажує CPU Node.js на мапінг і JSON-серіалізацію, що безпосередньо обґрунтовує додану пагінацію (`limit` дефолт `50`, max `100`, `offset` дефолт `0`).