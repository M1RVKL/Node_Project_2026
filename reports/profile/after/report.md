# Profiling run after

- **Generated:** 2026-12-15T17:10:56.511Z
- **Git SHA:** `b1d43ebecbe53fe7cd29e85b4ea0016d0e6fc7d0` (GET /version: `b1d43eb`), **Source digest:** `4ec57fdad4f2`
- **Git state:** branch `detached@b1d43eb`; working tree clean.
- **Environment:** project production image, node:22-alpine base; limits: 0.75 CPU / 512 MiB app; 0.25 CPU / 512 MiB PostgreSQL.
- **Docker Engine:** 29.10.1.
- **Host Node:** v24.22.3; load generator: Track 1 autocannon script.
- **Seed counts:** {"users":2000,"tournaments":300,"activeTournaments":250,"openTournaments":50,"registrations":12500,"matches":25500,"matchSets":51000,"totalRows":91300}
- **Profile duration:** 141.18 seconds; runtime samples: 123.
- **Load runner:** completed. See [Track 1 load report](../load/profile-after-b1d43eb.md).

## Runtime artifacts

- CPU and heap: `cpu/ (CPU.20261215.171449.8.0.001.cpuprofile, CPU.20261215.171452.28.0.001.cpuprofile, CPU.20261215.171453.1.0.001.cpuprofile), heap/ (Heap.20261215.171450.8.0.002.heapprofile, Heap.20261215.171452.28.0.002.heapprofile, Heap.20261215.171453.1.0.002.heapprofile)`
- CPU analysis: [cpu-analysis.md](cpu-analysis.md)
- RAM, Event Loop Utilization and event-loop delay samples: `runtime-metrics.jsonl` (one JSON object per second).
- I/O wait: Not directly exposed by Node.js. Event Loop idle proxy and request latency are reported separately; neither is labeled I/O wait.

## Runtime summary

- Average / peak Event Loop Utilization: 0.7422 / 1.
- Average idle proxy: 0.2578 (context only, not I/O wait). Max 1s-interval Event Loop delay p95 (`eventLoopDelayP95PeakMs`, worst single 1-second bucket, not overall test p95): 2667.58 ms.
- Peak sampled memory (MiB): {"rss":120.96,"heapUsed":26.43,"heapTotal":31.7,"external":2.7}.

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

- Status: measured. Externally supplied Track 1 Lighthouse reports (commit 2f940a4) parsed from reports/lighthouse/before.html and reports/lighthouse/after.html; Track 2 did not re-run Chrome Lighthouse locally. Real-session LCP/INP/CLS are instrumented via WebVitalsFooter.
- Lighthouse before (`reports/lighthouse/before.html`, 2026-12-14T16:56:54.319Z): scores {"performance":92,"accessibility":87,"best-practices":100,"seo":83}, metrics {"FCP":"0.4 s","LCP":"0.5 s","CLS":"0.174","TBT":"0 ms","SI":"0.4 s"}.
- Lighthouse after (`reports/lighthouse/after.html`, 2026-12-14T17:26:48.660Z): scores {"performance":100,"accessibility":100,"best-practices":100,"seo":92}, metrics {"FCP":"0.4 s","LCP":"0.5 s","CLS":"0.001","TBT":"0 ms","SI":"0.4 s"}.
- The application records LCP, INP, and CLS through the existing Web Vitals component. INP requires real user interaction in a browser session and is not synthesized here.

## Comparison and findings

- Compared clean committed runs: before (be0497e) vs after (b1d43eb) with identical seed counts, Track 1 workload config, zero errors/timeouts, and identical Docker resource limits.

Compared with [before](../before/report.md) (`GET /version`: `be0497e` -> `b1d43eb`; source digest: `b511b04a7ad5` -> `4ec57fdad4f2`):

| Scenario | p95 before (ms) | p95 after (ms) | change | RPS before | RPS after | change | errors/timeouts before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 929.16 | 606.97 | -34.7% | 36.40 | 55.30 | 51.9% | 0 → 0 |
| `bracket-read` | 936.31 | 890.61 | -4.9% | 31.20 | 42.10 | 34.9% | 0 → 0 |
| `user-stats` | 1973.56 | 834.20 | -57.7% | 14.70 | 48.50 | 229.9% | 0 → 0 |
| `mixed-workload` | 1684.86 | 3224.87 | 91.4% | 18.61 | 35.10 | 88.6% | 0 → 0 |
- Measured bottleneck ranking combining CPU profiles (`cpu-analysis.md`), PostgreSQL plans (`database/`), and Track 1 load-test latency/RPS is documented in `reports/profile/TRACK2_REPORT.md`.
