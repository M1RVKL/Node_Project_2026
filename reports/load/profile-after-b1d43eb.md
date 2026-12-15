# Load Test Report — `profile-after` (`b1d43eb`)

- **Generated at:** 2026-12-15T17:17:04.697Z
- **Target:** `http://127.0.0.1:3001`
- **Version SHA:** `b1d43eb` (source: `endpoint`)
- **Parameters:** repeats=3, duration=10s, connections=20, warmup=3s
- **Seeded dataset:** 91,300 rows (users=2000, tournaments=300, registrations=12500, matches=25500, match_sets=51000)

## Summary (Aggregated across repeats)

| Scenario | p50 med (ms) | p95 med (ms) | p95 min–max (ms) | p95 stdev (ms) | p99 med (ms) | avg med (ms) | RPS med | RPS min–max | RPS stdev | 2xx | non2xx | errors/timeouts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 297.75 | 606.97 | 550.91–658.08 | 53.60 | 990.67 | 354.93 | 55.30 | 52.00–63.90 | 6.14 | 1712 | 0 | 0/0 |
| `bracket-read` | 363.93 | 890.61 | 883.66–1051.48 | 94.95 | 1498.31 | 471.80 | 42.10 | 41.60–44.40 | 1.49 | 1281 | 0 | 0/0 |
| `user-stats` | 338.80 | 834.20 | 716.47–1177.39 | 239.47 | 1705.44 | 422.25 | 48.50 | 45.80–58.60 | 6.75 | 1529 | 0 | 0/0 |
| `mixed-workload` | 421.76 | 3224.87 | 960.32–3357.79 | 1347.45 | 3590.47 | 563.09 | 35.10 | 23.30–41.20 | 9.10 | 996 | 0 | 0/0 |

## Per-Repeat Breakdown

### `tournaments-list` — GET /tournaments (catalog read)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 372.15 | 658.08 | 990.67 | 391.68 | 52.00 | 520 | 0 | 0 | 0 |
| 2 | 297.75 | 550.91 | 1879.96 | 354.93 | 55.30 | 553 | 0 | 0 | 0 |
| 3 | 271.72 | 606.97 | 758.47 | 311.63 | 63.90 | 639 | 0 | 0 | 0 |

### `bracket-read` — GET /tournaments/:id/bracket (active tournaments)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 348.03 | 1051.48 | 1658.79 | 471.80 | 42.10 | 421 | 0 | 0 | 0 |
| 2 | 363.93 | 890.61 | 1106.95 | 448.07 | 44.40 | 444 | 0 | 0 | 0 |
| 3 | 446.96 | 883.66 | 1498.31 | 473.79 | 41.60 | 416 | 0 | 0 | 0 |

### `user-stats` — GET /users/:id/stats (player stats aggregation)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 338.80 | 834.20 | 1705.44 | 426.73 | 45.80 | 458 | 0 | 0 | 0 |
| 2 | 264.83 | 716.47 | 1793.98 | 333.95 | 58.60 | 586 | 0 | 0 | 0 |
| 3 | 344.99 | 1177.39 | 1358.06 | 422.25 | 48.50 | 485 | 0 | 0 | 0 |

### `mixed-workload` — Mixed traffic: 40% bracket-read, 30% user-stats, 20% tournaments-list, 10% POST register

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 504.99 | 3357.79 | 3590.47 | 887.04 | 23.30 | 233 | 0 | 0 | 0 |
| 2 | 360.46 | 3224.87 | 3785.30 | 563.09 | 35.10 | 351 | 0 | 0 | 0 |
| 3 | 421.76 | 960.32 | 1281.42 | 473.79 | 41.20 | 412 | 0 | 0 | 0 |

