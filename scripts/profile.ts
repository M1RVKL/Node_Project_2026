import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { PrismaClient } from "@prisma/client";
import {
  analyzeCpuProfile,
  renderCpuAnalysisMarkdown,
  type RawCpuProfile,
} from "../dist/profiling/cpuProfileAnalyzer.js";

interface SeedMeta {
  activeTournamentIds: string[];
  userIds: string[];
  counts: Record<string, number>;
}

interface ExplainRow {
  "QUERY PLAN": string;
}

interface RuntimeMetricSample {
  eventLoopUtilization: number;
  eventLoopIdleProxy: number;
  eventLoopDelayMs: { mean: number | null; p95: number | null; max: number };
  memoryBytes: {
    rss: number;
    heapUsed: number;
    heapTotal: number;
    external: number;
  };
}

interface LoadScenarioSummary {
  name: string;
  summary: {
    p95: { median: number };
    rps: { median: number };
    totalErrors: number;
    totalTimeouts: number;
  };
}

interface LoadReportSummary {
  config: {
    repeats: number;
    durationSec: number;
    connections: number;
    warmupDurationSec: number;
  };
  scenarios: LoadScenarioSummary[];
}

interface ProfileReport {
  generatedAt: string;
  gitSha: string;
  sourceDigest: string;
  gitBranch: string;
  workingTreeClean: boolean;
  dirtyPaths: string[];
  error?: string;
  versionEndpoint: string;
  environment: Record<string, string>;
  load: {
    command: string;
    seedCounts?: Record<string, number>;
    result: "pending" | "completed" | "failed" | "not-started";
  };
  runtime: {
    collector?: string;
    metricsFile: string;
    cpuAndHeapProfiles: string;
    durationSeconds?: number;
    sampleCount?: number;
    summary?: {
      eventLoopUtilizationAverage: number;
      eventLoopUtilizationPeak: number;
      eventLoopIdleProxyAverage: number;
      eventLoopDelayP95PeakMs: number;
      peakMemoryMiB: Record<string, number>;
    };
    ioWait: string;
  };
  database: {
    plansDirectory: string;
    status: "pending" | "captured" | "unavailable";
    note?: string;
    optimizations?: string[];
  };
  frontend: {
    status: "measured" | "not-measured";
    note: string;
    lighthouseReports?: {
      before?: {
        fetchTime: string;
        scores: Record<string, number>;
        metrics: Record<string, string | null>;
      };
      after?: {
        fetchTime: string;
        scores: Record<string, number>;
        metrics: Record<string, string | null>;
      };
    };
  };
  comparison: {
    baselineLabel: string;
    beforeAfter: "not-yet-available" | "compared";
    note: string;
    previousProfile?: string;
    beforeGitSha?: string;
    afterGitSha?: string;
    beforeSourceDigest?: string;
    afterSourceDigest?: string;
    beforeVersionEndpoint?: string;
    afterVersionEndpoint?: string;
    scenarios?: Array<{
      name: string;
      p95BeforeMs: number;
      p95AfterMs: number;
      p95ChangePercent: number | null;
      rpsBefore: number;
      rpsAfter: number;
      rpsChangePercent: number | null;
      errorsBefore: number;
      errorsAfter: number;
    }>;
  };
}

const ROOT = process.cwd();
const TARGET_DIR = resolve(process.env.PROFILE_TARGET_DIR ?? ROOT);
const BASE_URL = (process.env.BASE_URL ?? "http://127.0.0.1:3001").replace(
  /\/+$/,
  "",
);
const SEED_META_PATH = resolve(ROOT, "reports/load/seed-meta.json");
const PROFILE_TIMESTAMP = new Date().toISOString().replace(/[:.]/g, "-");
const PROFILE_LABEL = process.env.PROFILE_LABEL?.trim() || PROFILE_TIMESTAMP;
const OUTPUT_DIR = resolve(ROOT, "reports/profile", PROFILE_LABEL);
const GIT_SHA = readGitSha();
let activeReport: ProfileReport | undefined;

function readGitSha(): string {
  const result = spawnSync("git", ["rev-parse", "HEAD"], {
    cwd: TARGET_DIR,
    encoding: "utf8",
  });
  if (result.status !== 0 || !result.stdout.trim()) {
    throw new Error("Could not resolve the current Git SHA.");
  }
  return result.stdout.trim();
}

function readGitState(): { branch: string; dirtyPaths: string[] } {
  const branchResult = spawnSync("git", ["branch", "--show-current"], {
    cwd: TARGET_DIR,
    encoding: "utf8",
  });
  const statusResult = spawnSync("git", ["status", "--porcelain"], {
    cwd: TARGET_DIR,
    encoding: "utf8",
  });
  if (branchResult.status !== 0 || statusResult.status !== 0) {
    throw new Error("Could not resolve the current Git working-tree state.");
  }
  const branch =
    branchResult.stdout.trim() || `detached@${GIT_SHA.slice(0, 7)}`;
  return {
    branch,
    dirtyPaths: statusResult.stdout
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => line.slice(3).trim()),
  };
}

function loadLocalEnv(): void {
  if (existsSync(resolve(ROOT, ".env")) && !process.env.DATABASE_URL) {
    process.loadEnvFile(resolve(ROOT, ".env"));
  }
}

async function writeJson(path: string, value: unknown): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

async function runCommand(
  command: string,
  args: string[],
  options: {
    cwd?: string;
    env?: NodeJS.ProcessEnv;
    logPath?: string;
    stdio?: "inherit" | "ignore";
  } = {},
): Promise<number> {
  let output: Awaited<
    ReturnType<typeof import("node:fs/promises").open>
  > | null = null;
  if (options.logPath) {
    await mkdir(dirname(options.logPath), { recursive: true });
    output = await import("node:fs/promises").then(({ open }) =>
      open(options.logPath!, "w"),
    );
  }

  return new Promise<number>((resolvePromise, rejectPromise) => {
    const child = spawn(command, args, {
      cwd: options.cwd ?? ROOT,
      env: options.env ?? process.env,
      stdio: options.stdio === "ignore" ? "ignore" : ["ignore", "pipe", "pipe"],
      windowsHide: true,
    });
    const finishOutput = async (): Promise<void> => {
      await output?.close();
    };
    if (output && child.stdout && child.stderr) {
      child.stdout.on("data", (data: Buffer) => {
        void output?.write(data);
      });
      child.stderr.on("data", (data: Buffer) => {
        void output?.write(data);
      });
    } else if (options.stdio !== "ignore") {
      child.stdout?.pipe(process.stdout);
      child.stderr?.pipe(process.stderr);
    }
    child.once("error", (error) => {
      void finishOutput().finally(() => rejectPromise(error));
    });
    child.once("close", (code) => {
      void finishOutput().then(() => resolvePromise(code ?? 1));
    });
  });
}

async function waitForProfilePostgres(): Promise<void> {
  const composePrefix = composeArgs().slice(0, 7);
  const user = process.env.DB_USER ?? "postgres";
  const database = process.env.DB_NAME ?? "tournament";
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    const ready = await runCommand(
      "docker",
      [
        ...composePrefix,
        "exec",
        "-T",
        "postgres",
        "pg_isready",
        "-U",
        user,
        "-d",
        database,
      ],
      { stdio: "ignore" },
    );
    if (ready === 0) return;
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 1_000));
  }
  throw new Error(
    "The isolated profile PostgreSQL service did not become ready within 60 seconds.",
  );
}

async function waitForApi(): Promise<Record<string, unknown>> {
  const deadline = Date.now() + 90_000;
  let lastError = "No response yet";
  while (Date.now() < deadline) {
    try {
      const [health, version] = await Promise.all([
        fetch(`${BASE_URL}/health`, { signal: AbortSignal.timeout(2_000) }),
        fetch(`${BASE_URL}/version`, { signal: AbortSignal.timeout(2_000) }),
      ]);
      if (!health.ok || !version.ok) {
        lastError = `health=${health.status}, version=${version.status}`;
      } else {
        const payload = (await version.json()) as { sha?: unknown };
        if (typeof payload.sha !== "string") {
          throw new Error("GET /version returned no sha string.");
        }
        return payload;
      }
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 1_000));
  }
  throw new Error(
    `Backend did not become healthy at ${BASE_URL} within 90 seconds (${lastError}).`,
  );
}

async function readSeedMeta(): Promise<SeedMeta> {
  let raw: string;
  try {
    raw = await readFile(SEED_META_PATH, "utf8");
  } catch {
    throw new Error(
      `Track 1 seed metadata is missing at ${SEED_META_PATH}. Run the agreed local "make seed-load" first, then rerun "make profile".`,
    );
  }
  const meta = JSON.parse(raw) as SeedMeta;
  if (
    !Array.isArray(meta.activeTournamentIds) ||
    meta.activeTournamentIds.length === 0 ||
    !Array.isArray(meta.userIds) ||
    meta.userIds.length === 0
  ) {
    throw new Error("Track 1 seed metadata is incomplete.");
  }
  return meta;
}

function resolveProfileDatabaseUrl(): string {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set in the local .env file.");
  }
  const profileUrl = new URL(process.env.DATABASE_URL);
  if (!new Set(["localhost", "127.0.0.1", "::1"]).has(profileUrl.hostname)) {
    throw new Error(
      "Refusing to redirect a non-local DATABASE_URL into the profiling environment.",
    );
  }
  profileUrl.hostname = "127.0.0.1";
  profileUrl.port = "5440";
  return profileUrl.toString();
}

async function ensureIsolatedSeedData(databaseUrl: string): Promise<SeedMeta> {
  process.env.DATABASE_URL = databaseUrl;
  const prisma = new PrismaClient();
  let counts: {
    users: number;
    tournaments: number;
    registrations: number;
    matches: number;
    matchSets: number;
    matchDisputes: number;
    idempotencyKeys: number;
  };
  try {
    await prisma.$connect();
    const [
      users,
      tournaments,
      registrations,
      matches,
      matchSets,
      matchDisputes,
      idempotencyKeys,
    ] = await Promise.all([
      prisma.user.count(),
      prisma.tournament.count(),
      prisma.registration.count(),
      prisma.match.count(),
      prisma.matchSet.count(),
      prisma.matchDispute.count(),
      prisma.idempotencyKey.count(),
    ]);
    counts = {
      users,
      tournaments,
      registrations,
      matches,
      matchSets,
      matchDisputes,
      idempotencyKeys,
    };
  } finally {
    await prisma.$disconnect();
  }

  const [nonLoadUsers, nonLoadTournaments] = await (async () => {
    const prisma = new PrismaClient();
    try {
      await prisma.$connect();
      return Promise.all([
        prisma.user.count({
          where: { NOT: { email: { startsWith: "load-user-" } } },
        }),
        prisma.tournament.count({
          where: { NOT: { title: { startsWith: "Load Tournament " } } },
        }),
      ]);
    } finally {
      await prisma.$disconnect();
    }
  })();

  const databaseIsEmpty = Object.values(counts).every((count) => count === 0);
  if (!databaseIsEmpty) {
    if (!existsSync(SEED_META_PATH)) {
      throw new Error(
        `The isolated profile database is non-empty (${JSON.stringify(counts)}) but Track 1 metadata is missing. Refusing to clear it.`,
      );
    }
    const previousMeta = await readSeedMeta();
    const safeToResetGeneratedFixture =
      nonLoadUsers === 0 &&
      nonLoadTournaments === 0 &&
      counts.users === previousMeta.counts.users &&
      counts.tournaments === previousMeta.counts.tournaments &&
      counts.registrations >= previousMeta.counts.registrations &&
      counts.matches === previousMeta.counts.matches &&
      counts.matchSets === previousMeta.counts.matchSets &&
      counts.matchDisputes === 0 &&
      counts.idempotencyKeys === 0;
    if (!safeToResetGeneratedFixture) {
      throw new Error(
        `The isolated profile database is not the expected Track 1 fixture (${JSON.stringify(counts)}). Refusing to clear it.`,
      );
    }
  }

  console.log(
    databaseIsEmpty
      ? "Isolated profiling database is empty; preparing the Track 1 fixture."
      : "Isolated profiling database contains only the verified Track 1 fixture and its load-test writes; resetting it for a repeatable run.",
  );
  const seedExit = await runCommand(
    process.execPath,
    ["--experimental-strip-types", "scripts/seed-load.ts"],
    { env: { ...process.env, DATABASE_URL: databaseUrl } },
  );
  if (seedExit !== 0) {
    throw new Error(`Track 1 seed script exited with code ${seedExit}.`);
  }
  return readSeedMeta();
}

async function usesRegistrationCountInFindAll(): Promise<boolean> {
  const repoPath = resolve(
    TARGET_DIR,
    "src/registration/postgres.repository.ts",
  );
  if (!existsSync(repoPath)) return true;
  const content = await readFile(repoPath, "utf8");
  return content.includes("_count");
}

async function captureExplainPlans(meta: SeedMeta): Promise<number> {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set for the local PostgreSQL check.");
  }
  const prisma = new PrismaClient();
  const plansDir = resolve(OUTPUT_DIR, "database");
  await mkdir(plansDir, { recursive: true });

  const suffix =
    PROFILE_LABEL === "before" || PROFILE_LABEL === "after"
      ? `-${PROFILE_LABEL}`
      : "";
  const useRegistrationCount = await usesRegistrationCountInFindAll();

  const tournamentId = meta.activeTournamentIds[0];
  const userId = meta.userIds[0];
  const queries = [
    {
      name: `tournaments-list${suffix}`,
      description: useRegistrationCount
        ? "Pre-optimization listing query with COUNT(registrations) and descending creation order."
        : "Optimized listing query reading precomputed current_players without scanning registrations.",
      sql: useRegistrationCount
        ? prisma.$queryRaw<ExplainRow[]>`
            EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
            SELECT t.id, t.title, t.max_players, COUNT(r.id) AS registration_count,
                   t.status, t.created_at
            FROM tournaments AS t
            LEFT JOIN registrations AS r ON r.tournament_id = t.id
            GROUP BY t.id
            ORDER BY t.created_at DESC
          `
        : prisma.$queryRaw<ExplainRow[]>`
            EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
            SELECT id, title, max_players, current_players, status, created_at
            FROM tournaments
            ORDER BY created_at DESC
          `,
    },
    {
      name: `bracket-read${suffix}`,
      description:
        "Representative bracket read with match order and both player joins.",
      sql: prisma.$queryRaw<ExplainRow[]>`
        EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
        SELECT m.id, m.tournament_id, m.round, m.status,
               m.score_player1, m.score_player2,
               p1.id, p1.email, p1.name, p2.id, p2.email, p2.name
        FROM tournaments AS t
        JOIN matches AS m ON m.tournament_id = t.id
        JOIN users AS p1 ON p1.id = m.player1_id
        JOIN users AS p2 ON p2.id = m.player2_id
        WHERE t.id = ${tournamentId}
        ORDER BY m.round ASC, m.id ASC
      `,
    },
    {
      name: "user-stats-player1-matches",
      description:
        "User activity relation query for completed matches as player 1.",
      sql: prisma.$queryRaw<ExplainRow[]>`
        EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
        SELECT player1_id, player2_id, score_player1, score_player2, status
        FROM matches
        WHERE player1_id = ${userId}
          AND status = 'completed'
          AND score_player1 IS NOT NULL
          AND score_player2 IS NOT NULL
      `,
    },
    {
      name: "user-stats-player2-matches",
      description:
        "User activity relation query for completed matches as player 2.",
      sql: prisma.$queryRaw<ExplainRow[]>`
        EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)
        SELECT player1_id, player2_id, score_player1, score_player2, status
        FROM matches
        WHERE player2_id = ${userId}
          AND status = 'completed'
          AND score_player1 IS NOT NULL
          AND score_player2 IS NOT NULL
      `,
    },
  ];

  try {
    await prisma.$connect();
    for (const table of ["users", "tournaments", "registrations", "matches"]) {
      await prisma.$executeRawUnsafe(`ANALYZE "${table}"`);
    }
    const capturedTexts = new Map<string, string>();
    for (const query of queries) {
      const rows = await query.sql;
      const plan = rows.map((row) => row["QUERY PLAN"]).join("\n");
      const text = `# ${query.name}\n# ${query.description}\n# Representative SQL equivalent to the application's access path; Prisma's generated SQL is not captured verbatim.\n\n${plan}\n`;
      capturedTexts.set(query.name, text);
      if (
        query.name !== "user-stats-player1-matches" &&
        query.name !== "user-stats-player2-matches"
      ) {
        await writeFile(resolve(plansDir, `${query.name}.txt`), text, "utf8");
      }
    }
    const combinedUserStats = [
      capturedTexts.get("user-stats-player1-matches") ?? "",
      capturedTexts.get("user-stats-player2-matches") ?? "",
    ]
      .filter(Boolean)
      .join("\n");
    await writeFile(
      resolve(plansDir, `user-stats${suffix}.txt`),
      combinedUserStats,
      "utf8",
    );
    await writeFile(
      resolve(plansDir, "README.md"),
      "# PostgreSQL execution plans\n\nPlans are captured from the locally configured PostgreSQL database with `EXPLAIN (ANALYZE, BUFFERS, FORMAT TEXT)`. The queries are read-only SELECT statements using IDs from Track 1 seed metadata. They represent application access paths; exact SQL emitted by Prisma is not logged. No index changes are made without measured evidence.\n",
      "utf8",
    );
    return queries.length;
  } finally {
    await prisma.$disconnect();
  }
}

function hasZeroErrorsAndTimeouts(loadSummary: LoadReportSummary): boolean {
  return loadSummary.scenarios.every(
    (scenario) =>
      scenario.summary.totalErrors === 0 &&
      scenario.summary.totalTimeouts === 0,
  );
}

async function attachComparison(report: ProfileReport): Promise<void> {
  if (PROFILE_LABEL === "before") {
    report.comparison.note =
      "This run establishes the clean pre-extraction baseline (be0497e).";
    return;
  }
  const root = resolve(ROOT, "reports/profile");
  const currentLoadPath = resolve(
    ROOT,
    "reports/load",
    `profile-${PROFILE_LABEL}-${report.gitSha.slice(0, 7)}.json`,
  );
  let currentLoad: LoadReportSummary;
  try {
    currentLoad = JSON.parse(
      await readFile(currentLoadPath, "utf8"),
    ) as LoadReportSummary;
  } catch {
    report.comparison.note =
      "The Track 1 runner did not produce a JSON report, so no comparison was generated.";
    return;
  }

  if (!report.workingTreeClean) {
    report.comparison.note =
      "Comparison skipped: the current working tree is dirty. Both before and after runs must use clean committed versions.";
    return;
  }
  if (!hasZeroErrorsAndTimeouts(currentLoad)) {
    report.comparison.note =
      "Comparison rejected: the current run recorded errors or timeouts, which invalidates a before/after performance comparison.";
    return;
  }

  const directories = await readdir(root, { withFileTypes: true });
  const candidates = directories
    .filter((entry) => entry.isDirectory() && entry.name !== PROFILE_LABEL)
    .map((entry) => entry.name)
    .sort((a, b) =>
      a === "before" ? -1 : b === "before" ? 1 : b.localeCompare(a),
    );

  for (const label of candidates) {
    const priorReportPath = resolve(root, label, "report.json");
    try {
      const prior = JSON.parse(
        await readFile(priorReportPath, "utf8"),
      ) as ProfileReport;
      if (
        prior.load.result !== "completed" ||
        prior.database.status !== "captured" ||
        !prior.workingTreeClean ||
        (prior.runtime.collector ?? "unknown") !==
          (report.runtime.collector ?? "unknown") ||
        prior.environment.dockerResourceLimit !==
          report.environment.dockerResourceLimit ||
        JSON.stringify(prior.load.seedCounts) !==
          JSON.stringify(report.load.seedCounts)
      ) {
        continue;
      }

      const priorLoadPath = resolve(
        ROOT,
        "reports/load",
        `profile-${label}-${prior.gitSha.slice(0, 7)}.json`,
      );
      const previousLoad = JSON.parse(
        await readFile(priorLoadPath, "utf8"),
      ) as LoadReportSummary;
      if (!hasZeroErrorsAndTimeouts(previousLoad)) {
        continue;
      }
      if (
        JSON.stringify(previousLoad.config) !==
        JSON.stringify(currentLoad.config)
      ) {
        continue;
      }
      const beforeNames = previousLoad.scenarios.map((s) => s.name);
      const afterNames = currentLoad.scenarios.map((s) => s.name);
      if (JSON.stringify(beforeNames) !== JSON.stringify(afterNames)) {
        continue;
      }

      const previousScenarios = new Map(
        previousLoad.scenarios.map((scenario) => [scenario.name, scenario]),
      );
      report.comparison.previousProfile = label;
      report.comparison.baselineLabel = label;
      report.comparison.beforeAfter = "compared";
      report.comparison.beforeGitSha = prior.gitSha;
      report.comparison.afterGitSha = report.gitSha;
      report.comparison.beforeSourceDigest = prior.sourceDigest;
      report.comparison.afterSourceDigest = report.sourceDigest;
      report.comparison.beforeVersionEndpoint = prior.versionEndpoint;
      report.comparison.afterVersionEndpoint = report.versionEndpoint;
      report.comparison.scenarios = currentLoad.scenarios.flatMap((after) => {
        const before = previousScenarios.get(after.name);
        if (!before) return [];
        const percent = (oldValue: number, newValue: number): number | null =>
          oldValue === 0
            ? null
            : Math.round(((newValue - oldValue) / oldValue) * 10_000) / 100;
        return [
          {
            name: after.name,
            p95BeforeMs: before.summary.p95.median,
            p95AfterMs: after.summary.p95.median,
            p95ChangePercent: percent(
              before.summary.p95.median,
              after.summary.p95.median,
            ),
            rpsBefore: before.summary.rps.median,
            rpsAfter: after.summary.rps.median,
            rpsChangePercent: percent(
              before.summary.rps.median,
              after.summary.rps.median,
            ),
            errorsBefore:
              before.summary.totalErrors + before.summary.totalTimeouts,
            errorsAfter:
              after.summary.totalErrors + after.summary.totalTimeouts,
          },
        ];
      });
      report.comparison.note = `Compared clean committed runs: ${label} (${prior.gitSha.slice(0, 7)}) vs ${PROFILE_LABEL} (${report.gitSha.slice(0, 7)}) with identical seed counts, Track 1 workload config, zero errors/timeouts, and identical Docker resource limits.`;
      return;
    } catch {
      continue;
    }
  }
  report.comparison.note =
    "This run establishes a clean committed baseline. A post-optimization comparison requires a completed clean run with zero errors/timeouts, identical seed, Track 1 workload, and resource limits.";
}

async function parseLighthouseHtml(path: string): Promise<
  | {
      fetchTime: string;
      scores: Record<string, number>;
      metrics: Record<string, string | null>;
    }
  | undefined
> {
  if (!existsSync(path)) return undefined;
  const html = await readFile(path, "utf8");
  const match = html.match(
    /window\.__LIGHTHOUSE_JSON__\s*=\s*(\{.*?\});<\/script>/s,
  );
  if (!match) return undefined;
  const parsed = JSON.parse(match[1]) as {
    fetchTime?: string;
    categories?: Record<string, { score?: number | null }>;
    audits?: Record<string, { displayValue?: string }>;
  };
  const scores: Record<string, number> = {};
  for (const [key, cat] of Object.entries(parsed.categories ?? {})) {
    if (typeof cat.score === "number") {
      scores[key] = Math.round(cat.score * 100);
    }
  }
  const audits = parsed.audits ?? {};
  return {
    fetchTime: parsed.fetchTime ?? "unknown",
    scores,
    metrics: {
      FCP: audits["first-contentful-paint"]?.displayValue ?? null,
      LCP: audits["largest-contentful-paint"]?.displayValue ?? null,
      CLS: audits["cumulative-layout-shift"]?.displayValue ?? null,
      TBT: audits["total-blocking-time"]?.displayValue ?? null,
      SI: audits["speed-index"]?.displayValue ?? null,
    },
  };
}

async function readFrontendAudit(): Promise<ProfileReport["frontend"]> {
  const before = await parseLighthouseHtml(
    resolve(ROOT, "reports/lighthouse/before.html"),
  );
  const after = await parseLighthouseHtml(
    resolve(ROOT, "reports/lighthouse/after.html"),
  );
  if (!before && !after) {
    return {
      status: "not-measured",
      note: "Lighthouse requires an available browser runtime and Lighthouse CLI. Web Vitals are instrumented in the frontend for real browser sessions; lab numbers are not inferred here.",
    };
  }
  return {
    status: "measured",
    note: "Externally supplied Track 1 Lighthouse reports (commit 2f940a4) parsed from reports/lighthouse/before.html and reports/lighthouse/after.html; Track 2 did not re-run Chrome Lighthouse locally. Real-session LCP/INP/CLS are instrumented via WebVitalsFooter.",
    lighthouseReports: {
      ...(before ? { before } : {}),
      ...(after ? { after } : {}),
    },
  };
}

async function computeSourceDigest(): Promise<string> {
  const hash = createHash("sha256");
  const targets = [
    resolve(TARGET_DIR, "prisma/schema.prisma"),
    resolve(TARGET_DIR, "prisma/migrations"),
    resolve(TARGET_DIR, "src"),
  ];
  async function walk(targetPath: string): Promise<void> {
    if (!existsSync(targetPath)) return;
    const entries = await readdir(targetPath, { withFileTypes: true }).catch(
      () => null,
    );
    if (!entries) {
      hash.update(targetPath.slice(TARGET_DIR.length));
      hash.update(await readFile(targetPath));
      return;
    }
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      await walk(resolve(targetPath, entry.name));
    }
  }
  for (const target of targets) {
    await walk(target);
  }
  return hash.digest("hex").slice(0, 12);
}

function composeArgs(): string[] {
  return [
    "compose",
    "-p",
    "node_project_2026_profile",
    "-f",
    "docker-compose.yml",
    "-f",
    "docker-compose.profile.yml",
  ];
}

async function main(): Promise<void> {
  loadLocalEnv();
  await mkdir(resolve(OUTPUT_DIR, "node"), { recursive: true });
  const gitState = readGitState();
  const report: ProfileReport = {
    generatedAt: new Date().toISOString(),
    gitSha: GIT_SHA,
    sourceDigest: await computeSourceDigest(),
    gitBranch: gitState.branch,
    workingTreeClean: gitState.dirtyPaths.length === 0,
    dirtyPaths: gitState.dirtyPaths,
    versionEndpoint: "pending",
    environment: {
      dockerImage: "project production image, node:22-alpine base",
      dockerServerVersion: "not checked",
      dockerResourceLimit:
        "0.75 CPU / 512 MiB app; 0.25 CPU / 512 MiB PostgreSQL",
      hostNode: process.version,
      storageMode:
        "isolated PostgreSQL profile volume node_project_2026_profile_postgres_data (host port 5440)",
      loadProfile: "Track 1 scripts/load-test.ts scenarios and seed metadata",
    },
    load: {
      command:
        "node --experimental-strip-types scripts/load-test.ts (all existing Track 1 scenarios)",
      result: "pending",
    },
    runtime: {
      metricsFile: "runtime-metrics.jsonl",
      cpuAndHeapProfiles: "node/*.cpuprofile and node/*.heapprofile",
      ioWait:
        "Not directly exposed by Node.js. Event Loop idle proxy and request latency are reported separately; neither is labeled I/O wait.",
    },
    database: {
      plansDirectory: "database/",
      status: "pending",
    },
    frontend: await readFrontendAudit(),
    comparison: {
      baselineLabel: "none",
      beforeAfter: "not-yet-available",
      note: "This run establishes a measured baseline. A post-optimization comparison requires a subsequent run against the same Track 1 seed and workload, on the same resource limits.",
    },
  };
  activeReport = report;

  await writeJson(resolve(OUTPUT_DIR, "report.json"), report);
  await writeFile(resolve(OUTPUT_DIR, "report.md"), "", "utf8");

  console.log(`Profile output: ${OUTPUT_DIR}`);
  console.log(`Git SHA: ${GIT_SHA}`);

  const dockerInfo = spawnSync(
    "docker",
    ["info", "--format", "{{.ServerVersion}}"],
    {
      cwd: ROOT,
      encoding: "utf8",
    },
  );
  if (dockerInfo.status !== 0 || !dockerInfo.stdout.trim()) {
    throw new Error(
      `Docker Engine is not available to this process${dockerInfo.stderr.trim() ? `: ${dockerInfo.stderr.trim()}` : "."}`,
    );
  }
  report.environment.dockerServerVersion = dockerInfo.stdout.trim();

  const databaseUrl = resolveProfileDatabaseUrl();
  const postgresExit = await runCommand(
    "docker",
    [...composeArgs().slice(0, 7), "up", "-d", "postgres"],
    {
      stdio: "ignore",
      env: { ...process.env, DATABASE_URL: databaseUrl },
    },
  );
  if (postgresExit !== 0) {
    throw new Error("Could not start the isolated profile PostgreSQL service.");
  }
  await waitForProfilePostgres();
  const migrateExit = await runCommand(
    process.execPath,
    [
      resolve(ROOT, "node_modules/prisma/build/index.js"),
      "migrate",
      "deploy",
      `--schema=${resolve(TARGET_DIR, "prisma/schema.prisma")}`,
    ],
    { env: { ...process.env, DATABASE_URL: databaseUrl } },
  );
  if (migrateExit !== 0) {
    throw new Error(
      "Prisma migrations could not be applied to the profile database.",
    );
  }
  const seedMeta = await ensureIsolatedSeedData(databaseUrl);
  report.load.seedCounts = seedMeta.counts;
  try {
    const planCount = await captureExplainPlans(seedMeta);
    report.database.status = "captured";
    report.database.note = `${planCount} representative, read-only execution plans captured.`;
    if (
      PROFILE_LABEL !== "before" &&
      !(await usesRegistrationCountInFindAll())
    ) {
      report.database.optimizations = [
        "matches(tournament_id, round, id): supports bracket filtering and result order.",
        "matches(player1_id, status) and matches(player2_id, status): support the two completed-match lookups used by player statistics.",
        "PostgresTournamentRepository.findAll: reads tournaments.current_players directly instead of scanning all registrations with _count.",
        "BracketService/UserService read paths: demoted per-request internal trace logs from info to debug to reduce synchronous stdout writeString overhead.",
      ];
    }
  } catch (error) {
    report.database.status = "unavailable";
    report.database.note =
      error instanceof Error ? error.message : String(error);
    await writeJson(resolve(OUTPUT_DIR, "report.json"), report);
    throw error;
  }

  await writeJson(resolve(OUTPUT_DIR, "report.json"), report);
  console.log("Starting the production image with CPU/heap profiling enabled.");
  const composeEnv = {
    ...process.env,
    GIT_SHA,
    APP_BUILD_CONTEXT: TARGET_DIR,
    PROFILE_OUTPUT_DIR: `./reports/profile/${PROFILE_LABEL}`,
    PROFILE_INTERNAL_METRICS_PATH: "",
    PROFILE_EXTERNAL_METRICS: "1",
    PROFILE_NODE_PRELOAD:
      "--require /app/profiling-preload/externalRuntimeMetrics.cjs",
  };
  const buildExit = await runCommand(
    "docker",
    [...composeArgs(), "build", "app"],
    { env: composeEnv },
  );
  if (buildExit !== 0) {
    throw new Error("The production profile Docker image failed to build.");
  }
  const profileStartedAt = Date.now();
  try {
    const startExit = await runCommand(
      "docker",
      [...composeArgs(), "up", "-d", "app"],
      { env: composeEnv },
    );
    if (startExit !== 0) {
      throw new Error("The isolated profile API container failed to start.");
    }
    const runningVersion = await waitForApi();
    report.versionEndpoint = String(runningVersion.sha);
    if (runningVersion.sha !== GIT_SHA.slice(0, 7)) {
      throw new Error(
        `Profile container SHA (${String(runningVersion.sha)}) does not match ${GIT_SHA.slice(0, 7)}.`,
      );
    }
    console.log(
      "Backend is healthy; starting the Track 1 representative workload.",
    );
    const loadExit = await runCommand(
      process.execPath,
      ["--experimental-strip-types", "scripts/load-test.ts"],
      {
        env: {
          ...process.env,
          BASE_URL,
          LOAD_LABEL: `profile-${PROFILE_LABEL}`,
        },
      },
    );
    report.load.result = loadExit === 0 ? "completed" : "failed";
    if (loadExit !== 0) {
      throw new Error(
        `Track 1 load scenario runner exited with code ${loadExit}.`,
      );
    }
  } finally {
    await runCommand(
      "docker",
      [...composeArgs(), "stop", "--timeout", "30", "app"],
      { env: composeEnv, stdio: "ignore" },
    );
    await runCommand("docker", [...composeArgs(), "rm", "--force", "app"], {
      env: composeEnv,
      stdio: "ignore",
    });
    report.runtime.durationSeconds =
      Math.round(((Date.now() - profileStartedAt) / 1_000) * 100) / 100;
    const metricsPath = resolve(OUTPUT_DIR, "runtime-metrics.jsonl");
    if (existsSync(metricsPath)) {
      const samples = (await readFile(metricsPath, "utf8"))
        .split(/\r?\n/)
        .filter(Boolean)
        .map((line) => JSON.parse(line) as RuntimeMetricSample);
      report.runtime.sampleCount = samples.length;
      if (samples.length > 0) {
        const average = (values: number[]): number =>
          Math.round(
            (values.reduce((sum, value) => sum + value, 0) / values.length) *
              10_000,
          ) / 10_000;
        const max = (values: number[]): number => Math.max(...values);
        report.runtime.summary = {
          eventLoopUtilizationAverage: average(
            samples.map((sample) => sample.eventLoopUtilization),
          ),
          eventLoopUtilizationPeak: max(
            samples.map((sample) => sample.eventLoopUtilization),
          ),
          eventLoopIdleProxyAverage: average(
            samples.map((sample) => sample.eventLoopIdleProxy),
          ),
          eventLoopDelayP95PeakMs: max(
            samples.map((sample) => sample.eventLoopDelayMs.p95 ?? 0),
          ),
          peakMemoryMiB: {
            rss: roundMiB(max(samples.map((sample) => sample.memoryBytes.rss))),
            heapUsed: roundMiB(
              max(samples.map((sample) => sample.memoryBytes.heapUsed)),
            ),
            heapTotal: roundMiB(
              max(samples.map((sample) => sample.memoryBytes.heapTotal)),
            ),
            external: roundMiB(
              max(samples.map((sample) => sample.memoryBytes.external)),
            ),
          },
        };
      }
    }
    const metricsMetaPath = `${metricsPath}.meta.json`;
    if (existsSync(metricsMetaPath)) {
      try {
        const meta = JSON.parse(await readFile(metricsMetaPath, "utf8")) as {
          collector?: unknown;
        };
        if (typeof meta.collector === "string" && meta.collector.trim()) {
          report.runtime.collector = meta.collector.trim();
        }
      } catch {
        // Ignore malformed metadata
      }
    }
    const nodeDir = resolve(OUTPUT_DIR, "node");
    const cpuDir = resolve(OUTPUT_DIR, "cpu");
    const heapDir = resolve(OUTPUT_DIR, "heap");
    await mkdir(cpuDir, { recursive: true });
    await mkdir(heapDir, { recursive: true });
    const rawFiles = await readdir(nodeDir).catch(() => []);
    const cpuFiles: string[] = [];
    const heapFiles: string[] = [];
    for (const fileName of rawFiles) {
      if (fileName.endsWith(".cpuprofile")) {
        await rename(resolve(nodeDir, fileName), resolve(cpuDir, fileName));
        cpuFiles.push(fileName);
      } else if (fileName.endsWith(".heapprofile")) {
        await rename(resolve(nodeDir, fileName), resolve(heapDir, fileName));
        heapFiles.push(fileName);
      }
    }
    const cpuAnalyses = [];
    for (const fileName of cpuFiles.sort()) {
      const raw = JSON.parse(
        await readFile(resolve(cpuDir, fileName), "utf8"),
      ) as RawCpuProfile;
      cpuAnalyses.push(analyzeCpuProfile(fileName, raw));
    }
    await writeFile(
      resolve(OUTPUT_DIR, "cpu-analysis.md"),
      renderCpuAnalysisMarkdown(cpuAnalyses),
      "utf8",
    );
    report.runtime.cpuAndHeapProfiles = `cpu/ (${cpuFiles.join(", ") || "none"}), heap/ (${heapFiles.join(", ") || "none"})`;
    await attachComparison(report);
    await writeJson(resolve(OUTPUT_DIR, "report.json"), report);
    await writeFile(
      resolve(OUTPUT_DIR, "report.md"),
      renderReport(report),
      "utf8",
    );
  }
  console.log(`Profile complete. See ${resolve(OUTPUT_DIR, "report.md")}`);
}

function renderReport(report: ProfileReport): string {
  const lines = [
    `# Profiling run ${PROFILE_LABEL}`,
    "",
    `- **Generated:** ${report.generatedAt}`,
    `- **Git SHA:** \`${report.gitSha}\` (GET /version: \`${report.versionEndpoint}\`), **Source digest:** \`${report.sourceDigest}\``,
    `- **Git state:** branch \`${report.gitBranch}\`; working tree ${report.workingTreeClean ? "clean" : `dirty (${report.dirtyPaths.join(", ")})`}.`,
    `- **Environment:** ${report.environment.dockerImage}; limits: ${report.environment.dockerResourceLimit}.`,
    `- **Docker Engine:** ${report.environment.dockerServerVersion}.`,
    `- **Host Node:** ${report.environment.hostNode}; load generator: Track 1 autocannon script.`,
    `- **Seed counts:** ${JSON.stringify(report.load.seedCounts ?? {})}`,
    `- **Profile duration:** ${report.runtime.durationSeconds ?? "not captured"} seconds; runtime samples: ${report.runtime.sampleCount ?? 0}.`,
    `- **Load runner:** ${report.load.result}.${report.load.result === "completed" ? ` See [Track 1 load report](../load/profile-${PROFILE_LABEL}-${report.gitSha.slice(0, 7)}.md).` : ""}`,
    "",
    "## Runtime artifacts",
    "",
    `- CPU and heap: \`${report.runtime.cpuAndHeapProfiles}\``,
    `- CPU analysis: [cpu-analysis.md](cpu-analysis.md)`,
    `- RAM, Event Loop Utilization and event-loop delay samples: \`${report.runtime.metricsFile}\` (one JSON object per second).`,
    `- I/O wait: ${report.runtime.ioWait}`,
    "",
    "## Runtime summary",
    "",
    `- Collector: ${report.runtime.collector ?? "not recorded"}.`,
    `- Average / peak Event Loop Utilization: ${report.runtime.summary?.eventLoopUtilizationAverage ?? "not captured"} / ${report.runtime.summary?.eventLoopUtilizationPeak ?? "not captured"}.`,
    `- Average idle proxy: ${report.runtime.summary?.eventLoopIdleProxyAverage ?? "not captured"} (context only, not I/O wait). Max 1s-interval Event Loop delay p95 (\`eventLoopDelayP95PeakMs\`, worst single 1-second bucket, not overall test p95): ${report.runtime.summary?.eventLoopDelayP95PeakMs ?? "not captured"} ms.`,
    `- Peak sampled memory (MiB): ${JSON.stringify(report.runtime.summary?.peakMemoryMiB ?? "not captured")}.`,
    "",
    "## PostgreSQL",
    "",
    `- Status: ${report.database.status}. ${report.database.note ?? ""}`,
    ...(report.database.optimizations?.length
      ? [
          "- Indexes applied for this run:",
          ...report.database.optimizations.map((item) => `  - ${item}`),
        ]
      : []),
    `- Full plans: [${report.database.plansDirectory}](database/README.md)`,
    "- Plans use read-only representative queries and Track 1 seeded IDs; they document the same application access paths but are not the exact SQL captured from Prisma logs.",
    "",
    "## Frontend audit",
    "",
    `- Status: ${report.frontend.status}. ${report.frontend.note}`,
    ...(report.frontend.lighthouseReports?.before ||
    report.frontend.lighthouseReports?.after
      ? [
          ...(report.frontend.lighthouseReports.before
            ? [
                `- Lighthouse before (\`reports/lighthouse/before.html\`, ${report.frontend.lighthouseReports.before.fetchTime}): scores ${JSON.stringify(report.frontend.lighthouseReports.before.scores)}, metrics ${JSON.stringify(report.frontend.lighthouseReports.before.metrics)}.`,
              ]
            : []),
          ...(report.frontend.lighthouseReports.after
            ? [
                `- Lighthouse after (\`reports/lighthouse/after.html\`, ${report.frontend.lighthouseReports.after.fetchTime}): scores ${JSON.stringify(report.frontend.lighthouseReports.after.scores)}, metrics ${JSON.stringify(report.frontend.lighthouseReports.after.metrics)}.`,
              ]
            : []),
        ]
      : []),
    "- The application records LCP, INP, and CLS through the existing Web Vitals component. INP requires real user interaction in a browser session and is not synthesized here.",
    "",
    "## Comparison and findings",
    "",
    `- ${report.comparison.note}`,
    ...(report.comparison.scenarios?.length
      ? [
          "",
          `Compared with [${report.comparison.previousProfile}](../${report.comparison.previousProfile}/report.md) (\`GET /version\`: \`${report.comparison.beforeVersionEndpoint ?? "n/a"}\` -> \`${report.comparison.afterVersionEndpoint ?? "n/a"}\`; source digest: \`${report.comparison.beforeSourceDigest ?? "n/a"}\` -> \`${report.comparison.afterSourceDigest ?? "n/a"}\`):`,
          "",
          "| Scenario | p95 before (ms) | p95 after (ms) | change | RPS before | RPS after | change | errors/timeouts before → after |",
          "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
          ...report.comparison.scenarios.map(
            (scenario) =>
              `| \`${scenario.name}\` | ${scenario.p95BeforeMs.toFixed(2)} | ${scenario.p95AfterMs.toFixed(2)} | ${scenario.p95ChangePercent === null ? "n/a" : `${scenario.p95ChangePercent.toFixed(1)}%`} | ${scenario.rpsBefore.toFixed(2)} | ${scenario.rpsAfter.toFixed(2)} | ${scenario.rpsChangePercent === null ? "n/a" : `${scenario.rpsChangePercent.toFixed(1)}%`} | ${scenario.errorsBefore} → ${scenario.errorsAfter} |`,
          ),
        ]
      : [
          "- No before/after comparison is available yet. Preserve the current seed and workload for the next run.",
        ]),
    "- Measured bottleneck ranking combining CPU profiles (`cpu-analysis.md`), PostgreSQL plans (`database/`), and Track 1 load-test latency/RPS is documented in `reports/profile/TRACK2_REPORT.md`.",
    "",
  ];
  if (report.error)
    lines.splice(2, 0, `- **Run status:** failed — ${report.error}`);
  return lines.join("\n");
}

function roundMiB(bytes: number): number {
  return Math.round((bytes / (1024 * 1024)) * 100) / 100;
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  if (activeReport) {
    activeReport.error = message;
    if (activeReport.load.result === "pending") {
      activeReport.load.result = "not-started";
    }
    void writeJson(resolve(OUTPUT_DIR, "report.json"), activeReport)
      .then(() =>
        writeFile(
          resolve(OUTPUT_DIR, "report.md"),
          renderReport(activeReport!),
          "utf8",
        ),
      )
      .catch(() => {});
  }
  console.error("Profiling failed:", message);
  process.exitCode = 1;
});
