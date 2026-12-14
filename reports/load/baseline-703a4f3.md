# Load Test Report — `baseline` (`703a4f3`)

- **Generated at:** 2026-12-14T11:26:45.238Z
- **Target:** `http://127.0.0.1:3000`
- **Version SHA:** `703a4f3` (source: `git-fallback`)
- **Parameters:** repeats=3, duration=10s, connections=20, warmup=3s
- **Seeded dataset:** 91,300 rows (users=2000, tournaments=300, registrations=12500, matches=25500, match_sets=51000)

## Summary (Aggregated across repeats)

| Scenario | p50 med (ms) | p95 med (ms) | p95 min–max (ms) | p95 stdev (ms) | p99 med (ms) | avg med (ms) | RPS med | RPS min–max | RPS stdev | 2xx | non2xx | errors/timeouts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 55.53 | 90.86 | 89.39–91.31 | 1.00 | 106.81 | 58.53 | 340.50 | 337.70–346.40 | 4.44 | 10246 | 0 | 0/0 |
| `bracket-read` | 44.49 | 63.39 | 63.27–66.44 | 1.80 | 75.93 | 46.28 | 430.60 | 422.50–433.00 | 5.50 | 12861 | 0 | 0/0 |
| `user-stats` | 37.73 | 49.84 | 47.38–51.32 | 1.99 | 58.89 | 38.43 | 518.50 | 500.90–542.50 | 20.88 | 15619 | 0 | 0/0 |
| `mixed-workload` | 48.09 | 89.42 | 65.86–93.15 | 14.80 | 117.78 | 51.88 | 384.10 | 368.40–452.70 | 44.83 | 12052 | 0 | 0/0 |

## Per-Repeat Breakdown

### `tournaments-list` — GET /tournaments (catalog read)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 55.53 | 91.31 | 105.60 | 58.53 | 340.50 | 3405 | 0 | 0 | 0 |
| 2 | 56.63 | 90.86 | 106.81 | 59.00 | 337.70 | 3377 | 0 | 0 | 0 |
| 3 | 53.64 | 89.39 | 108.35 | 57.56 | 346.40 | 3464 | 0 | 0 | 0 |

### `bracket-read` — GET /tournaments/:id/bracket (active tournaments)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 44.92 | 66.44 | 78.32 | 47.12 | 422.50 | 4225 | 0 | 0 | 0 |
| 2 | 44.33 | 63.27 | 72.38 | 45.96 | 433.00 | 4330 | 0 | 0 | 0 |
| 3 | 44.49 | 63.39 | 75.93 | 46.28 | 430.60 | 4306 | 0 | 0 | 0 |

### `user-stats` — GET /users/:id/stats (player stats aggregation)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 36.12 | 47.38 | 58.78 | 36.79 | 542.50 | 5425 | 0 | 0 | 0 |
| 2 | 37.73 | 49.84 | 58.89 | 38.43 | 518.50 | 5185 | 0 | 0 | 0 |
| 3 | 39.09 | 51.32 | 62.82 | 39.81 | 500.90 | 5009 | 0 | 0 | 0 |

### `mixed-workload` — Mixed traffic: 40% bracket-read, 30% user-stats, 20% tournaments-list, 10% POST register

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 42.67 | 65.86 | 84.03 | 44.02 | 452.70 | 4527 | 0 | 0 | 0 |
| 2 | 50.35 | 93.15 | 127.90 | 54.12 | 368.40 | 3684 | 0 | 0 | 0 |
| 3 | 48.09 | 89.42 | 117.78 | 51.88 | 384.10 | 3841 | 0 | 0 | 0 |

