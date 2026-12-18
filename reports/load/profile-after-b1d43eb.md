# Load Test Report — `profile-after` (`b1d43eb`)

- **Generated at:** 2026-12-17T23:48:50.096Z
- **Target:** `http://127.0.0.1:3001`
- **Version SHA:** `b1d43eb` (source: `endpoint`)
- **Parameters:** repeats=3, duration=10s, connections=20, warmup=3s
- **Latency calculation:** exact `p50`/`p95`/`p99` computed from raw `response` event durations (method: `exact-response-events`, no fallback to `p97_5`)
- **Seeded dataset:** 91,300 rows (users=2000, tournaments=300, registrations=12500, matches=25500, match_sets=51000)

## Summary (Aggregated across repeats)

| Scenario | p50 med (ms) | p95 med (ms) | p95 min–max (ms) | p95 stdev (ms) | p99 med (ms) | avg med (ms) | RPS med | RPS min–max | RPS stdev | 2xx | non2xx | errors/timeouts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `tournaments-list` | 224.26 | 335.42 | 297.47–372.86 | 37.70 | 392.84 | 246.61 | 80.41 | 78.20–85.70 | 3.85 | 2443 | 0 | 0/0 |
| `bracket-read` | 304.04 | 425.06 | 372.30–494.84 | 61.47 | 567.01 | 321.55 | 61.80 | 60.90–71.30 | 5.76 | 1940 | 0 | 0/0 |
| `user-stats` | 198.81 | 308.55 | 301.30–310.77 | 4.95 | 399.86 | 205.29 | 96.80 | 96.10–102.50 | 3.51 | 2954 | 0 | 0/0 |
| `mixed-workload` | 200.85 | 377.67 | 366.82–392.96 | 13.13 | 441.69 | 210.71 | 94.30 | 84.30–96.80 | 6.61 | 2754 | 0 | 0/0 |

## Per-Repeat Breakdown

### `tournaments-list` — GET /tournaments (catalog read)

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 857 | 218.43 | 297.47 | 310.40 | 231.73 | 85.70 | 857 | 0 | 0 | 0 |
| 2 | 804 | 224.26 | 335.42 | 417.72 | 246.61 | 80.41 | 804 | 0 | 0 | 0 |
| 3 | 782 | 273.66 | 372.86 | 392.84 | 254.00 | 78.20 | 782 | 0 | 0 | 0 |

### `bracket-read` — GET /tournaments/:id/bracket (active tournaments)

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 609 | 304.04 | 494.84 | 591.34 | 325.26 | 60.90 | 609 | 0 | 0 | 0 |
| 2 | 618 | 306.73 | 425.06 | 567.01 | 321.55 | 61.80 | 618 | 0 | 0 | 0 |
| 3 | 713 | 285.69 | 372.30 | 401.90 | 277.09 | 71.30 | 713 | 0 | 0 | 0 |

### `user-stats` — GET /users/:id/stats (player stats aggregation)

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 1025 | 197.29 | 301.30 | 396.22 | 192.96 | 102.50 | 1025 | 0 | 0 | 0 |
| 2 | 968 | 199.62 | 308.55 | 399.86 | 205.29 | 96.80 | 968 | 0 | 0 | 0 |
| 3 | 961 | 198.81 | 310.77 | 401.01 | 205.86 | 96.10 | 961 | 0 | 0 | 0 |

### `mixed-workload` — Mixed traffic: 40% bracket-read, 30% user-stats, 20% tournaments-list, 10% POST register

| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 843 | 219.65 | 377.67 | 441.69 | 235.53 | 84.30 | 843 | 0 | 0 | 0 |
| 2 | 968 | 195.07 | 392.96 | 637.81 | 205.09 | 96.80 | 968 | 0 | 0 | 0 |
| 3 | 943 | 200.85 | 366.82 | 408.63 | 210.71 | 94.30 | 943 | 0 | 0 | 0 |

