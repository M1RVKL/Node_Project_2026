# Profiling run 2026-12-15T12-19-57-309Z

- **Generated:** 2026-12-15T12:20:00.312Z
- **Git SHA:** `dd1763dba51bf429575597abe7509ce14e169aec` (GET /version: `dd1763d`)
- **Git state:** branch `feat/lab-5-track-2-profiling`; working tree dirty (Dockerfile, Makefile, package.json, prisma/schema.prisma, src/index.ts, docker-compose.profile.yml, prisma/migrations/20261215123000_add_match_lookup_indexes/, scripts/profile.ts, specs/lab-5-track-2-profile-spec.md, src/profiling/).
- **Environment:** project production image, node:22-alpine base; limits: 0.75 CPU / 512 MiB app; 0.25 CPU / 512 MiB PostgreSQL.
- **Docker Engine:** 29.10.1.
- **Host Node:** v24.22.3; load generator: Track 1 autocannon script.
- **Seed counts:** {"users":2000,"tournaments":300,"activeTournaments":250,"openTournaments":50,"registrations":12500,"matches":25500,"matchSets":51000,"totalRows":91300}
- **Profile duration:** 133.64 seconds; runtime samples: 0.
- **Load runner:** completed. See [Track 1 load report](../load/profile-2026-12-15T12-19-57-309Z-dd1763d.md).

## Runtime artifacts

- CPU and heap: `node/ (no profile files found)`
- RAM, Event Loop Utilization and event-loop delay samples: `runtime-metrics.jsonl` (one JSON object per second).
- I/O wait: Not directly exposed by Node.js. Event Loop idle proxy and request latency are reported separately; neither is labeled I/O wait.

## Runtime summary

- Average / peak Event Loop Utilization: not captured / not captured.
- Average idle proxy: not captured (context only, not I/O wait). Peak sampled Event Loop delay p95: not captured ms.
- Peak sampled memory (MiB): "not captured".

## PostgreSQL

- Status: captured. 4 representative, read-only execution plans captured.
- Indexes applied for this run:
  - matches(tournament_id, round, id): supports bracket filtering and result order.
  - matches(player1_id, status) and matches(player2_id, status): support the two completed-match lookups used by player statistics.
- Full plans: [database/](database/README.md)
- Plans use read-only representative queries and Track 1 seeded IDs; they document the same application access paths but are not the exact SQL captured from Prisma logs.

## Frontend audit

- Status: not-measured. Lighthouse requires an available browser runtime and Lighthouse CLI. Web Vitals are instrumented in the frontend for real browser sessions; lab numbers are not inferred here.
- The application records LCP, INP, and CLS through the existing Web Vitals component. These require an actual browser session and are not synthesized in this report.

## Comparison and findings

- Compared with the latest completed report having the same HEAD SHA, seeded row counts, Track 1 workload parameters, and Docker resource limits. The working tree was dirty for both runs; see each report's Git state.

Compared with [2026-12-15T12-05-15-134Z](../2026-12-15T12-05-15-134Z/report.md):

| Scenario | p95 before (ms) | p95 after (ms) | change | RPS before | RPS after | change | errors/timeouts before → after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 4363.89 | 2861.87 | -34.4% | 10.78 | 14.56 | 35.1% | 22 → 0 |
| `bracket-read` | 8878.23 | 4156.79 | -53.2% | 0.29 | 20.90 | 7106.9% | 76 → 0 |
| `user-stats` | 6698.46 | 639.44 | -90.5% | 0.60 | 47.10 | 7750.0% | 92 → 0 |
| `mixed-workload` | 5769.19 | 2400.81 | -58.4% | 4.41 | 32.90 | 646.0% | 0 → 0 |
- The bracket read, user stats, and tournament listing are the highest-volume Track 1 routes and are the workload focus for this run; this is a workload selection, not a finding that any one is a measured bottleneck.
