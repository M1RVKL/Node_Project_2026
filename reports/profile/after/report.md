# Profiling run after

- **Generated:** 2026-12-17T23:44:23.390Z
- **Git SHA:** `b1d43ebecbe53fe7cd29e85b4ea0016d0e6fc7d0` (GET /version: `b1d43eb`), **Source digest:** `4ec57fdad4f2`
- **Git state:** branch `detached@b1d43eb`; working tree clean.
- **Environment:** project production image, node:22-alpine base; limits: 0.75 CPU / 512 MiB app; 0.25 CPU / 512 MiB PostgreSQL.
- **Docker Engine:** 29.4.3.
- **Host Node:** v24.21.0; load generator: Track 1 autocannon script.
- **Seed counts:** {"users":2000,"tournaments":300,"activeTournaments":250,"openTournaments":50,"registrations":12500,"matches":25500,"matchSets":51000,"totalRows":91300}
- **Profile duration:** 132.7 seconds; runtime samples: 125.
- **Load runner:** completed. See [Track 1 load report](../load/profile-after-b1d43eb.md).

## Runtime artifacts

- CPU and heap: `cpu/ (CPU.20261217.234641.7.0.001.cpuprofile, CPU.20261217.234643.27.0.001.cpuprofile, CPU.20261217.234644.1.0.001.cpuprofile), heap/ (Heap.20261217.234641.7.0.002.heapprofile, Heap.20261217.234643.27.0.002.heapprofile, Heap.20261217.234644.1.0.002.heapprofile)`
- CPU analysis: [cpu-analysis.md](cpu-analysis.md)
- RAM, Event Loop Utilization and event-loop delay samples: `runtime-metrics.jsonl` (one JSON object per second).
- I/O wait: Not directly exposed by Node.js. Event Loop idle proxy and request latency are reported separately; neither is labeled I/O wait.

## Runtime summary

- Collector: external-preload (scripts/externalRuntimeMetrics.cjs, buffered flush on exit).
- Average / peak Event Loop Utilization: 0.8038 / 0.9985.
- Average idle proxy: 0.1962 (context only, not I/O wait). Max 1s-interval Event Loop delay p95 (`eventLoopDelayP95PeakMs`, worst single 1-second bucket, not overall test p95): 305.14 ms.
- Peak sampled memory (MiB): {"rss":124.25,"heapUsed":26.87,"heapTotal":32.2,"external":2.71}.

## PostgreSQL

- Status: captured. 4 representative, read-only execution plans captured.
- Indexes applied for this run:
  - matches(tournament_id, round, id): supports bracket filtering and result order.
  - matches(player1_id, status) and matches(player2_id, status): support the two completed-match lookups used by player statistics.
  - PostgresTournamentRepository.findAll: reads tournaments.current_players directly instead of scanning all registrations with _count.
  - BracketService/UserService read paths: demoted per-request internal trace logs from info to debug to reduce synchronous stdout writeString overhead.
- Full plans: [database/](database/README.md)
- Plans use read-only representative queries and Track 1 seeded IDs; they document the same application access paths but are not the exact SQL captured from Prisma logs.

## Frontend audit

- Status: measured. Externally supplied Track 1 Lighthouse reports (commit 2f940a4) parsed from reports/lighthouse/before.html and reports/lighthouse/after.html; Track 2 did not re-run Chrome Lighthouse locally. Real-session LCP/INP/CLS are instrumented via WebVitalsFooter.
- Lighthouse before (`reports/lighthouse/before.html`, 2026-12-14T16:56:54.319Z): scores {"performance":92,"accessibility":87,"best-practices":100,"seo":83}, metrics {"FCP":"0.4 s","LCP":"0.5 s","CLS":"0.174","TBT":"0 ms","SI":"0.4 s"}.
- Lighthouse after (`reports/lighthouse/after.html`, 2026-12-14T17:26:48.660Z): scores {"performance":100,"accessibility":100,"best-practices":100,"seo":92}, metrics {"FCP":"0.4 s","LCP":"0.5 s","CLS":"0.001","TBT":"0 ms","SI":"0.4 s"}.
- The application records LCP, INP, and CLS through the existing Web Vitals component. INP requires real user interaction in a browser session and is not synthesized here.

## Comparison and findings

- Compared clean committed runs: before (be0497e) vs after (b1d43eb) with identical seed counts, Track 1 workload config, zero errors/timeouts, and identical Docker resource limits.

Compared with [before](../before/report.md) (`GET /version`: `be0497e` -> `b1d43eb`; source digest: `b511b04a7ad5` -> `4ec57fdad4f2`):

| Scenario | p95 before (ms) | p95 after (ms) | change | RPS before | RPS after | change | errors/timeouts before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 589.30 | 335.42 | -43.1% | 57.00 | 80.41 | 41.1% | 0 → 0 |
| `bracket-read` | 695.11 | 425.06 | -38.9% | 45.60 | 61.80 | 35.5% | 0 → 0 |
| `user-stats` | 1887.36 | 308.55 | -83.7% | 14.40 | 96.80 | 572.2% | 0 → 0 |
| `mixed-workload` | 1194.15 | 377.67 | -68.4% | 29.10 | 94.30 | 224.1% | 0 → 0 |
- Measured bottleneck ranking combining CPU profiles (`cpu-analysis.md`), PostgreSQL plans (`database/`), and Track 1 load-test latency/RPS is documented in `reports/profile/TRACK2_REPORT.md`.
