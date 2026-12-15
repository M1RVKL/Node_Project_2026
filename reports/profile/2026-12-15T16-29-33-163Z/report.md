# Profiling run 2026-12-15T16-29-33-163Z

- **Generated:** 2026-12-15T16:29:33.568Z
- **Git SHA:** `437ae8b44345ef7f4f4d6eea07b86094956eb41e` (GET /version: `437ae8b`), **Source digest:** `4d7a50770919`
- **Git state:** branch `fix/lab5-profile-pagination-zhmudenko`; working tree clean.
- **Environment:** project production image, node:22-alpine base; limits: 0.75 CPU / 512 MiB app; 0.25 CPU / 512 MiB PostgreSQL.
- **Docker Engine:** 29.10.1.
- **Host Node:** v24.23.0; load generator: Track 1 autocannon script.
- **Seed counts:** {"users":2000,"tournaments":300,"activeTournaments":250,"openTournaments":50,"registrations":12500,"matches":25500,"matchSets":51000,"totalRows":91300}
- **Profile duration:** 139.47 seconds; runtime samples: 125.
- **Load runner:** completed. See [Track 1 load report](../load/profile-2026-12-15T16-29-33-163Z-437ae8b.md).

## Runtime artifacts

- CPU and heap: `node/ (CPU.20261215.163329.7.0.001.cpuprofile, CPU.20261215.163334.27.0.001.cpuprofile, CPU.20261215.163335.1.0.001.cpuprofile, Heap.20261215.163329.7.0.002.heapprofile, Heap.20261215.163334.27.0.002.heapprofile, Heap.20261215.163335.1.0.002.heapprofile)`
- RAM, Event Loop Utilization and event-loop delay samples: `runtime-metrics.jsonl` (one JSON object per second).
- I/O wait: Not directly exposed by Node.js. Event Loop idle proxy and request latency are reported separately; neither is labeled I/O wait.

## Runtime summary

- Average / peak Event Loop Utilization: 0.8218 / 1.
- Average idle proxy: 0.1782 (context only, not I/O wait). Max 1s-interval Event Loop delay p95 (`eventLoopDelayP95PeakMs`, worst single 1-second bucket, not overall test p95): 595.59 ms.
- Peak sampled memory (MiB): {"rss":126.99,"heapUsed":26.78,"heapTotal":32.45,"external":2.7}.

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

- This run establishes a measured baseline. A post-optimization comparison requires a completed earlier run with the same seed, Track 1 workload, and resource limits.
- No before/after comparison is available yet. Preserve the current seed and workload for the next run.
- The bracket read, user stats, and tournament listing are the highest-volume Track 1 routes and are the workload focus for this run; this is a workload selection, not a finding that any one is a measured bottleneck.
