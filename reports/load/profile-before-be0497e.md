# Load Test Report — `profile-before` (`be0497e`)

- **Generated at:** 2026-12-17T23:44:10.885Z
- **Target:** `http://127.0.0.1:3001`
- **Version SHA:** `be0497e` (source: `endpoint`)
- **Parameters:** repeats=3, duration=10s, connections=20, warmup=3s
- **Latency calculation:** exact `p50`/`p95`/`p99` computed from raw `response` event durations (method: `exact-response-events`, no fallback to `p97_5`)
- **Seeded dataset:** 91,300 rows (users=2000, tournaments=300, registrations=12500, matches=25500, match_sets=51000)

## Summary (Aggregated across repeats)

| Scenario | p50 med (ms) | p95 med (ms) | p95 min–max (ms) | p95 stdev (ms) | p99 med (ms) | avg med (ms) | RPS med | RPS min–max | RPS stdev | 2xx | non2xx | errors/timeouts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 327.05 | 589.30 | 586.29–592.62 | 3.17 | 700.15 | 345.20 | 57.00 | 56.90–57.00 | 0.06 | 1709 | 0 | 0/0 |
| `bracket-read` | 405.66 | 695.11 | 635.99–695.70 | 34.30 | 851.21 | 432.78 | 45.60 | 43.80–46.30 | 1.29 | 1357 | 0 | 0/0 |
| `user-stats` | 1201.74 | 1887.36 | 1698.44–2079.83 | 190.70 | 2289.70 | 1287.20 | 14.40 | 14.10–15.90 | 0.96 | 444 | 0 | 0/0 |
| `mixed-workload` | 602.54 | 1194.15 | 1103.19–1200.82 | 54.54 | 1438.79 | 660.76 | 29.10 | 29.00–29.60 | 0.32 | 877 | 0 | 0/0 |

## Per-Repeat Breakdown

### `tournaments-list` — GET /tournaments (catalog read)

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 570 | 322.15 | 589.30 | 685.68 | 343.81 | 57.00 | 570 | 0 | 0 | 0 |
| 2 | 569 | 343.07 | 586.29 | 700.15 | 345.21 | 56.90 | 569 | 0 | 0 | 0 |
| 3 | 570 | 327.05 | 592.62 | 754.77 | 345.20 | 57.00 | 570 | 0 | 0 | 0 |

### `bracket-read` — GET /tournaments/:id/bracket (active tournaments)

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 438 | 410.86 | 695.70 | 808.73 | 444.10 | 43.80 | 438 | 0 | 0 | 0 |
| 2 | 463 | 402.19 | 635.99 | 872.74 | 426.31 | 46.30 | 463 | 0 | 0 | 0 |
| 3 | 456 | 405.66 | 695.11 | 851.21 | 432.78 | 45.60 | 456 | 0 | 0 | 0 |

### `user-stats` — GET /users/:id/stats (player stats aggregation)

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 159 | 1198.66 | 1698.44 | 1973.13 | 1196.15 | 15.90 | 159 | 0 | 0 | 0 |
| 2 | 141 | 1299.08 | 2079.83 | 2581.86 | 1325.78 | 14.10 | 141 | 0 | 0 | 0 |
| 3 | 144 | 1201.74 | 1887.36 | 2289.70 | 1287.20 | 14.40 | 144 | 0 | 0 | 0 |

### `mixed-workload` — Mixed traffic: 40% bracket-read, 30% user-stats, 20% tournaments-list, 10% POST register

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 291 | 598.94 | 1200.82 | 1401.05 | 663.12 | 29.10 | 291 | 0 | 0 | 0 |
| 2 | 290 | 608.59 | 1194.15 | 1438.79 | 660.76 | 29.00 | 290 | 0 | 0 | 0 |
| 3 | 296 | 602.54 | 1103.19 | 1470.90 | 650.31 | 29.60 | 296 | 0 | 0 | 0 |

