# Profiling run 2026-12-15T11-54-20-427Z

- **Run status:** failed — 
Invalid `prisma.$queryRaw()` invocation:


Raw query failed. Code: `42883`. Message: `ERROR: operator does not exist: text = uuid
HINT: No operator matches the given name and argument types. You might need to add explicit type casts.`
- **Generated:** 2026-12-15T11:54:20.566Z
- **Git SHA:** `dd1763dba51bf429575597abe7509ce14e169aec` (GET /version: `pending`)
- **Environment:** project production image, node:22-alpine base; 2 CPU cores, 1 GiB RAM.
- **Docker Engine:** 29.10.1.
- **Host Node:** v24.22.3; load generator: Track 1 autocannon script.
- **Seed counts:** {"users":2000,"tournaments":300,"activeTournaments":250,"openTournaments":50,"registrations":12500,"matches":25500,"matchSets":51000,"totalRows":91300}
- **Profile duration:** not captured seconds; runtime samples: 0.
- **Load runner:** not-started.

## Runtime artifacts

- CPU and heap: `node/*.cpuprofile and node/*.heapprofile`
- RAM, Event Loop Utilization and event-loop delay samples: `runtime-metrics.jsonl` (one JSON object per second).
- I/O wait: Not directly exposed by Node.js. Event Loop idle proxy and request latency are reported separately; neither is labeled I/O wait.

## Runtime summary

- Average / peak Event Loop Utilization: not captured / not captured.
- Average idle proxy: not captured (context only, not I/O wait). Peak sampled Event Loop delay p95: not captured ms.
- Peak sampled memory (MiB): "not captured".

## PostgreSQL

- Status: unavailable. 
Invalid `prisma.$queryRaw()` invocation:


Raw query failed. Code: `42883`. Message: `ERROR: operator does not exist: text = uuid
HINT: No operator matches the given name and argument types. You might need to add explicit type casts.`
- Full plans: [database/](database/README.md)
- Plans use read-only representative queries and Track 1 seeded IDs; they document the same application access paths but are not the exact SQL captured from Prisma logs.

## Frontend audit

- Status: not-measured. Lighthouse requires an available browser runtime and Lighthouse CLI. Web Vitals are instrumented in the frontend for real browser sessions; lab numbers are not inferred here.
- The application records LCP, INP, and CLS through the existing Web Vitals component. These require an actual browser session and are not synthesized in this report.

## Comparison and findings

- This run establishes a measured baseline. A post-optimization comparison requires a subsequent run against the same Track 1 seed and workload, on the same resource limits.
- No query or index optimization is claimed by this run. Changes require review of the saved query plans and a subsequent run under the same seed, workload, image, and resource limits.
- The bracket read, user stats, and tournament listing are the highest-volume Track 1 routes and are the workload focus for this run; this is a workload selection, not a finding that any one is a measured bottleneck.
