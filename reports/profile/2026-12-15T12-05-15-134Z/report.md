# Profiling run 2026-12-15T12-05-15-134Z

- **Generated:** 2026-12-15T12:05:15.255Z
- **Git SHA:** `dd1763dba51bf429575597abe7509ce14e169aec` (GET /version: `pending`)
- **Environment:** project production image, node:22-alpine base; limits: 0.75 CPU / 512 MiB app; 0.25 CPU / 512 MiB PostgreSQL.
- **Docker Engine:** 29.10.1.
- **Host Node:** v24.22.3; load generator: Track 1 autocannon script.
- **Seed counts:** {"users":2000,"tournaments":300,"activeTournaments":250,"openTournaments":50,"registrations":12500,"matches":25500,"matchSets":51000,"totalRows":91300}
- **Profile duration:** 162.49 seconds; runtime samples: 60.
- **Load runner:** completed. See [Track 1 load report](../load/profile-2026-12-15T12-05-15-134Z-dd1763d.md).

## Runtime artifacts

- CPU and heap: `node/ (CPU.20261215.120547.8.0.001.cpuprofile, CPU.20261215.120550.30.0.001.cpuprofile, Heap.20261215.120547.8.0.002.heapprofile, Heap.20261215.120550.30.0.002.heapprofile)`
- RAM, Event Loop Utilization and event-loop delay samples: `runtime-metrics.jsonl` (one JSON object per second).
- I/O wait: Not directly exposed by Node.js. Event Loop idle proxy and request latency are reported separately; neither is labeled I/O wait.

## Runtime summary

- Average / peak Event Loop Utilization: 0.6451 / 1.
- Average idle proxy: 0.3549 (context only, not I/O wait). Peak sampled Event Loop delay p95: 8124.37 ms.
- Peak sampled memory (MiB): {"rss":122.34,"heapUsed":25.93,"heapTotal":34.2,"external":2.66}.

## PostgreSQL

- Status: captured. 4 representative, read-only execution plans captured.
- Full plans: [database/](database/README.md)
- Plans use read-only representative queries and Track 1 seeded IDs; they document the same application access paths but are not the exact SQL captured from Prisma logs.

## Frontend audit

- Status: not-measured. Lighthouse requires an available browser runtime and Lighthouse CLI. Web Vitals are instrumented in the frontend for real browser sessions; lab numbers are not inferred here.
- The application records LCP, INP, and CLS through the existing Web Vitals component. These require an actual browser session and are not synthesized in this report.

## Comparison and findings

- This run establishes a measured baseline. A post-optimization comparison requires a subsequent run against the same Track 1 seed and workload, on the same resource limits.
- No query or index optimization is claimed by this run. Changes require review of the saved query plans and a subsequent run under the same seed, workload, image, and resource limits.
- The bracket read, user stats, and tournament listing are the highest-volume Track 1 routes and are the workload focus for this run; this is a workload selection, not a finding that any one is a measured bottleneck.
