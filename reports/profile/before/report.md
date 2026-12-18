# Profiling run before

- **Generated:** 2026-12-17T23:39:42.984Z
- **Git SHA:** `be0497ebe1104939fa1802627ecfbf8be2eefbc8` (GET /version: `be0497e`), **Source digest:** `b511b04a7ad5`
- **Git state:** branch `detached@be0497e`; working tree clean.
- **Environment:** project production image, node:22-alpine base; limits: 0.75 CPU / 512 MiB app; 0.25 CPU / 512 MiB PostgreSQL.
- **Docker Engine:** 29.4.3.
- **Host Node:** v24.21.0; load generator: Track 1 autocannon script.
- **Seed counts:** {"users":2000,"tournaments":300,"activeTournaments":250,"openTournaments":50,"registrations":12500,"matches":25500,"matchSets":51000,"totalRows":91300}
- **Profile duration:** 140.95 seconds; runtime samples: 127.
- **Load runner:** completed. See [Track 1 load report](../load/profile-before-be0497e.md).

## Runtime artifacts

- CPU and heap: `cpu/ (CPU.20261217.234200.7.0.001.cpuprofile, CPU.20261217.234203.27.0.001.cpuprofile, CPU.20261217.234204.1.0.001.cpuprofile), heap/ (Heap.20261217.234200.7.0.002.heapprofile, Heap.20261217.234203.27.0.002.heapprofile, Heap.20261217.234204.1.0.002.heapprofile)`
- CPU analysis: [cpu-analysis.md](cpu-analysis.md)
- RAM, Event Loop Utilization and event-loop delay samples: `runtime-metrics.jsonl` (one JSON object per second).
- I/O wait: Not directly exposed by Node.js. Event Loop idle proxy and request latency are reported separately; neither is labeled I/O wait.

## Runtime summary

- Collector: external-preload (scripts/externalRuntimeMetrics.cjs, buffered flush on exit).
- Average / peak Event Loop Utilization: 0.7598 / 0.9746.
- Average idle proxy: 0.2402 (context only, not I/O wait). Max 1s-interval Event Loop delay p95 (`eventLoopDelayP95PeakMs`, worst single 1-second bucket, not overall test p95): 368.84 ms.
- Peak sampled memory (MiB): {"rss":127,"heapUsed":26.71,"heapTotal":34.7,"external":2.65}.

## PostgreSQL

- Status: captured. 4 representative, read-only execution plans captured.
- Full plans: [database/](database/README.md)
- Plans use read-only representative queries and Track 1 seeded IDs; they document the same application access paths but are not the exact SQL captured from Prisma logs.

## Frontend audit

- Status: measured. Externally supplied Track 1 Lighthouse reports (commit 2f940a4) parsed from reports/lighthouse/before.html and reports/lighthouse/after.html; Track 2 did not re-run Chrome Lighthouse locally. Real-session LCP/INP/CLS are instrumented via WebVitalsFooter.
- Lighthouse before (`reports/lighthouse/before.html`, 2026-12-14T16:56:54.319Z): scores {"performance":92,"accessibility":87,"best-practices":100,"seo":83}, metrics {"FCP":"0.4 s","LCP":"0.5 s","CLS":"0.174","TBT":"0 ms","SI":"0.4 s"}.
- Lighthouse after (`reports/lighthouse/after.html`, 2026-12-14T17:26:48.660Z): scores {"performance":100,"accessibility":100,"best-practices":100,"seo":92}, metrics {"FCP":"0.4 s","LCP":"0.5 s","CLS":"0.001","TBT":"0 ms","SI":"0.4 s"}.
- The application records LCP, INP, and CLS through the existing Web Vitals component. INP requires real user interaction in a browser session and is not synthesized here.

## Comparison and findings

- This run establishes the clean pre-extraction baseline (be0497e).
- No before/after comparison is available yet. Preserve the current seed and workload for the next run.
- Measured bottleneck ranking combining CPU profiles (`cpu-analysis.md`), PostgreSQL plans (`database/`), and Track 1 load-test latency/RPS is documented in `reports/profile/TRACK2_REPORT.md`.
