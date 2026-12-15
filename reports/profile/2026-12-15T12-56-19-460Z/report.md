# Profiling run 2026-12-15T12-56-19-460Z

- **Generated:** 2026-12-15T12:56:20.367Z
- **Git SHA:** `dd1763dba51bf429575597abe7509ce14e169aec` (GET /version: `dd1763d`)
- **Git state:** branch `feat/lab-5-track-2-profiling`; working tree dirty (Dockerfile, Makefile, package.json, prisma/schema.prisma, src/bracket/bracket.service.ts, src/bracket/prismaBracket.repository.ts, src/index.ts, src/registration/postgres.repository.ts, src/users/prismaUser.repository.ts, src/users/user.service.ts, docker-compose.profile.yml, prisma/migrations/20261215123000_add_match_lookup_indexes/, scripts/profile.ts, specs/lab-5-track-2-profile-spec.md, src/profiling/).
- **Environment:** project production image, node:22-alpine base; limits: 0.75 CPU / 512 MiB app; 0.25 CPU / 512 MiB PostgreSQL.
- **Docker Engine:** 29.10.1.
- **Host Node:** v24.22.3; load generator: Track 1 autocannon script.
- **Seed counts:** {"users":2000,"tournaments":300,"activeTournaments":250,"openTournaments":50,"registrations":12500,"matches":25500,"matchSets":51000,"totalRows":91300}
- **Profile duration:** 147.38 seconds; runtime samples: 106.
- **Load runner:** completed. See [Track 1 load report](../load/profile-2026-12-15T12-56-19-460Z-dd1763d.md).

## Runtime artifacts

- CPU and heap: `node/ (CPU.20261215.125908.8.0.001.cpuprofile, CPU.20261215.125914.28.0.001.cpuprofile, CPU.20261215.125915.1.0.001.cpuprofile, Heap.20261215.125908.8.0.002.heapprofile, Heap.20261215.125914.28.0.002.heapprofile, Heap.20261215.125915.1.0.002.heapprofile)`
- RAM, Event Loop Utilization and event-loop delay samples: `runtime-metrics.jsonl` (one JSON object per second).
- I/O wait: Not directly exposed by Node.js. Event Loop idle proxy and request latency are reported separately; neither is labeled I/O wait.

## Runtime summary

- Average / peak Event Loop Utilization: 0.6793 / 1.
- Average idle proxy: 0.3207 (context only, not I/O wait). Peak sampled Event Loop delay p95: 5150.61 ms.
- Peak sampled memory (MiB): {"rss":119.67,"heapUsed":26.99,"heapTotal":31.2,"external":2.68}.

## PostgreSQL

- Status: captured. 4 representative, read-only execution plans captured.
- Indexes applied for this run:
  - matches(tournament_id, round, id): supports bracket filtering and result order.
  - matches(player1_id, status) and matches(player2_id, status): support the two completed-match lookups used by player statistics.
  - PostgresTournamentRepository.findAll: reads tournaments.current_players directly instead of scanning all registrations with _count.
  - BracketService/UserService read paths: demoted per-request internal trace logs from info to debug to reduce synchronous stdout writev overhead.
- Full plans: [database/](database/README.md)
- Plans use read-only representative queries and Track 1 seeded IDs; they document the same application access paths but are not the exact SQL captured from Prisma logs.

## Frontend audit

- Status: measured. Lighthouse reports loaded from reports/lighthouse/ (before.html and after.html). INP requires real browser user interaction and is recorded via WebVitalsFooter.
- Lighthouse before (`reports/lighthouse/before.html`, 2026-12-14T16:56:54.319Z): scores {"performance":92,"accessibility":87,"best-practices":100,"seo":83}, metrics {"FCP":"0.4 s","LCP":"0.5 s","CLS":"0.174","TBT":"0 ms","SI":"0.4 s"}.
- Lighthouse after (`reports/lighthouse/after.html`, 2026-12-14T17:26:48.660Z): scores {"performance":100,"accessibility":100,"best-practices":100,"seo":92}, metrics {"FCP":"0.4 s","LCP":"0.5 s","CLS":"0.001","TBT":"0 ms","SI":"0.4 s"}.
- The application records LCP, INP, and CLS through the existing Web Vitals component. INP requires real user interaction in a browser session and is not synthesized here.

## Comparison and findings

- Compared with the latest completed report having the same HEAD SHA, seeded row counts, Track 1 workload parameters, and Docker resource limits. The working tree was dirty for both runs; see each report's Git state.

Compared with [2026-12-15T12-05-15-134Z](../2026-12-15T12-05-15-134Z/report.md):

| Scenario | p95 before (ms) | p95 after (ms) | change | RPS before | RPS after | change | errors/timeouts before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 4363.89 | 1720.77 | -60.6% | 10.78 | 28.90 | 168.1% | 22 → 0 |
| `bracket-read` | 8878.23 | 5385.62 | -39.3% | 0.29 | 20.90 | 7106.9% | 76 → 0 |
| `user-stats` | 6698.46 | 838.86 | -87.5% | 0.60 | 37.40 | 6133.3% | 92 → 40 |
| `mixed-workload` | 5769.19 | 0.00 | -100.0% | 4.41 | 0.00 | -100.0% | 0 → 80 |
- The bracket read, user stats, and tournament listing are the highest-volume Track 1 routes and are the workload focus for this run; this is a workload selection, not a finding that any one is a measured bottleneck.
