# Load Test Report — `after` (`95cd37f`)

- **Generated at:** 2026-12-15T17:14:55.896Z
- **Target:** `http://127.0.0.1:3000`
- **Version SHA:** `95cd37f` (source: `endpoint`)
- **Parameters:** repeats=3, duration=10s, connections=20, warmup=3s
- **Seeded dataset:** 91,300 rows (users=2000, tournaments=300, registrations=12500, matches=25500, match_sets=51000)

## Summary (Aggregated across repeats)

| Scenario | p50 med (ms) | p95 med (ms) | p95 min–max (ms) | p95 stdev (ms) | p99 med (ms) | avg med (ms) | RPS med | RPS min–max | RPS stdev | 2xx | non2xx | errors/timeouts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 21.03 | 28.99 | 27.91–32.68 | 2.50 | 41.09 | 22.14 | 901.10 | 806.60–923.50 | 62.05 | 26312 | 0 | 0/0 |
| `bracket-read` | 60.28 | 87.23 | 80.55–89.54 | 4.67 | 105.12 | 63.13 | 315.80 | 298.00–323.50 | 13.08 | 9373 | 0 | 0/0 |
| `user-stats` | 30.69 | 46.58 | 43.70–46.83 | 1.74 | 61.29 | 32.03 | 623.00 | 612.71–629.50 | 8.47 | 18652 | 0 | 0/0 |
| `mixed-workload` | 44.21 | 98.34 | 95.34–102.17 | 3.42 | 122.87 | 48.33 | 412.50 | 384.90–416.40 | 17.17 | 12138 | 0 | 0/0 |

## Per-Repeat Breakdown

### `tournaments-list` — GET /tournaments (catalog read)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 23.71 | 32.68 | 44.35 | 24.76 | 806.60 | 8066 | 0 | 0 | 0 |
| 2 | 20.57 | 27.91 | 38.26 | 21.60 | 923.50 | 9235 | 0 | 0 | 0 |
| 3 | 21.03 | 28.99 | 41.09 | 22.14 | 901.10 | 9011 | 0 | 0 | 0 |

### `bracket-read` — GET /tournaments/:id/bracket (active tournaments)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 63.89 | 89.54 | 107.94 | 66.93 | 298.00 | 2980 | 0 | 0 | 0 |
| 2 | 60.28 | 87.23 | 105.12 | 63.13 | 315.80 | 3158 | 0 | 0 | 0 |
| 3 | 59.11 | 80.55 | 97.20 | 61.63 | 323.50 | 3235 | 0 | 0 | 0 |

### `user-stats` — GET /users/:id/stats (player stats aggregation)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 30.93 | 46.58 | 65.22 | 32.55 | 612.71 | 6127 | 0 | 0 | 0 |
| 2 | 30.69 | 43.70 | 55.26 | 31.66 | 629.50 | 6295 | 0 | 0 | 0 |
| 3 | 30.44 | 46.83 | 61.29 | 32.03 | 623.00 | 6230 | 0 | 0 | 0 |

### `mixed-workload` — Mixed traffic: 40% bracket-read, 30% user-stats, 20% tournaments-list, 10% POST register

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 46.68 | 102.17 | 147.62 | 51.75 | 384.90 | 3849 | 0 | 0 | 0 |
| 2 | 44.21 | 95.34 | 122.87 | 47.92 | 416.40 | 4164 | 0 | 0 | 0 |
| 3 | 43.57 | 98.34 | 122.85 | 48.33 | 412.50 | 4125 | 0 | 0 | 0 |

