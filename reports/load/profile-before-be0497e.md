# Load Test Report — `profile-before` (`be0497e`)

- **Generated at:** 2026-12-15T17:45:19.756Z
- **Target:** `http://127.0.0.1:3001`
- **Version SHA:** `be0497e` (source: `endpoint`)
- **Parameters:** repeats=3, duration=10s, connections=20, warmup=3s
- **Seeded dataset:** 91,300 rows (users=2000, tournaments=300, registrations=12500, matches=25500, match_sets=51000)

## Summary (Aggregated across repeats)

| Scenario | p50 med (ms) | p95 med (ms) | p95 min–max (ms) | p95 stdev (ms) | p99 med (ms) | avg med (ms) | RPS med | RPS min–max | RPS stdev | 2xx | non2xx | errors/timeouts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 499.19 | 929.16 | 777.63–1795.03 | 548.91 | 1219.86 | 544.26 | 36.40 | 33.60–37.60 | 2.05 | 1076 | 0 | 0/0 |
| `bracket-read` | 610.11 | 936.31 | 915.77–1226.94 | 174.03 | 1347.16 | 627.33 | 31.20 | 26.70–31.70 | 2.75 | 896 | 0 | 0/0 |
| `user-stats` | 1298.22 | 1973.56 | 1683.42–2231.11 | 274.01 | 2309.32 | 1306.22 | 14.70 | 13.00–15.00 | 1.08 | 427 | 0 | 0/0 |
| `mixed-workload` | 974.65 | 1684.86 | 1319.59–1934.00 | 309.03 | 1896.00 | 1027.63 | 18.61 | 16.30–23.60 | 3.73 | 585 | 0 | 0/0 |

## Per-Repeat Breakdown

### `tournaments-list` — GET /tournaments (catalog read)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 499.19 | 929.16 | 1219.86 | 544.26 | 37.60 | 376 | 0 | 0 | 0 |
| 2 | 444.95 | 1795.03 | 2239.20 | 537.06 | 36.40 | 364 | 0 | 0 | 0 |
| 3 | 586.80 | 777.63 | 870.80 | 587.34 | 33.60 | 336 | 0 | 0 | 0 |

### `bracket-read` — GET /tournaments/:id/bracket (active tournaments)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 650.90 | 1226.94 | 1383.61 | 725.04 | 26.70 | 267 | 0 | 0 | 0 |
| 2 | 600.16 | 936.31 | 1347.16 | 627.33 | 31.20 | 312 | 0 | 0 | 0 |
| 3 | 610.11 | 915.77 | 1266.08 | 619.41 | 31.70 | 317 | 0 | 0 | 0 |

### `user-stats` — GET /users/:id/stats (player stats aggregation)

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1298.22 | 1683.42 | 2050.67 | 1306.22 | 14.70 | 147 | 0 | 0 | 0 |
| 2 | 1299.43 | 2231.11 | 2354.97 | 1461.39 | 13.00 | 130 | 0 | 0 | 0 |
| 3 | 1200.71 | 1973.56 | 2309.32 | 1267.16 | 15.00 | 150 | 0 | 0 | 0 |

### `mixed-workload` — Mixed traffic: 40% bracket-read, 30% user-stats, 20% tournaments-list, 10% POST register

| Repeat | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 740.09 | 1319.59 | 1814.01 | 810.20 | 23.60 | 236 | 0 | 0 | 0 |
| 2 | 974.65 | 1684.86 | 1896.00 | 1027.63 | 18.61 | 186 | 0 | 0 | 0 |
| 3 | 1112.31 | 1934.00 | 2082.51 | 1154.60 | 16.30 | 163 | 0 | 0 | 0 |

