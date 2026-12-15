import { appendFile, mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { monitorEventLoopDelay, performance } from "node:perf_hooks";

interface RuntimeSample {
  timestamp: string;
  elapsedSeconds: number;
  eventLoopUtilization: number;
  eventLoopIdleProxy: number;
  eventLoopDelayMs: {
    mean: number | null;
    p95: number | null;
    max: number;
  };
  memoryBytes: {
    rss: number;
    heapUsed: number;
    heapTotal: number;
    external: number;
  };
}

const SAMPLE_INTERVAL_MS = 1_000;

function nanosecondsToMilliseconds(value: number): number {
  return Math.round((value / 1_000_000) * 100) / 100;
}

/**
 * When PROFILE_METRICS_PATH is set, sample process memory and event-loop
 * metrics while this process handles requests. ELU idle time is a proxy for
 * time the loop was not executing JavaScript; it is not an I/O-wait measure.
 */
export function startRuntimeMetrics(
  outputPath: string | undefined,
): () => Promise<void> {
  if (!outputPath) {
    return async () => {};
  }

  const absolutePath = resolve(outputPath);
  const histogram = monitorEventLoopDelay({ resolution: 20 });
  histogram.enable();

  let previousElu = performance.eventLoopUtilization();
  const startedAt = performance.now();
  let pendingWrites = Promise.resolve();

  const sample = (): void => {
    const elu = performance.eventLoopUtilization(previousElu);
    previousElu = performance.eventLoopUtilization();
    const mean = histogram.mean;
    const p95 = histogram.percentile(95);
    const current: RuntimeSample = {
      timestamp: new Date().toISOString(),
      elapsedSeconds:
        Math.round(((performance.now() - startedAt) / 1_000) * 100) / 100,
      eventLoopUtilization: Math.round(elu.utilization * 10_000) / 10_000,
      eventLoopIdleProxy: Math.round((1 - elu.utilization) * 10_000) / 10_000,
      eventLoopDelayMs: {
        mean: Number.isFinite(mean) ? nanosecondsToMilliseconds(mean) : null,
        p95: Number.isFinite(p95) ? nanosecondsToMilliseconds(p95) : null,
        max: nanosecondsToMilliseconds(histogram.max),
      },
      memoryBytes: process.memoryUsage(),
    };

    pendingWrites = pendingWrites.then(async () => {
      await mkdir(dirname(absolutePath), { recursive: true });
      const line = `${JSON.stringify(current)}\n`;
      await appendFile(absolutePath, line, "utf8");
    });
    histogram.reset();
  };

  const timer = setInterval(sample, SAMPLE_INTERVAL_MS);
  timer.unref();

  return async () => {
    clearInterval(timer);
    sample();
    histogram.disable();
    await pendingWrites;
    await writeFile(
      `${absolutePath}.meta.json`,
      `${JSON.stringify(
        {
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
  };
}
