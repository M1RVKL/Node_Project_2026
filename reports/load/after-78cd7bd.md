# Load Test Report — `after` (`78cd7bd`)

- **Generated at:** 2026-12-15T16:13:20.547Z
- **Target:** `http://127.0.0.1:3000`
- **Version SHA:** `78cd7bd` (source: `endpoint`)
- **Parameters:** repeats=3, duration=10s, connections=20, warmup=3s
- **Latency calculation:** exact `p50`/`p95`/`p99` computed from raw `response` event durations (method: `exact-response-events`, no fallback to `p97_5`)
- **Seeded dataset:** 91,300 rows (users=2000, tournaments=300, registrations=12500, matches=25500, match_sets=51000)

## Summary (Aggregated across repeats)

| Scenario | p50 med (ms) | p95 med (ms) | p95 min–max (ms) | p95 stdev (ms) | p99 med (ms) | avg med (ms) | RPS med | RPS min–max | RPS stdev | 2xx | non2xx | errors/timeouts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 49.22 | 85.81 | 85.02–87.10 | 1.05 | 102.55 | 52.42 | 380.60 | 378.50–393.40 | 8.06 | 11525 | 0 | 0/0 |
| `bracket-read` | 41.85 | 60.77 | 60.53–61.97 | 0.77 | 71.24 | 42.30 | 471.30 | 459.10–473.70 | 7.83 | 14500 | 0 | 0/0 |
| `user-stats` | 12.73 | 16.94 | 16.74–17.79 | 0.56 | 20.63 | 12.79 | 1556.10 | 1525.30–1568.70 | 22.33 | 46501 | 0 | 0/0 |
| `mixed-workload` | 33.53 | 58.57 | 58.49–62.10 | 2.06 | 76.97 | 35.44 | 562.55 | 556.50–581.30 | 12.93 | 17566 | 0 | 0/0 |

## Per-Repeat Breakdown

### `tournaments-list` — GET /tournaments (catalog read)

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 3806 | 49.22 | 85.81 | 102.55 | 52.42 | 380.60 | 3806 | 0 | 0 | 0 |
| 2 | 3785 | 49.60 | 87.10 | 102.79 | 52.71 | 378.50 | 3785 | 0 | 0 | 0 |
| 3 | 3934 | 47.27 | 85.02 | 97.96 | 50.72 | 393.40 | 3934 | 0 | 0 | 0 |

### `bracket-read` — GET /tournaments/:id/bracket (active tournaments)

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 4737 | 41.71 | 61.97 | 71.24 | 42.11 | 473.70 | 4737 | 0 | 0 | 0 |
| 2 | 5050 | 43.61 | 60.53 | 71.48 | 43.39 | 459.10 | 5050 | 0 | 0 | 0 |
| 3 | 4713 | 41.85 | 60.77 | 71.03 | 42.30 | 471.30 | 4713 | 0 | 0 | 0 |

### `user-stats` — GET /users/:id/stats (player stats aggregation)

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 15253 | 12.87 | 17.79 | 22.43 | 13.05 | 1525.30 | 15253 | 0 | 0 | 0 |
| 2 | 15561 | 12.73 | 16.94 | 20.40 | 12.79 | 1556.10 | 15561 | 0 | 0 | 0 |
| 3 | 15687 | 12.63 | 16.74 | 20.63 | 12.68 | 1568.70 | 15687 | 0 | 0 | 0 |

### `mixed-workload` — Mixed traffic: 40% bracket-read, 30% user-stats, 20% tournaments-list, 10% POST register

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 5565 | 33.67 | 62.10 | 80.29 | 35.76 | 556.50 | 5565 | 0 | 0 | 0 |
| 2 | 6188 | 33.53 | 58.49 | 76.97 | 35.44 | 562.55 | 6188 | 0 | 0 | 0 |
| 3 | 5813 | 32.27 | 58.57 | 73.02 | 34.30 | 581.30 | 5813 | 0 | 0 | 0 |

