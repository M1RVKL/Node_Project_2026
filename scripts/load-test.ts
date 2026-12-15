import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import autocannon from "autocannon";

interface SeedMeta {
  seededAt: string;
  seed: number;
  activeTournamentIds: string[];
  openTournamentIds: string[];
  userIds: string[];
  counts: {
    users: number;
    tournaments: number;
    activeTournaments: number;
    openTournaments: number;
    registrations: number;
    matches: number;
    matchSets: number;
    totalRows: number;
  };
}

interface VersionInfo {
  sha: string;
  source: "endpoint" | "git-fallback";
}

interface RepeatMetrics {
  repeat: number;
  latencySamples: number;
  p50: number;
  p95: number;
  p99: number;
  avg: number;
  rps: number;
  requestsTotal: number;
  status2xx: number;
  non2xx: number;
  errors: number;
  timeouts: number;
  durationSec: number;
}

interface MetricDistribution {
  median: number;
  min: number;
  max: number;
  stdev: number;
}

interface ScenarioReport {
  name: string;
  description: string;
  repeats: RepeatMetrics[];
  summary: {
    p50Median: number;
    p95: MetricDistribution;
    p99Median: number;
    avgMedian: number;
    rps: MetricDistribution;
    total2xx: number;
    totalNon2xx: number;
    totalErrors: number;
    totalTimeouts: number;
  };
}

interface LoadTestReport {
  label: string;
  generatedAt: string;
  baseUrl: string;
  version: VersionInfo;
  latencyMethod: "exact-response-events";
  config: {
    repeats: number;
    durationSec: number;
    connections: number;
    warmupDurationSec: number;
  };
  seedCounts: SeedMeta["counts"];
  scenarios: ScenarioReport[];
}

interface ScenarioDefinition {
  name: string;
  description: string;
  buildRequests: () => autocannon.Request[];
}

const SEED_META_PATH = resolve(process.cwd(), "reports/load/seed-meta.json");
const WARMUP_DURATION_SEC = 3;

function parsePositiveIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw || raw.trim() === "") {
    return fallback;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(
      `Environment variable ${name} must be a positive integer (received "${raw}").`,
    );
  }
  return parsed;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function computePercentile(sortedValues: number[], percentile: number): number {
  if (sortedValues.length === 0) {
    return 0;
  }
  const rank = Math.ceil((percentile / 100) * sortedValues.length) - 1;
  const clamped = Math.max(0, Math.min(sortedValues.length - 1, rank));
  return sortedValues[clamped];
}

function computeDistribution(values: number[]): MetricDistribution {
  if (values.length === 0) {
    return { median: 0, min: 0, max: 0, stdev: 0 };
  }

  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

  const mean = values.reduce((acc, value) => acc + value, 0) / values.length;
  const variance =
    values.length > 1
      ? values.reduce((acc, value) => acc + (value - mean) ** 2, 0) /
        (values.length - 1)
      : 0;

  return {
    median: round2(median),
    min: round2(sorted[0]),
    max: round2(sorted[sorted.length - 1]),
    stdev: round2(Math.sqrt(variance)),
  };
}

function computeMedian(values: number[]): number {
  return computeDistribution(values).median;
}

async function checkHealth(baseUrl: string): Promise<void> {
  const healthUrl = `${baseUrl}/health`;
  let response: Response;
  try {
    response = await fetch(healthUrl, {
      signal: AbortSignal.timeout(5000),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(
      `Service health check failed at ${healthUrl}: ${message}. Make sure the API server is running before executing load tests.`,
      { cause: error },
    );
  }

  if (!response.ok) {
    throw new Error(
      `Service health check at ${healthUrl} returned HTTP ${response.status}. Expected 200 OK.`,
    );
  }
}

async function resolveVersion(baseUrl: string): Promise<VersionInfo> {
  const versionUrl = `${baseUrl}/version`;
  try {
    const response = await fetch(versionUrl, {
      signal: AbortSignal.timeout(5000),
    });
    if (response.ok) {
      const payload = (await response.json()) as { sha?: unknown };
      if (typeof payload.sha === "string" && payload.sha.trim().length > 0) {
        return {
          sha: payload.sha.trim(),
          source: "endpoint",
        };
      }
    }
  } catch {
    // Fall back to local git SHA if /version is unavailable or not yet implemented.
  }

  try {
    const gitSha = execFileSync("git", ["rev-parse", "--short", "HEAD"], {
      encoding: "utf8",
    }).trim();
    return {
      sha: gitSha || "unknown",
      source: "git-fallback",
    };
  } catch {
    return {
      sha: "unknown",
      source: "git-fallback",
    };
  }
}

function readSeedMeta(): SeedMeta {
  if (!existsSync(SEED_META_PATH)) {
    throw new Error(
      `Seed metadata file not found at ${SEED_META_PATH}. Run "make seed-load" (or "npm run seed:load") first.`,
    );
  }

  const parsed = JSON.parse(readFileSync(SEED_META_PATH, "utf8")) as SeedMeta;
  if (
    !Array.isArray(parsed.activeTournamentIds) ||
    parsed.activeTournamentIds.length === 0 ||
    !Array.isArray(parsed.openTournamentIds) ||
    parsed.openTournamentIds.length === 0 ||
    !Array.isArray(parsed.userIds) ||
    parsed.userIds.length === 0
  ) {
    throw new Error(
      `Seed metadata at ${SEED_META_PATH} is incomplete. Re-run "make seed-load".`,
    );
  }

  return parsed;
}

function runAutocannonOnce(
  options: autocannon.Options,
): Promise<{ result: autocannon.Result; responseTimesMs: number[] }> {
  return new Promise((resolvePromise, rejectPromise) => {
    const responseTimesMs: number[] = [];

    const instance = autocannon(options, (error, result) => {
      if (error) {
        rejectPromise(error);
        return;
      }
      resolvePromise({ result, responseTimesMs });
    });

    instance.on(
      "response",
      (_client, _statusCode, _resBytes, responseTime: number) => {
        if (Number.isFinite(responseTime) && responseTime >= 0) {
          responseTimesMs.push(responseTime);
        }
      },
    );
  });
}

function extractRepeatMetrics(
  repeat: number,
  result: autocannon.Result,
  responseTimesMs: number[],
): RepeatMetrics {
  let p50: number;
  let p95: number;
  let p99: number;
  let avg: number;

  if (responseTimesMs.length === 0) {
    if (result.requests.total > 0) {
      throw new Error(
        `Repeat #${repeat} completed ${result.requests.total} requests without capturing raw response latency samples; refusing to fall back to p97_5 for p95.`,
      );
    }
    p50 = 0;
    p95 = 0;
    p99 = 0;
    avg = 0;
  } else {
    const sorted = [...responseTimesMs].sort((a, b) => a - b);
    p50 = round2(computePercentile(sorted, 50));
    p95 = round2(computePercentile(sorted, 95));
    p99 = round2(computePercentile(sorted, 99));
    const sum = sorted.reduce((acc, value) => acc + value, 0);
    avg = round2(sum / sorted.length);
  }

  return {
    repeat,
    latencySamples: responseTimesMs.length,
    p50,
    p95,
    p99,
    avg,
    rps: round2(result.requests.average),
    requestsTotal: result.requests.total,
    status2xx: result["2xx"],
    non2xx: result.non2xx,
    errors: result.errors,
    timeouts: result.timeouts,
    durationSec: round2(result.duration),
  };
}

function buildScenarios(meta: SeedMeta): ScenarioDefinition[] {
  let bracketCounter = 0;
  let userStatsCounter = 0;
  let mixedBracketCounter = 0;
  let mixedUserStatsCounter = 0;
  let registerPairCounter = 0;

  const makeBracketReadRequest = (
    useMixedCounter: boolean,
  ): autocannon.Request => ({
    method: "GET",
    path: `/tournaments/${meta.activeTournamentIds[0]}/bracket`,
    setupRequest: (req) => {
      const idx = useMixedCounter ? mixedBracketCounter++ : bracketCounter++;
      const tournamentId =
        meta.activeTournamentIds[idx % meta.activeTournamentIds.length];
      req.path = `/tournaments/${tournamentId}/bracket`;
      req.headers = {};
      return req;
    },
  });

  const makeUserStatsRequest = (
    useMixedCounter: boolean,
  ): autocannon.Request => ({
    method: "GET",
    path: `/users/${meta.userIds[0]}/stats`,
    setupRequest: (req) => {
      const idx = useMixedCounter
        ? mixedUserStatsCounter++
        : userStatsCounter++;
      const userId = meta.userIds[idx % meta.userIds.length];
      req.path = `/users/${userId}/stats`;
      req.headers = {};
      return req;
    },
  });

  const makeTournamentsListRequest = (): autocannon.Request => ({
    method: "GET",
    path: "/tournaments",
    headers: {},
  });

  // POST /tournaments/:id/register expects UUID path param + x-user-id header and empty body.
  const makeRegisterRequest = (): autocannon.Request => ({
    method: "POST",
    path: `/tournaments/${meta.openTournamentIds[0]}/register`,
    setupRequest: (req) => {
      const pairIndex = registerPairCounter;
      registerPairCounter += 1;

      const openCount = meta.openTournamentIds.length;
      const tournamentId = meta.openTournamentIds[pairIndex % openCount];
      const userIndex = Math.floor(pairIndex / openCount) % meta.userIds.length;
      const userId = meta.userIds[userIndex];

      req.path = `/tournaments/${tournamentId}/register`;
      req.headers = { "x-user-id": userId };
      return req;
    },
  });

  return [
    {
      name: "tournaments-list",
      description: "GET /tournaments (catalog read)",
      buildRequests: () => [makeTournamentsListRequest()],
    },
    {
      name: "bracket-read",
      description: "GET /tournaments/:id/bracket (active tournaments)",
      buildRequests: () => [makeBracketReadRequest(false)],
    },
    {
      name: "user-stats",
      description: "GET /users/:id/stats (player stats aggregation)",
      buildRequests: () => [makeUserStatsRequest(false)],
    },
    {
      name: "mixed-workload",
      description:
        "Mixed traffic: 40% bracket-read, 30% user-stats, 20% tournaments-list, 10% POST register",
      buildRequests: () => [
        makeBracketReadRequest(true),
        makeUserStatsRequest(true),
        makeTournamentsListRequest(),
        makeBracketReadRequest(true),
        makeUserStatsRequest(true),
        makeBracketReadRequest(true),
        makeRegisterRequest(),
        makeUserStatsRequest(true),
        makeTournamentsListRequest(),
        makeBracketReadRequest(true),
      ],
    },
  ];
}

function renderMarkdownReport(report: LoadTestReport): string {
  const lines: string[] = [
    `# Load Test Report — \`${report.label}\` (\`${report.version.sha}\`)`,
    "",
    `- **Generated at:** ${report.generatedAt}`,
    `- **Target:** \`${report.baseUrl}\``,
    `- **Version SHA:** \`${report.version.sha}\` (source: \`${report.version.source}\`)`,
    `- **Parameters:** repeats=${report.config.repeats}, duration=${report.config.durationSec}s, connections=${report.config.connections}, warmup=${report.config.warmupDurationSec}s`,
    `- **Latency calculation:** exact \`p50\`/\`p95\`/\`p99\` computed from raw \`response\` event durations (method: \`${report.latencyMethod}\`, no fallback to \`p97_5\`)`,
    `- **Seeded dataset:** ${report.seedCounts.totalRows.toLocaleString("en-US")} rows (users=${report.seedCounts.users}, tournaments=${report.seedCounts.tournaments}, registrations=${report.seedCounts.registrations}, matches=${report.seedCounts.matches}, match_sets=${report.seedCounts.matchSets})`,
    "",
    "## Summary (Aggregated across repeats)",
    "",
    "| Scenario | p50 med (ms) | p95 med (ms) | p95 min–max (ms) | p95 stdev (ms) | p99 med (ms) | avg med (ms) | RPS med | RPS min–max | RPS stdev | 2xx | non2xx | errors/timeouts |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];

  for (const scenario of report.scenarios) {
    const s = scenario.summary;
    lines.push(
      `| \`${scenario.name}\` | ${s.p50Median.toFixed(2)} | ${s.p95.median.toFixed(2)} | ${s.p95.min.toFixed(2)}–${s.p95.max.toFixed(2)} | ${s.p95.stdev.toFixed(2)} | ${s.p99Median.toFixed(2)} | ${s.avgMedian.toFixed(2)} | ${s.rps.median.toFixed(2)} | ${s.rps.min.toFixed(2)}–${s.rps.max.toFixed(2)} | ${s.rps.stdev.toFixed(2)} | ${s.total2xx} | ${s.totalNon2xx} | ${s.totalErrors}/${s.totalTimeouts} |`,
    );
  }

  lines.push("", "## Per-Repeat Breakdown", "");

  for (const scenario of report.scenarios) {
    lines.push(`### \`${scenario.name}\` — ${scenario.description}`, "");
    lines.push(
      "| Repeat | Samples | p50 (ms) | p95 (ms) | p99 (ms) | avg (ms) | RPS | 2xx | non2xx | errors | timeouts |",
      "| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    );
    for (const run of scenario.repeats) {
      lines.push(
        `| ${run.repeat} | ${run.latencySamples} | ${run.p50.toFixed(2)} | ${run.p95.toFixed(2)} | ${run.p99.toFixed(2)} | ${run.avg.toFixed(2)} | ${run.rps.toFixed(2)} | ${run.status2xx} | ${run.non2xx} | ${run.errors} | ${run.timeouts} |`,
      );
    }
    lines.push("");
  }

  return `${lines.join("\n")}\n`;
}

async function main(): Promise<void> {
  const baseUrl = (process.env.BASE_URL ?? "http://127.0.0.1:3000").replace(
    /\/+$/,
    "",
  );
  const label = (process.env.LOAD_LABEL ?? "baseline").trim() || "baseline";
  const repeats = parsePositiveIntEnv("LOAD_REPEATS", 3);
  const durationSec = parsePositiveIntEnv("LOAD_DURATION", 10);
  const connections = parsePositiveIntEnv("LOAD_CONNECTIONS", 20);

  console.log(`Checking service health at ${baseUrl}/health ...`);
  await checkHealth(baseUrl);

  const version = await resolveVersion(baseUrl);
  console.log(`Resolved version SHA: ${version.sha} (${version.source})`);

  const meta = readSeedMeta();
  console.log(
    `Loaded seed metadata: ${meta.counts.totalRows.toLocaleString("en-US")} total rows (${meta.activeTournamentIds.length} active tournaments, ${meta.openTournamentIds.length} open tournaments, ${meta.userIds.length} users)`,
  );

  console.log(
    `Running ${WARMUP_DURATION_SEC}s warmup (excluded from metrics)...`,
  );
  await runAutocannonOnce({
    url: baseUrl,
    connections: Math.min(connections, 10),
    duration: WARMUP_DURATION_SEC,
    requests: [
      { method: "GET", path: "/tournaments" },
      {
        method: "GET",
        path: `/tournaments/${meta.activeTournamentIds[0]}/bracket`,
      },
      { method: "GET", path: `/users/${meta.userIds[0]}/stats` },
    ],
  });

  const scenarios = buildScenarios(meta);
  const scenarioReports: ScenarioReport[] = [];

  for (const scenario of scenarios) {
    console.log(
      `\nRunning scenario "${scenario.name}" (${repeats}x ${durationSec}s @ ${connections} connections)...`,
    );
    const repeatResults: RepeatMetrics[] = [];

    for (let repeat = 1; repeat <= repeats; repeat += 1) {
      const { result, responseTimesMs } = await runAutocannonOnce({
        title: `${scenario.name}#${repeat}`,
        url: baseUrl,
        connections,
        duration: durationSec,
        requests: scenario.buildRequests(),
      });

      const metrics = extractRepeatMetrics(repeat, result, responseTimesMs);
      repeatResults.push(metrics);

      console.log(
        `  [${scenario.name}] repeat ${repeat}/${repeats}: samples=${metrics.latencySamples} p50=${metrics.p50.toFixed(2)}ms p95=${metrics.p95.toFixed(2)}ms p99=${metrics.p99.toFixed(2)}ms avg=${metrics.avg.toFixed(2)}ms rps=${metrics.rps.toFixed(2)} 2xx=${metrics.status2xx} non2xx=${metrics.non2xx} err=${metrics.errors} timeouts=${metrics.timeouts}`,
      );
    }

    const p95Dist = computeDistribution(repeatResults.map((r) => r.p95));
    const rpsDist = computeDistribution(repeatResults.map((r) => r.rps));

    scenarioReports.push({
      name: scenario.name,
      description: scenario.description,
      repeats: repeatResults,
      summary: {
        p50Median: computeMedian(repeatResults.map((r) => r.p50)),
        p95: p95Dist,
        p99Median: computeMedian(repeatResults.map((r) => r.p99)),
        avgMedian: computeMedian(repeatResults.map((r) => r.avg)),
        rps: rpsDist,
        total2xx: repeatResults.reduce((acc, r) => acc + r.status2xx, 0),
        totalNon2xx: repeatResults.reduce((acc, r) => acc + r.non2xx, 0),
        totalErrors: repeatResults.reduce((acc, r) => acc + r.errors, 0),
        totalTimeouts: repeatResults.reduce((acc, r) => acc + r.timeouts, 0),
      },
    });
  }

  const report: LoadTestReport = {
    label,
    generatedAt: new Date().toISOString(),
    baseUrl,
    version,
    latencyMethod: "exact-response-events",
    config: {
      repeats,
      durationSec,
      connections,
      warmupDurationSec: WARMUP_DURATION_SEC,
    },
    seedCounts: meta.counts,
    scenarios: scenarioReports,
  };

  const safeLabel = label.replace(/[^a-zA-Z0-9._-]/g, "_") || "baseline";
  const safeSha = version.sha.replace(/[^a-zA-Z0-9._-]/g, "_") || "unknown";
  const jsonPath = resolve(
    process.cwd(),
    `reports/load/${safeLabel}-${safeSha}.json`,
  );
  const mdPath = resolve(
    process.cwd(),
    `reports/load/${safeLabel}-${safeSha}.md`,
  );

  mkdirSync(dirname(jsonPath), { recursive: true });
  writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  writeFileSync(mdPath, renderMarkdownReport(report), "utf8");

  console.log(`\nLoad test completed.`);
  console.log(`  JSON report: ${jsonPath}`);
  console.log(`  Markdown report: ${mdPath}`);
}

main().catch((error: unknown) => {
  console.error("Load test failed:", error);
  process.exit(1);
});
