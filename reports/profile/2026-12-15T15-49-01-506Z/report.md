# Profiling run 2026-12-15T15-49-01-506Z

- **Generated:** 2026-12-15T15:49:01.525Z
- **Git SHA:** `78cd7bd5f1f731452a32867bbea0e75a7ec164f4` (GET /version: `78cd7bd`), **Source digest:** `b303adca95e3`
- **Git state:** branch `perf/lab5-profile-after-bielov`; working tree clean.
- **Environment:** project production image, node:22-alpine base; limits: 0.75 CPU / 512 MiB app; 0.25 CPU / 512 MiB PostgreSQL.
- **Docker Engine:** 29.1.3.
- **Host Node:** v24.11.1; load generator: Track 1 autocannon script.
- **Seed counts:** {"users":2000,"tournaments":300,"activeTournaments":250,"openTournaments":50,"registrations":12500,"matches":25500,"matchSets":51000,"totalRows":91300}
- **Profile duration:** 131.78 seconds; runtime samples: 123.
- **Load runner:** completed. See [Track 1 load report](../load/profile-2026-12-15T15-49-01-506Z-78cd7bd.md).

## Runtime artifacts

- CPU and heap: `node/ (CPU.20261215.155100.7.0.001.cpuprofile, CPU.20261215.155103.1.0.001.cpuprofile, CPU.20261215.155103.27.0.001.cpuprofile, Heap.20261215.155100.7.0.002.heapprofile, Heap.20261215.155103.27.0.002.heapprofile, Heap.20261215.155104.1.0.002.heapprofile)`
- RAM, Event Loop Utilization and event-loop delay samples: `runtime-metrics.jsonl` (one JSON object per second).
- I/O wait: Not directly exposed by Node.js. Event Loop idle proxy and request latency are reported separately; neither is labeled I/O wait.

## Runtime summary

- Average / peak Event Loop Utilization: 0.8139 / 0.9999.
- Average idle proxy: 0.1861 (context only, not I/O wait). Max 1s-interval Event Loop delay p95 (`eventLoopDelayP95PeakMs`, worst single 1-second bucket, not overall test p95): 474.74 ms.
- Peak sampled memory (MiB): {"rss":126.89,"heapUsed":26.63,"heapTotal":32.2,"external":2.73}.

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
