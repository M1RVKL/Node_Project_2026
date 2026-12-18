/* eslint-disable @typescript-eslint/no-require-imports, no-undef */
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { monitorEventLoopDelay, performance } = require("node:perf_hooks");

const outputPath =
  process.env.PROFILE_EXTERNAL_METRICS_PATH || process.env.PROFILE_METRICS_PATH;
const enabled = process.env.PROFILE_EXTERNAL_METRICS === "1";
const entryArg = (process.argv[1] || "").replace(/\\/g, "/");

if (!enabled || !outputPath || !entryArg.endsWith("dist/index.js")) {
  return;
}

if (globalThis.__externalRuntimeMetricsActive) {
  return;
}
globalThis.__externalRuntimeMetricsActive = true;

const SAMPLE_INTERVAL_MS = 1_000;
const absolutePath = path.resolve(outputPath);
const samples = [];

const histogram = monitorEventLoopDelay({ resolution: 20 });
histogram.enable();

let previousElu = performance.eventLoopUtilization();
const startedAt = performance.now();
let finalized = false;

function nsToMs(value) {
  return Math.round((value / 1_000_000) * 100) / 100;
}

function recordSample() {
  const elu = performance.eventLoopUtilization(previousElu);
  previousElu = performance.eventLoopUtilization();
  const mean = histogram.mean;
  const p95 = histogram.percentile(95);
  samples.push(
    JSON.stringify({
      timestamp: new Date().toISOString(),
      elapsedSeconds:
        Math.round(((performance.now() - startedAt) / 1_000) * 100) / 100,
      eventLoopUtilization: Math.round(elu.utilization * 10_000) / 10_000,
      eventLoopIdleProxy: Math.round((1 - elu.utilization) * 10_000) / 10_000,
      eventLoopDelayMs: {
        mean: Number.isFinite(mean) ? nsToMs(mean) : null,
        p95: Number.isFinite(p95) ? nsToMs(p95) : null,
        max: nsToMs(histogram.max),
      },
      memoryBytes: process.memoryUsage(),
    }),
  );
  histogram.reset();
}

const timer = setInterval(recordSample, SAMPLE_INTERVAL_MS);
timer.unref();

function finalize() {
  if (finalized) return;
  finalized = true;
  clearInterval(timer);
  try {
    recordSample();
    histogram.disable();
    fs.mkdirSync(path.dirname(absolutePath), { recursive: true });
    fs.writeFileSync(absolutePath, `${samples.join("\n")}\n`, "utf8");
    fs.writeFileSync(
      `${absolutePath}.meta.json`,
      `${JSON.stringify(
        {
          collector: "external-preload (scripts/externalRuntimeMetrics.cjs, buffered flush on exit)",
          samplingIntervalMs: SAMPLE_INTERVAL_MS,
          ioWaitMeasurement:
            "Not available: Node.js runtime metrics do not expose process-level I/O wait. eventLoopIdleProxy is contextual only.",
          eventLoopIdleProxy:
            "1 - eventLoopUtilization; estimates time the event loop was idle and is not a direct I/O wait measurement.",
        },
        null,
        2,
      )}\n`,
      "utf8",
    );
  } catch {
    // Best-effort flush on process exit
  }
}

process.once("beforeExit", finalize);
process.once("exit", finalize);
